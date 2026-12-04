use crate::calls::{CallHub, CallOutMsg};
use crate::config::{
    AppConfig, EPHEMERAL_TTL_MS, ONLINE_WINDOW_MS, REMEMBER_MAX_AGE_SEC, SESSION_COOKIE_NAME,
};
use crate::crypto::{
    decrypt_vault_text, encrypt_vault_text, hash_password, hash_token, mask_api_key, random_hex,
    random_session_token, sha1_short_hex, verify_password,
};
use crate::db::{
    now_iso, now_ms, truncate_chars, CallMusicState, CallParticipant, CallRoom, Database,
    PublicUser, ScheduleData, SessionRecord, UserRecord,
};
use crate::static_assets::{serve_static_asset, StaticAssetsCache};
use crate::youtube::YouTubeService;
use axum::body::{to_bytes, Body};
use axum::extract::ws::{Message as WsMessage, WebSocket, WebSocketUpgrade};
use axum::extract::{ConnectInfo, Path as AxumPath, Query, State};
use axum::http::{header, HeaderMap, HeaderValue, Method, StatusCode};
use axum::response::sse::{Event as SseEvent, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::{any, get, post};
use axum::{middleware, Router};
use chrono::{DateTime, Datelike, Duration as ChronoDuration, Local, Utc};
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::convert::Infallible;
use std::fs;
use std::net::SocketAddr;
use std::sync::atomic::{AtomicI64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use url::form_urlencoded;

#[derive(Clone)]
pub struct AppState {
    pub cfg: AppConfig,
    pub db: Database,
    pub vault_key: [u8; 32],
    pub calls: CallHub,
    pub yt: YouTubeService,
    pub static_cache: StaticAssetsCache,
    pub auth_rate_map: Arc<Mutex<HashMap<String, (u32, i64)>>>,
    pub seen_throttle_map: Arc<Mutex<HashMap<String, i64>>>,
    pub active_streams: Arc<AtomicUsize>,
    pub last_activity_ms: Arc<AtomicI64>,
}

impl AppState {
    pub fn touch_activity(&self) {
        self.last_activity_ms.store(now_ms(), Ordering::Relaxed);
    }

    pub fn track_guard(&self) -> ActivityGuard {
        self.active_streams.fetch_add(1, Ordering::Relaxed);
        self.touch_activity();
        ActivityGuard {
            active_streams: self.active_streams.clone(),
            last_activity_ms: self.last_activity_ms.clone(),
        }
    }

    pub fn ensure_default_admin(&self) {
        let admin_user = &self.cfg.admin_user;
        let admin_pass = &self.cfg.admin_password;
        if admin_user.is_empty() || admin_pass.is_empty() {
            return;
        }
        if !is_valid_username(admin_user) || admin_pass.chars().count() < 6 {
            return;
        }
        if let Some(existing) = self.db.find_user_by_username(admin_user) {
            if existing.role != "admin" && !existing.is_banned {
                let _ = self.db.update_user_role(&existing.id, "admin");
            }
        } else {
            let now_i = now_iso();
            let id = format!("u_admin_{}", random_hex(6));
            let pw_hash = hash_password(admin_pass);
            let _ = self.db.create_user(
                &id,
                admin_user,
                admin_user,
                &pw_hash,
                "admin",
                &now_i,
                &now_i,
                0,
            );
        }
    }

    fn is_root_admin_user(&self, user: &UserRecord) -> bool {
        if self.cfg.admin_user.is_empty() {
            return false;
        }
        let uname = if user.username_lower.is_empty() {
            user.username.to_lowercase()
        } else {
            user.username_lower.clone()
        };
        uname == self.cfg.admin_user.to_lowercase()
    }

    fn check_auth_rate_limit(&self, client_ip: &str) -> bool {
        let now = now_ms();
        let window_ms = 5 * 60 * 1000;
        let mut map = self.auth_rate_map.lock().unwrap();
        let entry = map
            .entry(client_ip.to_string())
            .or_insert((0, now + window_ms));
        if now > entry.1 {
            entry.0 = 0;
            entry.1 = now + window_ms;
        }
        entry.0 += 1;
        entry.0 <= 30
    }

    fn touch_seen_throttled(&self, user_id: &str, force: bool) {
        let now = now_ms();
        let should_update = {
            let mut map = self.seen_throttle_map.lock().unwrap();
            let prev = map.get(user_id).copied().unwrap_or(0);
            if force || (now - prev) >= 15_000 {
                map.insert(user_id.to_string(), now);
                true
            } else {
                false
            }
        };
        if should_update {
            self.db.update_last_seen(user_id, now);
        }
    }

    fn create_user_session(&self, user_id: &str, remember_me: bool) -> (String, bool, i64) {
        let token = random_session_token();
        let now = now_ms();
        let ttl_ms = if remember_me {
            REMEMBER_MAX_AGE_SEC * 1000
        } else {
            EPHEMERAL_TTL_MS
        };
        let expires_at = now + ttl_ms;
        self.db.create_session(&SessionRecord {
            token_hash: hash_token(&token),
            user_id: user_id.to_string(),
            remember_me,
            created_at: now,
            expires_at,
        });
        (token, remember_me, expires_at)
    }

    fn authenticate_request(
        &self,
        headers: &HeaderMap,
        skip_seen_touch: bool,
        force_seen_touch: bool,
    ) -> Option<AuthOutcome> {
        let token = extract_auth_token(headers)?;
        let session = self.db.find_active_session(&hash_token(&token))?;
        let user = self.db.find_user_by_id(&session.user_id)?;
        if user.is_banned {
            self.db.delete_user_sessions(&user.id);
            let reason = if user.banned_reason.is_empty() {
                "Tài khoản đã bị quản trị viên khóa.".to_string()
            } else {
                user.banned_reason.clone()
            };
            return Some(AuthOutcome::Banned { reason });
        }
        if !skip_seen_touch {
            self.touch_seen_throttled(&user.id, force_seen_touch);
        }
        let pub_user = user.to_public();
        Some(AuthOutcome::Authenticated(Box::new(AuthContext {
            token,
            session,
            raw_user: user,
            user: pub_user,
        })))
    }
}

pub struct ActivityGuard {
    active_streams: Arc<AtomicUsize>,
    last_activity_ms: Arc<AtomicI64>,
}

impl Drop for ActivityGuard {
    fn drop(&mut self) {
        self.active_streams.fetch_sub(1, Ordering::Relaxed);
        self.last_activity_ms.store(now_ms(), Ordering::Relaxed);
    }
}

enum AuthOutcome {
    Authenticated(Box<AuthContext>),
    Banned { reason: String },
}

struct AuthContext {
    #[allow(dead_code)]
    token: String,
    session: SessionRecord,
    raw_user: UserRecord,
    user: PublicUser,
}

fn is_valid_username(raw: &str) -> bool {
    let len = raw.len();
    (3..=32).contains(&len)
        && raw
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'_' || b == b'-')
}

fn json_resp(status: StatusCode, payload: Value) -> Response {
    let body_str = serde_json::to_string(&payload).unwrap_or_else(|_| "{}".to_string());
    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, "application/json; charset=utf-8")
        .header(header::CACHE_CONTROL, "no-store")
        .header("X-Content-Type-Options", "nosniff")
        .body(Body::from(body_str))
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

fn json_resp_with_cookie(status: StatusCode, payload: Value, cookie_val: String) -> Response {
    let mut resp = json_resp(status, payload);
    if let Ok(hv) = HeaderValue::from_str(&cookie_val) {
        resp.headers_mut().insert(header::SET_COOKIE, hv);
    }
    resp
}

fn parse_cookies(headers: &HeaderMap) -> HashMap<String, String> {
    let mut out = HashMap::new();
    let Some(raw) = headers.get(header::COOKIE).and_then(|v| v.to_str().ok()) else {
        return out;
    };
    for part in raw.split(';') {
        let Some((k_raw, v_raw)) = part.split_once('=') else {
            continue;
        };
        let key = k_raw.trim();
        if key.is_empty() {
            continue;
        }
        let val = v_raw.trim();
        let decoded = form_urlencoded::parse(format!("x={val}").as_bytes())
            .find_map(|(k, v)| if k == "x" { Some(v.into_owned()) } else { None })
            .unwrap_or_else(|| val.to_string());
        out.insert(key.to_string(), decoded);
    }
    out
}

fn extract_auth_token(headers: &HeaderMap) -> Option<String> {
    let cookies = parse_cookies(headers);
    if let Some(tok) = cookies.get(SESSION_COOKIE_NAME) {
        if !tok.is_empty() {
            return Some(tok.clone());
        }
    }
    if let Some(auth_hdr) = headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()) {
        let lower = auth_hdr.to_ascii_lowercase();
        if lower.starts_with("bearer ") {
            let trimmed = auth_hdr[7..].trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

fn is_secure_request(cfg: &AppConfig, headers: &HeaderMap) -> bool {
    if cfg.cookie_secure_env {
        return true;
    }
    headers
        .get("x-forwarded-proto")
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.split(',').next())
        .map(|s| s.trim().eq_ignore_ascii_case("https"))
        .unwrap_or(false)
}

fn format_http_gmt_date(epoch_ms: i64) -> String {
    DateTime::<Utc>::from_timestamp_millis(epoch_ms)
        .unwrap_or_else(Utc::now)
        .format("%a, %d %b %Y %H:%M:%S GMT")
        .to_string()
}

fn build_session_cookie(
    cfg: &AppConfig,
    headers: &HeaderMap,
    token: &str,
    remember_me: bool,
    expires_at_ms: i64,
) -> String {
    let encoded: String = form_urlencoded::byte_serialize(token.as_bytes()).collect();
    let mut parts = vec![
        format!("{}={}", SESSION_COOKIE_NAME, encoded),
        "Path=/".to_string(),
        "HttpOnly".to_string(),
        "SameSite=Lax".to_string(),
    ];
    if remember_me {
        parts.push(format!("Max-Age={}", REMEMBER_MAX_AGE_SEC));
        parts.push(format!("Expires={}", format_http_gmt_date(expires_at_ms)));
    }
    if is_secure_request(cfg, headers) {
        parts.push("Secure".to_string());
    }
    parts.join("; ")
}

fn build_clear_cookie(cfg: &AppConfig, headers: &HeaderMap) -> String {
    let mut parts = vec![
        format!("{}=", SESSION_COOKIE_NAME),
        "Path=/".to_string(),
        "HttpOnly".to_string(),
        "SameSite=Lax".to_string(),
        "Max-Age=0".to_string(),
        "Expires=Thu, 01 Jan 1970 00:00:00 GMT".to_string(),
    ];
    if is_secure_request(cfg, headers) {
        parts.push("Secure".to_string());
    }
    parts.join("; ")
}

fn client_ip_str(addr: SocketAddr) -> String {
    addr.ip().to_string()
}

fn is_loopback_request(headers: &HeaderMap, addr: SocketAddr) -> bool {
    if headers.contains_key("x-forwarded-for") {
        return false;
    }
    match addr.ip() {
        std::net::IpAddr::V4(v4) => v4.is_loopback(),
        std::net::IpAddr::V6(v6) => v6.is_loopback() || v6.to_ipv4_mapped().map(|x| x.is_loopback()).unwrap_or(false),
    }
}

async fn read_body_json(body: Body, max_bytes: usize) -> Result<Value, (StatusCode, &'static str)> {
    let bytes = to_bytes(body, max_bytes)
        .await
        .map_err(|_| (StatusCode::PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE"))?;
    if bytes.is_empty() {
        return Ok(Value::Object(Default::default()));
    }
    serde_json::from_slice::<Value>(&bytes).map_err(|_| (StatusCode::BAD_REQUEST, "INVALID_JSON"))
}

fn require_auth(
    state: &AppState,
    headers: &HeaderMap,
    skip_seen_touch: bool,
    force_seen_touch: bool,
) -> Result<AuthContext, Response> {
    match state.authenticate_request(headers, skip_seen_touch, force_seen_touch) {
        None => Err(json_resp(
            StatusCode::UNAUTHORIZED,
            json!({ "ok": false, "error": "Vui lòng đăng nhập để tiếp tục." }),
        )),
        Some(AuthOutcome::Banned { reason }) => Err(json_resp_with_cookie(
            StatusCode::FORBIDDEN,
            json!({ "ok": false, "banned": true, "error": format!("Tài khoản đã bị khóa: {reason}") }),
            build_clear_cookie(&state.cfg, headers),
        )),
        Some(AuthOutcome::Authenticated(ctx)) => Ok(*ctx),
    }
}

fn require_admin(state: &AppState, headers: &HeaderMap) -> Result<AuthContext, Response> {
    let ctx = require_auth(state, headers, false, false)?;
    if ctx.user.role != "admin" {
        return Err(json_resp(
            StatusCode::FORBIDDEN,
            json!({ "ok": false, "error": "Chỉ tài khoản Quản trị viên (Admin) mới có quyền truy cập." }),
        ));
    }
    Ok(ctx)
}

fn format_local_day_from_iso(iso: &str) -> String {
    DateTime::parse_from_rfc3339(iso)
        .ok()
        .map(|dt| dt.with_timezone(&Local).format("%Y-%m-%d").to_string())
        .unwrap_or_default()
}

fn format_local_day_from_ms(ms: i64) -> String {
    if ms <= 0 {
        return String::new();
    }
    DateTime::<Utc>::from_timestamp_millis(ms)
        .map(|dt| dt.with_timezone(&Local).format("%Y-%m-%d").to_string())
        .unwrap_or_default()
}

pub fn build_router(state: AppState) -> Router {
    let state_for_mw = state.clone();
    let api_router = Router::new()
        .route("/health", get(health_handler))
        .route("/api/health", get(health_handler))
        .route("/api/youtube/search", get(yt_search_handler))
        .route("/api/youtube/related", get(yt_related_handler))
        .route("/api/auth/register", post(auth_register_handler))
        .route("/api/auth/login", post(auth_login_handler))
        .route("/api/auth/profile", axum::routing::put(auth_profile_handler).patch(auth_profile_handler))
        .route("/api/auth/ping", post(auth_ping_handler))
        .route("/api/auth/logout", post(auth_logout_handler))
        .route("/api/auth/me", get(auth_me_handler))
        .route("/api/schedule", any(schedule_handler))
        .route("/api/admin/users", get(admin_users_handler))
        .route("/api/admin/users/:id/role", any(admin_role_handler))
        .route("/api/admin/users/:id/ban", any(admin_ban_handler))
        .route("/api/admin/users/:id/ai-key", any(admin_ai_key_handler))
        .route("/api/calls/config", get(calls_config_handler))
        .route("/api/calls/peers", get(calls_peers_handler))
        .route("/api/calls/events", get(calls_events_sse_handler))
        .route("/api/calls/rooms", get(calls_rooms_list_handler).post(calls_rooms_create_handler))
        .route("/api/calls/rooms/join", post(calls_rooms_join_handler))
        .route("/api/calls/rooms/leave", post(calls_rooms_leave_handler))
        .route("/api/calls/rooms/heartbeat", post(calls_rooms_heartbeat_handler))
        .route("/api/calls/rooms/server", post(calls_rooms_server_handler))
        .route("/api/calls/rooms/music", post(calls_rooms_music_handler))
        .route("/api/calls/rooms/invite-respond", post(calls_rooms_invite_respond_handler))
        .route("/api/data", any(local_compat_data_handler))
        .route("/ws/calls", get(ws_calls_handler))
        .fallback(any(fallback_handler))
        .layer(middleware::from_fn_with_state(
            state_for_mw,
            move |State(st): State<AppState>, req: axum::http::Request<Body>, next: middleware::Next| async move {
                let _guard = st.track_guard();
                next.run(req).await
            },
        ));

    api_router.with_state(state)
}

async fn health_handler(State(_st): State<AppState>) -> Response {
    json_resp(
        StatusCode::OK,
        json!({
            "ok": true,
            "service": "thoi-gian-bieu-tanas",
            "version": "3.1.0",
            "storage": "sqlite",
            "rememberDays": 30
        }),
    )
}

#[derive(serde::Deserialize)]
struct YtSearchQuery {
    q: Option<String>,
}

async fn yt_search_handler(
    State(st): State<AppState>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    Query(query): Query<YtSearchQuery>,
) -> Response {
    if !st.yt.check_rate_limit(&client_ip_str(addr)) {
        return json_resp(
            StatusCode::TOO_MANY_REQUESTS,
            json!({ "ok": false, "error": "Tìm kiếm quá nhanh, vui lòng thử lại sau vài giây." }),
        );
    }
    let q: String = query.q.unwrap_or_default().trim().chars().take(120).collect();
    if q.is_empty() {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Thiếu từ khóa tìm kiếm YouTube." }),
        );
    }
    let encoded: String = form_urlencoded::byte_serialize(q.as_bytes()).collect();
    let search_url = format!("https://www.youtube.com/results?search_query={encoded}");
    let items = st.yt.search(&q).await;
    json_resp(
        StatusCode::OK,
        json!({
            "ok": !items.is_empty(),
            "query": q,
            "items": items,
            "searchUrl": search_url
        }),
    )
}

#[derive(serde::Deserialize)]
struct YtRelatedQuery {
    v: Option<String>,
}

async fn yt_related_handler(
    State(st): State<AppState>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    Query(query): Query<YtRelatedQuery>,
) -> Response {
    if !st.yt.check_rate_limit(&client_ip_str(addr)) {
        return json_resp(
            StatusCode::TOO_MANY_REQUESTS,
            json!({ "ok": false, "error": "Thao tác quá nhanh, vui lòng thử lại sau vài giây." }),
        );
    }
    let vid = query.v.unwrap_or_default().trim().to_string();
    if !crate::youtube::is_valid_yt_id(&vid) {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Mã video YouTube không hợp lệ." }),
        );
    }
    let items = st.yt.related(&vid).await;
    json_resp(
        StatusCode::OK,
        json!({
            "ok": !items.is_empty(),
            "videoId": vid,
            "items": items
        }),
    )
}

async fn auth_register_handler(
    State(st): State<AppState>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: Body,
) -> Response {
    if !st.check_auth_rate_limit(&client_ip_str(addr)) {
        return json_resp(
            StatusCode::TOO_MANY_REQUESTS,
            json!({ "ok": false, "error": "Bạn thao tác quá nhanh, vui lòng thử lại sau vài phút." }),
        );
    }
    let val = match read_body_json(body, 64 * 1024).await {
        Ok(v) => v,
        Err((st_code, _)) => {
            return json_resp(
                st_code,
                json!({ "ok": false, "error": "Dữ liệu đăng ký không hợp lệ." }),
            )
        }
    };

    let raw_user = val
        .get("username")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let password = val
        .get("password")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let display_name = truncate_chars(
        val.get("displayName")
            .and_then(|v| v.as_str())
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&raw_user)
            .trim(),
        50,
    );
    let remember_me = val
        .get("rememberMe")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    if !is_valid_username(&raw_user) {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Tên đăng nhập gồm 3–32 ký tự chữ, số hoặc dấu . _ - (không khoảng trắng)." }),
        );
    }
    let pw_len = password.chars().count();
    if !(6..=128).contains(&pw_len) {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Mật khẩu cần tối thiểu 6 ký tự." }),
        );
    }
    if st.db.find_user_by_username(&raw_user).is_some() {
        return json_resp(
            StatusCode::CONFLICT,
            json!({ "ok": false, "error": "Tên đăng nhập này đã có người sử dụng." }),
        );
    }

    let pw_hash = tokio::task::spawn_blocking(move || hash_password(&password))
        .await
        .unwrap_or_default();
    let now_i = now_iso();
    let now_m = now_ms();
    let user_id = format!("u_{}", random_hex(8));
    let final_disp = if display_name.is_empty() {
        raw_user.clone()
    } else {
        display_name
    };
    let Ok(new_user) = st.db.create_user(
        &user_id, &raw_user, &final_disp, &pw_hash, "user", &now_i, &now_i, now_m,
    ) else {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Dữ liệu đăng ký không hợp lệ." }),
        );
    };

    let (token, rem, expires_at) = st.create_user_session(&new_user.id, remember_me);
    let cookie = build_session_cookie(&st.cfg, &headers, &token, rem, expires_at);
    let stats = st.db.get_stats(&new_user.id);
    json_resp_with_cookie(
        StatusCode::CREATED,
        json!({
            "ok": true,
            "user": new_user.to_public(),
            "rememberMe": rem,
            "expiresAt": expires_at,
            "storage": stats
        }),
        cookie,
    )
}

async fn auth_login_handler(
    State(st): State<AppState>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: Body,
) -> Response {
    if !st.check_auth_rate_limit(&client_ip_str(addr)) {
        return json_resp(
            StatusCode::TOO_MANY_REQUESTS,
            json!({ "ok": false, "error": "Thử đăng nhập quá nhiều lần, vui lòng đợi chút." }),
        );
    }
    let val = match read_body_json(body, 64 * 1024).await {
        Ok(v) => v,
        Err((st_code, _)) => {
            return json_resp(
                st_code,
                json!({ "ok": false, "error": "Yêu cầu đăng nhập không hợp lệ." }),
            )
        }
    };

    let raw_user = val
        .get("username")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let password = val
        .get("password")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let remember_me = val
        .get("rememberMe")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    let Some(user) = st.db.find_user_by_username(&raw_user) else {
        return json_resp(
            StatusCode::UNAUTHORIZED,
            json!({ "ok": false, "error": "Sai tên đăng nhập hoặc mật khẩu." }),
        );
    };

    let stored_hash = user.password_hash.clone();
    let pw_ok = tokio::task::spawn_blocking(move || verify_password(&password, &stored_hash))
        .await
        .unwrap_or(false);

    if !pw_ok {
        return json_resp(
            StatusCode::UNAUTHORIZED,
            json!({ "ok": false, "error": "Sai tên đăng nhập hoặc mật khẩu." }),
        );
    }
    if user.is_banned {
        let reason = if user.banned_reason.is_empty() {
            "Liên hệ quản trị viên."
        } else {
            &user.banned_reason
        };
        return json_resp(
            StatusCode::FORBIDDEN,
            json!({
                "ok": false,
                "banned": true,
                "error": format!("Tài khoản đã bị khóa: {reason}")
            }),
        );
    }

    st.db.touch_user_login(&user.id, &now_iso(), now_ms());
    let (token, rem, expires_at) = st.create_user_session(&user.id, remember_me);
    let cookie = build_session_cookie(&st.cfg, &headers, &token, rem, expires_at);
    let stats = st.db.get_stats(&user.id);
    json_resp_with_cookie(
        StatusCode::OK,
        json!({
            "ok": true,
            "user": user.to_public(),
            "rememberMe": rem,
            "expiresAt": expires_at,
            "storage": stats
        }),
        cookie,
    )
}

async fn auth_profile_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    body: Body,
) -> Response {
    let ctx = match require_auth(&st, &headers, false, false) {
        Ok(c) => c,
        Err(resp) => return resp,
    };
    let val = match read_body_json(body, 64 * 1024).await {
        Ok(v) => v,
        Err((st_code, _)) => {
            return json_resp(
                st_code,
                json!({ "ok": false, "error": "Không thể cập nhật hồ sơ." }),
            )
        }
    };

    let next_display = truncate_chars(
        val.get("displayName")
            .and_then(|v| v.as_str())
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&ctx.user.display_name)
            .trim(),
        50,
    );
    if next_display.is_empty() {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Tên hiển thị không được để trống." }),
        );
    }

    let current_password = val
        .get("currentPassword")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let new_password = val
        .get("newPassword")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let mut next_pass_hash = ctx.raw_user.password_hash.clone();
    if !new_password.is_empty() {
        let cur_hash = ctx.raw_user.password_hash.clone();
        let cur_ok = tokio::task::spawn_blocking(move || verify_password(&current_password, &cur_hash))
            .await
            .unwrap_or(false);
        if !cur_ok {
            return json_resp(
                StatusCode::UNAUTHORIZED,
                json!({ "ok": false, "error": "Mật khẩu hiện tại chưa chính xác." }),
            );
        }
        let n_len = new_password.chars().count();
        if !(6..=128).contains(&n_len) {
            return json_resp(
                StatusCode::BAD_REQUEST,
                json!({ "ok": false, "error": "Mật khẩu mới cần tối thiểu 6 ký tự." }),
            );
        }
        next_pass_hash = tokio::task::spawn_blocking(move || hash_password(&new_password))
            .await
            .unwrap_or_default();
    }

    if let Some(updated) = st
        .db
        .update_user_profile(&ctx.user.id, &next_display, &next_pass_hash)
    {
        json_resp(
            StatusCode::OK,
            json!({ "ok": true, "user": updated.to_public() }),
        )
    } else {
        json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Không thể cập nhật hồ sơ." }),
        )
    }
}

async fn auth_ping_handler(State(st): State<AppState>, headers: HeaderMap) -> Response {
    match require_auth(&st, &headers, false, true) {
        Ok(_) => json_resp(StatusCode::OK, json!({ "ok": true, "serverTime": now_ms() })),
        Err(resp) => resp,
    }
}

async fn auth_logout_handler(State(st): State<AppState>, headers: HeaderMap) -> Response {
    let outcome = st.authenticate_request(&headers, true, false);
    if let Some(token) = extract_auth_token(&headers) {
        st.db.delete_session(&hash_token(&token));
    }
    if let Some(AuthOutcome::Authenticated(ctx)) = outcome {
        st.seen_throttle_map.lock().unwrap().remove(&ctx.user.id);
        st.db.update_last_seen(&ctx.user.id, 0);
    }
    json_resp_with_cookie(
        StatusCode::OK,
        json!({ "ok": true }),
        build_clear_cookie(&st.cfg, &headers),
    )
}

async fn auth_me_handler(State(st): State<AppState>, headers: HeaderMap) -> Response {
    match st.authenticate_request(&headers, false, false) {
        None => json_resp(
            StatusCode::OK,
            json!({ "authenticated": false, "user": Value::Null }),
        ),
        Some(AuthOutcome::Banned { reason }) => json_resp_with_cookie(
            StatusCode::OK,
            json!({
                "authenticated": false,
                "banned": true,
                "bannedReason": reason,
                "user": Value::Null
            }),
            build_clear_cookie(&st.cfg, &headers),
        ),
        Some(AuthOutcome::Authenticated(ctx)) => {
            let stats = st.db.get_stats(&ctx.user.id);
            json_resp(
                StatusCode::OK,
                json!({
                    "authenticated": true,
                    "user": ctx.user,
                    "rememberMe": ctx.session.remember_me,
                    "expiresAt": ctx.session.expires_at,
                    "storage": stats
                }),
            )
        }
    }
}

async fn schedule_handler(
    State(st): State<AppState>,
    method: Method,
    headers: HeaderMap,
    body: Body,
) -> Response {
    let ctx = match require_auth(&st, &headers, false, false) {
        Ok(c) => c,
        Err(resp) => return resp,
    };

    let build_owner_ai_prefs = || -> Option<Value> {
        let decrypted = decrypt_vault_text(&st.vault_key, &ctx.raw_user.ai_key_enc);
        if ctx.raw_user.ai_provider.is_empty() && ctx.raw_user.ai_model.is_empty() && decrypted.is_empty() {
            return None;
        }
        Some(json!({
            "aiProvider": if ctx.raw_user.ai_provider.is_empty() { "gemini" } else { &ctx.raw_user.ai_provider },
            "aiModel": ctx.raw_user.ai_model,
            "aiEndpoint": ctx.raw_user.ai_endpoint,
            "aiApiKey": decrypted
        }))
    };

    if method == Method::GET {
        let data = st.db.get_schedule(&ctx.user.id);
        let ai_prefs = build_owner_ai_prefs();
        let stats = st.db.get_stats(&ctx.user.id);
        let Some(mut sched) = data else {
            return json_resp(
                StatusCode::OK,
                json!({
                    "ok": true,
                    "exists": false,
                    "data": Value::Null,
                    "aiPrefs": ai_prefs,
                    "storage": stats
                }),
            );
        };
        let mut merged_prefs = sched.preferences.as_object().cloned().unwrap_or_default();
        if let Some(Value::Object(ref ap)) = ai_prefs {
            for k in ["aiProvider", "aiModel", "aiEndpoint", "aiApiKey"] {
                if let Some(v) = ap.get(k) {
                    if !v.as_str().unwrap_or("").is_empty() {
                        merged_prefs.insert(k.to_string(), v.clone());
                    }
                }
            }
        }
        sched.preferences = Value::Object(merged_prefs);
        return json_resp(
            StatusCode::OK,
            json!({
                "ok": true,
                "exists": true,
                "data": sched,
                "aiPrefs": ai_prefs,
                "storage": stats
            }),
        );
    }

    if method == Method::PUT || method == Method::POST {
        let val = match read_body_json(body, 4 * 1024 * 1024).await {
            Ok(v) => v,
            Err((st_code, _)) => {
                return json_resp(
                    st_code,
                    json!({ "ok": false, "error": "Không thể lưu dữ liệu lên server." }),
                )
            }
        };
        let Some(boards) = val.get("boards").and_then(|v| v.as_array()).cloned() else {
            return json_resp(
                StatusCode::BAD_REQUEST,
                json!({ "ok": false, "error": "Dữ liệu thời gian biểu không hợp lệ." }),
            );
        };
        let Some(tasks) = val.get("tasks").and_then(|v| v.as_array()).cloned() else {
            return json_resp(
                StatusCode::BAD_REQUEST,
                json!({ "ok": false, "error": "Dữ liệu thời gian biểu không hợp lệ." }),
            );
        };

        let mut incoming_prefs = val
            .get("preferences")
            .and_then(|v| v.as_object())
            .cloned()
            .unwrap_or_default();
        let has_explicit_key = incoming_prefs.contains_key("aiApiKey");
        let clean_raw_key = incoming_prefs
            .remove("aiApiKey")
            .and_then(|v| v.as_str().map(|s| s.trim().to_string()))
            .unwrap_or_default();

        if has_explicit_key
            || incoming_prefs.get("aiProvider").and_then(|v| v.as_str()).is_some()
            || incoming_prefs.get("aiModel").and_then(|v| v.as_str()).is_some()
            || incoming_prefs.get("aiEndpoint").and_then(|v| v.as_str()).is_some()
        {
            let next_key_enc = if has_explicit_key {
                if clean_raw_key.is_empty() {
                    String::new()
                } else {
                    encrypt_vault_text(&st.vault_key, &clean_raw_key)
                }
            } else {
                ctx.raw_user.ai_key_enc.clone()
            };
            let next_key_mask = if has_explicit_key {
                if clean_raw_key.is_empty() {
                    String::new()
                } else {
                    mask_api_key(&clean_raw_key)
                }
            } else {
                ctx.raw_user.ai_key_mask.clone()
            };
            let provider = incoming_prefs
                .get("aiProvider")
                .and_then(|v| v.as_str())
                .unwrap_or(&ctx.raw_user.ai_provider);
            let model = incoming_prefs
                .get("aiModel")
                .and_then(|v| v.as_str())
                .unwrap_or(&ctx.raw_user.ai_model);
            let endpoint = incoming_prefs
                .get("aiEndpoint")
                .and_then(|v| v.as_str())
                .unwrap_or(&ctx.raw_user.ai_endpoint);
            let upd_ts = if has_explicit_key || ctx.raw_user.ai_updated_at == 0 {
                now_ms()
            } else {
                ctx.raw_user.ai_updated_at
            };
            let _ = st.db.update_user_ai_config(
                &ctx.user.id,
                provider,
                model,
                endpoint,
                &next_key_enc,
                &next_key_mask,
                upd_ts,
            );
        }

        let payload = ScheduleData {
            boards,
            tasks,
            device_mode: val
                .get("deviceMode")
                .and_then(|v| v.as_str())
                .unwrap_or("desktop")
                .to_string(),
            theme: val
                .get("theme")
                .and_then(|v| v.as_str())
                .unwrap_or("light")
                .to_string(),
            layout: val
                .get("layout")
                .and_then(|v| v.as_str())
                .unwrap_or("columns")
                .to_string(),
            streak: val.get("streak").cloned().filter(|v| !v.is_null()),
            preferences: Value::Object(incoming_prefs),
            history: val.get("history").cloned().filter(|v| v.is_object()),
            updated_at: val.get("updatedAt").and_then(|v| v.as_i64()).unwrap_or_else(now_ms),
        };

        return match st.db.save_schedule(&ctx.user.id, &payload) {
            Ok(updated_at) => json_resp(
                StatusCode::OK,
                json!({
                    "ok": true,
                    "updatedAt": updated_at,
                    "storage": st.db.get_stats(&ctx.user.id)
                }),
            ),
            Err(_) => json_resp(
                StatusCode::BAD_REQUEST,
                json!({ "ok": false, "error": "Không thể lưu dữ liệu lên server." }),
            ),
        };
    }

    json_resp(
        StatusCode::METHOD_NOT_ALLOWED,
        json!({ "ok": false, "error": "Method Not Allowed" }),
    )
}

#[derive(serde::Deserialize)]
struct AdminUsersQuery {
    days: Option<i64>,
}

async fn admin_users_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<AdminUsersQuery>,
) -> Response {
    if let Err(resp) = require_admin(&st, &headers) {
        return resp;
    }

    let req_days = query.days.unwrap_or(14);
    let days = if matches!(req_days, 7 | 14 | 30) {
        req_days
    } else {
        14
    };
    let now = now_ms();
    let raw_users = st.db.list_users_with_stats();

    let mut online_count = 0usize;
    let mut admin_count = 0usize;
    let mut banned_count = 0usize;
    let mut api_key_count = 0usize;

    let mut mapped_users = Vec::with_capacity(raw_users.len());
    for row in &raw_users {
        let u = &row.user;
        let is_online = !u.is_banned && u.last_seen_at > 0 && (now - u.last_seen_at) <= ONLINE_WINDOW_MS;
        let has_key = !u.ai_key_enc.is_empty();
        if is_online {
            online_count += 1;
        }
        if u.role == "admin" {
            admin_count += 1;
        }
        if u.is_banned {
            banned_count += 1;
        }
        if has_key {
            api_key_count += 1;
        }
        mapped_users.push(json!({
            "id": u.id,
            "username": u.username,
            "displayName": if u.display_name.is_empty() { &u.username } else { &u.display_name },
            "role": u.role,
            "isRootAdmin": st.is_root_admin_user(u),
            "isBanned": u.is_banned,
            "bannedReason": u.banned_reason,
            "createdAt": u.created_at,
            "lastLoginAt": u.last_login_at,
            "lastSeenAt": u.last_seen_at,
            "isOnline": is_online,
            "activeSessionCount": row.active_session_count,
            "boardCount": row.board_count,
            "taskCount": row.task_count,
            "scheduleUpdatedAt": row.schedule_updated_at,
            "aiKey": {
                "hasKey": has_key,
                "provider": u.ai_provider,
                "model": u.ai_model,
                "endpoint": u.ai_endpoint,
                "masked": u.ai_key_mask,
                "updatedAt": u.ai_updated_at
            }
        }));
    }

    let today_local = Local::now().date_naive();
    let mut day_buckets: Vec<(String, String, usize, usize, usize)> = Vec::with_capacity(days as usize);
    let mut index_by_key: HashMap<String, usize> = HashMap::new();
    for offset in (0..days).rev() {
        let d = today_local - ChronoDuration::days(offset);
        let key = d.format("%Y-%m-%d").to_string();
        let label = format!("{:02}/{:02}", d.day(), d.month());
        index_by_key.insert(key.clone(), day_buckets.len());
        day_buckets.push((key, label, 0, 0, 0));
    }

    let first_day_key = day_buckets[0].0.clone();
    let mut prior_signups = 0usize;

    for row in &raw_users {
        let u = &row.user;
        let created_day = format_local_day_from_iso(&u.created_at);
        if !created_day.is_empty() && created_day < first_day_key {
            prior_signups += 1;
        } else if let Some(&idx) = index_by_key.get(&created_day) {
            day_buckets[idx].2 += 1;
        }

        let active_day = if u.last_seen_at > 0 {
            format_local_day_from_ms(u.last_seen_at)
        } else {
            format_local_day_from_iso(&u.last_login_at)
        };
        if let Some(&idx) = index_by_key.get(&active_day) {
            day_buckets[idx].3 += 1;
        }
    }

    let mut running_total = prior_signups;
    let series: Vec<Value> = day_buckets
        .into_iter()
        .map(|(date, label, signups, active, _)| {
            running_total += signups;
            json!({
                "date": date,
                "label": label,
                "signups": signups,
                "active": active,
                "cumulative": running_total
            })
        })
        .collect();

    json_resp(
        StatusCode::OK,
        json!({
            "ok": true,
            "serverTime": now,
            "onlineWindowSec": (ONLINE_WINDOW_MS as f64 / 1000.0).round() as i64,
            "summary": {
                "totalUsers": mapped_users.len(),
                "onlineCount": online_count,
                "adminCount": admin_count,
                "bannedCount": banned_count,
                "apiKeyCount": api_key_count
            },
            "chart": {
                "days": days,
                "series": series
            },
            "users": mapped_users
        }),
    )
}

async fn admin_role_handler(
    State(st): State<AppState>,
    method: Method,
    headers: HeaderMap,
    AxumPath(target_id): AxumPath<String>,
    body: Body,
) -> Response {
    if !matches!(method, Method::PATCH | Method::PUT | Method::POST) {
        return json_resp(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "API Not Found" }),
        );
    }
    let ctx = match require_admin(&st, &headers) {
        Ok(c) => c,
        Err(resp) => return resp,
    };
    let Some(target) = st.db.find_user_by_id(&target_id) else {
        return json_resp(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "Không tìm thấy người dùng." }),
        );
    };
    let val = match read_body_json(body, 32 * 1024).await {
        Ok(v) => v,
        Err((st_code, _)) => {
            return json_resp(
                st_code,
                json!({ "ok": false, "error": "Không thể cập nhật quyền." }),
            )
        }
    };
    let next_role = match val.get("role").and_then(|v| v.as_str()) {
        Some("admin") => "admin",
        Some("user") => "user",
        _ => {
            return json_resp(
                StatusCode::BAD_REQUEST,
                json!({ "ok": false, "error": "Vai trò không hợp lệ (chỉ nhận admin hoặc user)." }),
            )
        }
    };
    if target.id == ctx.user.id && next_role != "admin" {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Không thể tự hạ quyền Admin của chính bạn." }),
        );
    }
    if st.is_root_admin_user(&target) && next_role != "admin" {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": format!("Không thể hạ quyền tài khoản Admin gốc {}.", target.username) }),
        );
    }

    match st.db.update_user_role(&target.id, next_role) {
        Some(updated) => json_resp(StatusCode::OK, json!({ "ok": true, "user": updated.to_public() })),
        None => json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Không thể cập nhật quyền." }),
        ),
    }
}

async fn admin_ban_handler(
    State(st): State<AppState>,
    method: Method,
    headers: HeaderMap,
    AxumPath(target_id): AxumPath<String>,
    body: Body,
) -> Response {
    if !matches!(method, Method::PATCH | Method::PUT | Method::POST) {
        return json_resp(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "API Not Found" }),
        );
    }
    let ctx = match require_admin(&st, &headers) {
        Ok(c) => c,
        Err(resp) => return resp,
    };
    let Some(target) = st.db.find_user_by_id(&target_id) else {
        return json_resp(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "Không tìm thấy người dùng." }),
        );
    };
    let val = match read_body_json(body, 32 * 1024).await {
        Ok(v) => v,
        Err((st_code, _)) => {
            return json_resp(
                st_code,
                json!({ "ok": false, "error": "Không thể cập nhật trạng thái khóa." }),
            )
        }
    };
    let should_ban = val.get("banned").and_then(|v| v.as_bool()).unwrap_or(false);
    if should_ban && target.id == ctx.user.id {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Không thể tự khóa tài khoản của chính bạn." }),
        );
    }
    if should_ban && st.is_root_admin_user(&target) {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": format!("Không thể khóa tài khoản Admin gốc {}.", target.username) }),
        );
    }
    let reason = if should_ban {
        let r = val.get("reason").and_then(|v| v.as_str()).unwrap_or("").trim();
        if r.is_empty() {
            "Vi phạm quy định hoặc bị Admin tạm khóa.".to_string()
        } else {
            r.to_string()
        }
    } else {
        String::new()
    };

    match st.db.set_user_banned(&target.id, should_ban, &reason) {
        Some(updated) => json_resp(StatusCode::OK, json!({ "ok": true, "user": updated.to_public() })),
        None => json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Không thể cập nhật trạng thái khóa." }),
        ),
    }
}

async fn admin_ai_key_handler(
    State(st): State<AppState>,
    method: Method,
    headers: HeaderMap,
    AxumPath(target_id): AxumPath<String>,
    body: Body,
) -> Response {
    if let Err(resp) = require_admin(&st, &headers) {
        return resp;
    }
    let Some(target) = st.db.find_user_by_id(&target_id) else {
        return json_resp(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "Không tìm thấy người dùng." }),
        );
    };

    if method == Method::GET {
        let decrypted = decrypt_vault_text(&st.vault_key, &target.ai_key_enc);
        return json_resp(
            StatusCode::OK,
            json!({
                "ok": true,
                "userId": target.id,
                "username": target.username,
                "displayName": if target.display_name.is_empty() { &target.username } else { &target.display_name },
                "provider": target.ai_provider,
                "model": target.ai_model,
                "endpoint": target.ai_endpoint,
                "masked": target.ai_key_mask,
                "apiKey": decrypted,
                "updatedAt": target.ai_updated_at
            }),
        );
    }

    if method == Method::PUT || method == Method::POST {
        let val = match read_body_json(body, 64 * 1024).await {
            Ok(v) => v,
            Err((st_code, _)) => {
                return json_resp(
                    st_code,
                    json!({ "ok": false, "error": "Không thể lưu API Key." }),
                )
            }
        };
        let provider = truncate_chars(
            val.get("provider")
                .and_then(|v| v.as_str())
                .filter(|s| !s.trim().is_empty())
                .unwrap_or(if target.ai_provider.is_empty() { "gemini" } else { &target.ai_provider })
                .trim(),
            32,
        );
        let model = truncate_chars(
            val.get("model")
                .and_then(|v| v.as_str())
                .unwrap_or(&target.ai_model)
                .trim(),
            100,
        );
        let endpoint = truncate_chars(
            val.get("endpoint")
                .and_then(|v| v.as_str())
                .unwrap_or(&target.ai_endpoint)
                .trim(),
            300,
        );
        let raw_key = val
            .get("apiKey")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        if raw_key.is_empty() {
            return json_resp(
                StatusCode::BAD_REQUEST,
                json!({ "ok": false, "error": "Vui lòng nhập API Key hợp lệ (hoặc dùng nút Xóa Key)." }),
            );
        }

        if let Some(updated) = st.db.update_user_ai_config(
            &target.id,
            &provider,
            &model,
            &endpoint,
            &encrypt_vault_text(&st.vault_key, &raw_key),
            &mask_api_key(&raw_key),
            now_ms(),
        ) {
            return json_resp(
                StatusCode::OK,
                json!({
                    "ok": true,
                    "aiKey": {
                        "hasKey": !updated.ai_key_enc.is_empty(),
                        "provider": updated.ai_provider,
                        "model": updated.ai_model,
                        "endpoint": updated.ai_endpoint,
                        "masked": updated.ai_key_mask,
                        "updatedAt": updated.ai_updated_at
                    }
                }),
            );
        }
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Không thể lưu API Key." }),
        );
    }

    if method == Method::DELETE {
        let _ = st.db.update_user_ai_config(
            &target.id,
            &target.ai_provider,
            &target.ai_model,
            &target.ai_endpoint,
            "",
            "",
            now_ms(),
        );
        return json_resp(StatusCode::OK, json!({ "ok": true }));
    }

    json_resp(
        StatusCode::METHOD_NOT_ALLOWED,
        json!({ "ok": false, "error": "Method Not Allowed" }),
    )
}

async fn calls_config_handler(State(st): State<AppState>) -> Response {
    let mut obj = match st.calls.config_payload() {
        Value::Object(m) => m,
        _ => Map::new(),
    };
    obj.insert("ok".to_string(), json!(true));
    obj.insert("serverTime".to_string(), json!(now_ms()));
    json_resp(StatusCode::OK, Value::Object(obj))
}

async fn calls_peers_handler(State(st): State<AppState>, headers: HeaderMap) -> Response {
    let ctx = match require_auth(&st, &headers, true, false) {
        Ok(c) => c,
        Err(resp) => return resp,
    };
    let now = now_ms();
    let mut peers: Vec<(bool, i64, Value)> = st
        .db
        .list_users_with_stats()
        .into_iter()
        .map(|row| row.user)
        .filter(|u| !u.is_banned && u.id != ctx.user.id)
        .map(|u| {
            let online = u.last_seen_at > 0 && (now - u.last_seen_at) <= ONLINE_WINDOW_MS;
            let disp = if u.display_name.is_empty() {
                u.username.clone()
            } else {
                u.display_name.clone()
            };
            let v = json!({
                "id": u.id,
                "username": u.username,
                "displayName": disp,
                "online": online,
                "lastSeenAt": u.last_seen_at
            });
            (online, u.last_seen_at, v)
        })
        .collect();
    peers.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| b.1.cmp(&a.1)));
    let peer_vals: Vec<Value> = peers.into_iter().map(|x| x.2).collect();
    json_resp(
        StatusCode::OK,
        json!({ "ok": true, "peers": peer_vals, "serverTime": now }),
    )
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct CallEventsQuery {
    room: Option<String>,
    peer_id: Option<String>,
}

struct SseSubDropGuard {
    calls: CallHub,
    sub_id: u64,
    _activity: ActivityGuard,
}

impl Drop for SseSubDropGuard {
    fn drop(&mut self) {
        self.calls.unregister_subscriber(self.sub_id);
    }
}

async fn calls_events_sse_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<CallEventsQuery>,
) -> Response {
    let auth_user_id = match st.authenticate_request(&headers, true, false) {
        Some(AuthOutcome::Authenticated(ctx)) => ctx.user.id,
        _ => String::new(),
    };
    let room_code = match query.room.as_deref() {
        Some(r) if !r.is_empty() => CallHub::sanitize_room_slug(r, ""),
        _ => String::new(),
    };
    let _peer_id = truncate_chars(&query.peer_id.unwrap_or_default(), 64);

    let activity_guard = st.track_guard();
    let (sub_id, rx) = st.calls.register_subscriber(room_code, auth_user_id);
    let drop_guard = Arc::new(SseSubDropGuard {
        calls: st.calls.clone(),
        sub_id,
        _activity: activity_guard,
    });

    let init_evt = Ok::<SseEvent, Infallible>(
        SseEvent::default()
            .event("connected")
            .data(json!({ "ok": true, "serverTime": now_ms() }).to_string()),
    );

    let stream = futures_util::stream::once(futures_util::future::ready(init_evt)).chain(
        tokio_stream::wrappers::UnboundedReceiverStream::new(rx).map(move |msg: Arc<CallOutMsg>| {
            let _keep_alive_guard = drop_guard.clone();
            Ok::<SseEvent, Infallible>(
                SseEvent::default()
                    .event(msg.event_name.clone())
                    .data(msg.data_json.clone()),
            )
        }),
    );

    let sse = Sse::new(stream).keep_alive(
        KeepAlive::new()
            .interval(Duration::from_secs(20))
            .text("keepalive"),
    );

    let mut resp = sse.into_response();
    resp.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-cache, no-transform"),
    );
    resp.headers_mut()
        .insert("X-Accel-Buffering", HeaderValue::from_static("no"));
    resp
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct CallRoomsListQuery {
    event_key: Option<String>,
    room_code: Option<String>,
}

async fn calls_rooms_list_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<CallRoomsListQuery>,
) -> Response {
    let viewer_id = match st.authenticate_request(&headers, true, false) {
        Some(AuthOutcome::Authenticated(ctx)) => ctx.user.id,
        _ => String::new(),
    };
    let event_key_param = truncate_chars(query.event_key.as_deref().unwrap_or("").trim(), 120);
    let room_code_param = truncate_chars(query.room_code.as_deref().unwrap_or("").trim(), 64);

    let now = now_ms();
    let all_rooms = st.calls.prune_call_rooms(now);

    let public_rooms: Vec<_> = all_rooms
        .iter()
        .filter(|r| r.visibility == "public" && r.room_type == "group" && !r.participants.is_empty())
        .map(|r| CallHub::serialize_room(r, &viewer_id))
        .collect();

    let invites: Vec<_> = if viewer_id.is_empty() {
        Vec::new()
    } else {
        all_rooms
            .iter()
            .filter(|r| r.target_user_id == viewer_id && !r.participants.is_empty())
            .map(|r| CallHub::serialize_room(r, &viewer_id))
            .collect()
    };

    let my_rooms: Vec<_> = if viewer_id.is_empty() {
        Vec::new()
    } else {
        all_rooms
            .iter()
            .filter(|r| {
                (r.host_id == viewer_id || r.participants.iter().any(|p| p.user_id == viewer_id))
                    && !r.participants.is_empty()
            })
            .map(|r| CallHub::serialize_room(r, &viewer_id))
            .collect()
    };

    let matched_room = if !room_code_param.is_empty() {
        all_rooms
            .iter()
            .find(|r| r.room_code == room_code_param)
            .map(|r| CallHub::serialize_room(r, &viewer_id))
    } else if !event_key_param.is_empty() {
        all_rooms
            .iter()
            .find(|r| r.event_key == event_key_param)
            .map(|r| CallHub::serialize_room(r, &viewer_id))
    } else {
        None
    };

    json_resp(
        StatusCode::OK,
        json!({
            "ok": true,
            "config": st.calls.config_payload(),
            "serverTime": now,
            "rooms": public_rooms,
            "invites": invites,
            "myRooms": my_rooms,
            "matchedRoom": matched_room
        }),
    )
}

async fn calls_rooms_create_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    body: Body,
) -> Response {
    let val = match read_body_json(body, 64 * 1024).await {
        Ok(v) => v,
        Err((st_code, _)) => {
            return json_resp(
                st_code,
                json!({ "ok": false, "error": "Không tạo được phòng gọi." }),
            )
        }
    };
    let user_opt = match st.authenticate_request(&headers, true, false) {
        Some(AuthOutcome::Authenticated(ctx)) => Some(ctx.raw_user),
        _ => None,
    };
    let viewer_id = user_opt.as_ref().map(|u| u.id.clone()).unwrap_or_default();
    let now = now_ms();
    st.calls.prune_call_rooms(now);

    let peer_id = truncate_chars(
        val.get("peerId")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or(&format!("p_{}", random_hex(4))),
        64,
    );
    let fallback_name = user_opt
        .as_ref()
        .map(|u| {
            if u.display_name.is_empty() {
                u.username.as_str()
            } else {
                u.display_name.as_str()
            }
        })
        .unwrap_or("Khách");
    let display_name_raw = truncate_chars(
        val.get("displayName")
            .and_then(|v| v.as_str())
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(fallback_name)
            .trim(),
        60,
    );
    let display_name = if display_name_raw.is_empty() {
        "Khách".to_string()
    } else {
        display_name_raw
    };

    let room_type = if val.get("roomType").and_then(|v| v.as_str()) == Some("private") {
        "private".to_string()
    } else {
        "group".to_string()
    };
    let visibility = if room_type == "private" {
        "unlisted".to_string()
    } else if val.get("visibility").and_then(|v| v.as_str()) == Some("unlisted") {
        "unlisted".to_string()
    } else {
        "public".to_string()
    };
    let event_key = truncate_chars(
        val.get("eventKey").and_then(|v| v.as_str()).unwrap_or("").trim(),
        120,
    );
    let event_title = truncate_chars(
        val.get("eventTitle").and_then(|v| v.as_str()).unwrap_or("").trim(),
        160,
    );
    let server_mode = if val.get("serverMode").and_then(|v| v.as_str()) == Some("fallback") {
        "fallback".to_string()
    } else {
        "self".to_string()
    };
    let target_user_id = truncate_chars(
        val.get("targetUserId").and_then(|v| v.as_str()).unwrap_or("").trim(),
        80,
    );
    let mut target_user_name = truncate_chars(
        val.get("targetUserName").and_then(|v| v.as_str()).unwrap_or("").trim(),
        60,
    );
    if !target_user_id.is_empty() && target_user_name.is_empty() {
        if let Some(rec) = st.db.find_user_by_id(&target_user_id) {
            target_user_name = if rec.display_name.is_empty() {
                rec.username
            } else {
                rec.display_name
            };
        }
    }

    let existing_by_event = if !event_key.is_empty() {
        st.db
            .get_call_room_by_event_key(&event_key)
            .and_then(|r| st.calls.get_latest_call_room(&r.room_code).or(Some(r)))
    } else {
        None
    };

    let room = if let Some(mut r) = existing_by_event {
        if r.participants.is_empty() {
            r.host_peer_id = peer_id.clone();
            if !viewer_id.is_empty() {
                r.host_id = viewer_id.clone();
            }
            r.host_name = display_name.clone();
            if let Some(sm) = val.get("serverMode").and_then(|v| v.as_str()) {
                if sm == "self" || sm == "fallback" {
                    r.server_mode = sm.to_string();
                }
            }
        }
        if !r.participants.iter().any(|p| p.peer_id == peer_id) {
            let is_h = r.participants.is_empty() || r.host_peer_id == peer_id;
            r.participants.push(CallParticipant {
                peer_id: peer_id.clone(),
                user_id: viewer_id.clone(),
                display_name: display_name.clone(),
                is_host: is_h,
                joined_at: now,
                last_seen_at: now,
            });
        }
        if !event_title.is_empty() {
            r.event_title = event_title;
        }
        if let Some(ttl) = val.get("title").and_then(|v| v.as_str()) {
            let t = ttl.trim();
            if !t.is_empty() {
                r.title = truncate_chars(t, 120);
            }
        }
        r.updated_at = now;
        match st.calls.set_hot_room_sync(r) {
            Some(saved) => saved,
            None => {
                return json_resp(
                    StatusCode::BAD_REQUEST,
                    json!({ "ok": false, "error": "Không tạo được phòng gọi." }),
                )
            }
        }
    } else {
        let raw_code = match val.get("roomCode").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
            Some(rc) => CallHub::sanitize_room_slug(rc, "room"),
            None => format!("call_{}", random_hex(4)),
        };
        let miro_slug = if !event_key.is_empty() {
            format!(
                "tanas-{}-{}",
                CallHub::sanitize_room_slug(&event_key, "evt"),
                sha1_short_hex(&event_key, 6)
            )
        } else {
            format!("tanas-{}", CallHub::sanitize_room_slug(&raw_code, "rm"))
        };
        let default_title = if room_type == "private" {
            if !target_user_name.is_empty() {
                format!("Call riêng với {target_user_name}")
            } else {
                "Cuộc gọi riêng P2P".to_string()
            }
        } else if !event_title.is_empty() {
            event_title.clone()
        } else {
            "Phòng học nhóm Tanas".to_string()
        };
        let title = truncate_chars(
            val.get("title")
                .and_then(|v| v.as_str())
                .filter(|s| !s.trim().is_empty())
                .unwrap_or(&default_title)
                .trim(),
            120,
        );

        let new_room = CallRoom {
            room_code: raw_code,
            mirotalk_room: miro_slug,
            title,
            room_type,
            visibility,
            host_id: viewer_id.clone(),
            host_name: display_name.clone(),
            host_peer_id: peer_id.clone(),
            target_user_id: target_user_id.clone(),
            target_user_name,
            event_key,
            event_title,
            server_mode,
            music_state: CallMusicState {
                source: "youtube".to_string(),
                track_id: String::new(),
                track_url: String::new(),
                title: String::new(),
                is_playing: false,
                position_sec: 0.0,
                updated_at_ms: now,
                updated_by: display_name.clone(),
                host_only_control: val.get("hostOnlyControl").and_then(|v| v.as_bool()).unwrap_or(false),
                seq: 1,
            },
            participants: vec![CallParticipant {
                peer_id,
                user_id: viewer_id.clone(),
                display_name: display_name.clone(),
                is_host: true,
                joined_at: now,
                last_seen_at: now,
            }],
            created_at: now,
            updated_at: now,
        };
        match st.calls.set_hot_room_sync(new_room) {
            Some(saved) => saved,
            None => {
                return json_resp(
                    StatusCode::BAD_REQUEST,
                    json!({ "ok": false, "error": "Không tạo được phòng gọi." }),
                )
            }
        }
    };

    let serialized = CallHub::serialize_room(&room, &viewer_id);
    st.calls.broadcast_event(
        "lobby_update",
        json!({ "room": serialized, "serverTime": now }),
        None,
        None,
    );
    if !target_user_id.is_empty() {
        st.calls.broadcast_event(
            "incoming_call",
            json!({
                "room": serialized,
                "fromName": display_name,
                "fromUserId": viewer_id,
                "serverTime": now
            }),
            None,
            Some(&target_user_id),
        );
    }
    json_resp(
        StatusCode::OK,
        json!({
            "ok": true,
            "config": st.calls.config_payload(),
            "serverTime": now,
            "room": serialized
        }),
    )
}

async fn calls_rooms_join_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    body: Body,
) -> Response {
    let val = match read_body_json(body, 32 * 1024).await {
        Ok(v) => v,
        Err((st_code, _)) => {
            return json_resp(
                st_code,
                json!({ "ok": false, "error": "Không tham gia được phòng gọi." }),
            )
        }
    };
    let user_opt = match st.authenticate_request(&headers, true, false) {
        Some(AuthOutcome::Authenticated(ctx)) => Some(ctx.raw_user),
        _ => None,
    };
    let viewer_id = user_opt.as_ref().map(|u| u.id.clone()).unwrap_or_default();
    let now = now_ms();
    st.calls.prune_call_rooms(now);

    let room_code = val.get("roomCode").and_then(|v| v.as_str()).unwrap_or("").trim();
    let mut room_opt = if !room_code.is_empty() {
        st.calls.get_latest_call_room(room_code)
    } else {
        None
    };
    if room_opt.is_none() {
        if let Some(ek) = val.get("eventKey").and_then(|v| v.as_str()) {
            let ek_t = ek.trim();
            if !ek_t.is_empty() {
                room_opt = st
                    .db
                    .get_call_room_by_event_key(ek_t)
                    .and_then(|r| st.calls.get_latest_call_room(&r.room_code).or(Some(r)));
            }
        }
    }
    let Some(mut room) = room_opt else {
        return json_resp(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "Không tìm thấy phòng gọi hoặc phòng đã kết thúc." }),
        );
    };

    let peer_id = truncate_chars(
        val.get("peerId")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or(&format!("p_{}", random_hex(4))),
        64,
    );
    let fallback_name = user_opt
        .as_ref()
        .map(|u| {
            if u.display_name.is_empty() {
                u.username.as_str()
            } else {
                u.display_name.as_str()
            }
        })
        .unwrap_or("Khách");
    let disp_raw = truncate_chars(
        val.get("displayName")
            .and_then(|v| v.as_str())
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(fallback_name)
            .trim(),
        60,
    );
    let display_name = if disp_raw.is_empty() {
        "Khách".to_string()
    } else {
        disp_raw
    };

    if room.participants.is_empty() {
        room.host_peer_id = peer_id.clone();
        if !viewer_id.is_empty() {
            room.host_id = viewer_id.clone();
        }
        room.host_name = display_name.clone();
    }
    if let Some(p) = room.participants.iter_mut().find(|p| p.peer_id == peer_id) {
        p.display_name = display_name;
        p.last_seen_at = now;
    } else {
        room.participants.push(CallParticipant {
            peer_id: peer_id.clone(),
            user_id: viewer_id.clone(),
            display_name,
            is_host: room.host_peer_id == peer_id,
            joined_at: now,
            last_seen_at: now,
        });
    }
    room.updated_at = now;

    let Some(saved) = st.calls.set_hot_room_sync(room) else {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Không tham gia được phòng gọi." }),
        );
    };
    let serialized = CallHub::serialize_room(&saved, &viewer_id);
    st.calls.broadcast_event(
        "room_update",
        json!({ "room": serialized, "serverTime": now }),
        Some(&saved.room_code),
        None,
    );
    st.calls.broadcast_event(
        "lobby_update",
        json!({ "room": serialized, "serverTime": now }),
        None,
        None,
    );
    json_resp(
        StatusCode::OK,
        json!({
            "ok": true,
            "config": st.calls.config_payload(),
            "serverTime": now,
            "room": serialized
        }),
    )
}

async fn calls_rooms_leave_handler(State(st): State<AppState>, body: Body) -> Response {
    let Ok(val) = read_body_json(body, 16 * 1024).await else {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Invalid request" }),
        );
    };
    let room_code = val.get("roomCode").and_then(|v| v.as_str()).unwrap_or("").trim();
    let peer_id = val.get("peerId").and_then(|v| v.as_str()).unwrap_or("").trim();
    let Some(mut room) = st.calls.get_latest_call_room(room_code) else {
        return json_resp(StatusCode::OK, json!({ "ok": true }));
    };
    let now = now_ms();
    room.participants.retain(|p| p.peer_id != peer_id);
    if room.participants.is_empty() && room.event_key.is_empty() {
        let code = room.room_code.clone();
        st.calls.delete_hot_room(&code);
        st.calls
            .broadcast_event("room_closed", json!({ "roomCode": code }), Some(&code), None);
        st.calls.broadcast_event(
            "lobby_update",
            json!({ "deletedRoomCode": code, "serverTime": now }),
            None,
            None,
        );
        return json_resp(StatusCode::OK, json!({ "ok": true, "deleted": true }));
    }
    if !room.participants.is_empty() && room.host_peer_id == peer_id {
        room.participants[0].is_host = true;
        room.host_peer_id = room.participants[0].peer_id.clone();
    }
    room.updated_at = now;
    let saved = st.calls.set_hot_room_sync(room.clone()).unwrap_or(room);
    let serialized = CallHub::serialize_room(&saved, "");
    st.calls.broadcast_event(
        "room_update",
        json!({ "room": serialized, "serverTime": now }),
        Some(&saved.room_code),
        None,
    );
    st.calls.broadcast_event(
        "lobby_update",
        json!({ "room": serialized, "serverTime": now }),
        None,
        None,
    );
    json_resp(StatusCode::OK, json!({ "ok": true, "room": serialized }))
}

async fn calls_rooms_heartbeat_handler(State(st): State<AppState>, body: Body) -> Response {
    let Ok(val) = read_body_json(body, 16 * 1024).await else {
        return json_resp(StatusCode::BAD_REQUEST, json!({ "ok": false }));
    };
    let room_code = val.get("roomCode").and_then(|v| v.as_str()).unwrap_or("").trim();
    let peer_id = val.get("peerId").and_then(|v| v.as_str()).unwrap_or("").trim();
    let now = now_ms();
    if let Some(mut room) = st.calls.get_latest_call_room(room_code) {
        if !peer_id.is_empty() {
            if let Some(p) = room.participants.iter_mut().find(|item| item.peer_id == peer_id) {
                p.last_seen_at = now;
                room.updated_at = now;
                let code = room.room_code.clone();
                st.calls.set_hot_room_mem(room);
                st.calls.schedule_hot_room_flush(&code, 1000);
            }
        }
    }
    json_resp(StatusCode::OK, json!({ "ok": true, "serverTime": now }))
}

async fn calls_rooms_server_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    body: Body,
) -> Response {
    let Ok(val) = read_body_json(body, 16 * 1024).await else {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Không thể đổi server phòng gọi." }),
        );
    };
    let user_opt = match st.authenticate_request(&headers, true, false) {
        Some(AuthOutcome::Authenticated(ctx)) => Some(ctx.raw_user),
        _ => None,
    };
    let room_code = val.get("roomCode").and_then(|v| v.as_str()).unwrap_or("").trim();
    let server_mode = match val.get("serverMode").and_then(|v| v.as_str()) {
        Some("fallback") => "fallback",
        Some("self") => "self",
        _ => {
            return json_resp(
                StatusCode::BAD_REQUEST,
                json!({ "ok": false, "error": "Thiếu roomCode hoặc serverMode hợp lệ." }),
            )
        }
    };
    if room_code.is_empty() {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Thiếu roomCode hoặc serverMode hợp lệ." }),
        );
    }
    let Some(mut room) = st.calls.get_latest_call_room(room_code) else {
        return json_resp(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "Không tìm thấy phòng gọi." }),
        );
    };
    let now = now_ms();
    room.server_mode = server_mode.to_string();
    room.updated_at = now;
    let saved = st.calls.set_hot_room_sync(room.clone()).unwrap_or(room);
    let viewer_id = user_opt.as_ref().map(|u| u.id.as_str()).unwrap_or("");
    let serialized = CallHub::serialize_room(&saved, viewer_id);
    let changed_by = truncate_chars(
        val.get("displayName")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .or_else(|| {
                user_opt.as_ref().map(|u| {
                    if u.display_name.is_empty() {
                        u.username.as_str()
                    } else {
                        u.display_name.as_str()
                    }
                })
            })
            .unwrap_or("Thành viên"),
        60,
    );

    st.calls.broadcast_event(
        "server_switch",
        json!({
            "roomCode": saved.room_code,
            "serverMode": saved.server_mode,
            "mirotalkRoom": saved.mirotalk_room,
            "changedBy": changed_by,
            "room": serialized,
            "serverTime": now
        }),
        Some(&saved.room_code),
        None,
    );
    st.calls.broadcast_event(
        "lobby_update",
        json!({ "room": serialized, "serverTime": now }),
        None,
        None,
    );
    json_resp(
        StatusCode::OK,
        json!({ "ok": true, "serverTime": now, "room": serialized }),
    )
}

async fn calls_rooms_music_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    body: Body,
) -> Response {
    let Ok(val) = read_body_json(body, 32 * 1024).await else {
        return json_resp(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Không đồng bộ được trạng thái nhạc." }),
        );
    };
    let user_opt = match st.authenticate_request(&headers, true, false) {
        Some(AuthOutcome::Authenticated(ctx)) => Some(ctx.raw_user),
        _ => None,
    };
    let room_code = val.get("roomCode").and_then(|v| v.as_str()).unwrap_or("").trim();
    let peer_id = val.get("peerId").and_then(|v| v.as_str()).unwrap_or("").trim();
    match st
        .calls
        .apply_room_music_command(room_code, peer_id, user_opt.as_ref(), &val)
    {
        Ok((server_time, room)) => json_resp(
            StatusCode::OK,
            json!({ "ok": true, "serverTime": server_time, "room": room }),
        ),
        Err((status, error)) => json_resp(
            StatusCode::from_u16(status).unwrap_or(StatusCode::BAD_REQUEST),
            json!({ "ok": false, "error": error }),
        ),
    }
}

async fn calls_rooms_invite_respond_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    body: Body,
) -> Response {
    let Ok(val) = read_body_json(body, 16 * 1024).await else {
        return json_resp(StatusCode::BAD_REQUEST, json!({ "ok": false }));
    };
    let user_opt = match st.authenticate_request(&headers, true, false) {
        Some(AuthOutcome::Authenticated(ctx)) => Some(ctx.raw_user),
        _ => None,
    };
    let room_code = val.get("roomCode").and_then(|v| v.as_str()).unwrap_or("").trim();
    let response = if val.get("response").and_then(|v| v.as_str()) == Some("decline") {
        "decline"
    } else {
        "accept"
    };
    if !room_code.is_empty() {
        if let Some(room) = st.db.get_call_room(room_code) {
            let user_name = truncate_chars(
                val.get("displayName")
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .or_else(|| {
                        user_opt.as_ref().map(|u| {
                            if u.display_name.is_empty() {
                                u.username.as_str()
                            } else {
                                u.display_name.as_str()
                            }
                        })
                    })
                    .unwrap_or("Bạn bè"),
                60,
            );
            let target_host = room.host_id;
            // Mirror server.js filter cleanly without duplicate delivery to dual-matching subscribers
            st.calls.broadcast_event_matching(
                "call_response",
                json!({ "roomCode": room_code, "response": response, "userName": user_name }),
                |meta| {
                    meta.room_code == room_code
                        || (!target_host.is_empty() && meta.user_id == target_host)
                },
            );
        }
    }
    json_resp(StatusCode::OK, json!({ "ok": true }))
}

async fn ws_calls_handler(
    State(st): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<CallEventsQuery>,
    ws: WebSocketUpgrade,
) -> Response {
    let caller_opt = match st.authenticate_request(&headers, true, false) {
        Some(AuthOutcome::Authenticated(ctx)) => Some(ctx.raw_user),
        _ => None,
    };
    let viewer_id = caller_opt.as_ref().map(|u| u.id.clone()).unwrap_or_default();
    let room_code = match query.room.as_deref() {
        Some(r) if !r.is_empty() => CallHub::sanitize_room_slug(r, ""),
        _ => String::new(),
    };
    let peer_id = truncate_chars(&query.peer_id.unwrap_or_default(), 64);

    ws.on_upgrade(move |socket| handle_ws_connection(socket, st, room_code, peer_id, viewer_id, caller_opt))
}

async fn handle_ws_connection(
    socket: WebSocket,
    st: AppState,
    room_code: String,
    peer_id: String,
    viewer_id: String,
    caller_opt: Option<UserRecord>,
) {
    let _activity_guard = st.track_guard();
    let (mut ws_tx, mut ws_rx) = socket.split();
    let (sub_id, mut sub_rx) = st.calls.register_subscriber(room_code.clone(), viewer_id.clone());

    let init_room = if !room_code.is_empty() {
        st.calls
            .get_latest_call_room(&room_code)
            .map(|r| CallHub::serialize_room(&r, &viewer_id))
    } else {
        None
    };
    let init_text = json!({
        "type": "connected",
        "serverTime": now_ms(),
        "room": init_room
    })
    .to_string();

    if ws_tx.send(WsMessage::Text(init_text)).await.is_err() {
        st.calls.unregister_subscriber(sub_id);
        return;
    }

    loop {
        tokio::select! {
            Some(out_msg) = sub_rx.recv() => {
                if ws_tx.send(WsMessage::Text(out_msg.ws_json.clone())).await.is_err() {
                    break;
                }
            }
            incoming = ws_rx.next() => {
                let Some(Ok(frame)) = incoming else {
                    break;
                };
                match frame {
                    WsMessage::Text(txt) => {
                        let Ok(val) = serde_json::from_str::<Value>(&txt) else {
                            continue;
                        };
                        let msg_type = val.get("type").and_then(|v| v.as_str()).unwrap_or("");
                        if msg_type == "sync_ping" {
                            let pong = json!({
                                "type": "sync_pong",
                                "t0": val.get("t0").cloned().unwrap_or(Value::Null),
                                "serverNow": now_ms()
                            })
                            .to_string();
                            if ws_tx.send(WsMessage::Text(pong)).await.is_err() {
                                break;
                            }
                        } else if msg_type == "music" {
                            let target_room = val
                                .get("roomCode")
                                .and_then(|v| v.as_str())
                                .filter(|s| !s.trim().is_empty())
                                .unwrap_or(&room_code)
                                .trim();
                            let msg_peer = val
                                .get("peerId")
                                .and_then(|v| v.as_str())
                                .filter(|s| !s.is_empty())
                                .unwrap_or(&peer_id);
                            let req_id = val.get("reqId").and_then(|v| v.as_str()).unwrap_or("");
                            let reply_text = match st.calls.apply_room_music_command(
                                target_room,
                                msg_peer,
                                caller_opt.as_ref(),
                                &val,
                            ) {
                                Ok((server_time, serialized_room)) => json!({
                                    "type": "music_ack",
                                    "reqId": req_id,
                                    "serverTime": server_time,
                                    "musicState": serialized_room.music_state
                                }).to_string(),
                                Err((status, error)) => json!({
                                    "type": "music_err",
                                    "reqId": req_id,
                                    "status": status,
                                    "error": error
                                }).to_string(),
                            };
                            if ws_tx.send(WsMessage::Text(reply_text)).await.is_err() {
                                break;
                            }
                        }
                    }
                    WsMessage::Ping(p) => {
                        if ws_tx.send(WsMessage::Pong(p)).await.is_err() {
                            break;
                        }
                    }
                    WsMessage::Close(_) => break,
                    _ => {}
                }
            }
        }
    }

    st.calls.unregister_subscriber(sub_id);
}

async fn local_compat_data_handler(
    State(st): State<AppState>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    method: Method,
    headers: HeaderMap,
    body: Body,
) -> Response {
    if !is_loopback_request(&headers, addr) {
        return json_resp(
            StatusCode::FORBIDDEN,
            json!({ "ok": false, "error": "Endpoint chỉ dành cho localhost cục bộ." }),
        );
    }
    if let Some(origin) = headers.get(header::ORIGIN).and_then(|v| v.to_str().ok()) {
        let host_prefix = format!("http://{}:", st.cfg.host);
        if !origin.starts_with(&host_prefix)
            && !origin.starts_with("http://127.0.0.1:")
            && !origin.starts_with("http://localhost:")
        {
            return json_resp(
                StatusCode::FORBIDDEN,
                json!({ "ok": false, "error": "Forbidden Origin" }),
            );
        }
    }

    if method == Method::GET {
        let compat_path = &st.cfg.local_compat_file;
        let Ok(raw) = fs::read_to_string(compat_path) else {
            return json_resp(StatusCode::OK, json!({ "exists": false }));
        };
        return match serde_json::from_str::<Value>(&raw) {
            Ok(parsed) => json_resp(StatusCode::OK, json!({ "exists": true, "data": parsed })),
            Err(_) => json_resp(StatusCode::OK, json!({ "exists": false })),
        };
    }

    if method == Method::POST {
        let val = match read_body_json(body, 4 * 1024 * 1024).await {
            Ok(v) => v,
            Err((st_code, _)) => {
                return json_resp(st_code, json!({ "ok": false, "error": "Invalid JSON" }))
            }
        };
        if !val.get("boards").map(|v| v.is_array()).unwrap_or(false)
            || !val.get("tasks").map(|v| v.is_array()).unwrap_or(false)
        {
            return json_resp(
                StatusCode::BAD_REQUEST,
                json!({ "ok": false, "error": "Invalid schedule payload" }),
            );
        }
        let compat_path = &st.cfg.local_compat_file;
        let tmp_path = compat_path.with_extension(format!("json.{}.{}.tmp", std::process::id(), now_ms()));
        let pretty = serde_json::to_string_pretty(&val).unwrap_or_else(|_| "{}".to_string());
        if fs::write(&tmp_path, pretty).is_err() || fs::rename(&tmp_path, compat_path).is_err() {
            return json_resp(
                StatusCode::BAD_REQUEST,
                json!({ "ok": false, "error": "Invalid JSON" }),
            );
        }
        return json_resp(StatusCode::OK, json!({ "ok": true }));
    }

    json_resp(
        StatusCode::METHOD_NOT_ALLOWED,
        json!({ "ok": false, "error": "Method Not Allowed" }),
    )
}

async fn fallback_handler(
    State(st): State<AppState>,
    method: Method,
    uri: axum::http::Uri,
    headers: HeaderMap,
) -> Response {
    let raw_path = uri.path();
    if raw_path == "/health" || raw_path.starts_with("/api/") {
        return json_resp(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "API Not Found" }),
        );
    }
    serve_static_asset(&st.cfg, &st.static_cache, &method, raw_path, &headers).await
}

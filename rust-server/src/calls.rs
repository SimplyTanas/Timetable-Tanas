use crate::config::{AppConfig, CALL_EMPTY_TTL_MS, CALL_PEER_TTL_MS};
use crate::crypto::random_hex;
use crate::db::{now_ms, truncate_chars, CallMusicState, CallRoom, Database, UserRecord};
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tokio::sync::mpsc::{self, UnboundedSender};
use tokio::task::JoinHandle;
use url::Url;

#[derive(Clone, Debug)]
pub struct CallOutMsg {
    pub event_name: String,
    pub data_json: String,
    pub ws_json: String,
}

#[derive(Clone, Debug)]
pub struct SubscriberMeta {
    pub room_code: String,
    pub user_id: String,
    pub tx: UnboundedSender<Arc<CallOutMsg>>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SerializedParticipant {
    pub peer_id: String,
    pub user_id: String,
    pub display_name: String,
    pub is_host: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SerializedCallRoom {
    pub room_code: String,
    pub mirotalk_room: String,
    pub title: String,
    pub room_type: String,
    pub visibility: String,
    pub host_id: String,
    pub host_name: String,
    pub host_peer_id: String,
    pub target_user_id: String,
    pub target_user_name: String,
    pub event_key: String,
    pub event_title: String,
    pub server_mode: String,
    pub music_state: CallMusicState,
    pub participants: Vec<SerializedParticipant>,
    pub participant_count: usize,
    pub is_invited: bool,
    pub updated_at: i64,
}

#[derive(Clone)]
pub struct CallHub {
    db: Database,
    cfg: AppConfig,
    hot_rooms: Arc<Mutex<HashMap<String, CallRoom>>>,
    flush_timers: Arc<Mutex<HashMap<String, JoinHandle<()>>>>,
    subscribers: Arc<Mutex<HashMap<u64, SubscriberMeta>>>,
    next_sub_id: Arc<Mutex<u64>>,
}

impl CallHub {
    pub fn new(db: Database, cfg: AppConfig) -> Self {
        Self {
            db,
            cfg,
            hot_rooms: Arc::new(Mutex::new(HashMap::new())),
            flush_timers: Arc::new(Mutex::new(HashMap::new())),
            subscribers: Arc::new(Mutex::new(HashMap::new())),
            next_sub_id: Arc::new(Mutex::new(1)),
        }
    }

    pub fn config_payload(&self) -> Value {
        json!({
            "primaryUrl": self.cfg.mirotalk_primary_url,
            "fallbackUrl": self.cfg.mirotalk_fallback_url,
            "timeoutMs": 3000
        })
    }

    pub fn sanitize_room_slug(raw: &str, fallback_prefix: &str) -> String {
        let mut out = String::with_capacity(raw.len().min(48));
        let mut prev_dash = false;
        for ch in raw.to_lowercase().chars() {
            let mapped = if ch.is_ascii_alphanumeric() || ch == '_' || ch == '-' {
                ch
            } else {
                '-'
            };
            if mapped == '-' {
                if !prev_dash && !out.is_empty() {
                    out.push('-');
                    prev_dash = true;
                }
            } else {
                out.push(mapped);
                prev_dash = false;
            }
            if out.len() >= 48 {
                break;
            }
        }
        while out.ends_with('-') {
            out.pop();
        }
        if out.is_empty() {
            format!("{fallback_prefix}-{}", random_hex(3))
        } else {
            out
        }
    }

    pub fn sanitize_http_url(raw_url: &str) -> String {
        let s = raw_url.trim();
        if s.is_empty() {
            return String::new();
        }
        if let Ok(u) = Url::parse(s) {
            if u.scheme() == "https" || u.scheme() == "http" {
                return truncate_chars(u.as_str(), 600);
            }
        }
        String::new()
    }

    pub fn is_room_host(room: &CallRoom, peer_id: &str, user: Option<&UserRecord>) -> bool {
        if !peer_id.is_empty() && !room.host_peer_id.is_empty() && room.host_peer_id == peer_id {
            return true;
        }
        if let Some(u) = user {
            if !room.host_id.is_empty() && u.id == room.host_id {
                return true;
            }
        }
        false
    }

    pub fn serialize_room(room: &CallRoom, viewer_user_id: &str) -> SerializedCallRoom {
        let peers = room
            .participants
            .iter()
            .map(|p| SerializedParticipant {
                peer_id: p.peer_id.clone(),
                user_id: p.user_id.clone(),
                display_name: p.display_name.clone(),
                is_host: p.is_host || (!room.host_peer_id.is_empty() && p.peer_id == room.host_peer_id),
            })
            .collect::<Vec<_>>();
        let participant_count = peers.len();
        let is_invited = !viewer_user_id.is_empty()
            && !room.target_user_id.is_empty()
            && room.target_user_id == viewer_user_id;

        SerializedCallRoom {
            room_code: room.room_code.clone(),
            mirotalk_room: room.mirotalk_room.clone(),
            title: room.title.clone(),
            room_type: room.room_type.clone(),
            visibility: room.visibility.clone(),
            host_id: room.host_id.clone(),
            host_name: room.host_name.clone(),
            host_peer_id: room.host_peer_id.clone(),
            target_user_id: room.target_user_id.clone(),
            target_user_name: room.target_user_name.clone(),
            event_key: room.event_key.clone(),
            event_title: room.event_title.clone(),
            server_mode: if room.server_mode == "fallback" {
                "fallback".to_string()
            } else {
                "self".to_string()
            },
            music_state: room.music_state.clone(),
            participants: peers,
            participant_count,
            is_invited,
            updated_at: room.updated_at,
        }
    }

    pub fn get_latest_call_room(&self, room_code: &str) -> Option<CallRoom> {
        let code = room_code.trim();
        if code.is_empty() {
            return None;
        }
        if let Some(r) = self.hot_rooms.lock().unwrap().get(code).cloned() {
            return Some(r);
        }
        let loaded = self.db.get_call_room(code)?;
        self.hot_rooms
            .lock()
            .unwrap()
            .insert(code.to_string(), loaded.clone());
        Some(loaded)
    }

    pub fn set_hot_room_sync(&self, room: CallRoom) -> Option<CallRoom> {
        let code = room.room_code.clone();
        self.cancel_flush_timer(&code);
        let saved = self.db.upsert_call_room(&room)?;
        self.hot_rooms.lock().unwrap().insert(code, saved.clone());
        Some(saved)
    }

    pub fn set_hot_room_mem(&self, room: CallRoom) {
        let code = room.room_code.clone();
        self.hot_rooms.lock().unwrap().insert(code, room);
    }

    fn cancel_flush_timer(&self, room_code: &str) {
        if let Some(handle) = self.flush_timers.lock().unwrap().remove(room_code) {
            handle.abort();
        }
    }

    pub fn flush_hot_room(&self, room_code: &str) {
        let code = room_code.trim().to_string();
        if code.is_empty() {
            return;
        }
        self.cancel_flush_timer(&code);
        let room_opt = self.hot_rooms.lock().unwrap().get(&code).cloned();
        if let Some(room) = room_opt {
            let _ = self.db.upsert_call_room(&room);
        }
    }

    pub fn schedule_hot_room_flush(&self, room_code: &str, delay_ms: u64) {
        let code = room_code.trim().to_string();
        if code.is_empty() {
            return;
        }
        self.cancel_flush_timer(&code);
        let hub = self.clone();
        let code_for_task = code.clone();
        let handle = tokio::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_millis(delay_ms)).await;
            hub.flush_timers.lock().unwrap().remove(&code_for_task);
            let room_opt = hub.hot_rooms.lock().unwrap().get(&code_for_task).cloned();
            if let Some(room) = room_opt {
                let _ = hub.db.upsert_call_room(&room);
            }
        });
        self.flush_timers.lock().unwrap().insert(code, handle);
    }

    pub fn delete_hot_room(&self, room_code: &str) {
        let code = room_code.trim();
        if code.is_empty() {
            return;
        }
        self.cancel_flush_timer(code);
        self.hot_rooms.lock().unwrap().remove(code);
        self.db.delete_call_room(code);
    }

    pub fn flush_all_hot_rooms(&self) {
        let keys: Vec<String> = self.flush_timers.lock().unwrap().keys().cloned().collect();
        for code in keys {
            self.flush_hot_room(&code);
        }
        let rooms: Vec<CallRoom> = self.hot_rooms.lock().unwrap().values().cloned().collect();
        for r in rooms {
            let _ = self.db.upsert_call_room(&r);
        }
    }

    pub fn prune_call_rooms(&self, now: i64) -> Vec<CallRoom> {
        let db_rooms = self.db.list_call_rooms();
        let hot_snapshot = self.hot_rooms.lock().unwrap().clone();
        let rooms: Vec<CallRoom> = db_rooms
            .into_iter()
            .map(|r| hot_snapshot.get(&r.room_code).cloned().unwrap_or(r))
            .collect();

        let mut alive = Vec::with_capacity(rooms.len());
        for mut room in rooms {
            let orig_len = room.participants.len();
            room.participants
                .retain(|p| !p.peer_id.is_empty() && (now - p.last_seen_at) <= CALL_PEER_TTL_MS);
            let changed = room.participants.len() != orig_len;

            if room.participants.is_empty() {
                let age_ms = now - room.updated_at;
                let max_empty_ms = if !room.event_key.is_empty() {
                    7 * 24 * 60 * 60 * 1000
                } else if room.room_type == "private" {
                    3 * 60 * 1000
                } else {
                    CALL_EMPTY_TTL_MS
                };
                if age_ms > max_empty_ms {
                    self.delete_hot_room(&room.room_code);
                    continue;
                }
            }

            if changed {
                if !room.participants.is_empty()
                    && !room
                        .participants
                        .iter()
                        .any(|p| p.peer_id == room.host_peer_id)
                {
                    room.participants[0].is_host = true;
                    room.host_peer_id = room.participants[0].peer_id.clone();
                }
                if let Some(saved) = self.set_hot_room_sync(room.clone()) {
                    alive.push(saved);
                } else {
                    alive.push(room);
                }
            } else {
                alive.push(room);
            }
        }
        alive
    }

    pub fn register_subscriber(
        &self,
        room_code: String,
        user_id: String,
    ) -> (u64, mpsc::UnboundedReceiver<Arc<CallOutMsg>>) {
        let (tx, rx) = mpsc::unbounded_channel();
        let mut next = self.next_sub_id.lock().unwrap();
        let id = *next;
        *next += 1;
        self.subscribers.lock().unwrap().insert(
            id,
            SubscriberMeta {
                room_code,
                user_id,
                tx,
            },
        );
        (id, rx)
    }

    pub fn unregister_subscriber(&self, id: u64) {
        self.subscribers.lock().unwrap().remove(&id);
    }

    pub fn broadcast_event(
        &self,
        event_name: &str,
        payload_obj: Value,
        room_filter: Option<&str>,
        user_filter: Option<&str>,
    ) {
        self.broadcast_event_matching(event_name, payload_obj, |meta| {
            if let Some(rc) = room_filter {
                if meta.room_code != rc {
                    return false;
                }
            }
            if let Some(uid) = user_filter {
                if meta.user_id != uid {
                    return false;
                }
            }
            true
        });
    }

    pub fn broadcast_event_matching<F>(
        &self,
        event_name: &str,
        payload_obj: Value,
        mut predicate: F,
    ) where
        F: FnMut(&SubscriberMeta) -> bool,
    {
        let subs = self.subscribers.lock().unwrap();
        if subs.is_empty() {
            return;
        }
        let data_json = serde_json::to_string(&payload_obj).unwrap_or_else(|_| "{}".to_string());
        let mut ws_obj = match payload_obj {
            Value::Object(m) => m,
            _ => serde_json::Map::new(),
        };
        ws_obj.insert("type".to_string(), Value::String(event_name.to_string()));
        let ws_json = serde_json::to_string(&Value::Object(ws_obj)).unwrap_or_else(|_| "{}".to_string());

        let msg = Arc::new(CallOutMsg {
            event_name: event_name.to_string(),
            data_json,
            ws_json,
        });

        let mut dead = Vec::new();
        for (id, meta) in subs.iter() {
            if !predicate(meta) {
                continue;
            }
            if meta.tx.send(msg.clone()).is_err() {
                dead.push(*id);
            }
        }
        drop(subs);
        if !dead.is_empty() {
            let mut subs = self.subscribers.lock().unwrap();
            for id in dead {
                subs.remove(&id);
            }
        }
    }

    pub fn apply_room_music_command(
        &self,
        room_code: &str,
        peer_id: &str,
        caller: Option<&UserRecord>,
        body: &Value,
    ) -> Result<(i64, SerializedCallRoom), (u16, String)> {
        let mut room = self
            .get_latest_call_room(room_code)
            .ok_or((404, "Phòng gọi không tồn tại.".to_string()))?;

        let caller_is_host = Self::is_room_host(&room, peer_id, caller);
        let action = body
            .get("action")
            .and_then(|v| v.as_str())
            .unwrap_or("sync")
            .trim()
            .to_string();

        if action == "toggle_host_lock" && !caller_is_host {
            return Err((
                403,
                "Chỉ chủ phòng mới có quyền khóa/mở quyền chỉnh nhạc.".to_string(),
            ));
        }
        if action != "toggle_host_lock" && room.music_state.host_only_control && !caller_is_host {
            return Err((
                403,
                "Chủ phòng đã bật chế độ chỉ chủ phòng được chỉnh nhạc.".to_string(),
            ));
        }

        let now = now_ms();
        let prev = room.music_state.clone();
        let next_source = match body.get("source").and_then(|v| v.as_str()) {
            Some("youtube") => "youtube".to_string(),
            Some("mp3") => "mp3".to_string(),
            Some("ambient") => "ambient".to_string(),
            _ => {
                if ["youtube", "mp3", "ambient"].contains(&prev.source.as_str()) {
                    prev.source.clone()
                } else {
                    "youtube".to_string()
                }
            }
        };
        let next_track_id = match body.get("trackId").and_then(|v| v.as_str()) {
            Some(s) => truncate_chars(s.trim(), 64),
            None => prev.track_id.clone(),
        };
        let next_track_url = match body.get("trackUrl").and_then(|v| v.as_str()) {
            Some(s) => Self::sanitize_http_url(s),
            None => prev.track_url.clone(),
        };
        let next_title = match body.get("title").and_then(|v| v.as_str()) {
            Some(s) => truncate_chars(s.trim(), 180),
            None => prev.title.clone(),
        };
        let mut next_is_playing = match body.get("isPlaying").and_then(|v| v.as_bool()) {
            Some(b) => b,
            None => prev.is_playing,
        };
        let mut next_pos = match body.get("positionSec").and_then(|v| v.as_f64()) {
            Some(pos) if pos.is_finite() => pos.max(0.0),
            _ => {
                if prev.is_playing {
                    let elapsed_sec = ((now - prev.updated_at_ms) as f64) / 1000.0;
                    (prev.position_sec + elapsed_sec).max(0.0)
                } else {
                    prev.position_sec.max(0.0)
                }
            }
        };

        if action == "pause" {
            next_is_playing = false;
        }
        if action == "play" {
            next_is_playing = true;
        }
        if action == "change" {
            next_pos = body
                .get("positionSec")
                .and_then(|v| v.as_f64())
                .filter(|n| n.is_finite())
                .unwrap_or(0.0)
                .max(0.0);
            next_is_playing = body.get("isPlaying").and_then(|v| v.as_bool()) != Some(false);
        }

        let updated_by = body
            .get("displayName")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .or_else(|| {
                caller.map(|u| {
                    if u.display_name.is_empty() {
                        u.username.as_str()
                    } else {
                        u.display_name.as_str()
                    }
                })
            })
            .unwrap_or("Thành viên");

        let host_only_control = if action == "toggle_host_lock" {
            body.get("hostOnlyControl").and_then(|v| v.as_bool()).unwrap_or(false)
        } else {
            prev.host_only_control
        };

        let rounded_pos = (next_pos * 100.0).round() / 100.0;
        room.music_state = CallMusicState {
            source: next_source,
            track_id: next_track_id,
            track_url: next_track_url,
            title: next_title,
            is_playing: next_is_playing,
            position_sec: rounded_pos,
            updated_at_ms: now,
            updated_by: truncate_chars(updated_by, 60),
            host_only_control,
            seq: prev.seq + 1,
        };
        room.updated_at = now;
        self.set_hot_room_mem(room.clone());

        if action == "change" || action == "toggle_host_lock" {
            self.flush_hot_room(&room.room_code);
        } else {
            self.schedule_hot_room_flush(&room.room_code, 450);
        }

        let viewer_id = caller.map(|u| u.id.as_str()).unwrap_or("");
        let serialized = Self::serialize_room(&room, viewer_id);

        let mut music_sync_payload = serde_json::Map::new();
        music_sync_payload.insert("roomCode".to_string(), json!(room.room_code));
        music_sync_payload.insert("action".to_string(), json!(action));
        music_sync_payload.insert("sourcePeerId".to_string(), json!(peer_id));
        if let Some(req_id) = body.get("reqId").and_then(|v| v.as_str()) {
            music_sync_payload.insert("reqId".to_string(), json!(truncate_chars(req_id, 64)));
        }
        music_sync_payload.insert("musicState".to_string(), json!(room.music_state));
        music_sync_payload.insert("serverTime".to_string(), json!(now));

        self.broadcast_event(
            "music_sync",
            Value::Object(music_sync_payload),
            Some(&room.room_code),
            None,
        );

        if action == "change" {
            self.broadcast_event(
                "lobby_update",
                json!({ "room": serialized, "serverTime": now }),
                None,
                None,
            );
        }

        Ok((now, serialized))
    }
}

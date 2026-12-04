use crate::config::AppConfig;
use chrono::{SecondsFormat, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashSet;
use std::fs;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

pub fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub fn now_iso() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

pub fn truncate_chars(s: &str, max_chars: usize) -> String {
    s.chars().take(max_chars).collect()
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicUser {
    pub id: String,
    pub username: String,
    pub display_name: String,
    pub role: String,
    pub is_banned: bool,
    pub banned_reason: String,
    pub created_at: String,
}

#[derive(Clone, Debug)]
pub struct UserRecord {
    pub id: String,
    pub username: String,
    pub username_lower: String,
    pub display_name: String,
    pub password_hash: String,
    pub role: String,
    pub is_banned: bool,
    pub banned_reason: String,
    pub created_at: String,
    pub last_login_at: String,
    pub last_seen_at: i64,
    pub ai_provider: String,
    pub ai_model: String,
    pub ai_endpoint: String,
    pub ai_key_enc: String,
    pub ai_key_mask: String,
    pub ai_updated_at: i64,
}

impl UserRecord {
    pub fn to_public(&self) -> PublicUser {
        PublicUser {
            id: self.id.clone(),
            username: self.username.clone(),
            display_name: if self.display_name.is_empty() {
                self.username.clone()
            } else {
                self.display_name.clone()
            },
            role: if self.role == "admin" {
                "admin".to_string()
            } else {
                "user".to_string()
            },
            is_banned: self.is_banned,
            banned_reason: self.banned_reason.clone(),
            created_at: self.created_at.clone(),
        }
    }
}

#[derive(Clone, Debug)]
pub struct UserWithStats {
    pub user: UserRecord,
    pub active_session_count: i64,
    pub board_count: usize,
    pub task_count: usize,
    pub schedule_updated_at: Option<i64>,
}

#[derive(Clone, Debug)]
pub struct SessionRecord {
    pub token_hash: String,
    pub user_id: String,
    pub remember_me: bool,
    pub created_at: i64,
    pub expires_at: i64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduleData {
    pub boards: Vec<Value>,
    pub tasks: Vec<Value>,
    pub device_mode: String,
    pub theme: String,
    pub layout: String,
    pub streak: Option<Value>,
    pub preferences: Value,
    pub history: Option<Value>,
    pub updated_at: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageStats {
    pub engine: String,
    pub total_users: i64,
    pub task_count: usize,
    pub board_count: usize,
    pub updated_at: Option<i64>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CallMusicState {
    pub source: String,
    pub track_id: String,
    pub track_url: String,
    pub title: String,
    pub is_playing: bool,
    pub position_sec: f64,
    pub updated_at_ms: i64,
    pub updated_by: String,
    pub host_only_control: bool,
    pub seq: i64,
}

impl CallMusicState {
    pub fn normalize_from_value(raw: &Value) -> Self {
        let src = raw.as_object();
        let source_raw = src
            .and_then(|m| m.get("source"))
            .and_then(|v| v.as_str())
            .unwrap_or("youtube");
        let source = match source_raw {
            "youtube" | "mp3" | "ambient" => source_raw.to_string(),
            _ => "youtube".to_string(),
        };
        let track_id = src
            .and_then(|m| m.get("trackId"))
            .and_then(|v| v.as_str())
            .map(|s| truncate_chars(s, 64))
            .unwrap_or_default();
        let track_url = src
            .and_then(|m| m.get("trackUrl"))
            .and_then(|v| v.as_str())
            .map(|s| truncate_chars(s, 600))
            .unwrap_or_default();
        let title = src
            .and_then(|m| m.get("title"))
            .and_then(|v| v.as_str())
            .map(|s| truncate_chars(s, 180))
            .unwrap_or_default();
        let is_playing = src
            .and_then(|m| m.get("isPlaying"))
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let position_sec = src
            .and_then(|m| m.get("positionSec"))
            .and_then(|v| v.as_f64())
            .filter(|n| n.is_finite())
            .unwrap_or(0.0)
            .max(0.0);
        let updated_at_ms = src
            .and_then(|m| m.get("updatedAtMs"))
            .and_then(|v| v.as_i64())
            .unwrap_or_else(now_ms);
        let updated_by = src
            .and_then(|m| m.get("updatedBy"))
            .and_then(|v| v.as_str())
            .map(|s| truncate_chars(s, 80))
            .unwrap_or_default();
        let host_only_control = src
            .and_then(|m| m.get("hostOnlyControl"))
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let seq = src
            .and_then(|m| m.get("seq"))
            .and_then(|v| v.as_i64())
            .unwrap_or(0);

        Self {
            source,
            track_id,
            track_url,
            title,
            is_playing,
            position_sec,
            updated_at_ms,
            updated_by,
            host_only_control,
            seq,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CallParticipant {
    pub peer_id: String,
    pub user_id: String,
    pub display_name: String,
    pub is_host: bool,
    pub joined_at: i64,
    pub last_seen_at: i64,
}

#[derive(Clone, Debug)]
pub struct CallRoom {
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
    pub participants: Vec<CallParticipant>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Clone)]
pub struct Database {
    conn: Arc<Mutex<Connection>>,
}

impl Database {
    pub fn open(cfg: &AppConfig) -> Result<Self, String> {
        let data_dir = &cfg.data_dir;
        let schedules_dir = data_dir.join("schedules");
        fs::create_dir_all(data_dir).map_err(|e| format!("create data dir: {e}"))?;
        fs::create_dir_all(&schedules_dir).map_err(|e| format!("create schedules dir: {e}"))?;

        let db_path = data_dir.join("tanas.db");
        let conn = Connection::open(&db_path).map_err(|e| format!("sqlite open: {e}"))?;
        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS users (
              id TEXT PRIMARY KEY,
              username TEXT NOT NULL,
              username_lower TEXT NOT NULL UNIQUE,
              display_name TEXT NOT NULL,
              password_hash TEXT NOT NULL,
              role TEXT NOT NULL DEFAULT 'user',
              is_banned INTEGER NOT NULL DEFAULT 0,
              banned_reason TEXT NOT NULL DEFAULT '',
              created_at TEXT NOT NULL,
              last_login_at TEXT NOT NULL,
              last_seen_at INTEGER NOT NULL DEFAULT 0,
              ai_provider TEXT NOT NULL DEFAULT '',
              ai_model TEXT NOT NULL DEFAULT '',
              ai_endpoint TEXT NOT NULL DEFAULT '',
              ai_key_enc TEXT NOT NULL DEFAULT '',
              ai_key_mask TEXT NOT NULL DEFAULT '',
              ai_updated_at INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS sessions (
              token_hash TEXT PRIMARY KEY,
              user_id TEXT NOT NULL,
              remember_me INTEGER NOT NULL DEFAULT 0,
              created_at INTEGER NOT NULL,
              expires_at INTEGER NOT NULL,
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
            CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

            CREATE TABLE IF NOT EXISTS user_schedules (
              user_id TEXT PRIMARY KEY,
              boards_json TEXT NOT NULL,
              tasks_json TEXT NOT NULL,
              device_mode TEXT NOT NULL DEFAULT 'desktop',
              theme TEXT NOT NULL DEFAULT 'light',
              layout TEXT NOT NULL DEFAULT 'columns',
              streak_json TEXT,
              preferences_json TEXT,
              history_json TEXT,
              updated_at INTEGER NOT NULL,
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS call_rooms (
              room_code TEXT PRIMARY KEY,
              mirotalk_room TEXT NOT NULL,
              title TEXT NOT NULL,
              room_type TEXT NOT NULL DEFAULT 'group',
              visibility TEXT NOT NULL DEFAULT 'public',
              host_id TEXT NOT NULL DEFAULT '',
              host_name TEXT NOT NULL DEFAULT '',
              host_peer_id TEXT NOT NULL DEFAULT '',
              target_user_id TEXT NOT NULL DEFAULT '',
              target_user_name TEXT NOT NULL DEFAULT '',
              event_key TEXT NOT NULL DEFAULT '',
              event_title TEXT NOT NULL DEFAULT '',
              server_mode TEXT NOT NULL DEFAULT 'self',
              music_state_json TEXT NOT NULL,
              participants_json TEXT NOT NULL,
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_call_rooms_event_key ON call_rooms(event_key);
            CREATE INDEX IF NOT EXISTS idx_call_rooms_updated ON call_rooms(updated_at);
            ",
        )
        .map_err(|e| format!("sqlite init schema: {e}"))?;

        Self::run_column_migrations(&conn)?;
        Self::migrate_legacy_json_if_empty(&conn, data_dir, &schedules_dir);

        Ok(Self {
            conn: Arc::new(Mutex::new(conn)),
        })
    }

    fn list_table_columns(conn: &Connection, table: &str) -> HashSet<String> {
        let mut out = HashSet::new();
        let sql = format!("PRAGMA table_info({})", table);
        if let Ok(mut stmt) = conn.prepare(&sql) {
            if let Ok(rows) = stmt.query_map([], |row| row.get::<_, String>(1)) {
                for name in rows.flatten() {
                    out.insert(name);
                }
            }
        }
        out
    }

    fn run_column_migrations(conn: &Connection) -> Result<(), String> {
        let sched_cols = Self::list_table_columns(conn, "user_schedules");
        if !sched_cols.contains("history_json") {
            let _ = conn.execute("ALTER TABLE user_schedules ADD COLUMN history_json TEXT", []);
        }

        let user_cols = Self::list_table_columns(conn, "users");
        let migrations = [
            ("role", "TEXT NOT NULL DEFAULT 'user'"),
            ("is_banned", "INTEGER NOT NULL DEFAULT 0"),
            ("banned_reason", "TEXT NOT NULL DEFAULT ''"),
            ("last_seen_at", "INTEGER NOT NULL DEFAULT 0"),
            ("ai_provider", "TEXT NOT NULL DEFAULT ''"),
            ("ai_model", "TEXT NOT NULL DEFAULT ''"),
            ("ai_endpoint", "TEXT NOT NULL DEFAULT ''"),
            ("ai_key_enc", "TEXT NOT NULL DEFAULT ''"),
            ("ai_key_mask", "TEXT NOT NULL DEFAULT ''"),
            ("ai_updated_at", "INTEGER NOT NULL DEFAULT 0"),
        ];
        for (col, def) in migrations {
            if !user_cols.contains(col) {
                let sql = format!("ALTER TABLE users ADD COLUMN {} {}", col, def);
                let _ = conn.execute(&sql, []);
            }
        }
        Ok(())
    }

    fn migrate_legacy_json_if_empty(conn: &Connection, data_dir: &Path, schedules_dir: &Path) {
        let user_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM users", [], |r| r.get(0))
            .unwrap_or(0);
        if user_count > 0 {
            return;
        }
        let users_file = data_dir.join("users.json");
        let Ok(raw_users) = fs::read_to_string(&users_file) else {
            return;
        };
        let Ok(Value::Array(users)) = serde_json::from_str::<Value>(&raw_users) else {
            return;
        };
        if users.is_empty() {
            return;
        }

        for u in &users {
            let Some(id) = u.get("id").and_then(|v| v.as_str()) else {
                continue;
            };
            let Some(username) = u.get("username").and_then(|v| v.as_str()) else {
                continue;
            };
            let Some(password_hash) = u.get("passwordHash").and_then(|v| v.as_str()) else {
                continue;
            };
            let uname_lower = u
                .get("usernameLower")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
                .unwrap_or_else(|| username.to_lowercase());
            let display_name = u
                .get("displayName")
                .and_then(|v| v.as_str())
                .unwrap_or(username);
            let role = if u.get("role").and_then(|v| v.as_str()) == Some("admin") {
                "admin"
            } else {
                "user"
            };
            let is_banned = i64::from(u.get("isBanned").and_then(|v| v.as_bool()).unwrap_or(false));
            let banned_reason = u.get("bannedReason").and_then(|v| v.as_str()).unwrap_or("");
            let created_at = u
                .get("createdAt")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
                .unwrap_or_else(now_iso);
            let last_login_at = u
                .get("lastLoginAt")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
                .unwrap_or_else(|| created_at.clone());
            let last_seen_at = u.get("lastSeenAt").and_then(|v| v.as_i64()).unwrap_or(0);
            let _ = conn.execute(
                "INSERT OR IGNORE INTO users (id, username, username_lower, display_name, password_hash, role, is_banned, banned_reason, created_at, last_login_at, last_seen_at, ai_provider, ai_model, ai_endpoint, ai_key_enc, ai_key_mask, ai_updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)",
                params![
                    id,
                    username,
                    uname_lower,
                    display_name,
                    password_hash,
                    role,
                    is_banned,
                    banned_reason,
                    created_at,
                    last_login_at,
                    last_seen_at,
                    u.get("aiProvider").and_then(|v| v.as_str()).unwrap_or(""),
                    u.get("aiModel").and_then(|v| v.as_str()).unwrap_or(""),
                    u.get("aiEndpoint").and_then(|v| v.as_str()).unwrap_or(""),
                    u.get("aiKeyEnc").and_then(|v| v.as_str()).unwrap_or(""),
                    u.get("aiKeyMask").and_then(|v| v.as_str()).unwrap_or(""),
                    u.get("aiUpdatedAt").and_then(|v| v.as_i64()).unwrap_or(0),
                ],
            );

            let safe_id: String = id
                .chars()
                .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
                .collect();
            let sched_file = schedules_dir.join(format!("{safe_id}.json"));
            if let Ok(raw_sched) = fs::read_to_string(&sched_file) {
                if let Ok(s_val) = serde_json::from_str::<Value>(&raw_sched) {
                    if s_val.get("boards").and_then(|v| v.as_array()).is_some()
                        && s_val.get("tasks").and_then(|v| v.as_array()).is_some()
                    {
                        let _ = conn.execute(
                            "INSERT OR IGNORE INTO user_schedules (user_id, boards_json, tasks_json, device_mode, theme, layout, streak_json, preferences_json, history_json, updated_at)
                             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                            params![
                                id,
                                serde_json::to_string(&s_val["boards"]).unwrap_or_else(|_| "[]".to_string()),
                                serde_json::to_string(&s_val["tasks"]).unwrap_or_else(|_| "[]".to_string()),
                                s_val.get("deviceMode").and_then(|v| v.as_str()).unwrap_or("desktop"),
                                s_val.get("theme").and_then(|v| v.as_str()).unwrap_or("light"),
                                s_val.get("layout").and_then(|v| v.as_str()).unwrap_or("columns"),
                                s_val.get("streak").filter(|v| !v.is_null()).map(|v| serde_json::to_string(v).unwrap_or_default()),
                                s_val.get("preferences").filter(|v| !v.is_null()).map(|v| serde_json::to_string(v).unwrap_or_default()),
                                s_val.get("history").filter(|v| !v.is_null()).map(|v| serde_json::to_string(v).unwrap_or_default()),
                                s_val.get("updatedAt").and_then(|v| v.as_i64()).unwrap_or_else(now_ms),
                            ],
                        );
                    }
                }
            }
        }

        let sessions_file = data_dir.join("sessions.json");
        if let Ok(raw_sess) = fs::read_to_string(&sessions_file) {
            if let Ok(Value::Array(sessions)) = serde_json::from_str::<Value>(&raw_sess) {
                let now = now_ms();
                for s in &sessions {
                    let Some(th) = s.get("tokenHash").and_then(|v| v.as_str()) else {
                        continue;
                    };
                    let Some(uid) = s.get("userId").and_then(|v| v.as_str()) else {
                        continue;
                    };
                    let exp = s.get("expiresAt").and_then(|v| v.as_i64()).unwrap_or(0);
                    if exp > now {
                        let _ = conn.execute(
                            "INSERT OR IGNORE INTO sessions (token_hash, user_id, remember_me, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)",
                            params![
                                th,
                                uid,
                                i64::from(s.get("rememberMe").and_then(|v| v.as_bool()).unwrap_or(false)),
                                s.get("createdAt").and_then(|v| v.as_i64()).unwrap_or(now),
                                exp,
                            ],
                        );
                    }
                }
            }
        }
    }

    fn row_to_user(row: &rusqlite::Row<'_>) -> rusqlite::Result<UserRecord> {
        let role_raw: String = row.get("role")?;
        Ok(UserRecord {
            id: row.get("id")?,
            username: row.get("username")?,
            username_lower: row.get("username_lower")?,
            display_name: row.get("display_name")?,
            password_hash: row.get("password_hash")?,
            role: if role_raw == "admin" {
                "admin".to_string()
            } else {
                "user".to_string()
            },
            is_banned: row.get::<_, i64>("is_banned")? != 0,
            banned_reason: row.get::<_, Option<String>>("banned_reason")?.unwrap_or_default(),
            created_at: row.get("created_at")?,
            last_login_at: row.get("last_login_at")?,
            last_seen_at: row.get::<_, Option<i64>>("last_seen_at")?.unwrap_or(0),
            ai_provider: row.get::<_, Option<String>>("ai_provider")?.unwrap_or_default(),
            ai_model: row.get::<_, Option<String>>("ai_model")?.unwrap_or_default(),
            ai_endpoint: row.get::<_, Option<String>>("ai_endpoint")?.unwrap_or_default(),
            ai_key_enc: row.get::<_, Option<String>>("ai_key_enc")?.unwrap_or_default(),
            ai_key_mask: row.get::<_, Option<String>>("ai_key_mask")?.unwrap_or_default(),
            ai_updated_at: row.get::<_, Option<i64>>("ai_updated_at")?.unwrap_or(0),
        })
    }

    fn row_to_call_room(row: &rusqlite::Row<'_>) -> rusqlite::Result<CallRoom> {
        let music_json: String = row.get("music_state_json")?;
        let parts_json: String = row.get("participants_json")?;
        let music_val: Value = serde_json::from_str(&music_json).unwrap_or(Value::Object(Default::default()));
        let parts_val: Vec<CallParticipant> = serde_json::from_str::<Vec<Value>>(&parts_json)
            .unwrap_or_default()
            .into_iter()
            .filter_map(|v| {
                let peer_id = v.get("peerId")?.as_str()?.to_string();
                if peer_id.is_empty() {
                    return None;
                }
                Some(CallParticipant {
                    peer_id,
                    user_id: v.get("userId").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                    display_name: truncate_chars(
                        v.get("displayName").and_then(|x| x.as_str()).unwrap_or("Khách"),
                        60,
                    ),
                    is_host: v.get("isHost").and_then(|x| x.as_bool()).unwrap_or(false),
                    joined_at: v.get("joinedAt").and_then(|x| x.as_i64()).unwrap_or_else(now_ms),
                    last_seen_at: v.get("lastSeenAt").and_then(|x| x.as_i64()).unwrap_or_else(now_ms),
                })
            })
            .collect();

        let room_type_raw: String = row.get("room_type")?;
        let vis_raw: String = row.get("visibility")?;
        let srv_raw: String = row.get("server_mode")?;

        Ok(CallRoom {
            room_code: row.get("room_code")?,
            mirotalk_room: row.get("mirotalk_room")?,
            title: truncate_chars(&row.get::<_, String>("title")?, 120),
            room_type: if room_type_raw == "private" {
                "private".to_string()
            } else {
                "group".to_string()
            },
            visibility: if vis_raw == "unlisted" {
                "unlisted".to_string()
            } else {
                "public".to_string()
            },
            host_id: row.get("host_id")?,
            host_name: truncate_chars(&row.get::<_, String>("host_name")?, 60),
            host_peer_id: row.get("host_peer_id")?,
            target_user_id: row.get("target_user_id")?,
            target_user_name: truncate_chars(&row.get::<_, String>("target_user_name")?, 60),
            event_key: truncate_chars(&row.get::<_, String>("event_key")?, 120),
            event_title: truncate_chars(&row.get::<_, String>("event_title")?, 160),
            server_mode: if srv_raw == "fallback" {
                "fallback".to_string()
            } else {
                "self".to_string()
            },
            music_state: CallMusicState::normalize_from_value(&music_val),
            participants: parts_val,
            created_at: row.get("created_at")?,
            updated_at: row.get("updated_at")?,
        })
    }

    pub fn find_user_by_username(&self, username: &str) -> Option<UserRecord> {
        let lower = username.trim().to_lowercase();
        let conn = self.conn.lock().ok()?;
        conn.query_row(
            "SELECT * FROM users WHERE username_lower = ?1",
            params![lower],
            Self::row_to_user,
        )
        .optional()
        .ok()
        .flatten()
    }

    pub fn find_user_by_id(&self, user_id: &str) -> Option<UserRecord> {
        let conn = self.conn.lock().ok()?;
        conn.query_row(
            "SELECT * FROM users WHERE id = ?1",
            params![user_id],
            Self::row_to_user,
        )
        .optional()
        .ok()
        .flatten()
    }

    pub fn create_user(
        &self,
        id: &str,
        username: &str,
        display_name: &str,
        password_hash: &str,
        role: &str,
        created_at: &str,
        last_login_at: &str,
        last_seen_at: i64,
    ) -> Result<UserRecord, String> {
        let clean_role = if role == "admin" { "admin" } else { "user" };
        let uname_lower = username.to_lowercase();
        let conn = self.conn.lock().map_err(|_| "db lock".to_string())?;
        conn.execute(
            "INSERT INTO users (id, username, username_lower, display_name, password_hash, role, created_at, last_login_at, last_seen_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                id,
                username,
                uname_lower,
                if display_name.is_empty() { username } else { display_name },
                password_hash,
                clean_role,
                created_at,
                last_login_at,
                last_seen_at,
            ],
        )
        .map_err(|e| format!("insert user: {e}"))?;
        conn.query_row(
            "SELECT * FROM users WHERE id = ?1",
            params![id],
            Self::row_to_user,
        )
        .map_err(|e| format!("load user: {e}"))
    }

    pub fn touch_user_login(&self, user_id: &str, iso_time: &str, seen_ms: i64) {
        if let Ok(conn) = self.conn.lock() {
            let _ = conn.execute(
                "UPDATE users SET last_login_at = ?1, last_seen_at = ?2 WHERE id = ?3",
                params![iso_time, seen_ms, user_id],
            );
        }
    }

    pub fn update_last_seen(&self, user_id: &str, seen_ms: i64) {
        if let Ok(conn) = self.conn.lock() {
            let _ = conn.execute(
                "UPDATE users SET last_seen_at = ?1 WHERE id = ?2",
                params![seen_ms, user_id],
            );
        }
    }

    pub fn update_user_profile(
        &self,
        user_id: &str,
        display_name: &str,
        password_hash: &str,
    ) -> Option<UserRecord> {
        {
            let conn = self.conn.lock().ok()?;
            conn.execute(
                "UPDATE users SET display_name = ?1, password_hash = ?2 WHERE id = ?3",
                params![display_name, password_hash, user_id],
            )
            .ok()?;
        }
        self.find_user_by_id(user_id)
    }

    pub fn update_user_role(&self, user_id: &str, role: &str) -> Option<UserRecord> {
        let clean_role = if role == "admin" { "admin" } else { "user" };
        {
            let conn = self.conn.lock().ok()?;
            conn.execute(
                "UPDATE users SET role = ?1 WHERE id = ?2",
                params![clean_role, user_id],
            )
            .ok()?;
        }
        self.find_user_by_id(user_id)
    }

    pub fn set_user_banned(&self, user_id: &str, banned: bool, reason: &str) -> Option<UserRecord> {
        let flag: i64 = i64::from(banned);
        let clean_reason = if banned {
            truncate_chars(reason.trim(), 200)
        } else {
            String::new()
        };
        {
            let conn = self.conn.lock().ok()?;
            conn.execute(
                "UPDATE users SET is_banned = ?1, banned_reason = ?2, last_seen_at = CASE WHEN ?3 = 1 THEN 0 ELSE last_seen_at END WHERE id = ?4",
                params![flag, clean_reason, flag, user_id],
            )
            .ok()?;
            if banned {
                let _ = conn.execute("DELETE FROM sessions WHERE user_id = ?1", params![user_id]);
            }
        }
        self.find_user_by_id(user_id)
    }

    pub fn update_user_ai_config(
        &self,
        user_id: &str,
        provider: &str,
        model: &str,
        endpoint: &str,
        key_enc: &str,
        key_mask: &str,
        updated_at: i64,
    ) -> Option<UserRecord> {
        {
            let conn = self.conn.lock().ok()?;
            conn.execute(
                "UPDATE users SET ai_provider = ?1, ai_model = ?2, ai_endpoint = ?3, ai_key_enc = ?4, ai_key_mask = ?5, ai_updated_at = ?6 WHERE id = ?7",
                params![provider, model, endpoint, key_enc, key_mask, updated_at, user_id],
            )
            .ok()?;
        }
        self.find_user_by_id(user_id)
    }

    pub fn list_users_with_stats(&self) -> Vec<UserWithStats> {
        let now = now_ms();
        let Ok(conn) = self.conn.lock() else {
            return Vec::new();
        };
        let Ok(mut stmt) = conn.prepare(
            "SELECT u.*,
              (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?1) AS active_sessions,
              us.boards_json,
              us.tasks_json,
              us.updated_at AS schedule_updated_at
             FROM users u
             LEFT JOIN user_schedules us ON us.user_id = u.id
             ORDER BY u.last_seen_at DESC, u.created_at DESC",
        ) else {
            return Vec::new();
        };
        let rows = stmt.query_map(params![now], |row| {
            let user = Self::row_to_user(row)?;
            let active_sessions: i64 = row.get::<_, Option<i64>>("active_sessions")?.unwrap_or(0);
            let boards_json: Option<String> = row.get("boards_json")?;
            let tasks_json: Option<String> = row.get("tasks_json")?;
            let sched_upd: Option<i64> = row.get("schedule_updated_at")?;

            let board_count = boards_json
                .as_deref()
                .and_then(|s| serde_json::from_str::<Vec<Value>>(s).ok())
                .map(|v| v.len())
                .unwrap_or(0);
            let task_count = tasks_json
                .as_deref()
                .and_then(|s| serde_json::from_str::<Vec<Value>>(s).ok())
                .map(|v| v.len())
                .unwrap_or(0);

            Ok(UserWithStats {
                user,
                active_session_count: active_sessions,
                board_count,
                task_count,
                schedule_updated_at: sched_upd,
            })
        });
        match rows {
            Ok(iter) => iter.flatten().collect(),
            Err(_) => Vec::new(),
        }
    }

    pub fn create_session(&self, sess: &SessionRecord) {
        if let Ok(conn) = self.conn.lock() {
            let _ = conn.execute("DELETE FROM sessions WHERE expires_at <= ?1", params![now_ms()]);
            let _ = conn.execute(
                "INSERT INTO sessions (token_hash, user_id, remember_me, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    sess.token_hash,
                    sess.user_id,
                    i64::from(sess.remember_me),
                    sess.created_at,
                    sess.expires_at,
                ],
            );
        }
    }

    pub fn find_active_session(&self, token_hash: &str) -> Option<SessionRecord> {
        let conn = self.conn.lock().ok()?;
        conn.query_row(
            "SELECT token_hash, user_id, remember_me, created_at, expires_at FROM sessions WHERE token_hash = ?1 AND expires_at > ?2",
            params![token_hash, now_ms()],
            |row| {
                Ok(SessionRecord {
                    token_hash: row.get(0)?,
                    user_id: row.get(1)?,
                    remember_me: row.get::<_, i64>(2)? != 0,
                    created_at: row.get(3)?,
                    expires_at: row.get(4)?,
                })
            },
        )
        .optional()
        .ok()
        .flatten()
    }

    pub fn delete_session(&self, token_hash: &str) {
        if let Ok(conn) = self.conn.lock() {
            let _ = conn.execute("DELETE FROM sessions WHERE token_hash = ?1", params![token_hash]);
        }
    }

    pub fn delete_user_sessions(&self, user_id: &str) {
        if let Ok(conn) = self.conn.lock() {
            let _ = conn.execute("DELETE FROM sessions WHERE user_id = ?1", params![user_id]);
        }
    }

    pub fn get_schedule(&self, user_id: &str) -> Option<ScheduleData> {
        let conn = self.conn.lock().ok()?;
        conn.query_row(
            "SELECT boards_json, tasks_json, device_mode, theme, layout, streak_json, preferences_json, history_json, updated_at
             FROM user_schedules WHERE user_id = ?1",
            params![user_id],
            |row| {
                let b_str: String = row.get(0)?;
                let t_str: String = row.get(1)?;
                let device_mode: Option<String> = row.get(2)?;
                let theme: Option<String> = row.get(3)?;
                let layout: Option<String> = row.get(4)?;
                let streak_str: Option<String> = row.get(5)?;
                let prefs_str: Option<String> = row.get(6)?;
                let hist_str: Option<String> = row.get(7)?;
                let updated_at: i64 = row.get(8)?;

                let boards: Vec<Value> = serde_json::from_str(&b_str).unwrap_or_default();
                let tasks: Vec<Value> = serde_json::from_str(&t_str).unwrap_or_default();
                let streak = streak_str.and_then(|s| serde_json::from_str::<Value>(&s).ok());
                let preferences = prefs_str
                    .and_then(|s| serde_json::from_str::<Value>(&s).ok())
                    .unwrap_or_else(|| serde_json::json!({}));
                let history = hist_str.and_then(|s| serde_json::from_str::<Value>(&s).ok());

                Ok(ScheduleData {
                    boards,
                    tasks,
                    device_mode: device_mode.unwrap_or_else(|| "desktop".to_string()),
                    theme: theme.unwrap_or_else(|| "light".to_string()),
                    layout: layout.unwrap_or_else(|| "columns".to_string()),
                    streak,
                    preferences,
                    history,
                    updated_at,
                })
            },
        )
        .optional()
        .ok()
        .flatten()
    }

    pub fn save_schedule(&self, user_id: &str, payload: &ScheduleData) -> Result<i64, String> {
        let updated_at = if payload.updated_at > 0 {
            payload.updated_at
        } else {
            now_ms()
        };
        let boards_json = serde_json::to_string(&payload.boards).map_err(|e| e.to_string())?;
        let tasks_json = serde_json::to_string(&payload.tasks).map_err(|e| e.to_string())?;
        let streak_json = payload
            .streak
            .as_ref()
            .filter(|v| !v.is_null())
            .and_then(|v| serde_json::to_string(v).ok());
        let prefs_json = if payload.preferences.is_null() {
            None
        } else {
            serde_json::to_string(&payload.preferences).ok()
        };
        let hist_json = payload
            .history
            .as_ref()
            .filter(|v| !v.is_null())
            .and_then(|v| serde_json::to_string(v).ok());

        let conn = self.conn.lock().map_err(|_| "db lock".to_string())?;
        conn.execute(
            "INSERT INTO user_schedules (user_id, boards_json, tasks_json, device_mode, theme, layout, streak_json, preferences_json, history_json, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
             ON CONFLICT(user_id) DO UPDATE SET
               boards_json = excluded.boards_json,
               tasks_json = excluded.tasks_json,
               device_mode = excluded.device_mode,
               theme = excluded.theme,
               layout = excluded.layout,
               streak_json = excluded.streak_json,
               preferences_json = excluded.preferences_json,
               history_json = excluded.history_json,
               updated_at = excluded.updated_at",
            params![
                user_id,
                boards_json,
                tasks_json,
                payload.device_mode,
                payload.theme,
                payload.layout,
                streak_json,
                prefs_json,
                hist_json,
                updated_at,
            ],
        )
        .map_err(|e| format!("upsert schedule: {e}"))?;
        Ok(updated_at)
    }

    pub fn get_stats(&self, user_id: &str) -> StorageStats {
        let Ok(conn) = self.conn.lock() else {
            return StorageStats {
                engine: "sqlite (data/tanas.db)".to_string(),
                total_users: 0,
                task_count: 0,
                board_count: 0,
                updated_at: None,
            };
        };
        let total_users: i64 = conn
            .query_row("SELECT COUNT(*) FROM users", [], |r| r.get(0))
            .unwrap_or(0);
        let row = conn
            .query_row(
                "SELECT boards_json, tasks_json, updated_at FROM user_schedules WHERE user_id = ?1",
                params![user_id],
                |r| {
                    Ok((
                        r.get::<_, String>(0)?,
                        r.get::<_, String>(1)?,
                        r.get::<_, i64>(2)?,
                    ))
                },
            )
            .optional()
            .ok()
            .flatten();
        match row {
            Some((b, t, upd)) => StorageStats {
                engine: "sqlite (data/tanas.db)".to_string(),
                total_users,
                task_count: serde_json::from_str::<Vec<Value>>(&t).map(|v| v.len()).unwrap_or(0),
                board_count: serde_json::from_str::<Vec<Value>>(&b).map(|v| v.len()).unwrap_or(0),
                updated_at: Some(upd),
            },
            None => StorageStats {
                engine: "sqlite (data/tanas.db)".to_string(),
                total_users,
                task_count: 0,
                board_count: 0,
                updated_at: None,
            },
        }
    }

    pub fn list_call_rooms(&self) -> Vec<CallRoom> {
        let Ok(conn) = self.conn.lock() else {
            return Vec::new();
        };
        let Ok(mut stmt) = conn.prepare("SELECT * FROM call_rooms ORDER BY updated_at DESC") else {
            return Vec::new();
        };
        let rows = stmt.query_map([], Self::row_to_call_room);
        match rows {
            Ok(iter) => iter.flatten().collect(),
            Err(_) => Vec::new(),
        }
    }

    pub fn get_call_room(&self, room_code: &str) -> Option<CallRoom> {
        let conn = self.conn.lock().ok()?;
        conn.query_row(
            "SELECT * FROM call_rooms WHERE room_code = ?1",
            params![room_code],
            Self::row_to_call_room,
        )
        .optional()
        .ok()
        .flatten()
    }

    pub fn get_call_room_by_event_key(&self, event_key: &str) -> Option<CallRoom> {
        if event_key.is_empty() {
            return None;
        }
        let conn = self.conn.lock().ok()?;
        conn.query_row(
            "SELECT * FROM call_rooms WHERE event_key = ?1 AND event_key <> '' ORDER BY updated_at DESC LIMIT 1",
            params![event_key],
            Self::row_to_call_room,
        )
        .optional()
        .ok()
        .flatten()
    }

    pub fn upsert_call_room(&self, room: &CallRoom) -> Option<CallRoom> {
        if room.room_code.is_empty() {
            return None;
        }
        let music_json = serde_json::to_string(&room.music_state).unwrap_or_else(|_| "{}".to_string());
        let parts_json = serde_json::to_string(&room.participants).unwrap_or_else(|_| "[]".to_string());
        {
            let conn = self.conn.lock().ok()?;
            conn.execute(
                "INSERT INTO call_rooms (
                  room_code, mirotalk_room, title, room_type, visibility,
                  host_id, host_name, host_peer_id, target_user_id, target_user_name,
                  event_key, event_title, server_mode, music_state_json, participants_json,
                  created_at, updated_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)
                ON CONFLICT(room_code) DO UPDATE SET
                  mirotalk_room = excluded.mirotalk_room,
                  title = excluded.title,
                  room_type = excluded.room_type,
                  visibility = excluded.visibility,
                  host_id = excluded.host_id,
                  host_name = excluded.host_name,
                  host_peer_id = excluded.host_peer_id,
                  target_user_id = excluded.target_user_id,
                  target_user_name = excluded.target_user_name,
                  event_key = excluded.event_key,
                  event_title = excluded.event_title,
                  server_mode = excluded.server_mode,
                  music_state_json = excluded.music_state_json,
                  participants_json = excluded.participants_json,
                  updated_at = excluded.updated_at",
                params![
                    room.room_code,
                    room.mirotalk_room,
                    truncate_chars(&room.title, 120),
                    if room.room_type == "private" { "private" } else { "group" },
                    if room.visibility == "unlisted" { "unlisted" } else { "public" },
                    room.host_id,
                    truncate_chars(&room.host_name, 60),
                    room.host_peer_id,
                    room.target_user_id,
                    truncate_chars(&room.target_user_name, 60),
                    truncate_chars(&room.event_key, 120),
                    truncate_chars(&room.event_title, 160),
                    if room.server_mode == "fallback" { "fallback" } else { "self" },
                    music_json,
                    parts_json,
                    room.created_at,
                    room.updated_at,
                ],
            )
            .ok()?;
        }
        self.get_call_room(&room.room_code)
    }

    pub fn delete_call_room(&self, room_code: &str) {
        if let Ok(conn) = self.conn.lock() {
            let _ = conn.execute("DELETE FROM call_rooms WHERE room_code = ?1", params![room_code]);
        }
    }
}

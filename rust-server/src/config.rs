use std::collections::HashSet;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};

pub const SESSION_COOKIE_NAME: &str = "tanas_session";
pub const REMEMBER_MAX_AGE_SEC: i64 = 30 * 24 * 60 * 60;
pub const EPHEMERAL_TTL_MS: i64 = 24 * 60 * 60 * 1000;
pub const ONLINE_WINDOW_MS: i64 = 2 * 60 * 1000;
pub const CALL_PEER_TTL_MS: i64 = 45 * 1000;
pub const CALL_EMPTY_TTL_MS: i64 = 10 * 60 * 1000;

#[derive(Clone)]
pub struct AppConfig {
    pub root_dir: PathBuf,
    pub data_dir: PathBuf,
    pub local_compat_file: PathBuf,
    pub port: u16,
    pub host: String,
    pub cookie_secure_env: bool,
    pub idle_timeout_ms: Option<u64>,
    pub mirotalk_primary_url: String,
    pub mirotalk_fallback_url: String,
    pub admin_user: String,
    pub admin_password: String,
    pub static_allowlist: HashSet<&'static str>,
}

pub fn load_dot_env(env_path: &Path) {
    let Ok(raw) = fs::read_to_string(env_path) else {
        return;
    };
    for raw_line in raw.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let Some(eq_idx) = line.find('=') else {
            continue;
        };
        let key = line[..eq_idx].trim();
        if key.is_empty() || env::var_os(key).is_some() {
            continue;
        }
        let mut val = line[eq_idx + 1..].trim();
        if (val.starts_with('"') && val.ends_with('"') && val.len() >= 2)
            || (val.starts_with('\'') && val.ends_with('\'') && val.len() >= 2)
        {
            val = &val[1..val.len() - 1];
        }
        env::set_var(key, val);
    }
}

impl AppConfig {
    pub fn from_env() -> Self {
        let root_dir = env::current_dir()
            .unwrap_or_else(|_| PathBuf::from("."))
            .canonicalize()
            .unwrap_or_else(|_| PathBuf::from("."));
        load_dot_env(&root_dir.join(".env"));

        let port = env::var("PORT")
            .ok()
            .and_then(|v| v.parse::<u16>().ok())
            .filter(|&p| p > 0)
            .unwrap_or(58123);

        let host = env::var("HOST")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "0.0.0.0".to_string());

        let data_dir = env::var("DATA_DIR")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(PathBuf::from)
            .map(|p| if p.is_absolute() { p } else { root_dir.join(p) })
            .unwrap_or_else(|| root_dir.join("data"));

        let local_compat_file = root_dir.join("schedule-data.json");

        let cookie_secure_env = env::var("COOKIE_SECURE").ok().as_deref() == Some("1");

        let idle_timeout_ms = match env::var("IDLE_TIMEOUT_SECONDS") {
            Ok(v) => {
                if let Ok(sec) = v.trim().parse::<f64>() {
                    if sec.is_finite() && sec > 0.0 {
                        Some((sec * 1000.0).round().max(1000.0) as u64)
                    } else {
                        None
                    }
                } else {
                    Some(300_000)
                }
            }
            Err(_) => Some(300_000),
        };

        let mirotalk_primary_url = env::var("MIROTALK_PRIMARY_URL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "https://call.tanasserver.pp.ua".to_string())
            .trim_end_matches('/')
            .to_string();

        let mirotalk_fallback_url = env::var("MIROTALK_FALLBACK_URL")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "https://p2p.mirotalk.com".to_string())
            .trim_end_matches('/')
            .to_string();

        let admin_user = env::var("TANAS_ADMIN_USER")
            .unwrap_or_default()
            .trim()
            .to_string();
        let admin_password = env::var("TANAS_ADMIN_PASSWORD").unwrap_or_default();

        let static_allowlist = HashSet::from([
            "index.html",
            "app.js",
            "auth.js",
            "studio.js",
            "call.js",
            "sketchy.js",
            "style.css",
            "logo.png",
        ]);

        Self {
            root_dir,
            data_dir,
            local_compat_file,
            port,
            host,
            cookie_secure_env,
            idle_timeout_ms,
            mirotalk_primary_url,
            mirotalk_fallback_url,
            admin_user,
            admin_password,
            static_allowlist,
        }
    }
}

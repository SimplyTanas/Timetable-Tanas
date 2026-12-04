use crate::config::AppConfig;
use axum::body::Body;
use axum::http::{header, HeaderMap, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use flate2::write::GzEncoder;
use flate2::Compression;
use std::collections::HashMap;
use std::io::Write;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::UNIX_EPOCH;

struct CachedStaticAsset {
    mtime_ms: u128,
    raw_len: u64,
    raw: Vec<u8>,
    gzipped: Option<Vec<u8>>,
    content_type: &'static str,
    is_dynamic_asset: bool,
}

#[derive(Clone)]
pub struct StaticAssetsCache {
    root_dir: PathBuf,
    entries: Arc<Mutex<HashMap<String, CachedStaticAsset>>>,
}

impl StaticAssetsCache {
    pub fn new(root_dir: PathBuf) -> Self {
        Self {
            root_dir,
            entries: Arc::new(Mutex::new(HashMap::new())),
        }
    }
}

fn mime_and_dynamic(ext: &str) -> (&'static str, bool, bool) {
    match ext {
        "html" => ("text/html; charset=utf-8", true, true),
        "js" => ("application/javascript; charset=utf-8", true, true),
        "css" => ("text/css; charset=utf-8", true, true),
        "png" => ("image/png", false, false),
        "jpg" | "jpeg" => ("image/jpeg", false, false),
        "webp" => ("image/webp", false, false),
        "svg" => ("image/svg+xml", false, true),
        "json" => ("application/json; charset=utf-8", false, true),
        "ico" => ("image/x-icon", false, false),
        _ => ("application/octet-stream", false, false),
    }
}

fn client_accepts_gzip(headers: &HeaderMap) -> bool {
    headers
        .get(header::ACCEPT_ENCODING)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_ascii_lowercase().contains("gzip"))
        .unwrap_or(false)
}

pub async fn serve_static_asset(
    cfg: &AppConfig,
    cache: &StaticAssetsCache,
    method: &Method,
    raw_path: &str,
    req_headers: &HeaderMap,
) -> Response {
    if *method != Method::GET && *method != Method::HEAD {
        return (StatusCode::NOT_FOUND, "Not Found").into_response();
    }

    let trimmed = if raw_path == "/" {
        "index.html"
    } else {
        raw_path.trim_start_matches('/')
    };

    if !cfg.static_allowlist.contains(trimmed) {
        return (StatusCode::NOT_FOUND, "Not Found").into_response();
    }

    let file_path = cfg.root_dir.join(trimmed);
    let Ok(meta) = tokio::fs::metadata(&file_path).await else {
        return (StatusCode::NOT_FOUND, "Not Found").into_response();
    };
    if !meta.is_file() {
        return (StatusCode::NOT_FOUND, "Not Found").into_response();
    }

    let mtime_ms = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let raw_len = meta.len();

    let wants_gzip = client_accepts_gzip(req_headers);
    let rel_key = trimmed.to_string();

    {
        let map = cache.entries.lock().unwrap();
        if let Some(cached) = map.get(&rel_key) {
            if cached.mtime_ms == mtime_ms && cached.raw_len == raw_len {
                return build_static_response(cached, wants_gzip, *method == Method::HEAD);
            }
        }
    }

    let Ok(raw) = tokio::fs::read(&file_path).await else {
        return (StatusCode::NOT_FOUND, "Not Found").into_response();
    };

    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let (content_type, is_dynamic_asset, should_gzip) = mime_and_dynamic(&ext);

    let gzipped = if should_gzip && raw.len() >= 512 {
        let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
        if encoder.write_all(&raw).is_ok() {
            encoder.finish().ok()
        } else {
            None
        }
    } else {
        None
    };

    let entry = CachedStaticAsset {
        mtime_ms,
        raw_len,
        raw,
        gzipped,
        content_type,
        is_dynamic_asset,
    };

    let resp = build_static_response(&entry, wants_gzip, *method == Method::HEAD);
    let _ = &cache.root_dir;
    cache.entries.lock().unwrap().insert(rel_key, entry);
    resp
}

fn build_static_response(asset: &CachedStaticAsset, wants_gzip: bool, head_only: bool) -> Response {
    let mut builder = Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, asset.content_type)
        .header(header::VARY, "Accept-Encoding")
        .header("X-Content-Type-Options", "nosniff");

    if asset.is_dynamic_asset {
        builder = builder
            .header(header::CACHE_CONTROL, "no-store, no-cache, must-revalidate, max-age=0")
            .header(header::PRAGMA, "no-cache")
            .header(header::EXPIRES, "0");
    } else {
        builder = builder.header(header::CACHE_CONTROL, "public, max-age=3600");
    }

    if wants_gzip {
        if let Some(gz) = &asset.gzipped {
            builder = builder
                .header(header::CONTENT_ENCODING, "gzip")
                .header(header::CONTENT_LENGTH, gz.len().to_string());
            let body = if head_only {
                Body::empty()
            } else {
                Body::from(gz.clone())
            };
            return builder.body(body).unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response());
        }
    }

    builder = builder.header(header::CONTENT_LENGTH, asset.raw.len().to_string());
    let body = if head_only {
        Body::empty()
    } else {
        Body::from(asset.raw.clone())
    };
    builder.body(body).unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

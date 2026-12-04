mod calls;
mod config;
mod crypto;
mod db;
mod routes;
mod static_assets;
mod youtube;

use crate::calls::CallHub;
use crate::config::AppConfig;
use crate::crypto::get_or_create_vault_key;
use crate::db::{now_ms, Database};
use crate::routes::{build_router, AppState};
use crate::static_assets::StaticAssetsCache;
use crate::youtube::YouTubeService;
use std::collections::HashMap;
use std::env;
use std::io;
use std::net::SocketAddr;
use std::os::unix::io::FromRawFd;
use std::sync::atomic::{AtomicI64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::net::TcpListener;
use tokio::sync::Notify;

fn has_systemd_socket() -> bool {
    let listen_fds = env::var("LISTEN_FDS")
        .ok()
        .and_then(|v| v.parse::<u32>().ok())
        .unwrap_or(0);
    let listen_pid = env::var("LISTEN_PID")
        .ok()
        .and_then(|v| v.parse::<u32>().ok())
        .unwrap_or(0);
    listen_fds >= 1 && listen_pid == std::process::id()
}

fn bind_listener(cfg: &AppConfig) -> io::Result<(TcpListener, bool)> {
    if has_systemd_socket() {
        let std_listener = unsafe { std::net::TcpListener::from_raw_fd(3) };
        std_listener.set_nonblocking(true)?;
        let tokio_listener = TcpListener::from_std(std_listener)?;
        return Ok((tokio_listener, true));
    }

    let addr_str = format!("{}:{}", cfg.host, cfg.port);
    let std_listener = std::net::TcpListener::bind(&addr_str)?;
    std_listener.set_nonblocking(true)?;
    let tokio_listener = TcpListener::from_std(std_listener)?;
    Ok((tokio_listener, false))
}

#[tokio::main]
async fn main() {
    let cfg = AppConfig::from_env();
    let db = match Database::open(&cfg) {
        Ok(d) => d,
        Err(err) => {
            eprintln!("[tanas-rust] Failed to open SQLite database: {err}");
            std::process::exit(1);
        }
    };
    let vault_key = get_or_create_vault_key(&cfg.data_dir);
    let calls = CallHub::new(db.clone(), cfg.clone());
    let yt = YouTubeService::new();
    let static_cache = StaticAssetsCache::new(cfg.root_dir.clone());

    let state = AppState {
        cfg: cfg.clone(),
        db,
        vault_key,
        calls: calls.clone(),
        yt,
        static_cache,
        auth_rate_map: Arc::new(Mutex::new(HashMap::new())),
        seen_throttle_map: Arc::new(Mutex::new(HashMap::new())),
        active_streams: Arc::new(AtomicUsize::new(0)),
        last_activity_ms: Arc::new(AtomicI64::new(now_ms())),
    };
    state.ensure_default_admin();

    let (listener, activated_via_systemd) = match bind_listener(&cfg) {
        Ok(res) => res,
        Err(err) => {
            eprintln!("[tanas-rust] Failed to bind listener: {err}");
            std::process::exit(1);
        }
    };

    let idle_sec_display = cfg
        .idle_timeout_ms
        .map(|ms| ms / 1000)
        .unwrap_or(0);
    if activated_via_systemd {
        println!(
            "[tanas-rust] Activated via systemd socket fd=3 (storage: sqlite, idle shutdown: {}s)",
            idle_sec_display
        );
    } else {
        println!(
            "[tanas-rust] Listening on http://{}:{} (storage: sqlite, idle shutdown: {}s)",
            cfg.host, cfg.port, idle_sec_display
        );
    }

    let shutdown_notify = Arc::new(Notify::new());

    if let Some(idle_ms) = cfg.idle_timeout_ms {
        let st_idle = state.clone();
        let notify_idle = shutdown_notify.clone();
        let check_every = (idle_ms / 4).clamp(500, 15_000);
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_millis(check_every));
            interval.tick().await;
            loop {
                interval.tick().await;
                if st_idle.active_streams.load(Ordering::Relaxed) > 0 {
                    st_idle.touch_activity();
                    continue;
                }
                let elapsed = (now_ms() - st_idle.last_activity_ms.load(Ordering::Relaxed)).max(0) as u64;
                if elapsed >= idle_ms {
                    println!(
                        "[tanas-rust] Idle for {}s with no active connections; shutting down cleanly.",
                        elapsed / 1000
                    );
                    notify_idle.notify_waiters();
                    break;
                }
            }
        });
    }

    let notify_sig = shutdown_notify.clone();
    tokio::spawn(async move {
        #[cfg(unix)]
        {
            use tokio::signal::unix::{signal, SignalKind};
            let mut sigterm = signal(SignalKind::terminate()).expect("sigterm handler");
            let mut sigint = signal(SignalKind::interrupt()).expect("sigint handler");
            tokio::select! {
                _ = sigterm.recv() => { println!("[tanas-rust] Received SIGTERM; shutting down cleanly."); }
                _ = sigint.recv() => { println!("[tanas-rust] Received SIGINT; shutting down cleanly."); }
            }
        }
        #[cfg(not(unix))]
        {
            let _ = tokio::signal::ctrl_c().await;
        }
        notify_sig.notify_waiters();
    });

    let app = build_router(state).into_make_service_with_connect_info::<SocketAddr>();
    let notify_wait = shutdown_notify.clone();

    let server_fut = axum::serve(listener, app).with_graceful_shutdown(async move {
        notify_wait.notified().await;
    });

    if let Err(err) = server_fut.await {
        eprintln!("[tanas-rust] Server error: {err}");
    }

    calls.flush_all_hot_rooms();
}

use crate::db::now_ms;
use serde::Serialize;
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use url::form_urlencoded;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct YtSearchItem {
    pub id: String,
    pub title: String,
    pub channel: String,
    pub duration: String,
    pub duration_sec: u64,
    pub watch_url: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct YtRelatedItem {
    pub id: String,
    pub title: String,
    pub channel: String,
    pub duration: String,
    pub watch_url: String,
}

struct CacheEntry<T> {
    items: Vec<T>,
    expires_at_ms: i64,
}

struct RateEntry {
    count: u32,
    reset_at_ms: i64,
}

#[derive(Clone)]
pub struct YouTubeService {
    search_cache: Arc<Mutex<HashMap<String, CacheEntry<YtSearchItem>>>>,
    related_cache: Arc<Mutex<HashMap<String, CacheEntry<YtRelatedItem>>>>,
    rate_map: Arc<Mutex<HashMap<String, RateEntry>>>,
    agent: ureq::Agent,
}

impl YouTubeService {
    pub fn new() -> Self {
        let agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_millis(6500))
            .build();
        Self {
            search_cache: Arc::new(Mutex::new(HashMap::new())),
            related_cache: Arc::new(Mutex::new(HashMap::new())),
            rate_map: Arc::new(Mutex::new(HashMap::new())),
            agent,
        }
    }

    pub fn check_rate_limit(&self, client_ip: &str) -> bool {
        let now = now_ms();
        let mut map = self.rate_map.lock().unwrap();
        let entry = map
            .entry(client_ip.to_string())
            .or_insert(RateEntry {
                count: 0,
                reset_at_ms: now + 60_000,
            });
        if now > entry.reset_at_ms {
            entry.count = 0;
            entry.reset_at_ms = now + 60_000;
        }
        entry.count += 1;
        entry.count <= 40
    }

    pub async fn search(&self, raw_query: &str) -> Vec<YtSearchItem> {
        let q: String = raw_query.trim().chars().take(120).collect();
        if q.is_empty() {
            return Vec::new();
        }
        let cache_key = q.to_lowercase();
        let now = now_ms();
        {
            let cache = self.search_cache.lock().unwrap();
            if let Some(hit) = cache.get(&cache_key) {
                if hit.expires_at_ms > now {
                    return hit.items.clone();
                }
            }
        }

        let agent = self.agent.clone();
        let q_clone = q.clone();
        let res = tokio::task::spawn_blocking(move || fetch_and_parse_search(&agent, &q_clone))
            .await
            .unwrap_or_default();

        if !res.is_empty() {
            let mut cache = self.search_cache.lock().unwrap();
            let now2 = now_ms();
            cache.retain(|_, v| v.expires_at_ms > now2);
            while cache.len() >= 60 {
                if let Some(first_key) = cache.keys().next().cloned() {
                    cache.remove(&first_key);
                } else {
                    break;
                }
            }
            cache.insert(
                cache_key,
                CacheEntry {
                    items: res.clone(),
                    expires_at_ms: now2 + 10 * 60 * 1000,
                },
            );
        }
        res
    }

    pub async fn related(&self, video_id: &str) -> Vec<YtRelatedItem> {
        if !is_valid_yt_id(video_id) {
            return Vec::new();
        }
        let now = now_ms();
        {
            let cache = self.related_cache.lock().unwrap();
            if let Some(hit) = cache.get(video_id) {
                if hit.expires_at_ms > now {
                    return hit.items.clone();
                }
            }
        }

        let agent = self.agent.clone();
        let vid = video_id.to_string();
        let res = tokio::task::spawn_blocking(move || fetch_and_parse_related(&agent, &vid))
            .await
            .unwrap_or_default();

        if !res.is_empty() {
            let mut cache = self.related_cache.lock().unwrap();
            let now2 = now_ms();
            cache.retain(|_, v| v.expires_at_ms > now2);
            while cache.len() >= 50 {
                if let Some(first_key) = cache.keys().next().cloned() {
                    cache.remove(&first_key);
                } else {
                    break;
                }
            }
            cache.insert(
                video_id.to_string(),
                CacheEntry {
                    items: res.clone(),
                    expires_at_ms: now2 + 10 * 60 * 1000,
                },
            );
        }
        res
    }
}

pub fn is_valid_yt_id(s: &str) -> bool {
    s.len() == 11
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

pub fn extract_yt_initial_data(html: &str) -> Option<Value> {
    const MARKER: &str = "var ytInitialData = ";
    let start_idx = html.find(MARKER)? + MARKER.len();
    let rest = &html[start_idx..];
    let end_idx = rest.find(";</script>")?;
    let json_slice = rest[..end_idx].trim();
    serde_json::from_str::<Value>(json_slice).ok()
}

pub fn parse_yt_duration_sec(txt: &str) -> u64 {
    let trimmed = txt.trim();
    if trimmed.is_empty() {
        return 0;
    }
    let mut total: u64 = 0;
    for part in trimmed.split(':') {
        let Ok(n) = part.trim().parse::<u64>() else {
            return 0;
        };
        total = total.saturating_mul(60).saturating_add(n);
    }
    total
}

fn contains_long_mix_keyword(lower: &str) -> bool {
    [
        "playlist",
        "tuyển tập",
        "tuyen tap",
        "liên khúc",
        "lien khuc",
        "nonstop",
        "full album",
        "mixtape",
    ]
    .iter()
    .any(|kw| lower.contains(kw))
}

fn query_wants_long_mix(q: &str) -> bool {
    let lower = q.to_lowercase();
    contains_long_mix_keyword(&lower)
        || lower.contains("mix")
        || lower.contains("album")
        || lower.contains("1h")
        || lower.contains("1 giờ")
        || lower.contains("1 hour")
        || lower.contains("2h")
        || lower.contains("2 giờ")
        || lower.contains("2 hour")
}

fn fetch_html(agent: &ureq::Agent, url: &str) -> Option<String> {
    let resp = agent
        .get(url)
        .set(
            "User-Agent",
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        )
        .set("Accept-Language", "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7")
        .call()
        .ok()?;
    if resp.status() != 200 {
        return None;
    }
    resp.into_string().ok()
}

pub fn parse_search_initial_data(data: &Value, q: &str) -> Vec<YtSearchItem> {
    let Some(contents) = data
        .pointer("/contents/twoColumnSearchResultsRenderer/primaryContents/sectionListRenderer/contents")
        .and_then(|v| v.as_array())
    else {
        return Vec::new();
    };

    let wants_mix = query_wants_long_mix(q);
    let mut seen = HashSet::new();
    let mut short_single_tracks = Vec::new();
    let mut long_or_mix_tracks = Vec::new();
    let mut live_archive_fallback = Vec::new();

    for sec in contents {
        let Some(arr) = sec
            .pointer("/itemSectionRenderer/contents")
            .and_then(|v| v.as_array())
        else {
            continue;
        };
        for c in arr {
            let Some(vr) = c.get("videoRenderer") else {
                continue;
            };
            if vr.get("upcomingEventData").is_some() {
                continue;
            }
            let Some(vid) = vr.get("videoId").and_then(|v| v.as_str()) else {
                continue;
            };
            if !is_valid_yt_id(vid) {
                continue;
            }
            let duration = vr
                .pointer("/lengthText/simpleText")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let is_live_badge = vr
                .get("badges")
                .and_then(|v| v.as_array())
                .map(|bs| {
                    bs.iter().any(|b| {
                        let lbl = b
                            .pointer("/metadataBadgeRenderer/label")
                            .or_else(|| b.pointer("/metadataBadgeRenderer/style"))
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .to_lowercase();
                        lbl.contains("live") || lbl.contains("trực tiếp")
                    })
                })
                .unwrap_or(false);
            let is_live_overlay = vr
                .get("thumbnailOverlays")
                .and_then(|v| v.as_array())
                .map(|ov| {
                    ov.iter().any(|o| {
                        o.pointer("/thumbnailOverlayTimeStatusRenderer/style")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .eq_ignore_ascii_case("LIVE")
                    })
                })
                .unwrap_or(false);
            if duration.is_empty() || is_live_badge || is_live_overlay {
                continue;
            }
            if !seen.insert(vid.to_string()) {
                continue;
            }

            let title = vr
                .pointer("/title/runs")
                .and_then(|v| v.as_array())
                .map(|runs| {
                    runs.iter()
                        .filter_map(|r| r.get("text").and_then(|t| t.as_str()))
                        .collect::<String>()
                        .trim()
                        .to_string()
                })
                .filter(|s| !s.is_empty())
                .or_else(|| {
                    vr.pointer("/title/simpleText")
                        .and_then(|v| v.as_str())
                        .map(|s| s.trim().to_string())
                })
                .unwrap_or_else(|| format!("Video {vid}"));

            let channel = vr
                .pointer("/ownerText/runs/0/text")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();

            let duration_sec = parse_yt_duration_sec(&duration);
            let lower_title = title.to_lowercase();
            let is_long_mix = duration_sec > 900 || contains_long_mix_keyword(&lower_title);
            let item = YtSearchItem {
                id: vid.to_string(),
                title,
                channel,
                duration,
                duration_sec,
                watch_url: format!("https://www.youtube.com/watch?v={vid}"),
            };

            if lower_title.contains("livestream") || lower_title.contains("trực tiếp") {
                live_archive_fallback.push(item);
            } else if !wants_mix && is_long_mix {
                long_or_mix_tracks.push(item);
            } else {
                short_single_tracks.push(item);
            }
            if short_single_tracks.len() + long_or_mix_tracks.len() >= 16 {
                break;
            }
        }
        if short_single_tracks.len() + long_or_mix_tracks.len() >= 16 {
            break;
        }
    }

    short_single_tracks.extend(long_or_mix_tracks);
    short_single_tracks.extend(live_archive_fallback);
    short_single_tracks.truncate(12);
    short_single_tracks
}

fn fetch_and_parse_search(agent: &ureq::Agent, q: &str) -> Vec<YtSearchItem> {
    let encoded: String = form_urlencoded::byte_serialize(q.as_bytes()).collect();
    let url = format!("https://www.youtube.com/results?search_query={encoded}");
    let Some(html) = fetch_html(agent, &url) else {
        return Vec::new();
    };
    let Some(data) = extract_yt_initial_data(&html) else {
        return Vec::new();
    };
    parse_search_initial_data(&data, q)
}

fn fetch_and_parse_related(agent: &ureq::Agent, video_id: &str) -> Vec<YtRelatedItem> {
    let encoded: String = form_urlencoded::byte_serialize(video_id.as_bytes()).collect();
    let url = format!("https://www.youtube.com/watch?v={encoded}");
    let Some(html) = fetch_html(agent, &url) else {
        return Vec::new();
    };
    let Some(data) = extract_yt_initial_data(&html) else {
        return Vec::new();
    };
    let Some(results) = data
        .pointer("/contents/twoColumnWatchNextResults/secondaryResults/secondaryResults/results")
        .and_then(|v| v.as_array())
    else {
        return Vec::new();
    };

    let mut seen = HashSet::from([video_id.to_string()]);
    let mut items = Vec::new();

    for sec in results {
        let mut fallback_slice = Vec::new();
        let nodes: &[Value] = if let Some(arr) = sec.pointer("/itemSectionRenderer/contents").and_then(|v| v.as_array()) {
            arr.as_slice()
        } else {
            fallback_slice.push(sec.clone());
            fallback_slice.as_slice()
        };

        for node in nodes {
            if let Some(lv) = node.get("lockupViewModel") {
                let Some(cid) = lv.get("contentId").and_then(|v| v.as_str()) else {
                    continue;
                };
                if !is_valid_yt_id(cid) {
                    continue;
                }
                if let Some(ct) = lv.get("contentType").and_then(|v| v.as_str()) {
                    if ct != "LOCKUP_CONTENT_TYPE_VIDEO" {
                        continue;
                    }
                }
                if seen.contains(cid) {
                    continue;
                }
                let badge_text = lv
                    .pointer("/contentImage/thumbnailViewModel/overlays")
                    .and_then(|v| v.as_array())
                    .and_then(|overlays| {
                        overlays.iter().find_map(|o| {
                            o.pointer("/thumbnailBottomOverlayViewModel/badges")
                                .and_then(|b| b.as_array())
                                .and_then(|badges| {
                                    badges.iter().find_map(|b| {
                                        let t = b.pointer("/thumbnailBadgeViewModel/text")?.as_str()?;
                                        if t.contains(':') {
                                            Some(t.to_string())
                                        } else {
                                            None
                                        }
                                    })
                                })
                        })
                    })
                    .unwrap_or_default();
                if badge_text.is_empty() {
                    continue;
                }
                let title = lv
                    .pointer("/metadata/lockupMetadataViewModel/title/content")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                if title.to_lowercase().contains("livestream") {
                    continue;
                }
                seen.insert(cid.to_string());
                let channel = lv
                    .pointer("/metadata/lockupMetadataViewModel/metadata/contentMetadataViewModel/metadataRows/0/metadataParts/0/text/content")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                items.push(YtRelatedItem {
                    id: cid.to_string(),
                    title: if title.is_empty() {
                        format!("Video {cid}")
                    } else {
                        title
                    },
                    channel,
                    duration: badge_text,
                    watch_url: format!("https://www.youtube.com/watch?v={cid}"),
                });
            } else if let Some(cv) = node.get("compactVideoRenderer") {
                let Some(vid) = cv.get("videoId").and_then(|v| v.as_str()) else {
                    continue;
                };
                if !is_valid_yt_id(vid) || seen.contains(vid) {
                    continue;
                }
                let duration = cv
                    .pointer("/lengthText/simpleText")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                if duration.is_empty() {
                    continue;
                }
                seen.insert(vid.to_string());
                let title = cv
                    .pointer("/title/simpleText")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string())
                    .or_else(|| {
                        cv.pointer("/title/runs")
                            .and_then(|v| v.as_array())
                            .map(|runs| {
                                runs.iter()
                                    .filter_map(|r| r.get("text").and_then(|t| t.as_str()))
                                    .collect::<String>()
                            })
                    })
                    .unwrap_or_default();
                let channel = cv
                    .pointer("/longBylineText/runs/0/text")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                items.push(YtRelatedItem {
                    id: vid.to_string(),
                    title: if title.is_empty() {
                        format!("Video {vid}")
                    } else {
                        title
                    },
                    channel,
                    duration,
                    watch_url: format!("https://www.youtube.com/watch?v={vid}"),
                });
            }
            if items.len() >= 15 {
                break;
            }
        }
        if items.len() >= 15 {
            break;
        }
    }
    items
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prefers_short_single_track_over_long_mix() {
        let sample = serde_json::json!({
            "contents": {
                "twoColumnSearchResultsRenderer": {
                    "primaryContents": {
                        "sectionListRenderer": {
                            "contents": [{
                                "itemSectionRenderer": {
                                    "contents": [
                                        {
                                            "videoRenderer": {
                                                "videoId": "niNPnTlqsK8",
                                                "title": { "runs": [{ "text": "Buitruonglinh Playlist | Full" }] },
                                                "ownerText": { "runs": [{ "text": "Mix" }] },
                                                "lengthText": { "simpleText": "1:32:45" }
                                            }
                                        },
                                        {
                                            "videoRenderer": {
                                                "videoId": "69ZDBWoj5YM",
                                                "title": { "runs": [{ "text": "Giờ Thì / buitruonglinh" }] },
                                                "ownerText": { "runs": [{ "text": "buitruonglinh" }] },
                                                "lengthText": { "simpleText": "3:58" }
                                            }
                                        }
                                    ]
                                }
                            }]
                        }
                    }
                }
            }
        });
        let parsed = parse_search_initial_data(&sample, "buitruonglinh");
        assert_eq!(parsed.len(), 2);
        assert_eq!(parsed[0].id, "69ZDBWoj5YM");
        assert_eq!(parsed[0].duration_sec, 238);
        assert_eq!(parsed[1].id, "niNPnTlqsK8");
    }
}

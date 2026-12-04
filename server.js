/**
 * Thời Gian Biểu Tanas — Production Fullstack Server
 * Pure Node.js HTTP server powered by SQLite (`node:sqlite` via db.js, JSON fallback) providing:
 * - Static frontend asset serving (strict allowlist)
 * - Cookie/Bearer Auth API (Register, Login, Logout, Profile/Password update, Session Check)
 *   with 30-day "Remember Me" persistence
 * - Per-user schedule & preferences persistence in DATA_DIR/tanas.db (or schedules/<userId>.json)
 * - Loopback-only /api/data endpoint for local Windows .bat compatibility
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createStorage } = require('./db');

const ROOT = path.resolve(__dirname);
const PORT = Number(process.env.PORT) || 58123;
const HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const LOCAL_COMPAT_FILE = path.join(ROOT, 'schedule-data.json');

const SESSION_COOKIE_NAME = 'tanas_session';
const REMEMBER_MAX_AGE_SEC = 30 * 24 * 60 * 60; // 30 days
const EPHEMERAL_TTL_MS = 24 * 60 * 60 * 1000;  // 24 hours fallback TTL for non-remembered sessions
const ONLINE_WINDOW_MS = 2 * 60 * 1000;        // 2 minutes active window for Online indicator
const MIROTALK_PRIMARY_URL = (process.env.MIROTALK_PRIMARY_URL || 'https://call.tanasserver.pp.ua').replace(/\/+$/, '');
const MIROTALK_FALLBACK_URL = (process.env.MIROTALK_FALLBACK_URL || 'https://p2p.mirotalk.com').replace(/\/+$/, '');
const CALL_PEER_TTL_MS = 45 * 1000;
const CALL_EMPTY_TTL_MS = 10 * 60 * 1000;

const STATIC_ALLOWLIST = new Set([
  'index.html',
  'app.js',
  'auth.js',
  'studio.js',
  'call.js',
  'sketchy.js',
  'style.css',
  'logo.png'
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon'
};

// In-memory rate limiter for auth endpoints
const authRateMap = new Map();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = crypto.scryptSync(String(password), salt, expected.length);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch (_) {
    return false;
  }
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function getOrCreateVaultKey(dirPath) {
  const keyFile = path.join(dirPath, '.vault.key');
  try {
    if (fs.existsSync(keyFile)) {
      const hex = fs.readFileSync(keyFile, 'utf8').trim();
      if (/^[0-9a-f]{64}$/i.test(hex)) {
        return Buffer.from(hex, 'hex');
      }
    }
  } catch (_) {}
  const key = crypto.randomBytes(32);
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    fs.writeFileSync(keyFile, key.toString('hex'), { encoding: 'utf8', mode: 0o600 });
  } catch (_) {}
  return key;
}

function encryptVaultText(vaultKey, plaintext) {
  const clean = String(plaintext || '');
  if (!clean) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', vaultKey, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptVaultText(vaultKey, payload) {
  const raw = String(payload || '');
  if (!raw || !raw.startsWith('v1:')) return '';
  try {
    const [, ivHex, tagHex, dataHex] = raw.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', vaultKey, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const plain = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return plain.toString('utf8');
  } catch (_) {
    return '';
  }
}

function maskApiKey(rawKey) {
  const k = String(rawKey || '').trim();
  if (!k) return '';
  if (k.length <= 8) return `••••${k.slice(-2)}`;
  return `${k.slice(0, 6)}••••${k.slice(-4)}`;
}

function formatLocalDayStr(tsOrIso) {
  const d = new Date(tsOrIso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach(part => {
    const eq = part.indexOf('=');
    if (eq === -1) return;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (!key) return;
    try {
      out[key] = decodeURIComponent(val);
    } catch (_) {
      out[key] = val;
    }
  });
  return out;
}

function isSecureRequest(req) {
  if (process.env.COOKIE_SECURE === '1') return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}

function buildSessionCookie(req, token, rememberMe, expiresAtMs) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax'
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${REMEMBER_MAX_AGE_SEC}`);
    parts.push(`Expires=${new Date(expiresAtMs).toUTCString()}`);
  }
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function buildClearCookie(req) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT'
  ];
  if (isSecureRequest(req)) parts.push('Secure');
  return parts.join('; ');
}

function isLoopbackIp(req) {
  if (req.headers['x-forwarded-for']) return false;
  const addr = req.socket?.remoteAddress || '';
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(JSON.stringify(payload));
}

function readBodyJson(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        err.status = 413;
        req.destroy();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (_) {
        const err = new Error('INVALID_JSON');
        err.status = 400;
        reject(err);
      }
    });
    req.on('error', err => reject(err));
  });
}

function checkRateLimit(ip) {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const entry = authRateMap.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  authRateMap.set(ip, entry);
  return entry.count <= 30;
}

function extractAuthToken(req) {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) return cookies[SESSION_COOKIE_NAME];
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

function createTanasServer(dataDir = DATA_DIR) {
  const store = createStorage(dataDir);
  const vaultKey = getOrCreateVaultKey(dataDir);
  const seenThrottleMap = new Map();
  const ytSearchCache = new Map();
  const ytRelatedCache = new Map();
  const ytSearchRateMap = new Map();
  const callSseClients = new Set();
  const callWsClients = new Set();
  const hotCallRooms = new Map();
  const hotRoomFlushTimers = new Map();
  const configuredAdminUser = String(process.env.TANAS_ADMIN_USER || '').trim();

  function getLatestCallRoom(roomCode) {
    const code = String(roomCode || '').trim();
    if (!code) return null;
    if (hotCallRooms.has(code)) return hotCallRooms.get(code);
    const loaded = store.getCallRoom(code);
    if (loaded) hotCallRooms.set(code, loaded);
    return loaded;
  }

  function flushHotRoom(roomCode) {
    const code = String(roomCode || '').trim();
    if (!code) return;
    const t = hotRoomFlushTimers.get(code);
    if (t) {
      clearTimeout(t);
      hotRoomFlushTimers.delete(code);
    }
    const room = hotCallRooms.get(code);
    if (room) {
      try {
        store.upsertCallRoom(room);
      } catch (_) {}
    }
  }

  function scheduleHotRoomFlush(roomCode, delayMs = 450) {
    const code = String(roomCode || '').trim();
    if (!code) return;
    const prev = hotRoomFlushTimers.get(code);
    if (prev) clearTimeout(prev);
    const timer = setTimeout(() => {
      hotRoomFlushTimers.delete(code);
      flushHotRoom(code);
    }, delayMs);
    if (typeof timer.unref === 'function') timer.unref();
    hotRoomFlushTimers.set(code, timer);
  }

  function deleteHotRoomState(roomCode) {
    const code = String(roomCode || '').trim();
    if (!code) return;
    const t = hotRoomFlushTimers.get(code);
    if (t) {
      clearTimeout(t);
      hotRoomFlushTimers.delete(code);
    }
    hotCallRooms.delete(code);
    store.deleteCallRoom(code);
  }

  function buildWsTextFrame(text) {
    const payload = Buffer.from(String(text || ''), 'utf8');
    const len = payload.length;
    if (len < 126) {
      const hdr = Buffer.allocUnsafe(2);
      hdr[0] = 0x81;
      hdr[1] = len;
      return Buffer.concat([hdr, payload]);
    }
    if (len < 65536) {
      const hdr = Buffer.allocUnsafe(4);
      hdr[0] = 0x81;
      hdr[1] = 126;
      hdr.writeUInt16BE(len, 2);
      return Buffer.concat([hdr, payload]);
    }
    const hdr = Buffer.allocUnsafe(10);
    hdr[0] = 0x81;
    hdr[1] = 127;
    hdr.writeBigUInt64BE(BigInt(len), 2);
    return Buffer.concat([hdr, payload]);
  }

  function sendWsJson(client, obj) {
    if (!client || !client.socket || client.socket.destroyed || !client.socket.writable) return false;
    try {
      client.socket.write(buildWsTextFrame(JSON.stringify(obj)));
      return true;
    } catch (_) {
      return false;
    }
  }

  function broadcastWsCallEvent(eventName, payload, filterFn = null) {
    if (callWsClients.size === 0) return;
    const frame = buildWsTextFrame(JSON.stringify({ type: eventName, ...payload }));
    for (const client of Array.from(callWsClients)) {
      if (filterFn && !filterFn(client)) continue;
      if (!client.socket || client.socket.destroyed || !client.socket.writable) {
        callWsClients.delete(client);
        continue;
      }
      try {
        client.socket.write(frame);
      } catch (_) {
        callWsClients.delete(client);
      }
    }
  }

  function sanitizeRoomSlug(raw, fallbackPrefix = 'tanas') {
    const clean = String(raw || '').toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
    return clean || `${fallbackPrefix}-${crypto.randomBytes(3).toString('hex')}`;
  }

  function sanitizeHttpUrl(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    try {
      const u = new URL(s);
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString().slice(0, 600);
    } catch (_) {}
    return '';
  }

  function isRoomHostCaller(room, peerId, auth) {
    if (!room) return false;
    if (peerId && room.hostPeerId && room.hostPeerId === peerId) return true;
    if (auth && room.hostId && auth.user.id === room.hostId) return true;
    return false;
  }

  function pruneCallRooms(now = Date.now()) {
    const rooms = store.listCallRooms().map(r => (r && hotCallRooms.has(r.roomCode) ? hotCallRooms.get(r.roomCode) : r));
    const alive = [];
    for (const room of rooms) {
      const activePeers = (room.participants || []).filter(p => p && p.peerId && (now - (Number(p.lastSeenAt) || 0) <= CALL_PEER_TTL_MS));
      const changed = activePeers.length !== (room.participants || []).length;
      if (activePeers.length === 0) {
        const ageMs = now - (Number(room.updatedAt) || 0);
        const maxEmptyMs = room.eventKey ? (7 * 24 * 60 * 60 * 1000) : (room.roomType === 'private' ? 3 * 60 * 1000 : CALL_EMPTY_TTL_MS);
        if (ageMs > maxEmptyMs) {
          deleteHotRoomState(room.roomCode);
          continue;
        }
      }
      if (changed) {
        if (activePeers.length > 0 && !activePeers.some(p => p.peerId === room.hostPeerId)) {
          activePeers[0].isHost = true;
          room.hostPeerId = activePeers[0].peerId;
        }
        room.participants = activePeers;
        const saved = store.upsertCallRoom(room);
        hotCallRooms.set(saved.roomCode, saved);
        alive.push(saved);
      } else {
        alive.push(room);
      }
    }
    return alive;
  }

  function serializeCallRoom(room, viewerUserId = '') {
    if (!room) return null;
    const peers = Array.isArray(room.participants) ? room.participants : [];
    return {
      roomCode: room.roomCode,
      mirotalkRoom: room.mirotalkRoom,
      title: room.title,
      roomType: room.roomType,
      visibility: room.visibility,
      hostId: room.hostId,
      hostName: room.hostName,
      hostPeerId: room.hostPeerId,
      targetUserId: room.targetUserId,
      targetUserName: room.targetUserName,
      eventKey: room.eventKey,
      eventTitle: room.eventTitle,
      serverMode: room.serverMode === 'fallback' ? 'fallback' : 'self',
      musicState: room.musicState,
      participants: peers.map(p => ({
        peerId: p.peerId,
        userId: p.userId,
        displayName: p.displayName,
        isHost: Boolean(p.isHost || p.peerId === room.hostPeerId)
      })),
      participantCount: peers.length,
      isInvited: Boolean(viewerUserId && room.targetUserId && room.targetUserId === viewerUserId),
      updatedAt: room.updatedAt
    };
  }

  function broadcastCallEvent(eventName, payload, filterFn = null) {
    broadcastWsCallEvent(eventName, payload, filterFn);
    const chunk = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of Array.from(callSseClients)) {
      if (filterFn && !filterFn(client)) continue;
      try {
        client.res.write(chunk);
      } catch (_) {
        try { if (client.hbTimer) clearInterval(client.hbTimer); } catch (_e) {}
        callSseClients.delete(client);
      }
    }
  }

  function applyRoomMusicCommand(roomCode, peerId, auth, body = {}) {
    const user = (auth && !auth.banned) ? auth.user : null;
    const room = getLatestCallRoom(roomCode);
    if (!room) {
      return { ok: false, status: 404, error: 'Phòng gọi không tồn tại.' };
    }

    const callerIsHost = isRoomHostCaller(room, peerId, (auth && !auth.banned) ? auth : null);
    const action = String(body.action || 'sync').trim();
    if (action === 'toggle_host_lock' && !callerIsHost) {
      return { ok: false, status: 403, error: 'Chỉ chủ phòng mới có quyền khóa/mở quyền chỉnh nhạc.' };
    }
    if (action !== 'toggle_host_lock' && room.musicState.hostOnlyControl && !callerIsHost) {
      return { ok: false, status: 403, error: 'Chủ phòng đã bật chế độ chỉ chủ phòng được chỉnh nhạc.' };
    }

    const now = Date.now();
    const prev = room.musicState || {};
    const nextSource = ['youtube', 'mp3', 'ambient'].includes(body.source) ? body.source : (prev.source || 'youtube');
    const nextTrackId = typeof body.trackId === 'string' ? body.trackId.trim().slice(0, 64) : (prev.trackId || '');
    const nextTrackUrl = typeof body.trackUrl === 'string' ? sanitizeHttpUrl(body.trackUrl) : (prev.trackUrl || '');
    const nextTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 180) : (prev.title || '');
    let nextIsPlaying = typeof body.isPlaying === 'boolean' ? body.isPlaying : Boolean(prev.isPlaying);
    let nextPos = (body.positionSec !== undefined && body.positionSec !== null && !isNaN(Number(body.positionSec)))
      ? Math.max(0, Number(body.positionSec))
      : (prev.isPlaying ? Math.max(0, (Number(prev.positionSec) || 0) + (now - (Number(prev.updatedAtMs) || now)) / 1000) : (Number(prev.positionSec) || 0));

    if (action === 'pause') nextIsPlaying = false;
    if (action === 'play') nextIsPlaying = true;
    if (action === 'change') {
      nextPos = Number(body.positionSec) || 0;
      nextIsPlaying = body.isPlaying !== false;
    }

    const updatedMusic = {
      source: nextSource,
      trackId: nextTrackId,
      trackUrl: nextTrackUrl,
      title: nextTitle,
      isPlaying: nextIsPlaying,
      positionSec: Number(nextPos.toFixed(2)),
      updatedAtMs: now,
      updatedBy: String(body.displayName || user?.displayName || user?.username || 'Thành viên').slice(0, 60),
      hostOnlyControl: action === 'toggle_host_lock'
        ? Boolean(body.hostOnlyControl)
        : Boolean(prev.hostOnlyControl),
      seq: (Number(prev.seq) || 0) + 1
    };

    room.musicState = updatedMusic;
    room.updatedAt = now;
    hotCallRooms.set(room.roomCode, room);

    // Flush critical mutations immediately; debounce rapid pause/play/seek disk writes to avoid IO stall
    if (action === 'change' || action === 'toggle_host_lock') {
      flushHotRoom(room.roomCode);
    } else {
      scheduleHotRoomFlush(room.roomCode, 450);
    }

    const serialized = serializeCallRoom(room, user ? user.id : '');
    broadcastCallEvent('music_sync', {
      roomCode: room.roomCode,
      action,
      sourcePeerId: peerId,
      reqId: typeof body.reqId === 'string' ? body.reqId.slice(0, 64) : undefined,
      musicState: room.musicState,
      serverTime: now
    }, c => c.roomCode === room.roomCode);

    // Only notify lobby on track title changes (never storm GET /api/calls/rooms on seek/pause/play)
    if (action === 'change') {
      broadcastCallEvent('lobby_update', { room: serialized, serverTime: now });
    }
    return { ok: true, status: 200, serverTime: now, room: serialized };
  }

  function getCallConfigPayload() {
    return {
      primaryUrl: MIROTALK_PRIMARY_URL,
      fallbackUrl: MIROTALK_FALLBACK_URL,
      timeoutMs: 3000
    };
  }

  function setBoundedCache(cacheMap, key, items, maxSize = 60) {
    const now = Date.now();
    for (const [k, v] of cacheMap.entries()) {
      if (!v || v.expiresAt <= now) cacheMap.delete(k);
    }
    while (cacheMap.size >= maxSize) {
      const oldestKey = cacheMap.keys().next().value;
      if (!oldestKey) break;
      cacheMap.delete(oldestKey);
    }
    cacheMap.set(key, { items, expiresAt: now + 10 * 60 * 1000 });
  }

  function checkYtRateLimit(req) {
    const clientIp = String(req.socket?.remoteAddress || 'unknown');
    const now = Date.now();
    const rateEntry = ytSearchRateMap.get(clientIp) || { count: 0, resetAt: now + 60 * 1000 };
    if (now > rateEntry.resetAt) {
      rateEntry.count = 0;
      rateEntry.resetAt = now + 60 * 1000;
    }
    rateEntry.count += 1;
    ytSearchRateMap.set(clientIp, rateEntry);
    return rateEntry.count <= 40;
  }

  async function searchYouTubeVideos(rawQuery) {
    const q = String(rawQuery || '').trim().slice(0, 120);
    if (!q) return [];

    const cacheKey = q.toLowerCase();
    const cached = ytSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.items;
    }

    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7'
      },
      signal: AbortSignal.timeout(6500)
    });
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]);
    const contents = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    const seen = new Set();
    const parseYtDurationSec = (txt) => {
      const parts = String(txt || '').trim().split(':').map(n => parseInt(n, 10));
      if (!parts.length || parts.some(n => !Number.isFinite(n) || n < 0)) return 0;
      return parts.reduce((acc, v) => acc * 60 + v, 0);
    };
    const queryWantsLongMix = /\b(playlist|tuyển tập|tuyen tap|liên khúc|lien khuc|nonstop|mix|album|1\s*(?:h|giờ|hour)|2\s*(?:h|giờ|hour))\b/i.test(q);
    const shortSingleTracks = [];
    const longOrMixTracks = [];
    const liveArchiveFallback = [];

    for (const sec of contents) {
      for (const c of (sec?.itemSectionRenderer?.contents || [])) {
        const vr = c?.videoRenderer;
        if (!vr || vr.upcomingEventData || typeof vr.videoId !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(vr.videoId)) continue;
        const duration = vr.lengthText?.simpleText || '';
        const isLiveBadge = Array.isArray(vr.badges) && vr.badges.some(b => {
          const lbl = String(b?.metadataBadgeRenderer?.label || b?.metadataBadgeRenderer?.style || '').toLowerCase();
          return lbl.includes('live') || lbl.includes('trực tiếp');
        });
        const isLiveOverlay = Array.isArray(vr.thumbnailOverlays) && vr.thumbnailOverlays.some(o =>
          String(o?.thumbnailOverlayTimeStatusRenderer?.style || '').toUpperCase() === 'LIVE'
        );
        if (!duration || isLiveBadge || isLiveOverlay) continue;
        if (seen.has(vr.videoId)) continue;
        seen.add(vr.videoId);

        const title = Array.isArray(vr.title?.runs)
          ? vr.title.runs.map(r => r.text || '').join('').trim()
          : (vr.title?.simpleText || '').trim();
        const channel = vr.ownerText?.runs?.[0]?.text || '';
        const durationSec = parseYtDurationSec(duration);
        const item = {
          id: vr.videoId,
          title: title || `Video ${vr.videoId}`,
          channel,
          duration,
          durationSec,
          watchUrl: `https://www.youtube.com/watch?v=${vr.videoId}`
        };
        const isLongMix = durationSec > 900 || /\b(playlist|tuyển tập|liên khúc|nonstop|full\s*album|mixtape)\b/i.test(item.title);
        if (/\blivestream\b|trực tiếp/i.test(item.title)) {
          liveArchiveFallback.push(item);
        } else if (!queryWantsLongMix && isLongMix) {
          longOrMixTracks.push(item);
        } else {
          shortSingleTracks.push(item);
        }
        if (shortSingleTracks.length + longOrMixTracks.length >= 16) break;
      }
      if (shortSingleTracks.length + longOrMixTracks.length >= 16) break;
    }

    const items = shortSingleTracks.concat(longOrMixTracks, liveArchiveFallback).slice(0, 12);
    if (items.length > 0) {
      setBoundedCache(ytSearchCache, cacheKey, items, 60);
    }
    return items;
  }

  async function getRelatedYouTubeVideos(videoId) {
    if (typeof videoId !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return [];

    const cached = ytRelatedCache.get(videoId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.items;
    }

    const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7'
      },
      signal: AbortSignal.timeout(6500)
    });
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]);
    const results = data?.contents?.twoColumnWatchNextResults?.secondaryResults?.secondaryResults?.results || [];
    const seen = new Set([videoId]);
    const items = [];

    for (const sec of results) {
      const nodes = Array.isArray(sec?.itemSectionRenderer?.contents) ? sec.itemSectionRenderer.contents : [sec];
      for (const node of nodes) {
        const lv = node?.lockupViewModel;
        if (lv && typeof lv.contentId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(lv.contentId)) {
          if (lv.contentType && lv.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO') continue;
          if (seen.has(lv.contentId)) continue;
          const badges = lv?.contentImage?.thumbnailViewModel?.overlays?.flatMap(o => o?.thumbnailBottomOverlayViewModel?.badges || []) || [];
          const badgeText = badges.map(b => b?.thumbnailBadgeViewModel?.text || '').find(t => /\d+:\d+/.test(t)) || '';
          if (!badgeText) continue;
          seen.add(lv.contentId);
          const title = lv?.metadata?.lockupMetadataViewModel?.title?.content || '';
          if (/\blivestream\b/i.test(title)) continue;
          const channel = lv?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content || '';
          items.push({
            id: lv.contentId,
            title: title || `Video ${lv.contentId}`,
            channel,
            duration: badgeText,
            watchUrl: `https://www.youtube.com/watch?v=${lv.contentId}`
          });
        } else if (node?.compactVideoRenderer?.videoId) {
          const cv = node.compactVideoRenderer;
          if (!/^[a-zA-Z0-9_-]{11}$/.test(cv.videoId) || seen.has(cv.videoId)) continue;
          const duration = cv.lengthText?.simpleText || '';
          if (!duration) continue;
          seen.add(cv.videoId);
          const title = cv.title?.simpleText || cv.title?.runs?.map(r => r.text || '').join('') || '';
          const channel = cv.longBylineText?.runs?.[0]?.text || '';
          items.push({
            id: cv.videoId,
            title: title || `Video ${cv.videoId}`,
            channel,
            duration,
            watchUrl: `https://www.youtube.com/watch?v=${cv.videoId}`
          });
        }
        if (items.length >= 15) break;
      }
      if (items.length >= 15) break;
    }

    if (items.length > 0) {
      setBoundedCache(ytRelatedCache, videoId, items, 50);
    }
    return items;
  }

  function isRootAdminUser(user) {
    if (!configuredAdminUser || !user) return false;
    const uname = String(user.usernameLower || user.username || '').toLowerCase();
    return uname === configuredAdminUser.toLowerCase();
  }

  function ensureDefaultAdmin() {
    const adminPass = String(process.env.TANAS_ADMIN_PASSWORD || '');
    if (!configuredAdminUser || !adminPass) return;
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(configuredAdminUser) || adminPass.length < 6) return;

    const existing = store.findUserByUsername(configuredAdminUser);
    if (!existing) {
      const nowIso = new Date().toISOString();
      store.createUser({
        id: 'u_admin_' + crypto.randomBytes(6).toString('hex'),
        username: configuredAdminUser,
        displayName: configuredAdminUser,
        passwordHash: hashPassword(adminPass),
        role: 'admin',
        createdAt: nowIso,
        lastLoginAt: nowIso,
        lastSeenAt: 0
      });
    } else if (existing.role !== 'admin' && !existing.isBanned) {
      store.updateUserRole(existing.id, 'admin');
    }
  }
  ensureDefaultAdmin();

  function serializePublicUser(user) {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      role: user.role === 'admin' ? 'admin' : 'user',
      isBanned: Boolean(user.isBanned),
      bannedReason: user.bannedReason || '',
      createdAt: user.createdAt
    };
  }

  function touchSeenThrottled(userId, force = false) {
    const now = Date.now();
    const prev = seenThrottleMap.get(userId) || 0;
    if (force || now - prev >= 15000) {
      seenThrottleMap.set(userId, now);
      store.updateLastSeen(userId, now);
    }
  }

  function authenticateRequest(req, options = {}) {
    const token = extractAuthToken(req);
    if (!token) return null;

    const session = store.findActiveSession(hashToken(token));
    if (!session) return null;

    const user = store.findUserById(session.userId);
    if (!user) return null;

    if (user.isBanned) {
      store.deleteUserSessions(user.id);
      return {
        banned: true,
        bannedReason: user.bannedReason || 'Tài khoản đã bị quản trị viên khóa.',
        rawUser: user
      };
    }

    if (!options.skipSeenTouch) {
      touchSeenThrottled(user.id, Boolean(options.forceSeenTouch));
    }

    return {
      token,
      session,
      rawUser: user,
      user: serializePublicUser(user)
    };
  }

  function requireAuth(req, res, options = {}) {
    const auth = authenticateRequest(req, options);
    if (!auth) {
      sendJson(res, 401, { ok: false, error: 'Vui lòng đăng nhập để tiếp tục.' });
      return null;
    }
    if (auth.banned) {
      sendJson(
        res,
        403,
        { ok: false, banned: true, error: `Tài khoản đã bị khóa: ${auth.bannedReason}` },
        { 'Set-Cookie': buildClearCookie(req) }
      );
      return null;
    }
    return auth;
  }

  function requireAdmin(req, res) {
    const auth = requireAuth(req, res);
    if (!auth) return null;
    if (auth.user.role !== 'admin') {
      sendJson(res, 403, { ok: false, error: 'Chỉ tài khoản Quản trị viên (Admin) mới có quyền truy cập.' });
      return null;
    }
    return auth;
  }

  function createUserSession(userId, rememberMe) {
    const token = crypto.randomBytes(32).toString('base64url');
    const now = Date.now();
    const ttlMs = rememberMe ? REMEMBER_MAX_AGE_SEC * 1000 : EPHEMERAL_TTL_MS;
    const expiresAt = now + ttlMs;

    store.createSession({
      tokenHash: hashToken(token),
      userId,
      rememberMe: Boolean(rememberMe),
      createdAt: now,
      expiresAt
    });
    return { token, rememberMe: Boolean(rememberMe), expiresAt };
  }

  async function handleApi(req, res, pathname) {
    // Healthcheck
    if (pathname === '/api/health' || pathname === '/health') {
      return sendJson(res, 200, {
        ok: true,
        service: 'thoi-gian-bieu-tanas',
        version: '3.1.0',
        storage: store.engine,
        rememberDays: 30
      });
    }

    // YouTube video search for AI & Music Radio auto-playback
    if (pathname === '/api/youtube/search' && req.method === 'GET') {
      if (!checkYtRateLimit(req)) {
        return sendJson(res, 429, { ok: false, error: 'Tìm kiếm quá nhanh, vui lòng thử lại sau vài giây.' });
      }

      const urlObj = new URL(req.url || '/', 'http://localhost');
      const q = String(urlObj.searchParams.get('q') || '').trim().slice(0, 120);
      if (!q) {
        return sendJson(res, 400, { ok: false, error: 'Thiếu từ khóa tìm kiếm YouTube.' });
      }
      try {
        const items = await searchYouTubeVideos(q);
        return sendJson(res, 200, {
          ok: items.length > 0,
          query: q,
          items,
          searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
        });
      } catch (_) {
        return sendJson(res, 200, {
          ok: false,
          query: q,
          items: [],
          searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
        });
      }
    }

    // YouTube Up Next / Related videos recommendation stream
    if (pathname === '/api/youtube/related' && req.method === 'GET') {
      if (!checkYtRateLimit(req)) {
        return sendJson(res, 429, { ok: false, error: 'Thao tác quá nhanh, vui lòng thử lại sau vài giây.' });
      }
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const vId = String(urlObj.searchParams.get('v') || '').trim();
      if (!/^[a-zA-Z0-9_-]{11}$/.test(vId)) {
        return sendJson(res, 400, { ok: false, error: 'Mã video YouTube không hợp lệ.' });
      }
      try {
        const items = await getRelatedYouTubeVideos(vId);
        return sendJson(res, 200, { ok: items.length > 0, videoId: vId, items });
      } catch (_) {
        return sendJson(res, 200, { ok: false, videoId: vId, items: [] });
      }
    }

    // Register new user
    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const clientIp = String(req.socket?.remoteAddress || 'unknown');
      if (!checkRateLimit(clientIp)) {
        return sendJson(res, 429, { ok: false, error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau vài phút.' });
      }
      try {
        const body = await readBodyJson(req, 64 * 1024);
        const rawUser = String(body.username || '').trim();
        const password = String(body.password || '');
        const displayName = String(body.displayName || rawUser).trim().slice(0, 50);
        const rememberMe = Boolean(body.rememberMe);

        if (!/^[a-zA-Z0-9._-]{3,32}$/.test(rawUser)) {
          return sendJson(res, 400, {
            ok: false,
            error: 'Tên đăng nhập gồm 3–32 ký tự chữ, số hoặc dấu . _ - (không khoảng trắng).'
          });
        }
        if (password.length < 6 || password.length > 128) {
          return sendJson(res, 400, {
            ok: false,
            error: 'Mật khẩu cần tối thiểu 6 ký tự.'
          });
        }

        if (store.findUserByUsername(rawUser)) {
          return sendJson(res, 409, { ok: false, error: 'Tên đăng nhập này đã có người sử dụng.' });
        }

        const nowIso = new Date().toISOString();
        const nowMs = Date.now();
        const newUser = store.createUser({
          id: 'u_' + crypto.randomBytes(8).toString('hex'),
          username: rawUser,
          displayName: displayName || rawUser,
          passwordHash: hashPassword(password),
          role: 'user',
          createdAt: nowIso,
          lastLoginAt: nowIso,
          lastSeenAt: nowMs
        });

        const { token, expiresAt } = createUserSession(newUser.id, rememberMe);
        return sendJson(
          res,
          201,
          {
            ok: true,
            user: serializePublicUser(newUser),
            rememberMe,
            expiresAt,
            storage: store.getStats(newUser.id)
          },
          { 'Set-Cookie': buildSessionCookie(req, token, rememberMe, expiresAt) }
        );
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: 'Dữ liệu đăng ký không hợp lệ.' });
      }
    }

    // Login user
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const clientIp = String(req.socket?.remoteAddress || 'unknown');
      if (!checkRateLimit(clientIp)) {
        return sendJson(res, 429, { ok: false, error: 'Thử đăng nhập quá nhiều lần, vui lòng đợi chút.' });
      }
      try {
        const body = await readBodyJson(req, 64 * 1024);
        const rawUser = String(body.username || '').trim();
        const password = String(body.password || '');
        const rememberMe = Boolean(body.rememberMe);

        const user = store.findUserByUsername(rawUser);
        if (!user || !verifyPassword(password, user.passwordHash)) {
          return sendJson(res, 401, { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu.' });
        }
        if (user.isBanned) {
          return sendJson(res, 403, {
            ok: false,
            banned: true,
            error: `Tài khoản đã bị khóa: ${user.bannedReason || 'Liên hệ quản trị viên.'}`
          });
        }

        store.touchUserLogin(user.id, new Date().toISOString(), Date.now());

        const { token, expiresAt } = createUserSession(user.id, rememberMe);
        return sendJson(
          res,
          200,
          {
            ok: true,
            user: serializePublicUser(user),
            rememberMe,
            expiresAt,
            storage: store.getStats(user.id)
          },
          { 'Set-Cookie': buildSessionCookie(req, token, rememberMe, expiresAt) }
        );
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: 'Yêu cầu đăng nhập không hợp lệ.' });
      }
    }

    // Update profile (displayName & optional password change)
    if (pathname === '/api/auth/profile' && (req.method === 'PUT' || req.method === 'PATCH')) {
      const auth = requireAuth(req, res);
      if (!auth) return;
      try {
        const body = await readBodyJson(req, 64 * 1024);
        const nextDisplay = String(body.displayName || auth.user.displayName).trim().slice(0, 50);
        if (!nextDisplay) {
          return sendJson(res, 400, { ok: false, error: 'Tên hiển thị không được để trống.' });
        }

        let nextPassHash = auth.rawUser.passwordHash;
        const currentPassword = String(body.currentPassword || '');
        const newPassword = String(body.newPassword || '');
        if (newPassword) {
          if (!verifyPassword(currentPassword, auth.rawUser.passwordHash)) {
            return sendJson(res, 401, { ok: false, error: 'Mật khẩu hiện tại chưa chính xác.' });
          }
          if (newPassword.length < 6 || newPassword.length > 128) {
            return sendJson(res, 400, { ok: false, error: 'Mật khẩu mới cần tối thiểu 6 ký tự.' });
          }
          nextPassHash = hashPassword(newPassword);
        }

        const updatedUser = store.updateUserProfile(auth.user.id, nextDisplay, nextPassHash);
        return sendJson(res, 200, {
          ok: true,
          user: serializePublicUser(updatedUser)
        });
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: 'Không thể cập nhật hồ sơ.' });
      }
    }

    // Heartbeat ping for real-time Online presence
    if (pathname === '/api/auth/ping' && req.method === 'POST') {
      const auth = requireAuth(req, res, { forceSeenTouch: true });
      if (!auth) return;
      return sendJson(res, 200, { ok: true, serverTime: Date.now() });
    }

    // Logout
    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const auth = authenticateRequest(req, { skipSeenTouch: true });
      const token = extractAuthToken(req);
      if (token) {
        store.deleteSession(hashToken(token));
      }
      if (auth && !auth.banned) {
        seenThrottleMap.delete(auth.user.id);
        store.updateLastSeen(auth.user.id, 0);
      }
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildClearCookie(req) });
    }

    // Check current session
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const auth = authenticateRequest(req);
      if (!auth) {
        return sendJson(res, 200, { authenticated: false, user: null });
      }
      if (auth.banned) {
        return sendJson(
          res,
          200,
          {
            authenticated: false,
            banned: true,
            bannedReason: auth.bannedReason,
            user: null
          },
          { 'Set-Cookie': buildClearCookie(req) }
        );
      }
      return sendJson(res, 200, {
        authenticated: true,
        user: auth.user,
        rememberMe: auth.session.rememberMe,
        expiresAt: auth.session.expiresAt,
        storage: store.getStats(auth.user.id)
      });
    }

    // Per-user schedule & preferences persistence API (authenticated)
    if (pathname === '/api/schedule') {
      const auth = requireAuth(req, res);
      if (!auth) return;

      const buildOwnerAiPrefs = () => {
        const decryptedKey = decryptVaultText(vaultKey, auth.rawUser.aiKeyEnc);
        if (!auth.rawUser.aiProvider && !auth.rawUser.aiModel && !decryptedKey) return null;
        return {
          aiProvider: auth.rawUser.aiProvider || 'gemini',
          aiModel: auth.rawUser.aiModel || '',
          aiEndpoint: auth.rawUser.aiEndpoint || '',
          aiApiKey: decryptedKey || ''
        };
      };

      if (req.method === 'GET') {
        const data = store.getSchedule(auth.user.id);
        const aiPrefs = buildOwnerAiPrefs();
        if (!data) {
          return sendJson(res, 200, {
            ok: true,
            exists: false,
            data: null,
            aiPrefs,
            storage: store.getStats(auth.user.id)
          });
        }
        const mergedPrefs = { ...(data.preferences || {}) };
        if (aiPrefs) {
          if (aiPrefs.aiProvider) mergedPrefs.aiProvider = aiPrefs.aiProvider;
          if (aiPrefs.aiModel) mergedPrefs.aiModel = aiPrefs.aiModel;
          if (aiPrefs.aiEndpoint) mergedPrefs.aiEndpoint = aiPrefs.aiEndpoint;
          if (aiPrefs.aiApiKey) mergedPrefs.aiApiKey = aiPrefs.aiApiKey;
        }
        return sendJson(res, 200, {
          ok: true,
          exists: true,
          data: { ...data, preferences: mergedPrefs },
          aiPrefs,
          storage: store.getStats(auth.user.id)
        });
      }

      if (req.method === 'PUT' || req.method === 'POST') {
        try {
          const body = await readBodyJson(req, 4 * 1024 * 1024);
          if (!body || !Array.isArray(body.boards) || !Array.isArray(body.tasks)) {
            return sendJson(res, 400, { ok: false, error: 'Dữ liệu thời gian biểu không hợp lệ.' });
          }
          const incomingPrefs = body.preferences && typeof body.preferences === 'object' ? { ...body.preferences } : {};
          const hasExplicitKey = Object.prototype.hasOwnProperty.call(incomingPrefs, 'aiApiKey');
          const cleanRawKey = hasExplicitKey ? String(incomingPrefs.aiApiKey || '').trim() : '';
          delete incomingPrefs.aiApiKey;

          if (hasExplicitKey || incomingPrefs.aiProvider || incomingPrefs.aiModel || incomingPrefs.aiEndpoint) {
            const nextKeyEnc = hasExplicitKey
              ? (cleanRawKey ? encryptVaultText(vaultKey, cleanRawKey) : '')
              : (auth.rawUser.aiKeyEnc || '');
            const nextKeyMask = hasExplicitKey
              ? (cleanRawKey ? maskApiKey(cleanRawKey) : '')
              : (auth.rawUser.aiKeyMask || '');
            store.updateUserAiConfig(auth.user.id, {
              provider: incomingPrefs.aiProvider ?? auth.rawUser.aiProvider ?? '',
              model: incomingPrefs.aiModel ?? auth.rawUser.aiModel ?? '',
              endpoint: incomingPrefs.aiEndpoint ?? auth.rawUser.aiEndpoint ?? '',
              keyEnc: nextKeyEnc,
              keyMask: nextKeyMask,
              updatedAt: hasExplicitKey ? Date.now() : (auth.rawUser.aiUpdatedAt || Date.now())
            });
          }

          const saved = store.saveSchedule(auth.user.id, {
            boards: body.boards,
            tasks: body.tasks,
            deviceMode: body.deviceMode || 'desktop',
            theme: body.theme || 'light',
            layout: body.layout || 'columns',
            streak: body.streak || null,
            preferences: incomingPrefs,
            history: body.history && typeof body.history === 'object' ? body.history : null,
            updatedAt: Number(body.updatedAt) || Date.now()
          });
          return sendJson(res, 200, {
            ok: true,
            updatedAt: saved.updatedAt,
            storage: store.getStats(auth.user.id)
          });
        } catch (err) {
          return sendJson(res, err.status || 400, { ok: false, error: 'Không thể lưu dữ liệu lên server.' });
        }
      }

      return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    }

    // Admin User Management APIs
    if (pathname === '/api/admin/users' && req.method === 'GET') {
      const auth = requireAdmin(req, res);
      if (!auth) return;

      const urlObj = new URL(req.url || pathname, 'http://127.0.0.1');
      const reqDays = Number(urlObj.searchParams.get('days')) || 14;
      const days = [7, 14, 30].includes(reqDays) ? reqDays : 14;

      const now = Date.now();
      const rawUsers = store.listUsersWithStats();

      const mappedUsers = rawUsers.map(u => {
        const isOnline = !u.isBanned && u.lastSeenAt > 0 && (now - u.lastSeenAt) <= ONLINE_WINDOW_MS;
        return {
          id: u.id,
          username: u.username,
          displayName: u.displayName || u.username,
          role: u.role === 'admin' ? 'admin' : 'user',
          isRootAdmin: isRootAdminUser(u),
          isBanned: Boolean(u.isBanned),
          bannedReason: u.bannedReason || '',
          createdAt: u.createdAt,
          lastLoginAt: u.lastLoginAt,
          lastSeenAt: u.lastSeenAt || 0,
          isOnline,
          activeSessionCount: u.activeSessionCount || 0,
          boardCount: u.boardCount || 0,
          taskCount: u.taskCount || 0,
          scheduleUpdatedAt: u.scheduleUpdatedAt || null,
          aiKey: {
            hasKey: Boolean(u.aiKeyEnc),
            provider: u.aiProvider || '',
            model: u.aiModel || '',
            endpoint: u.aiEndpoint || '',
            masked: u.aiKeyMask || '',
            updatedAt: u.aiUpdatedAt || 0
          }
        };
      });

      // Build daily participant growth & activity chart series
      const dayBuckets = [];
      const baseDate = new Date();
      baseDate.setHours(0, 0, 0, 0);
      for (let offset = days - 1; offset >= 0; offset--) {
        const d = new Date(baseDate.getTime() - offset * 24 * 60 * 60 * 1000);
        const key = formatLocalDayStr(d);
        const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
        dayBuckets.push({ date: key, label, signups: 0, active: 0, cumulative: 0 });
      }
      const firstDayKey = dayBuckets[0].date;
      const bucketByKey = new Map(dayBuckets.map(b => [b.date, b]));
      let priorSignups = 0;

      for (const u of mappedUsers) {
        const createdDay = formatLocalDayStr(u.createdAt);
        if (createdDay && createdDay < firstDayKey) {
          priorSignups += 1;
        } else if (createdDay && bucketByKey.has(createdDay)) {
          bucketByKey.get(createdDay).signups += 1;
        }

        const activeDay = formatLocalDayStr(u.lastSeenAt || u.lastLoginAt);
        if (activeDay && bucketByKey.has(activeDay)) {
          bucketByKey.get(activeDay).active += 1;
        }
      }

      let runningTotal = priorSignups;
      for (const b of dayBuckets) {
        runningTotal += b.signups;
        b.cumulative = runningTotal;
      }

      return sendJson(res, 200, {
        ok: true,
        serverTime: now,
        onlineWindowSec: Math.round(ONLINE_WINDOW_MS / 1000),
        summary: {
          totalUsers: mappedUsers.length,
          onlineCount: mappedUsers.filter(u => u.isOnline).length,
          adminCount: mappedUsers.filter(u => u.role === 'admin').length,
          bannedCount: mappedUsers.filter(u => u.isBanned).length,
          apiKeyCount: mappedUsers.filter(u => u.aiKey.hasKey).length
        },
        chart: {
          days,
          series: dayBuckets
        },
        users: mappedUsers
      });
    }

    const adminRoleMatch = pathname.match(/^\/api\/admin\/users\/([a-zA-Z0-9_-]+)\/role$/);
    if (adminRoleMatch && (req.method === 'PATCH' || req.method === 'PUT' || req.method === 'POST')) {
      const auth = requireAdmin(req, res);
      if (!auth) return;

      const targetId = adminRoleMatch[1];
      const target = store.findUserById(targetId);
      if (!target) {
        return sendJson(res, 404, { ok: false, error: 'Không tìm thấy người dùng.' });
      }
      try {
        const body = await readBodyJson(req, 32 * 1024);
        const nextRole = body.role === 'admin' ? 'admin' : (body.role === 'user' ? 'user' : '');
        if (!nextRole) {
          return sendJson(res, 400, { ok: false, error: 'Vai trò không hợp lệ (chỉ nhận admin hoặc user).' });
        }
        if (target.id === auth.user.id && nextRole !== 'admin') {
          return sendJson(res, 400, { ok: false, error: 'Không thể tự hạ quyền Admin của chính bạn.' });
        }
        if (isRootAdminUser(target) && nextRole !== 'admin') {
          return sendJson(res, 400, { ok: false, error: `Không thể hạ quyền tài khoản Admin gốc ${target.username}.` });
        }

        const updated = store.updateUserRole(target.id, nextRole);
        return sendJson(res, 200, { ok: true, user: serializePublicUser(updated) });
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: 'Không thể cập nhật quyền.' });
      }
    }

    const adminBanMatch = pathname.match(/^\/api\/admin\/users\/([a-zA-Z0-9_-]+)\/ban$/);
    if (adminBanMatch && (req.method === 'PATCH' || req.method === 'PUT' || req.method === 'POST')) {
      const auth = requireAdmin(req, res);
      if (!auth) return;

      const targetId = adminBanMatch[1];
      const target = store.findUserById(targetId);
      if (!target) {
        return sendJson(res, 404, { ok: false, error: 'Không tìm thấy người dùng.' });
      }
      try {
        const body = await readBodyJson(req, 32 * 1024);
        const shouldBan = Boolean(body.banned);
        if (shouldBan && target.id === auth.user.id) {
          return sendJson(res, 400, { ok: false, error: 'Không thể tự khóa tài khoản của chính bạn.' });
        }
        if (shouldBan && isRootAdminUser(target)) {
          return sendJson(res, 400, { ok: false, error: `Không thể khóa tài khoản Admin gốc ${target.username}.` });
        }

        const reason = shouldBan
          ? (String(body.reason || '').trim() || 'Vi phạm quy định hoặc bị Admin tạm khóa.')
          : '';
        const updated = store.setUserBanned(target.id, shouldBan, reason);
        return sendJson(res, 200, { ok: true, user: serializePublicUser(updated) });
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: 'Không thể cập nhật trạng thái khóa.' });
      }
    }

    const adminAiKeyMatch = pathname.match(/^\/api\/admin\/users\/([a-zA-Z0-9_-]+)\/ai-key$/);
    if (adminAiKeyMatch) {
      const auth = requireAdmin(req, res);
      if (!auth) return;

      const targetId = adminAiKeyMatch[1];
      const target = store.findUserById(targetId);
      if (!target) {
        return sendJson(res, 404, { ok: false, error: 'Không tìm thấy người dùng.' });
      }

      if (req.method === 'GET') {
        const decrypted = decryptVaultText(vaultKey, target.aiKeyEnc);
        return sendJson(res, 200, {
          ok: true,
          userId: target.id,
          username: target.username,
          displayName: target.displayName || target.username,
          provider: target.aiProvider || '',
          model: target.aiModel || '',
          endpoint: target.aiEndpoint || '',
          masked: target.aiKeyMask || '',
          apiKey: decrypted,
          updatedAt: target.aiUpdatedAt || 0
        });
      }

      if (req.method === 'PUT' || req.method === 'POST') {
        try {
          const body = await readBodyJson(req, 64 * 1024);
          const provider = String(body.provider || target.aiProvider || 'gemini').trim().slice(0, 32);
          const model = String(body.model || target.aiModel || '').trim().slice(0, 100);
          const endpoint = String(body.endpoint || target.aiEndpoint || '').trim().slice(0, 300);
          const rawKey = String(body.apiKey || '').trim();
          if (!rawKey) {
            return sendJson(res, 400, { ok: false, error: 'Vui lòng nhập API Key hợp lệ (hoặc dùng nút Xóa Key).' });
          }

          const updated = store.updateUserAiConfig(target.id, {
            provider,
            model,
            endpoint,
            keyEnc: encryptVaultText(vaultKey, rawKey),
            keyMask: maskApiKey(rawKey),
            updatedAt: Date.now()
          });
          return sendJson(res, 200, {
            ok: true,
            aiKey: {
              hasKey: Boolean(updated.aiKeyEnc),
              provider: updated.aiProvider,
              model: updated.aiModel,
              endpoint: updated.aiEndpoint,
              masked: updated.aiKeyMask,
              updatedAt: updated.aiUpdatedAt
            }
          });
        } catch (err) {
          return sendJson(res, err.status || 400, { ok: false, error: 'Không thể lưu API Key.' });
        }
      }

      if (req.method === 'DELETE') {
        store.updateUserAiConfig(target.id, {
          provider: target.aiProvider || '',
          model: target.aiModel || '',
          endpoint: target.aiEndpoint || '',
          keyEnc: '',
          keyMask: '',
          updatedAt: Date.now()
        });
        return sendJson(res, 200, { ok: true });
      }

      return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    }

    // --- Group/Private MiroTalk P2P Calls & Client-Side Synced Music ---
    if (pathname === '/api/calls/config' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, ...getCallConfigPayload(), serverTime: Date.now() });
    }

    if (pathname === '/api/calls/peers' && req.method === 'GET') {
      const auth = requireAuth(req, res, { skipSeenTouch: true });
      if (!auth) return;
      const now = Date.now();
      const peers = store.listUsersWithStats()
        .filter(u => u && !u.isBanned && u.id !== auth.user.id)
        .map(u => ({
          id: u.id,
          username: u.username,
          displayName: u.displayName || u.username,
          online: Boolean(u.lastSeenAt && (now - u.lastSeenAt) <= ONLINE_WINDOW_MS),
          lastSeenAt: Number(u.lastSeenAt) || 0
        }))
        .sort((a, b) => (Number(b.online) - Number(a.online)) || (b.lastSeenAt - a.lastSeenAt));
      return sendJson(res, 200, { ok: true, peers, serverTime: now });
    }

    if (pathname === '/api/calls/events' && req.method === 'GET') {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const auth = authenticateRequest(req, { skipSeenTouch: true });
      const viewerId = (auth && !auth.banned) ? auth.user.id : '';
      const roomCode = sanitizeRoomSlug(urlObj.searchParams.get('room') || '', '');
      const peerId = String(urlObj.searchParams.get('peerId') || '').slice(0, 64);

      req.socket?.setNoDelay?.(true);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, serverTime: Date.now() })}\n\n`);

      const hbTimer = setInterval(() => {
        try {
          res.write(`: keepalive ${Date.now()}\n\n`);
        } catch (_) {
          clearInterval(hbTimer);
          callSseClients.delete(clientObj);
        }
      }, 20000);
      if (typeof hbTimer.unref === 'function') hbTimer.unref();

      const clientObj = { res, roomCode, peerId, userId: viewerId, hbTimer };
      callSseClients.add(clientObj);

      req.on('close', () => {
        clearInterval(hbTimer);
        callSseClients.delete(clientObj);
      });
      return;
    }

    if (pathname === '/api/calls/rooms' && req.method === 'GET') {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const auth = authenticateRequest(req, { skipSeenTouch: true });
      const viewerId = (auth && !auth.banned) ? auth.user.id : '';
      const eventKeyParam = String(urlObj.searchParams.get('eventKey') || '').trim().slice(0, 120);
      const roomCodeParam = String(urlObj.searchParams.get('roomCode') || '').trim().slice(0, 64);
      const now = Date.now();
      const allRooms = pruneCallRooms(now);

      const publicRooms = allRooms
        .filter(r => r.visibility === 'public' && r.roomType === 'group' && r.participants.length > 0)
        .map(r => serializeCallRoom(r, viewerId));

      const invites = viewerId
        ? allRooms
            .filter(r => r.targetUserId === viewerId && r.participants.length > 0)
            .map(r => serializeCallRoom(r, viewerId))
        : [];

      const myRooms = viewerId
        ? allRooms
            .filter(r => (r.hostId === viewerId || r.participants.some(p => p.userId === viewerId)) && r.participants.length > 0)
            .map(r => serializeCallRoom(r, viewerId))
        : [];

      let matchedRoom = null;
      if (roomCodeParam) {
        const found = allRooms.find(r => r.roomCode === roomCodeParam);
        if (found) matchedRoom = serializeCallRoom(found, viewerId);
      } else if (eventKeyParam) {
        const found = allRooms.find(r => r.eventKey === eventKeyParam);
        if (found) matchedRoom = serializeCallRoom(found, viewerId);
      }

      return sendJson(res, 200, {
        ok: true,
        config: getCallConfigPayload(),
        serverTime: now,
        rooms: publicRooms,
        invites,
        myRooms,
        matchedRoom
      });
    }

    if (pathname === '/api/calls/rooms' && req.method === 'POST') {
      try {
        const body = await readBodyJson(req, 64 * 1024);
        const auth = authenticateRequest(req, { skipSeenTouch: true });
        const user = (auth && !auth.banned) ? auth.user : null;
        const now = Date.now();
        pruneCallRooms(now);

        const peerId = String(body.peerId || `p_${crypto.randomBytes(4).toString('hex')}`).slice(0, 64);
        const displayName = String(body.displayName || user?.displayName || user?.username || 'Khách').trim().slice(0, 60) || 'Khách';
        const roomType = body.roomType === 'private' ? 'private' : 'group';
        const visibility = roomType === 'private' ? 'unlisted' : (body.visibility === 'unlisted' ? 'unlisted' : 'public');
        const eventKey = String(body.eventKey || '').trim().slice(0, 120);
        const eventTitle = String(body.eventTitle || '').trim().slice(0, 160);
        const serverMode = body.serverMode === 'fallback' ? 'fallback' : 'self';
        const targetUserId = String(body.targetUserId || '').trim().slice(0, 80);
        let targetUserName = String(body.targetUserName || '').trim().slice(0, 60);
        if (targetUserId && !targetUserName) {
          const targetRec = store.findUserById(targetUserId);
          if (targetRec) targetUserName = targetRec.displayName || targetRec.username;
        }

        // Reuse persisted event room if linked to same schedule event so both peers land in exact same room + serverMode
        let room = eventKey ? store.getCallRoomByEventKey(eventKey) : null;
        if (room && hotCallRooms.has(room.roomCode)) room = hotCallRooms.get(room.roomCode);
        if (room) {
          if (room.participants.length === 0) {
            room.hostPeerId = peerId;
            room.hostId = user ? user.id : room.hostId;
            room.hostName = displayName;
            if (body.serverMode === 'self' || body.serverMode === 'fallback') {
              room.serverMode = body.serverMode;
            }
          }
          if (!room.participants.some(p => p.peerId === peerId)) {
            room.participants.push({
              peerId,
              userId: user ? user.id : '',
              displayName,
              isHost: room.participants.length === 0 || room.hostPeerId === peerId,
              joinedAt: now,
              lastSeenAt: now
            });
          }
          if (eventTitle) room.eventTitle = eventTitle;
          if (body.title) room.title = String(body.title).trim().slice(0, 120);
          room.updatedAt = now;
          room = store.upsertCallRoom(room);
          hotCallRooms.set(room.roomCode, room);
        } else {
          const rawCode = body.roomCode ? sanitizeRoomSlug(body.roomCode, 'room') : `call_${crypto.randomBytes(4).toString('hex')}`;
          const miroSlug = eventKey
            ? `tanas-${sanitizeRoomSlug(eventKey, 'evt')}-${crypto.createHash('sha1').update(eventKey).digest('hex').slice(0, 6)}`
            : `tanas-${sanitizeRoomSlug(rawCode, 'rm')}`;
          const defaultTitle = roomType === 'private'
            ? (targetUserName ? `Call riêng với ${targetUserName}` : 'Cuộc gọi riêng P2P')
            : (eventTitle || 'Phòng học nhóm Tanas');

          room = store.upsertCallRoom({
            roomCode: rawCode,
            mirotalkRoom: miroSlug,
            title: String(body.title || defaultTitle).trim().slice(0, 120),
            roomType,
            visibility,
            hostId: user ? user.id : '',
            hostName: displayName,
            hostPeerId: peerId,
            targetUserId,
            targetUserName,
            eventKey,
            eventTitle,
            serverMode,
            musicState: {
              source: 'youtube',
              trackId: '',
              trackUrl: '',
              title: '',
              isPlaying: false,
              positionSec: 0,
              updatedAtMs: now,
              updatedBy: displayName,
              hostOnlyControl: Boolean(body.hostOnlyControl),
              seq: 1
            },
            participants: [{
              peerId,
              userId: user ? user.id : '',
              displayName,
              isHost: true,
              joinedAt: now,
              lastSeenAt: now
            }],
            createdAt: now,
            updatedAt: now
          });
          hotCallRooms.set(room.roomCode, room);
        }

        const serialized = serializeCallRoom(room, user ? user.id : '');
        broadcastCallEvent('lobby_update', { room: serialized, serverTime: now });
        if (targetUserId) {
          broadcastCallEvent(
            'incoming_call',
            { room: serialized, fromName: displayName, fromUserId: user ? user.id : '', serverTime: now },
            (client) => client.userId === targetUserId
          );
        }
        return sendJson(res, 200, { ok: true, config: getCallConfigPayload(), serverTime: now, room: serialized });
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: 'Không tạo được phòng gọi.' });
      }
    }

    if (pathname === '/api/calls/rooms/join' && req.method === 'POST') {
      try {
        const body = await readBodyJson(req, 32 * 1024);
        const auth = authenticateRequest(req, { skipSeenTouch: true });
        const user = (auth && !auth.banned) ? auth.user : null;
        const now = Date.now();
        pruneCallRooms(now);

        const roomCode = String(body.roomCode || '').trim();
        let room = roomCode ? getLatestCallRoom(roomCode) : null;
        if (!room && body.eventKey) {
          const foundByKey = store.getCallRoomByEventKey(String(body.eventKey).trim());
          room = foundByKey ? getLatestCallRoom(foundByKey.roomCode) : null;
        }
        if (!room) {
          return sendJson(res, 404, { ok: false, error: 'Không tìm thấy phòng gọi hoặc phòng đã kết thúc.' });
        }

        const peerId = String(body.peerId || `p_${crypto.randomBytes(4).toString('hex')}`).slice(0, 64);
        const displayName = String(body.displayName || user?.displayName || user?.username || 'Khách').trim().slice(0, 60) || 'Khách';
        const existingIdx = room.participants.findIndex(p => p.peerId === peerId);
        if (room.participants.length === 0) {
          room.hostPeerId = peerId;
          room.hostId = user ? user.id : room.hostId;
          room.hostName = displayName;
        }
        if (existingIdx >= 0) {
          room.participants[existingIdx].displayName = displayName;
          room.participants[existingIdx].lastSeenAt = now;
        } else {
          room.participants.push({
            peerId,
            userId: user ? user.id : '',
            displayName,
            isHost: room.hostPeerId === peerId,
            joinedAt: now,
            lastSeenAt: now
          });
        }
        room.updatedAt = now;
        const saved = store.upsertCallRoom(room);
        hotCallRooms.set(saved.roomCode, saved);
        const serialized = serializeCallRoom(saved, user ? user.id : '');
        broadcastCallEvent('room_update', { room: serialized, serverTime: now }, c => c.roomCode === saved.roomCode);
        broadcastCallEvent('lobby_update', { room: serialized, serverTime: now });
        return sendJson(res, 200, { ok: true, config: getCallConfigPayload(), serverTime: now, room: serialized });
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: 'Không tham gia được phòng gọi.' });
      }
    }

    if (pathname === '/api/calls/rooms/leave' && req.method === 'POST') {
      try {
        const body = await readBodyJson(req, 16 * 1024);
        const roomCode = String(body.roomCode || '').trim();
        const peerId = String(body.peerId || '').trim();
        const room = getLatestCallRoom(roomCode);
        if (!room) return sendJson(res, 200, { ok: true });

        const now = Date.now();
        room.participants = (room.participants || []).filter(p => p.peerId !== peerId);
        if (room.participants.length === 0 && !room.eventKey) {
          deleteHotRoomState(room.roomCode);
          broadcastCallEvent('room_closed', { roomCode: room.roomCode }, c => c.roomCode === room.roomCode);
          broadcastCallEvent('lobby_update', { deletedRoomCode: room.roomCode, serverTime: now });
          return sendJson(res, 200, { ok: true, deleted: true });
        }
        if (room.participants.length > 0 && room.hostPeerId === peerId) {
          room.participants[0].isHost = true;
          room.hostPeerId = room.participants[0].peerId;
        }
        room.updatedAt = now;
        const saved = store.upsertCallRoom(room);
        hotCallRooms.set(saved.roomCode, saved);
        const serialized = serializeCallRoom(saved);
        broadcastCallEvent('room_update', { room: serialized, serverTime: now }, c => c.roomCode === saved.roomCode);
        broadcastCallEvent('lobby_update', { room: serialized, serverTime: now });
        return sendJson(res, 200, { ok: true, room: serialized });
      } catch (_) {
        return sendJson(res, 400, { ok: false, error: 'Invalid request' });
      }
    }

    if (pathname === '/api/calls/rooms/heartbeat' && req.method === 'POST') {
      try {
        const body = await readBodyJson(req, 16 * 1024);
        const roomCode = String(body.roomCode || '').trim();
        const peerId = String(body.peerId || '').trim();
        const room = getLatestCallRoom(roomCode);
        const now = Date.now();
        if (room && peerId) {
          const p = (room.participants || []).find(item => item.peerId === peerId);
          if (p) {
            p.lastSeenAt = now;
            room.updatedAt = now;
            hotCallRooms.set(room.roomCode, room);
            scheduleHotRoomFlush(room.roomCode, 1000);
          }
        }
        return sendJson(res, 200, { ok: true, serverTime: now });
      } catch (_) {
        return sendJson(res, 400, { ok: false });
      }
    }

    if (pathname === '/api/calls/rooms/server' && req.method === 'POST') {
      try {
        const body = await readBodyJson(req, 16 * 1024);
        const auth = authenticateRequest(req, { skipSeenTouch: true });
        const user = (auth && !auth.banned) ? auth.user : null;
        const roomCode = String(body.roomCode || '').trim();
        const serverMode = body.serverMode === 'fallback' ? 'fallback' : (body.serverMode === 'self' ? 'self' : null);
        if (!roomCode || !serverMode) {
          return sendJson(res, 400, { ok: false, error: 'Thiếu roomCode hoặc serverMode hợp lệ.' });
        }
        const room = getLatestCallRoom(roomCode);
        if (!room) {
          return sendJson(res, 404, { ok: false, error: 'Không tìm thấy phòng gọi.' });
        }
        const now = Date.now();
        room.serverMode = serverMode;
        room.updatedAt = now;
        const saved = store.upsertCallRoom(room);
        hotCallRooms.set(saved.roomCode, saved);
        const serialized = serializeCallRoom(saved, user ? user.id : '');
        const changedBy = String(body.displayName || user?.displayName || user?.username || 'Thành viên').slice(0, 60);

        broadcastCallEvent('server_switch', {
          roomCode: saved.roomCode,
          serverMode: saved.serverMode,
          mirotalkRoom: saved.mirotalkRoom,
          changedBy,
          room: serialized,
          serverTime: now
        }, c => c.roomCode === saved.roomCode);
        broadcastCallEvent('lobby_update', { room: serialized, serverTime: now });
        return sendJson(res, 200, { ok: true, serverTime: now, room: serialized });
      } catch (_) {
        return sendJson(res, 400, { ok: false, error: 'Không thể đổi server phòng gọi.' });
      }
    }

    if (pathname === '/api/calls/rooms/music' && req.method === 'POST') {
      try {
        const body = await readBodyJson(req, 32 * 1024);
        const auth = authenticateRequest(req, { skipSeenTouch: true });
        const roomCode = String(body.roomCode || '').trim();
        const peerId = String(body.peerId || '').trim();
        const result = applyRoomMusicCommand(roomCode, peerId, auth, body);
        if (!result.ok) {
          return sendJson(res, result.status || 400, { ok: false, error: result.error });
        }
        return sendJson(res, 200, { ok: true, serverTime: result.serverTime, room: result.room });
      } catch (_) {
        return sendJson(res, 400, { ok: false, error: 'Không đồng bộ được trạng thái nhạc.' });
      }
    }

    if (pathname === '/api/calls/rooms/invite-respond' && req.method === 'POST') {
      try {
        const body = await readBodyJson(req, 16 * 1024);
        const auth = authenticateRequest(req, { skipSeenTouch: true });
        const user = (auth && !auth.banned) ? auth.user : null;
        const roomCode = String(body.roomCode || '').trim();
        const response = body.response === 'decline' ? 'decline' : 'accept';
        const room = roomCode ? store.getCallRoom(roomCode) : null;
        if (room) {
          broadcastCallEvent('call_response', {
            roomCode,
            response,
            userName: String(body.displayName || user?.displayName || user?.username || 'Bạn bè').slice(0, 60)
          }, c => c.roomCode === roomCode || (room.hostId && c.userId === room.hostId));
        }
        return sendJson(res, 200, { ok: true });
      } catch (_) {
        return sendJson(res, 400, { ok: false });
      }
    }

    // Loopback-only legacy local disk endpoint for desktop .bat workflow
    if (pathname === '/api/data') {
      if (!isLoopbackIp(req)) {
        return sendJson(res, 403, { ok: false, error: 'Endpoint chỉ dành cho localhost cục bộ.' });
      }
      const origin = req.headers.origin;
      if (origin && !origin.startsWith(`http://${HOST}:`) && !origin.startsWith('http://127.0.0.1:') && !origin.startsWith('http://localhost:')) {
        return sendJson(res, 403, { ok: false, error: 'Forbidden Origin' });
      }

      if (req.method === 'GET') {
        try {
          if (!fs.existsSync(LOCAL_COMPAT_FILE)) return sendJson(res, 200, { exists: false });
          const parsed = JSON.parse(fs.readFileSync(LOCAL_COMPAT_FILE, 'utf8'));
          return sendJson(res, 200, { exists: true, data: parsed });
        } catch (_) {
          return sendJson(res, 200, { exists: false });
        }
      }

      if (req.method === 'POST') {
        try {
          const parsed = await readBodyJson(req, 4 * 1024 * 1024);
          if (!parsed || !Array.isArray(parsed.boards) || !Array.isArray(parsed.tasks)) {
            return sendJson(res, 400, { ok: false, error: 'Invalid schedule payload' });
          }
          const tmp = `${LOCAL_COMPAT_FILE}.${process.pid}.${Date.now()}.tmp`;
          fs.writeFileSync(tmp, JSON.stringify(parsed, null, 2), 'utf8');
          fs.renameSync(tmp, LOCAL_COMPAT_FILE);
          return sendJson(res, 200, { ok: true });
        } catch (err) {
          return sendJson(res, err.status || 400, { ok: false, error: 'Invalid JSON' });
        }
      }

      return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    }

    return sendJson(res, 404, { ok: false, error: 'API Not Found' });
  }

  const server = http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0];

    if (rawUrl === '/health' || rawUrl.startsWith('/api/')) {
      handleApi(req, res, rawUrl);
      return;
    }

    let relPath;
    try {
      relPath = decodeURIComponent(rawUrl === '/' ? 'index.html' : rawUrl.replace(/^\/+/, ''));
    } catch (_) {
      res.writeHead(400);
      return res.end('Bad Request');
    }

    if (!STATIC_ALLOWLIST.has(relPath)) {
      res.writeHead(404);
      return res.end('Not Found');
    }

    const filePath = path.resolve(ROOT, relPath);
    fs.stat(filePath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404);
        return res.end('Not Found');
      }
      const ext = path.extname(filePath).toLowerCase();
      const isDynamicAsset = ext === '.html' || ext === '.js' || ext === '.css';
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': isDynamicAsset
          ? 'no-store, no-cache, must-revalidate, max-age=0'
          : 'public, max-age=3600',
        ...(isDynamicAsset ? { Pragma: 'no-cache', Expires: '0' } : {}),
        'X-Content-Type-Options': 'nosniff'
      });
      fs.createReadStream(filePath).pipe(res);
    });
  });

  // Low-latency RFC-6455 WebSocket upgrade for /ws/calls (NTP ping/pong + real-time music/room sync)
  server.on('upgrade', (req, socket) => {
    let urlObj;
    try {
      urlObj = new URL(req.url || '/', 'http://localhost');
    } catch (_) {
      socket.destroy();
      return;
    }
    if (urlObj.pathname !== '/ws/calls') {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const wsKey = req.headers['sec-websocket-key'];
    if (!wsKey || typeof wsKey !== 'string') {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const acceptKey = crypto
      .createHash('sha1')
      .update(`${wsKey.trim()}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');

    socket.setNoDelay(true);
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${acceptKey}\r\n\r\n`
    );

    const auth = authenticateRequest(req, { skipSeenTouch: true });
    const viewerId = (auth && !auth.banned) ? auth.user.id : '';
    const roomCode = sanitizeRoomSlug(urlObj.searchParams.get('room') || '', '');
    const peerId = String(urlObj.searchParams.get('peerId') || '').slice(0, 64);

    const clientObj = { socket, roomCode, peerId, userId: viewerId, auth };
    callWsClients.add(clientObj);

    const room = roomCode ? getLatestCallRoom(roomCode) : null;
    sendWsJson(clientObj, {
      type: 'connected',
      serverTime: Date.now(),
      room: room ? serializeCallRoom(room, viewerId) : null
    });

    let rxBuf = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      rxBuf = Buffer.concat([rxBuf, chunk]);
      if (rxBuf.length > 128 * 1024) {
        socket.destroy();
        return;
      }

      while (rxBuf.length >= 2) {
        const b0 = rxBuf[0];
        const b1 = rxBuf[1];
        const opcode = b0 & 0x0f;
        const masked = Boolean(b1 & 0x80);
        let payloadLen = b1 & 0x7f;
        let offset = 2;

        if (payloadLen === 126) {
          if (rxBuf.length < 4) return;
          payloadLen = rxBuf.readUInt16BE(2);
          offset = 4;
        } else if (payloadLen === 127) {
          if (rxBuf.length < 10) return;
          const bigLen = rxBuf.readBigUInt64BE(2);
          if (bigLen > 65536n) {
            socket.destroy();
            return;
          }
          payloadLen = Number(bigLen);
          offset = 10;
        }

        const totalNeeded = offset + (masked ? 4 : 0) + payloadLen;
        if (rxBuf.length < totalNeeded) return;

        let payload = rxBuf.subarray(offset + (masked ? 4 : 0), totalNeeded);
        if (masked) {
          const maskKey = rxBuf.subarray(offset, offset + 4);
          const unmasked = Buffer.allocUnsafe(payloadLen);
          for (let i = 0; i < payloadLen; i++) {
            unmasked[i] = payload[i] ^ maskKey[i & 3];
          }
          payload = unmasked;
        }
        rxBuf = rxBuf.subarray(totalNeeded);

        if (opcode === 0x8) {
          try { socket.write(Buffer.from([0x88, 0x00])); } catch (_) {}
          socket.end();
          return;
        }
        if (opcode === 0x9) {
          try { socket.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload])); } catch (_) {}
          continue;
        }
        if (opcode !== 0x1) continue;

        let msg;
        try {
          msg = JSON.parse(payload.toString('utf8'));
        } catch (_) {
          continue;
        }
        if (!msg || typeof msg !== 'object') continue;

        if (msg.type === 'sync_ping') {
          sendWsJson(clientObj, {
            type: 'sync_pong',
            t0: msg.t0,
            serverNow: Date.now()
          });
        } else if (msg.type === 'music') {
          const targetRoomCode = String(msg.roomCode || clientObj.roomCode || '').trim();
          const resObj = applyRoomMusicCommand(targetRoomCode, msg.peerId || clientObj.peerId, clientObj.auth, msg);
          if (!resObj.ok) {
            sendWsJson(clientObj, {
              type: 'music_err',
              reqId: msg.reqId || '',
              status: resObj.status || 403,
              error: resObj.error || 'Không thể cập nhật nhạc.'
            });
          } else {
            sendWsJson(clientObj, {
              type: 'music_ack',
              reqId: msg.reqId || '',
              serverTime: resObj.serverTime,
              musicState: resObj.room.musicState
            });
          }
        }
      }
    });

    const cleanup = () => {
      callWsClients.delete(clientObj);
    };
    socket.on('close', cleanup);
    socket.on('error', cleanup);
  });

  server._storage = store;
  server.on('close', () => {
    for (const code of Array.from(hotRoomFlushTimers.keys())) {
      flushHotRoom(code);
    }
    for (const c of Array.from(callSseClients)) {
      try { clearInterval(c.hbTimer); } catch (_) {}
      try { c.res.end(); } catch (_) {}
    }
    callSseClients.clear();
    for (const w of Array.from(callWsClients)) {
      try { w.socket.destroy(); } catch (_) {}
    }
    callWsClients.clear();
  });
  return server;
}

function startServer(port = PORT, host = HOST) {
  const server = createTanasServer();
  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use.`);
      process.exit(0);
    }
    console.error('Server error:', err);
    process.exit(1);
  });
  server.listen(port, host, () => {
    console.log(`Thoi Gian Bieu Tanas running at http://${host}:${port} (storage: ${server._storage.engine})`);
  });
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { createTanasServer, startServer };

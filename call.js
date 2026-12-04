/* ==========================================================================
   Tanas MiroTalk P2P Call (Group / Private) & Client-Side Synced Music
   Zero server media proxying: music plays natively on each participant's device
   with server-timestamp synchronization over lightweight JSON + SSE.
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    PEER_ID: 'tanas_call_peer_id',
    DISPLAY_NAME: 'tanas_call_display_name',
    VOLUME: 'tanas_call_music_vol',
    MUTED: 'tanas_call_music_muted'
  };

  const AMBIENT_LABELS = {
    lofi: 'Lofi Piano Nhẹ Nhàng',
    rain: 'Tiếng Mưa Thư Giãn',
    ocean: 'Sóng Biển Êm Ái',
    focus: 'White Noise Tập Trung'
  };

  function getOrCreatePeerId() {
    try {
      let id = sessionStorage.getItem(STORAGE_KEYS.PEER_ID);
      if (!id) {
        id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        sessionStorage.setItem(STORAGE_KEYS.PEER_ID, id);
      }
      return id;
    } catch (_) {
      return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    }
  }

  function loadStoredVolume() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.VOLUME);
      if (raw === null || raw === '') return 55;
      const v = Number(raw);
      return Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 55;
    } catch (_) {
      return 55;
    }
  }

  function loadStoredMuted() {
    try {
      return localStorage.getItem(STORAGE_KEYS.MUTED) === '1';
    } catch (_) {
      return false;
    }
  }

  const callState = {
    peerId: getOrCreatePeerId(),
    config: {
      primaryUrl: 'https://call.tanasserver.pp.ua',
      fallbackUrl: 'https://p2p.mirotalk.com',
      timeoutMs: 3000
    },
    serverOffsetMs: 0,
    bestRttMs: Infinity,
    isModalOpen: false,
    isMinimized: false,
    createType: 'group',
    musicTab: 'youtube',
    publicRooms: [],
    invites: [],
    myRooms: [],
    peers: [],
    activeRoom: null,
    activeMiroServer: 'self', // effective rendered server ('self' | 'fallback')
    probeSeq: 0,
    dismissedInviteCodes: new Set(),
    sse: null,
    sseRoomCode: '',
    ws: null,
    wsRoomCode: '',
    wsConnected: false,
    wsReconnectTimer: null,
    wsPingTimer: null,
    wsReqSeq: 0,
    pendingWsAcks: new Map(),
    lastOptimisticReqId: '',
    optimisticPendingCount: 0,
    optimisticHoldUntil: 0,
    lobbyRefreshTimer: null,
    seekScrubTimer: null,
    lastSeekSentAt: 0,
    pendingScrubPos: null,
    isScrubbingSeek: false,
    lobbyPollTimer: null,
    roomHeartbeatTimer: null,
    driftTimer: null,
    uiTickTimer: null,
    localVolume: loadStoredVolume(),
    localMuted: loadStoredMuted(),
    deckSkin: (() => {
      try {
        const s = localStorage.getItem('schedule_music_deck_skin_v1');
        return ['vinyl', 'cassette', 'bunny'].includes(s) ? s : 'vinyl';
      } catch (_) {
        return 'vinyl';
      }
    })(),
    lastRenderedDeckIllKey: '',
    showYtVideo: false,
    ytResultsList: [],
    brokenYtIds: new Set(),
    lastErroredYtId: '',
    ytConsecutiveErrors: 0,
    lastMp3PlaylistRenderKey: '',
    loadedTrackKey: '',
    lastMusicSeq: 0,
    ytDuration: 0,
    ytCurrentTime: 0,
    ytLastInfoAt: 0,
    ytIsReady: false,
    ytPlayerState: -1,
    ytListenTimer: null,
    ytVideoId: '',
    mp3PendingSeekSec: null,
    mp3AutoplayBlocked: false,
    ambientCtx: null,
    ambientGain: null,
    ambientNodes: [],
    ambientInterval: null,
    ambientPlayingPreset: ''
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    if (window.ScheduleAPI && typeof window.ScheduleAPI.showToast === 'function') {
      window.ScheduleAPI.showToast(msg);
    }
  }

  function getAuthUser() {
    return window.TanasAuth && typeof window.TanasAuth.getUser === 'function'
      ? window.TanasAuth.getUser()
      : null;
  }

  function getPreferredDisplayName() {
    const inputVal = $('input-call-display-name')?.value?.trim();
    if (inputVal) return inputVal.slice(0, 60);
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DISPLAY_NAME);
      if (saved) return saved.slice(0, 60);
    } catch (_) {}
    const u = getAuthUser();
    if (u) return (u.displayName || u.username || 'Thành viên').slice(0, 60);
    return `Khách-${callState.peerId.slice(-4)}`;
  }

  function saveDisplayName(name) {
    if (!name) return;
    try {
      localStorage.setItem(STORAGE_KEYS.DISPLAY_NAME, String(name).trim().slice(0, 60));
    } catch (_) {}
  }

  function getEstimatedServerNow() {
    return Date.now() + callState.serverOffsetMs;
  }

  function updateServerOffset(serverTime) {
    const ts = Number(serverTime);
    if (!Number.isFinite(ts) || ts <= 1_000_000_000_000) return;
    const rawOffset = ts - Date.now();
    // Only let one-way HTTP/SSE timestamps bootstrap before WS NTP calibration (or fix >10s skew)
    if (callState.bestRttMs === Infinity || Math.abs(rawOffset - callState.serverOffsetMs) > 10000) {
      callState.serverOffsetMs = rawOffset;
    }
  }

  function updateNtpOffset(t0, serverNow, t1 = Date.now()) {
    const sNow = Number(serverNow);
    const start = Number(t0);
    if (!Number.isFinite(sNow) || sNow <= 1_000_000_000_000 || !Number.isFinite(start)) return;
    const rtt = Math.max(0, t1 - start);
    const sampleOffset = sNow - (start + rtt / 2);
    if (callState.bestRttMs === Infinity || rtt <= callState.bestRttMs * 1.4 + 20) {
      if (callState.bestRttMs === Infinity) {
        callState.serverOffsetMs = sampleOffset;
        callState.bestRttMs = rtt;
      } else {
        callState.serverOffsetMs = callState.serverOffsetMs * 0.6 + sampleOffset * 0.4;
        callState.bestRttMs = Math.min(callState.bestRttMs, rtt);
      }
    }
  }

  function isLocalHost() {
    const room = callState.activeRoom;
    if (!room) return false;
    if (room.hostPeerId && room.hostPeerId === callState.peerId) return true;
    const u = getAuthUser();
    if (u && room.hostId && room.hostId === u.id) return true;
    const me = (room.participants || []).find(p => p.peerId === callState.peerId);
    return Boolean(me && me.isHost);
  }

  function canControlRoomMusic() {
    const room = callState.activeRoom;
    if (!room) return false;
    return !room.musicState?.hostOnlyControl || isLocalHost();
  }

  function parseRoomCodeInput(raw) {
    const text = String(raw || '').trim();
    if (!text) return '';
    try {
      if (text.includes('http://') || text.includes('https://') || text.includes('joinCall=')) {
        const u = new URL(text, window.location.origin);
        const param = u.searchParams.get('joinCall');
        if (param) return param.trim();
      }
    } catch (_) {}
    return text.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  }

  function buildInviteLink(roomCode) {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('joinCall', roomCode);
    return url.toString();
  }

  function parseYouTubeVideoId(input) {
    const text = String(input || '').trim();
    if (!text) return '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(text)) return text;
    try {
      const u = new URL(text);
      const host = u.hostname.replace(/^www\./, '');
      if (host === 'youtu.be') {
        const id = u.pathname.replace(/^\/+/, '').split('/')[0];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
      }
      if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
        const v = u.searchParams.get('v');
        if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
        const m = /^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/.exec(u.pathname);
        if (m) return m[1];
      }
    } catch (_) {}
    return '';
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  async function apiJson(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers
    });
    const data = await res.json().catch(() => ({}));
    if (data && data.serverTime) updateServerOffset(data.serverTime);
    if (!res.ok) {
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // ========================================================================
  // 1. MiroTalk P2P Probe (3s timeout) + Auto Fallback + Manual Switch
  // ========================================================================

  async function probePrimaryMiroTalk(timeoutMs = callState.config.timeoutMs || 3000) {
    const primary = String(callState.config.primaryUrl || '').replace(/\/$/, '');
    if (!primary) return false;
    const probeUrl = `${primary}/stats`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(400, Number(timeoutMs) || 3000));
    try {
      const res = await fetch(probeUrl, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store',
        signal: controller.signal
      });
      return Boolean(res && res.ok);
    } catch (_) {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  function buildMiroTalkJoinUrl(baseUrl, mirotalkRoom, displayName) {
    const cleanBase = String(baseUrl || '').replace(/\/$/, '');
    const u = new URL(`${cleanBase}/join`);
    u.searchParams.set('room', mirotalkRoom);
    u.searchParams.set('name', displayName || getPreferredDisplayName());
    // Enter room immediately without blocking on cam/mic hardware; users can enable Mic/Cam inside MiroTalk
    u.searchParams.set('audio', '0');
    u.searchParams.set('video', '0');
    u.searchParams.set('screen', '0');
    u.searchParams.set('chat', '0');
    u.searchParams.set('notify', '0');
    return u.toString();
  }

  function renderServerControls(autoSwitched = false) {
    const room = callState.activeRoom;
    if (!room) return;
    const mode = room.serverMode === 'fallback' ? 'fallback' : 'self';
    callState.activeMiroServer = mode;

    const pill = $('call-server-status-pill');
    const toggleBtn = $('btn-call-switch-server');
    const fallbackBanner = $('call-fallback-banner');
    const openExt = $('btn-call-open-external');

    const baseUrl = mode === 'fallback' ? callState.config.fallbackUrl : callState.config.primaryUrl;
    const joinUrl = buildMiroTalkJoinUrl(baseUrl, room.mirotalkRoom, getPreferredDisplayName());
    if (openExt) openExt.href = joinUrl;

    if (pill) {
      if (mode === 'fallback') {
        pill.className = 'px-2.5 py-1 rounded-xl border border-amber-700 dark:border-amber-400 bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 text-[10px] font-black';
        pill.textContent = `Dự phòng · ${new URL(callState.config.fallbackUrl).host}`;
      } else {
        pill.className = 'px-2.5 py-1 rounded-xl border border-emerald-700 dark:border-emerald-400 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 text-[10px] font-black';
        pill.textContent = `Tự host · ${new URL(callState.config.primaryUrl).host}`;
      }
    }

    if (toggleBtn) {
      toggleBtn.textContent = mode === 'fallback' ? 'Chuyển Tự host' : 'Chuyển Dự phòng';
    }

    if (fallbackBanner) {
      fallbackBanner.classList.toggle('hidden', !(autoSwitched && mode === 'fallback'));
    }

    const miniSub = $('call-mini-sub');
    if (miniSub) {
      const peerText = `${room.participantCount || room.participants?.length || 1} người`;
      const serverShort = mode === 'fallback' ? 'Dự phòng' : 'Tự host';
      miniSub.textContent = `${peerText} · ${serverShort} · ${room.musicState?.title || 'Chờ nhạc'}`;
    }
  }

  async function loadRoomIntoMiroTalkFrame(room, { forceProbe = true, skipFallbackSync = false } = {}) {
    if (!room) return;
    const seq = ++callState.probeSeq;
    const iframe = $('call-mirotalk-iframe');
    const overlay = $('call-probe-overlay');
    const probeText = $('call-probe-text');
    const fallbackBanner = $('call-fallback-banner');

    if (fallbackBanner) fallbackBanner.classList.add('hidden');

    const desiredMode = room.serverMode === 'fallback' ? 'fallback' : 'self';
    const displayName = getPreferredDisplayName();

    if (desiredMode === 'fallback') {
      if (overlay) overlay.classList.add('hidden');
      const targetUrl = buildMiroTalkJoinUrl(callState.config.fallbackUrl, room.mirotalkRoom, displayName);
      if (iframe && iframe.getAttribute('src') !== targetUrl) {
        iframe.src = targetUrl;
      }
      renderServerControls(false);
      return;
    }

    if (forceProbe) {
      if (probeText) {
        probeText.textContent = `Đang kiểm tra Tự host (${new URL(callState.config.primaryUrl).host}, tối đa ${Math.round((callState.config.timeoutMs || 3000) / 1000)}s)...`;
      }
      if (overlay) overlay.classList.remove('hidden');

      const reachable = await probePrimaryMiroTalk(callState.config.timeoutMs || 3000);
      if (seq !== callState.probeSeq || !callState.activeRoom || callState.activeRoom.roomCode !== room.roomCode) {
        return;
      }
      if (overlay) overlay.classList.add('hidden');

      if (reachable) {
        const primaryJoin = buildMiroTalkJoinUrl(callState.config.primaryUrl, room.mirotalkRoom, displayName);
        if (iframe && iframe.getAttribute('src') !== primaryJoin) {
          iframe.src = primaryJoin;
        }
        renderServerControls(false);
      } else {
        const fallbackJoin = buildMiroTalkJoinUrl(callState.config.fallbackUrl, room.mirotalkRoom, displayName);
        if (iframe && iframe.getAttribute('src') !== fallbackJoin) {
          iframe.src = fallbackJoin;
        }
        callState.activeRoom.serverMode = 'fallback';
        renderServerControls(true);
        showToast('Máy chủ tự host không phản hồi trong 3s — đã tự chuyển sang p2p.mirotalk.com');
        if (!skipFallbackSync) {
          await switchRoomServerMode('fallback', { skipReload: true, silent: true });
        }
      }
      return;
    }

    if (overlay) overlay.classList.add('hidden');
    const directJoin = buildMiroTalkJoinUrl(callState.config.primaryUrl, room.mirotalkRoom, displayName);
    if (iframe && iframe.getAttribute('src') !== directJoin) {
      iframe.src = directJoin;
    }
    renderServerControls(false);
  }

  async function switchRoomServerMode(targetMode, { skipReload = false, silent = false } = {}) {
    const room = callState.activeRoom;
    if (!room) return;
    const mode = targetMode === 'fallback' ? 'fallback' : 'self';
    try {
      const data = await apiJson('/api/calls/rooms/server', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: room.roomCode,
          serverMode: mode,
          displayName: getPreferredDisplayName()
        })
      });
      if (data.room) {
        callState.activeRoom = data.room;
        syncLinkedTaskCallState(data.room);
      }
      if (!skipReload && callState.activeRoom) {
        await loadRoomIntoMiroTalkFrame(callState.activeRoom, { forceProbe: mode === 'self' });
      } else {
        renderServerControls(mode === 'fallback' && silent);
      }
      if (!silent) {
        showToast(mode === 'fallback'
          ? 'Đã chuyển cả phòng & lịch sang MiroTalk Dự phòng (p2p.mirotalk.com).'
          : 'Đã chuyển cả phòng & lịch sang MiroTalk Tự host (call.tanasserver.pp.ua).');
      }
    } catch (err) {
      showToast(err.message || 'Không thể chuyển máy chủ MiroTalk.');
    }
  }

  function syncLinkedTaskCallState(room) {
    if (!room || !room.eventKey) return;
    if (window.ScheduleAPI && typeof window.ScheduleAPI.syncTaskCallServer === 'function') {
      window.ScheduleAPI.syncTaskCallServer(room.eventKey, room.serverMode, room.roomCode);
    }
  }

  // ========================================================================
  // 2. Client-Side Synced Music Engine (YouTube / MP3 / Local WebAudio)
  // ========================================================================

  function computeEffectiveTrackPosition(music) {
    if (!music) return 0;
    const base = Math.max(0, Number(music.positionSec) || 0);
    if (!music.isPlaying) return base;
    const elapsedSec = Math.max(0, (getEstimatedServerNow() - (Number(music.updatedAtMs) || getEstimatedServerNow())) / 1000);
    return base + elapsedSec;
  }

  function applyLocalVolumeToPlayers() {
    const effVol = callState.localMuted ? 0 : Math.max(0, Math.min(100, callState.localVolume));
    const volSlider = $('call-local-volume');
    const volPct = $('call-local-volume-pct');
    const muteBtn = $('btn-call-local-mute');
    const miniMuteBtn = $('btn-call-mini-mute');

    if (volSlider && Number(volSlider.value) !== callState.localVolume) {
      volSlider.value = String(callState.localVolume);
    }
    if (volPct) volPct.textContent = `${callState.localMuted ? 0 : callState.localVolume}%`;
    if (muteBtn) muteBtn.textContent = callState.localMuted ? 'Loa: Tắt' : 'Loa: Bật';
    if (miniMuteBtn) miniMuteBtn.textContent = callState.localMuted ? 'Mở loa' : 'Tắt loa';

    const mp3El = $('call-synced-mp3-audio');
    if (mp3El) {
      mp3El.muted = callState.localMuted;
      mp3El.volume = effVol / 100;
    }

    if (callState.ambientGain && callState.ambientCtx) {
      try {
        callState.ambientGain.gain.setValueAtTime((effVol / 100) * 0.42, callState.ambientCtx.currentTime);
      } catch (_) {}
    }

    if (callState.ytVideoId) {
      sendCallYtCommand('setVolume', [effVol]);
      if (callState.localMuted) sendCallYtCommand('mute', []);
      else sendCallYtCommand('unMute', []);
    }
  }

  function sendCallYtCommand(func, args = []) {
    const iframe = $('call-synced-yt-container')?.querySelector('iframe');
    if (!iframe || !iframe.contentWindow) return false;
    try {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube.com'
      );
      return true;
    } catch (_) {
      return false;
    }
  }

  function stopAmbientSynth() {
    if (callState.ambientInterval) {
      clearInterval(callState.ambientInterval);
      callState.ambientInterval = null;
    }
    callState.ambientNodes.forEach(n => {
      try { if (typeof n.stop === 'function') n.stop(); } catch (_) {}
      try { if (typeof n.disconnect === 'function') n.disconnect(); } catch (_) {}
    });
    callState.ambientNodes = [];
    callState.ambientPlayingPreset = '';
  }

  function startAmbientSynth(preset) {
    stopAmbientSynth();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!callState.ambientCtx) {
      callState.ambientCtx = new AudioCtx();
      callState.ambientGain = callState.ambientCtx.createGain();
      callState.ambientGain.connect(callState.ambientCtx.destination);
    }
    const ctx = callState.ambientCtx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    applyLocalVolumeToPlayers();
    callState.ambientPlayingPreset = preset || 'lofi';

    const createNoiseBuf = (seconds = 4) => {
      const len = ctx.sampleRate * seconds;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const out = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        out[i] = (b0 + b1 + b2 + w * 0.16) * 0.25;
      }
      return buf;
    };

    if (preset === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuf(4);
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 0.7;
      src.connect(bp);
      bp.connect(callState.ambientGain);
      src.start();
      callState.ambientNodes.push(src, bp);
    } else if (preset === 'ocean') {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuf(5);
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);
      src.connect(lp);
      lp.connect(callState.ambientGain);
      src.start();
      lfo.start();
      callState.ambientNodes.push(src, lp, lfo, lfoGain);
    } else if (preset === 'focus') {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuf(4);
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      src.connect(lp);
      lp.connect(callState.ambientGain);
      src.start();
      callState.ambientNodes.push(src, lp);
    } else {
      const chords = [
        [261.63, 329.63, 392.00, 493.88],
        [220.00, 261.63, 329.63, 392.00],
        [174.61, 220.00, 261.63, 329.63],
        [196.00, 246.94, 293.66, 329.63]
      ];
      let step = Math.floor(computeEffectiveTrackPosition(callState.activeRoom?.musicState) / 3.2);
      const playChord = () => {
        if (!callState.ambientPlayingPreset || !callState.ambientCtx) return;
        const now = ctx.currentTime;
        const freqs = chords[step % chords.length];
        step++;
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.14, now + 0.35 + idx * 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, now + 3.2);
          osc.connect(g);
          g.connect(callState.ambientGain);
          osc.start(now + idx * 0.05);
          osc.stop(now + 3.3);
        });
      };
      playChord();
      callState.ambientInterval = setInterval(playChord, 3200);
    }
  }

  function stopAllLocalCallPlayers() {
    stopAmbientSynth();
    const mp3El = $('call-synced-mp3-audio');
    if (mp3El) {
      try { mp3El.pause(); } catch (_) {}
      mp3El.playbackRate = 1.0;
      mp3El.removeAttribute('src');
      try { mp3El.load(); } catch (_) {}
    }
    const ytBox = $('call-synced-yt-container');
    if (ytBox) ytBox.innerHTML = '';
    if (callState.ytListenTimer) {
      clearInterval(callState.ytListenTimer);
      callState.ytListenTimer = null;
    }
    callState.ytVideoId = '';
    callState.ytIsReady = false;
    callState.ytPlayerState = -1;
    callState.ytDuration = 0;
    callState.ytCurrentTime = 0;
    callState.loadedTrackKey = '';
  }

  function mountCallYouTubeIframe(videoId, startSec, autoplay) {
    const ytBox = $('call-synced-yt-container');
    if (!ytBox) return;

    const cleanId = parseYouTubeVideoId(videoId);
    if (!cleanId) return;

    callState.ytVideoId = cleanId;
    callState.ytIsReady = false;
    callState.ytPlayerState = -1;
    callState.ytDuration = 0;
    callState.ytCurrentTime = Math.max(0, Number(startSec) || 0);

    const origin = window.location.origin.startsWith('http') ? window.location.origin : '';
    const src = `https://www.youtube.com/embed/${cleanId}?enablejsapi=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&rel=0&modestbranding=1&playsinline=1&autoplay=${autoplay ? 1 : 0}&start=${Math.max(0, Math.floor(startSec || 0))}${origin ? `&origin=${encodeURIComponent(origin)}` : ''}`;

    ytBox.innerHTML = `<iframe id="call-yt-embed-frame" class="w-full h-full border-0" src="${src}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;

    const iframe = ytBox.querySelector('iframe');
    if (iframe) {
      iframe.addEventListener('load', () => {
        let attempts = 0;
        if (callState.ytListenTimer) clearInterval(callState.ytListenTimer);
        const ping = () => {
          if (!iframe.contentWindow) return;
          try {
            iframe.contentWindow.postMessage(
              JSON.stringify({ event: 'listening', id: 'call_yt' }),
              'https://www.youtube.com'
            );
            applyLocalVolumeToPlayers();
          } catch (_) {}
        };
        ping();
        callState.ytListenTimer = setInterval(() => {
          attempts++;
          ping();
          if (attempts >= 6) {
            clearInterval(callState.ytListenTimer);
            callState.ytListenTimer = null;
          }
        }, 650);
      });
    }
  }

  function applyRoomMusicState(music, { forceResync = false, action = '' } = {}) {
    if (!music) return;
    if (music.isPlaying && window.StudioModules && typeof window.StudioModules.pauseAllMusic === 'function') {
      try { window.StudioModules.pauseAllMusic(); } catch (_) {}
    }

    const source = ['youtube', 'mp3', 'ambient'].includes(music.source) ? music.source : 'youtube';
    const trackKey = `${source}:${music.trackId || music.trackUrl || ''}`;
    const hasTrack = Boolean(music.trackId || music.trackUrl);
    if (callState.loadedTrackKey !== trackKey) {
      callState.ytDuration = 0;
      callState.ytCurrentTime = 0;
      callState.ytLastInfoAt = 0;
      callState.ytIsReady = false;
      callState.ytPlayerState = -1;
      callState.lastErroredYtId = '';
    }
    const targetSec = computeEffectiveTrackPosition(music);
    const mp3El = $('call-synced-mp3-audio');

    if (!hasTrack) {
      stopAllLocalCallPlayers();
    } else if (source === 'youtube') {
      stopAmbientSynth();
      if (mp3El && !mp3El.paused) {
        try { mp3El.pause(); mp3El.playbackRate = 1.0; } catch (_) {}
      }
      const vid = parseYouTubeVideoId(music.trackId || music.trackUrl);
      if (vid && (forceResync || callState.loadedTrackKey !== trackKey || callState.ytVideoId !== vid)) {
        callState.loadedTrackKey = trackKey;
        mountCallYouTubeIframe(vid, targetSec, music.isPlaying);
      } else if (vid) {
        const hasFreshYtPos = (Date.now() - callState.ytLastInfoAt) < 5000;
        const ytDelta = Math.abs((callState.ytCurrentTime || 0) - targetSec);
        if (!music.isPlaying) {
          // Pause first for zero-latency stop without triggering YouTube re-buffer flash
          sendCallYtCommand('pauseVideo', []);
          if (action === 'seek' || (hasFreshYtPos && ytDelta > 1.8)) {
            sendCallYtCommand('seekTo', [targetSec, true]);
            callState.ytCurrentTime = targetSec;
          }
          setTimeout(() => {
            if (callState.activeRoom?.musicState && !callState.activeRoom.musicState.isPlaying && callState.ytVideoId === vid && callState.ytPlayerState !== 2) {
              sendCallYtCommand('pauseVideo', []);
            }
          }, 180);
        } else {
          // Skip redundant seekTo on brief pause/resume (<1.4s drift) to avoid buffer stutter
          if (action === 'seek' || action === 'change' || !hasFreshYtPos || ytDelta > 1.4) {
            sendCallYtCommand('seekTo', [targetSec, true]);
            callState.ytCurrentTime = targetSec;
          }
          sendCallYtCommand('playVideo', []);
        }
      }
    } else if (source === 'mp3') {
      stopAmbientSynth();
      const ytBox = $('call-synced-yt-container');
      if (ytBox) ytBox.innerHTML = '';
      callState.ytVideoId = '';
      callState.ytPlayerState = -1;

      if (mp3El && music.trackUrl) {
        mp3El.playbackRate = 1.0;
        if (callState.loadedTrackKey !== trackKey || mp3El.getAttribute('src') !== music.trackUrl) {
          callState.loadedTrackKey = trackKey;
          callState.mp3PendingSeekSec = targetSec;
          mp3El.src = music.trackUrl;
          try { mp3El.load(); } catch (_) {}
        } else {
          if (mp3El.readyState >= 1) {
            const mp3Delta = Math.abs((mp3El.currentTime || 0) - targetSec);
            const snapThreshold = (action === 'seek' || action === 'change') ? 0.25 : (music.isPlaying ? 1.5 : 0.8);
            if (forceResync || mp3Delta > snapThreshold) {
              try { mp3El.currentTime = targetSec; } catch (_) {}
            }
          } else {
            callState.mp3PendingSeekSec = targetSec;
          }
        }
        applyLocalVolumeToPlayers();
        if (music.isPlaying) {
          const playP = mp3El.play();
          if (playP && typeof playP.catch === 'function') {
            playP.then(() => {
              callState.mp3AutoplayBlocked = false;
            }).catch((err) => {
              if (err && err.name === 'NotAllowedError') {
                if (!callState.mp3AutoplayBlocked) {
                  callState.mp3AutoplayBlocked = true;
                  showToast('Chạm nhẹ vào bảng nhạc hoặc "Đồng bộ lại" để bật tiếng trên trình duyệt.');
                }
              }
            });
          }
        } else if (!mp3El.paused) {
          callState.mp3AutoplayBlocked = false;
          try { mp3El.pause(); } catch (_) {}
        }
      }
    } else if (source === 'ambient') {
      if (mp3El && !mp3El.paused) {
        try { mp3El.pause(); mp3El.playbackRate = 1.0; } catch (_) {}
      }
      const ytBox = $('call-synced-yt-container');
      if (ytBox) ytBox.innerHTML = '';
      callState.ytVideoId = '';
      callState.ytPlayerState = -1;

      const preset = AMBIENT_LABELS[music.trackId] ? music.trackId : 'lofi';
      callState.loadedTrackKey = trackKey;
      if (music.isPlaying) {
        if (forceResync || callState.ambientPlayingPreset !== preset) {
          startAmbientSynth(preset);
        }
      } else {
        stopAmbientSynth();
      }
    }

    callState.lastMusicSeq = Number(music.seq) || callState.lastMusicSeq;
    renderMusicPanelUI();
  }

  function checkAndResyncDrift() {
    const mp3El = $('call-synced-mp3-audio');
    const room = callState.activeRoom;
    const music = room?.musicState;
    if (!room || !music || !music.isPlaying || !(music.trackId || music.trackUrl)) {
      if (mp3El && mp3El.playbackRate !== 1) {
        try { mp3El.playbackRate = 1.0; } catch (_) {}
      }
      return;
    }
    if (Date.now() < callState.optimisticHoldUntil || callState.isScrubbingSeek) return;

    const targetSec = computeEffectiveTrackPosition(music);
    if (music.source === 'mp3') {
      if (!mp3El || mp3El.readyState < 1 || mp3El.paused) return;
      const driftSec = targetSec - (mp3El.currentTime || 0);
      const absDrift = Math.abs(driftSec);
      if (absDrift > 1.8) {
        try {
          mp3El.playbackRate = 1.0;
          mp3El.currentTime = targetSec;
        } catch (_) {}
      } else if (absDrift > 0.25) {
        const rate = driftSec > 0 ? 1.05 : 0.95;
        if (Math.abs((mp3El.playbackRate || 1) - rate) > 0.01) {
          try { mp3El.playbackRate = rate; } catch (_) {}
        }
      } else if (mp3El.playbackRate !== 1) {
        try { mp3El.playbackRate = 1.0; } catch (_) {}
      }
    } else if (music.source === 'youtube' && callState.ytVideoId) {
      // Only correct YouTube when actively playing (1), never interrupt buffering (3)
      if (callState.ytPlayerState !== 1) return;
      const recentInfo = (Date.now() - callState.ytLastInfoAt) < 4000;
      if (recentInfo && Math.abs((callState.ytCurrentTime || 0) - targetSec) > 3.5) {
        sendCallYtCommand('seekTo', [targetSec, true]);
        callState.ytCurrentTime = targetSec;
      }
    }
  }

  function setCallDeckSkin(skin) {
    if (!['vinyl', 'cassette', 'bunny'].includes(skin)) return;
    callState.deckSkin = skin;
    try { localStorage.setItem('schedule_music_deck_skin_v1', skin); } catch (_) {}
    callState.lastRenderedDeckIllKey = '';
    if (window.StudioModules && typeof window.StudioModules.setDeckSkin === 'function') {
      window.StudioModules.setDeckSkin(skin);
    }
    renderMusicPanelUI();
  }

  function renderCallMp3Playlist(force = false) {
    const listEl = $('call-mp3-playlist');
    if (!listEl) return;
    const tracks = window.StudioModules?.getMp3Tracks?.() || [];
    const music = callState.activeRoom?.musicState;
    const activeUrl = music?.source === 'mp3' ? (music.trackUrl || '') : '';
    const allowed = canControlRoomMusic();
    const isPlaying = Boolean(music?.isPlaying);
    const renderKey = `${allowed ? 1 : 0}|${isPlaying ? 1 : 0}|${activeUrl}|${tracks.map(t => `${t.id || ''}:${t.url}:${t.title || ''}`).join(';')}`;
    if (!force && callState.lastMp3PlaylistRenderKey === renderKey) return;
    callState.lastMp3PlaylistRenderKey = renderKey;

    if (!tracks.length) {
      listEl.innerHTML = `
        <div class="p-2 rounded-xl border border-dashed border-stone-400 dark:border-stone-600 text-[10px] text-stone-500 dark:text-stone-400 text-center">
          Danh sách MP3 cá nhân trống — dán link để thêm &amp; phát chung.
        </div>
      `;
      return;
    }
    listEl.innerHTML = tracks.map((tr, idx) => {
      const isCurrent = activeUrl && tr.url === activeUrl;
      return `
        <button type="button" data-call-mp3-idx="${idx}" ${allowed ? '' : 'disabled'} class="btn-call-mp3-item w-full text-left flex items-center gap-1.5 px-2 py-1 rounded-xl border ${
          isCurrent
            ? 'border-stone-800 bg-purple-200 dark:bg-purple-900/60 text-stone-900 dark:text-purple-100 font-black'
            : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 font-bold hover:bg-purple-50 dark:hover:bg-stone-700'
        } ${allowed ? '' : 'opacity-50 cursor-not-allowed'}">
          <span>${isCurrent && isPlaying ? '▶' : `${idx + 1}.`}</span>
          <span class="truncate">${escapeHtml(tr.title || tr.url)}</span>
        </button>
      `;
    }).join('');
    listEl.querySelectorAll('.btn-call-mp3-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-call-mp3-idx'));
        const item = tracks[idx];
        if (!item) return;
        sendRoomMusicUpdate({
          action: 'change',
          source: 'mp3',
          trackId: item.id || item.url.slice(0, 64),
          trackUrl: item.url,
          title: item.title || 'Nhạc MP3',
          positionSec: 0,
          isPlaying: true
        });
      });
    });
  }

  function renderMusicPanelUI() {
    const room = callState.activeRoom;
    if (!room) return;
    const music = room.musicState || {};
    const hasTrack = Boolean(music.trackId || music.trackUrl);
    const allowed = canControlRoomMusic();
    const hostSelf = isLocalHost();

    const nowTitle = $('call-music-now-title');
    const updatedBy = $('call-music-updated-by');
    const badge = $('call-music-sync-badge');
    const deckBadge = $('call-deck-source-badge');
    const coverEl = $('call-deck-cover');
    const illEl = $('call-deck-illustration');
    const vidToggleBtn = $('btn-call-music-toggle-video');
    const vidToggleLbl = $('call-music-toggle-video-label');
    const extYtBtn = $('call-open-yt-external');
    const playPauseBtn = $('btn-call-music-playpause');
    const playIconEl = $('icon-call-music-playpause');
    const playSrEl = $('call-music-playpause-sr');
    const seekSlider = $('call-music-seek');
    const curLabel = $('call-music-time-cur');
    const durLabel = $('call-music-time-dur');
    const lockChk = $('call-music-host-lock');
    const lockStatus = $('call-music-lock-status');
    const pullHint = $('call-personal-track-hint');
    const pullBtn = $('btn-call-pull-personal');

    // Skin selector pills
    document.querySelectorAll('.btn-call-deck-skin').forEach(btn => {
      const active = btn.getAttribute('data-call-skin') === callState.deckSkin;
      btn.classList.toggle('bg-pink-200', active);
      btn.classList.toggle('text-stone-900', active);
      btn.classList.toggle('font-black', active);
      btn.classList.toggle('text-stone-600', !active);
      btn.classList.toggle('dark:text-stone-300', !active);
      btn.classList.toggle('font-bold', !active);
    });

    // Video overlay & animated Sketchy artwork (keep YouTube small 144p behind opaque cover when hidden to save GPU)
    const showingRawYt = hasTrack && music.source === 'youtube' && callState.showYtVideo;
    const ytWrap = $('call-synced-yt-wrap');
    if (coverEl) coverEl.classList.toggle('hidden', showingRawYt);
    if (ytWrap) ytWrap.classList.toggle('yt-behind-cover', !showingRawYt);
    if (vidToggleBtn) {
      vidToggleBtn.classList.toggle('hidden', !(hasTrack && music.source === 'youtube'));
      if (vidToggleLbl) vidToggleLbl.textContent = callState.showYtVideo ? 'Hình vẽ' : 'Xem Video';
    }
    if (extYtBtn) {
      const ytUrl = music.trackUrl || (music.trackId ? `https://www.youtube.com/watch?v=${music.trackId}` : '');
      extYtBtn.classList.toggle('hidden', !(hasTrack && music.source === 'youtube' && ytUrl));
      if (ytUrl) extYtBtn.href = ytUrl;
    }
    const illKey = `${callState.deckSkin}:${hasTrack && music.isPlaying ? '1' : '0'}`;
    if (illEl && window.Sketchy?.musicIllustration && illKey !== callState.lastRenderedDeckIllKey) {
      callState.lastRenderedDeckIllKey = illKey;
      illEl.innerHTML = window.Sketchy.musicIllustration(callState.deckSkin, Boolean(hasTrack && music.isPlaying));
    }

    if (nowTitle) {
      nowTitle.textContent = hasTrack
        ? (music.title || (music.source === 'ambient' ? AMBIENT_LABELS[music.trackId] : 'Nhạc đồng bộ'))
        : 'Chưa chọn bài nhạc chung ✨';
    }
    if (updatedBy) {
      if (!hasTrack) {
        updatedBy.textContent = 'Chọn từ Sổ Nhạc hoặc YouTube/MP3 bên dưới';
      } else {
        const srcText = music.source === 'youtube' ? 'YouTube' : (music.source === 'mp3' ? 'MP3' : 'Chill máy bạn');
        updatedBy.textContent = `${srcText} · ${music.updatedBy || 'Thành viên'}`;
      }
    }

    if (deckBadge) {
      if (!hasTrack) {
        deckBadge.textContent = 'Sẵn sàng';
        deckBadge.className = 'px-2 py-0.5 rounded-full bg-amber-200 text-stone-900 border border-stone-800 text-[9.5px] font-black flex-shrink-0';
      } else if (music.source === 'youtube') {
        deckBadge.textContent = music.isPlaying ? '▶ YouTube · Chung' : '❚❚ YouTube · Chung';
        deckBadge.className = 'px-2 py-0.5 rounded-full bg-rose-200 text-stone-900 border border-stone-800 text-[9.5px] font-black flex-shrink-0';
      } else if (music.source === 'mp3') {
        deckBadge.textContent = music.isPlaying ? '▶ MP3 · Chung' : '❚❚ MP3 · Chung';
        deckBadge.className = 'px-2 py-0.5 rounded-full bg-purple-200 text-stone-900 border border-stone-800 text-[9.5px] font-black flex-shrink-0';
      } else {
        deckBadge.textContent = music.isPlaying ? '▶ Chill · Chung' : '❚❚ Chill · Chung';
        deckBadge.className = 'px-2 py-0.5 rounded-full bg-emerald-200 text-stone-900 border border-stone-800 text-[9.5px] font-black flex-shrink-0';
      }
    }

    if (badge) {
      if (!hasTrack) {
        badge.textContent = 'Chờ phát';
        badge.className = 'px-2 py-0.5 rounded-full bg-amber-200 text-stone-900 border border-stone-800 text-[10px] font-black flex-shrink-0';
      } else if (music.isPlaying) {
        badge.textContent = 'Đang đồng bộ';
        badge.className = 'px-2 py-0.5 rounded-full bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200 border border-emerald-500 text-[10px] font-black flex-shrink-0';
      } else {
        badge.textContent = 'Tạm dừng chung';
        badge.className = 'px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 border border-amber-500 text-[10px] font-black flex-shrink-0';
      }
    }

    // Personal track pull hint
    const personalSnap = window.StudioModules?.getDeckSnapshot?.();
    if (pullHint && pullBtn) {
      if (personalSnap && personalSnap.source !== 'none' && personalSnap.title) {
        pullHint.textContent = `Sổ Nhạc cá nhân: ${personalSnap.title} (${formatSec(personalSnap.currentTime)})`;
        pullBtn.disabled = !allowed;
        pullBtn.classList.toggle('opacity-50', !allowed);
      } else {
        pullHint.textContent = 'Kéo nhạc từ Đài Radio cá nhân sang Call';
        pullBtn.disabled = true;
        pullBtn.classList.add('opacity-50');
      }
    }

    if (lockChk) {
      lockChk.checked = Boolean(music.hostOnlyControl);
      lockChk.disabled = !hostSelf;
      lockChk.title = hostSelf ? 'Bật để chỉ chủ phòng chỉnh nhạc' : 'Chỉ chủ phòng mới thay đổi được cài đặt này';
    }
    if (lockStatus) {
      lockStatus.textContent = music.hostOnlyControl ? 'Khóa · Chỉ chủ phòng' : 'Mọi người cùng chỉnh';
      lockStatus.className = music.hostOnlyControl
        ? 'text-[10px] font-black text-rose-700 dark:text-rose-300'
        : 'text-[10px] font-black text-emerald-700 dark:text-emerald-300';
    }

    const lockControls = [
      playPauseBtn,
      $('btn-call-music-prev'),
      $('btn-call-music-back10'),
      $('btn-call-music-fwd10'),
      $('btn-call-music-next'),
      seekSlider,
      $('btn-call-yt-play'),
      $('btn-call-mp3-play'),
      ...Array.from(document.querySelectorAll('.btn-call-yt-preset')),
      ...Array.from(document.querySelectorAll('.btn-call-ambient')),
      ...Array.from(document.querySelectorAll('.btn-call-yt-pick')),
      ...Array.from(document.querySelectorAll('.btn-call-mp3-item'))
    ].filter(Boolean);
    lockControls.forEach(el => {
      el.disabled = !allowed;
      el.classList.toggle('opacity-50', !allowed);
      el.classList.toggle('cursor-not-allowed', !allowed);
    });

    const targetIcon = hasTrack && music.isPlaying ? 'pause' : 'play';
    if (playIconEl && window.Sketchy?.icon) {
      if (playIconEl.getAttribute('data-sketchy') !== targetIcon || !playIconEl.innerHTML) {
        playIconEl.setAttribute('data-sketchy', targetIcon);
        playIconEl.innerHTML = window.Sketchy.icon(targetIcon, { size: 15 });
      }
    }
    if (playSrEl) {
      playSrEl.textContent = hasTrack && music.isPlaying ? 'Tạm dừng chung' : 'Phát chung';
    }
    if (playPauseBtn) {
      const playing = Boolean(hasTrack && music.isPlaying);
      playPauseBtn.classList.toggle('bg-emerald-300', playing);
      playPauseBtn.classList.toggle('hover:bg-emerald-400', playing);
      playPauseBtn.classList.toggle('bg-pink-300', !playing);
      playPauseBtn.classList.toggle('hover:bg-pink-400', !playing);
    }

    renderCallMp3Playlist();
    renderMusicClockAndSeekUI({ allowMirror: true });
  }

  function renderMusicClockAndSeekUI({ allowMirror = false } = {}) {
    const room = callState.activeRoom;
    if (!room) return;
    const music = room.musicState || {};
    const hasTrack = Boolean(music.trackId || music.trackUrl);
    const curLabel = $('call-music-time-cur');
    const durLabel = $('call-music-time-dur');
    const seekSlider = $('call-music-seek');

    const curSec = hasTrack ? computeEffectiveTrackPosition(music) : 0;
    let totalSec = 0;
    if (music.source === 'mp3') {
      const mp3El = $('call-synced-mp3-audio');
      if (mp3El && Number.isFinite(mp3El.duration) && mp3El.duration > 0) {
        totalSec = mp3El.duration;
      }
    } else if (music.source === 'youtube' && callState.ytDuration > 0) {
      totalSec = callState.ytDuration;
    }

    if (curLabel && !callState.isScrubbingSeek) {
      curLabel.textContent = music.source === 'ambient' && hasTrack ? '∞' : formatSec(curSec);
    }
    if (durLabel) durLabel.textContent = totalSec > 0 ? formatSec(totalSec) : (music.source === 'ambient' && hasTrack ? 'Chill' : '--:--');
    if (seekSlider) {
      const maxVal = totalSec > 0 ? Math.max(10, Math.floor(totalSec)) : Math.max(120, Math.floor(curSec) + 30);
      seekSlider.max = String(maxVal);
      if (!callState.isScrubbingSeek && document.activeElement !== seekSlider) {
        const val = Math.min(maxVal, Math.floor(curSec));
        seekSlider.value = String(val);
        const pct = maxVal > 0 ? Math.max(0, Math.min(100, (val / maxVal) * 100)) : 0;
        seekSlider.style.setProperty('--seek-pct', `${pct.toFixed(1)}%`);
      }
    }

    if (hasTrack && (allowMirror || callState.isMinimized) && window.StudioModules && typeof window.StudioModules.applyDeckMirrorFromCall === 'function') {
      window.StudioModules.applyDeckMirrorFromCall(music, curSec, totalSec);
    }
  }

  function handleIncomingMusicSync(musicState, { serverTime = 0, sourcePeerId = '', reqId = '', action = '', force = false } = {}) {
    if (serverTime) updateServerOffset(serverTime);
    const room = callState.activeRoom;
    if (!room || !musicState) return;

    const incomingSeq = Number(musicState.seq) || 0;
    if (!force && incomingSeq > 0 && incomingSeq <= (Number(callState.lastMusicSeq) || 0)) {
      return;
    }
    if (incomingSeq > 0) {
      callState.lastMusicSeq = incomingSeq;
    }

    const isSelfEcho = Boolean(sourcePeerId && sourcePeerId === callState.peerId);
    if (isSelfEcho) {
      if (reqId && callState.lastOptimisticReqId && reqId !== callState.lastOptimisticReqId && callState.optimisticPendingCount > 0) {
        return;
      }
      if (!reqId || reqId === callState.lastOptimisticReqId) {
        callState.optimisticPendingCount = 0;
      }
      room.musicState = musicState;
      if (Date.now() < callState.optimisticHoldUntil) {
        renderMusicPanelUI();
        return;
      }
    } else {
      callState.optimisticPendingCount = 0;
      callState.optimisticHoldUntil = 0;
    }

    const prevKey = `${room.musicState?.source || ''}:${room.musicState?.trackId || room.musicState?.trackUrl || ''}`;
    const nextKey = `${musicState.source}:${musicState.trackId || musicState.trackUrl || ''}`;
    room.musicState = musicState;
    applyRoomMusicState(musicState, {
      forceResync: force || (action === 'change' && prevKey !== nextKey),
      action
    });
  }

  async function sendRoomMusicUpdate(payload) {
    const room = callState.activeRoom;
    if (!room) return;

    const action = String(payload.action || 'sync').trim();
    if (action === 'toggle_host_lock' && !isLocalHost()) {
      showToast('Chỉ chủ phòng mới có quyền khóa/mở quyền chỉnh nhạc.');
      return;
    }
    if (action !== 'toggle_host_lock' && !canControlRoomMusic()) {
      showToast('Chủ phòng đã bật chế độ chỉ chủ phòng được chỉnh nhạc.');
      return;
    }

    const reqId = `m_${++callState.wsReqSeq}_${Date.now().toString(36)}`;
    const prevMusicState = room.musicState ? { ...room.musicState } : null;
    const canOptimistic = ['play', 'pause', 'seek', 'change', 'toggle_host_lock'].includes(action) && Boolean(prevMusicState);

    if (canOptimistic) {
      const estNow = getEstimatedServerNow();
      const nextSource = ['youtube', 'mp3', 'ambient'].includes(payload.source) ? payload.source : (prevMusicState.source || 'youtube');
      let nextPos = (payload.positionSec !== undefined && payload.positionSec !== null && !isNaN(Number(payload.positionSec)))
        ? Math.max(0, Number(payload.positionSec))
        : computeEffectiveTrackPosition(prevMusicState);
      let nextIsPlaying = typeof payload.isPlaying === 'boolean' ? payload.isPlaying : Boolean(prevMusicState.isPlaying);
      if (action === 'pause') nextIsPlaying = false;
      if (action === 'play') nextIsPlaying = true;
      if (action === 'change') {
        nextPos = Number(payload.positionSec) || 0;
        nextIsPlaying = payload.isPlaying !== false;
      }

      const optimisticState = {
        ...prevMusicState,
        source: nextSource,
        trackId: typeof payload.trackId === 'string' ? payload.trackId.trim().slice(0, 64) : (prevMusicState.trackId || ''),
        trackUrl: typeof payload.trackUrl === 'string' ? payload.trackUrl.trim().slice(0, 600) : (prevMusicState.trackUrl || ''),
        title: typeof payload.title === 'string' ? payload.title.trim().slice(0, 180) : (prevMusicState.title || ''),
        isPlaying: nextIsPlaying,
        positionSec: Number(nextPos.toFixed(2)),
        updatedAtMs: estNow,
        updatedBy: getPreferredDisplayName(),
        hostOnlyControl: action === 'toggle_host_lock' ? Boolean(payload.hostOnlyControl) : Boolean(prevMusicState.hostOnlyControl)
      };

      const prevKey = `${prevMusicState.source || ''}:${prevMusicState.trackId || prevMusicState.trackUrl || ''}`;
      const nextKey = `${optimisticState.source}:${optimisticState.trackId || optimisticState.trackUrl || ''}`;
      callState.lastOptimisticReqId = reqId;
      callState.optimisticPendingCount++;
      callState.optimisticHoldUntil = Date.now() + 2000;
      room.musicState = optimisticState;
      applyRoomMusicState(optimisticState, {
        forceResync: action === 'change' && prevKey !== nextKey,
        action
      });
    }

    const fullBody = {
      roomCode: room.roomCode,
      peerId: callState.peerId,
      displayName: getPreferredDisplayName(),
      reqId,
      ...payload
    };

    const handleCommandFailure = (err) => {
      if (canOptimistic) {
        callState.optimisticPendingCount = Math.max(0, callState.optimisticPendingCount - 1);
        if (callState.lastOptimisticReqId === reqId && prevMusicState && callState.activeRoom === room) {
          callState.optimisticHoldUntil = 0;
          room.musicState = prevMusicState;
          applyRoomMusicState(prevMusicState, { forceResync: true });
        }
      }
      showToast(err?.message || 'Không thể cập nhật nhạc chung.');
    };

    if (callState.ws && callState.ws.readyState === WebSocket.OPEN) {
      try {
        const resMsg = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            callState.pendingWsAcks.delete(reqId);
            reject(new Error('WS_ACK_TIMEOUT'));
          }, 2500);
          callState.pendingWsAcks.set(reqId, { resolve, reject, timer });
          callState.ws.send(JSON.stringify({ type: 'music', ...fullBody }));
        });
        if (resMsg?.musicState) {
          handleIncomingMusicSync(resMsg.musicState, {
            serverTime: resMsg.serverTime,
            sourcePeerId: callState.peerId,
            reqId,
            action
          });
        }
        return;
      } catch (err) {
        if (err?.message !== 'WS_ACK_TIMEOUT' && err?.message !== 'ws closed') {
          handleCommandFailure(err);
          return;
        }
      }
    }

    try {
      const data = await apiJson('/api/calls/rooms/music', {
        method: 'POST',
        body: JSON.stringify(fullBody)
      });
      if (data.room?.musicState) {
        handleIncomingMusicSync(data.room.musicState, {
          serverTime: data.serverTime,
          sourcePeerId: callState.peerId,
          reqId,
          action
        });
      }
    } catch (err) {
      handleCommandFailure(err);
    }
  }

  async function searchYouTubeForCall() {
    const input = $('input-call-yt');
    const resultsEl = $('call-yt-results');
    const q = input?.value?.trim() || '';
    if (!q) {
      showToast('Hãy nhập tên bài hát hoặc link YouTube để tìm.');
      return;
    }

    const directId = parseYouTubeVideoId(q);
    if (directId) {
      await sendRoomMusicUpdate({
        action: 'change',
        source: 'youtube',
        trackId: directId,
        trackUrl: `https://www.youtube.com/watch?v=${directId}`,
        title: `YouTube (${directId})`,
        positionSec: 0,
        isPlaying: true
      });
      return;
    }

    if (resultsEl) {
      resultsEl.innerHTML = '<div class="text-[11px] font-bold text-stone-500 p-2">Đang tìm bài trên YouTube...</div>';
    }
    try {
      const data = await apiJson(`/api/youtube/search?q=${encodeURIComponent(q)}`);
      const items = Array.isArray(data.items) ? data.items : [];
      callState.ytResultsList = items.slice(0, 12);
      if (!resultsEl) return;
      if (items.length === 0) {
        resultsEl.innerHTML = '<div class="text-[11px] font-bold text-stone-500 p-2">Không tìm thấy video phù hợp.</div>';
        return;
      }
      resultsEl.innerHTML = items.slice(0, 8).map(item => `
        <button type="button" class="btn-call-yt-pick w-full text-left flex items-center gap-2 p-1.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-pink-50 dark:hover:bg-stone-800 transition"
          data-yt-id="${escapeHtml(item.id)}" data-yt-title="${escapeHtml(item.title)}" data-yt-url="${escapeHtml(item.url || `https://www.youtube.com/watch?v=${item.id}`)}">
          ${item.thumbnail ? `<img src="${escapeHtml(item.thumbnail)}" alt="" class="w-12 h-8 object-cover rounded-lg flex-shrink-0 border border-stone-300">` : ''}
          <div class="min-w-0 flex-1">
            <div class="text-[11px] font-black text-stone-800 dark:text-stone-100 truncate">${escapeHtml(item.title)}</div>
            <div class="text-[10px] font-semibold text-stone-500 truncate">${escapeHtml(item.channel || '')} ${item.duration ? '· ' + escapeHtml(item.duration) : ''}</div>
          </div>
          <span class="px-2 py-0.5 rounded-lg bg-rose-200 text-stone-900 text-[10px] font-black flex-shrink-0">Phát</span>
        </button>
      `).join('');

      resultsEl.querySelectorAll('.btn-call-yt-pick').forEach(btn => {
        btn.addEventListener('click', () => {
          sendRoomMusicUpdate({
            action: 'change',
            source: 'youtube',
            trackId: btn.getAttribute('data-yt-id') || '',
            trackUrl: btn.getAttribute('data-yt-url') || '',
            title: btn.getAttribute('data-yt-title') || 'YouTube',
            positionSec: 0,
            isPlaying: true
          });
        });
      });
      renderMusicPanelUI();
    } catch (err) {
      if (resultsEl) {
        resultsEl.innerHTML = `<div class="text-[11px] font-bold text-rose-600 p-2">${escapeHtml(err.message || 'Lỗi tìm YouTube')}</div>`;
      }
    }
  }

  // ========================================================================
  // 3. Lobby, Room Lifecycle, SSE & Visibility-Aware Background Polling
  // ========================================================================

  function updateHeaderCallBadge() {
    const badge = $('call-header-badge');
    const openBtn = $('btn-open-call-modal');
    const count = callState.publicRooms.length + callState.invites.length;
    if (badge) {
      if (callState.activeRoom) {
        badge.textContent = 'LIVE';
        badge.classList.remove('hidden');
      } else if (count > 0) {
        badge.textContent = String(count);
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
    if (openBtn) {
      openBtn.classList.toggle('is-in-call', Boolean(callState.activeRoom));
    }
  }

  function renderIncomingCallBanner() {
    const banner = $('call-incoming-banner');
    const titleEl = $('call-incoming-title');
    const subEl = $('call-incoming-sub');
    if (!banner) return;

    const pendingInvite = callState.invites.find(inv =>
      !callState.dismissedInviteCodes.has(inv.roomCode) &&
      (!callState.activeRoom || callState.activeRoom.roomCode !== inv.roomCode)
    );

    if (!pendingInvite) {
      banner.classList.add('hidden');
      banner.removeAttribute('data-room-code');
      return;
    }

    banner.setAttribute('data-room-code', pendingInvite.roomCode);
    if (titleEl) titleEl.textContent = `${pendingInvite.hostName || 'Bạn bè'} đang gọi riêng cho bạn`;
    if (subEl) subEl.textContent = pendingInvite.eventTitle ? `Lịch: ${pendingInvite.eventTitle}` : (pendingInvite.title || 'Cuộc gọi MiroTalk P2P');
    banner.classList.remove('hidden');
  }

  function renderLobbyLists() {
    const pubList = $('call-public-rooms-list');
    const pubCountPill = $('call-public-count-pill');
    const invWrap = $('call-invites-section');
    const invList = $('call-invites-list');
    const myWrap = $('call-my-rooms-section');
    const myList = $('call-my-rooms-list');

    if (pubCountPill) pubCountPill.textContent = `${callState.publicRooms.length} nhóm`;

    if (pubList) {
      if (callState.publicRooms.length === 0) {
        pubList.innerHTML = `
          <div class="p-4 rounded-xl border-2 border-dashed border-stone-300 dark:border-stone-700 text-center text-xs font-bold text-stone-500 dark:text-stone-400">
            Hiện chưa có nhóm nào đang Call công khai. Tạo phòng ngay ở bên phải hoặc nhập mã mời!
          </div>
        `;
      } else {
        pubList.innerHTML = callState.publicRooms.map(room => {
          const peersLabel = (room.participants || []).slice(0, 4).map(p => escapeHtml(p.displayName)).join(', ');
          const musicText = room.musicState?.title
            ? `<div class="text-[10px] font-bold text-pink-700 dark:text-pink-300 truncate">Nhạc chung: ${escapeHtml(room.musicState.title)}</div>`
            : '';
          const evtBadge = room.eventTitle
            ? `<span class="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 border border-amber-400 text-[10px] font-bold text-amber-900 dark:text-amber-200 truncate max-w-[160px]">${escapeHtml(room.eventTitle)}</span>`
            : '';
          const srvLabel = room.serverMode === 'fallback' ? 'Dự phòng' : 'Tự host';
          return `
            <div class="p-2.5 rounded-xl border-2 border-stone-800 dark:border-stone-500 bg-cyan-50/50 dark:bg-stone-800/70 flex items-center justify-between gap-2.5">
              <div class="min-w-0 flex-1 space-y-0.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0"></span>
                  <span class="font-black text-xs sm:text-sm text-stone-800 dark:text-stone-100 truncate">${escapeHtml(room.title)}</span>
                  <span class="px-1.5 py-0.5 rounded-md bg-white dark:bg-stone-900 border border-stone-400 text-[10px] font-black">${room.participantCount || 1} người</span>
                  <span class="px-1.5 py-0.5 rounded-md bg-stone-200 dark:bg-stone-700 text-[10px] font-bold">${srvLabel}</span>
                  ${evtBadge}
                </div>
                <div class="text-[11px] font-semibold text-stone-600 dark:text-stone-300 truncate">
                  Đang call: ${peersLabel || escapeHtml(room.hostName)} · Mã: <span class="font-mono font-black">${escapeHtml(room.roomCode)}</span>
                </div>
                ${musicText}
              </div>
              <button type="button" data-join-room-code="${escapeHtml(room.roomCode)}" class="btn-call-lobby-join btn-cute bg-emerald-300 hover:bg-emerald-400 text-stone-900 px-3 py-1.5 text-xs font-black flex-shrink-0">Tham gia</button>
            </div>
          `;
        }).join('');

        pubList.querySelectorAll('.btn-call-lobby-join').forEach(btn => {
          btn.addEventListener('click', () => joinRoomByCode(btn.getAttribute('data-join-room-code') || ''));
        });
      }
    }

    if (invWrap && invList) {
      invWrap.classList.toggle('hidden', callState.invites.length === 0);
      invList.innerHTML = callState.invites.map(room => `
        <div class="p-2.5 rounded-xl border border-rose-400 bg-white dark:bg-stone-900 flex items-center justify-between gap-2">
          <div class="min-w-0 flex-1">
            <div class="text-xs font-black text-stone-800 dark:text-stone-100 truncate">${escapeHtml(room.hostName)} mời bạn vào Call Riêng</div>
            <div class="text-[11px] font-semibold text-stone-500 truncate">${escapeHtml(room.eventTitle || room.title)} · ${room.serverMode === 'fallback' ? 'Dự phòng' : 'Tự host'}</div>
          </div>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <button type="button" data-join-room-code="${escapeHtml(room.roomCode)}" class="btn-call-lobby-join btn-cute bg-emerald-300 hover:bg-emerald-400 text-stone-900 px-2.5 py-1 text-[11px] font-black">Vào ngay</button>
            <button type="button" data-decline-room-code="${escapeHtml(room.roomCode)}" class="btn-call-lobby-decline btn-cute bg-rose-200 hover:bg-rose-300 text-stone-900 px-2 py-1 text-[11px] font-black">Từ chối</button>
          </div>
        </div>
      `).join('');
      invList.querySelectorAll('.btn-call-lobby-join').forEach(btn => {
        btn.addEventListener('click', () => respondInvite(btn.getAttribute('data-join-room-code') || '', 'accept'));
      });
      invList.querySelectorAll('.btn-call-lobby-decline').forEach(btn => {
        btn.addEventListener('click', () => respondInvite(btn.getAttribute('data-decline-room-code') || '', 'decline'));
      });
    }

    const privateMyRooms = callState.myRooms.filter(r => r.visibility !== 'public' || r.roomType === 'private');
    if (myWrap && myList) {
      myWrap.classList.toggle('hidden', privateMyRooms.length === 0);
      myList.innerHTML = privateMyRooms.map(room => `
        <div class="p-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 flex items-center justify-between gap-2">
          <div class="min-w-0 flex-1">
            <div class="text-xs font-black text-stone-800 dark:text-stone-100 truncate">${escapeHtml(room.title)}</div>
            <div class="text-[10px] font-bold text-stone-500 truncate">Mã: <span class="font-mono">${escapeHtml(room.roomCode)}</span> · ${room.participantCount || 1} người</div>
          </div>
          <button type="button" data-join-room-code="${escapeHtml(room.roomCode)}" class="btn-call-lobby-join btn-cute bg-cyan-200 hover:bg-cyan-300 text-stone-900 px-2.5 py-1 text-[11px] font-black">Mở lại</button>
        </div>
      `).join('');
      myList.querySelectorAll('.btn-call-lobby-join').forEach(btn => {
        btn.addEventListener('click', () => joinRoomByCode(btn.getAttribute('data-join-room-code') || ''));
      });
    }

    updateHeaderCallBadge();
    renderIncomingCallBanner();
  }

  function renderActiveRoomHeaderAndParticipants() {
    const room = callState.activeRoom;
    if (!room) return;
    const typeBadge = $('call-active-type-badge');
    const titleEl = $('call-active-title');
    const codeEl = $('call-active-code-chip');
    const peersList = $('call-participants-list');
    const miniTitle = $('call-mini-title');

    if (typeBadge) {
      if (room.roomType === 'private') {
        typeBadge.textContent = 'Call Riêng 1-1';
        typeBadge.className = 'px-2 py-0.5 rounded-lg bg-rose-200 text-stone-900 border border-stone-800 text-[10px] font-black';
      } else if (room.visibility === 'unlisted') {
        typeBadge.textContent = 'Nhóm Kín';
        typeBadge.className = 'px-2 py-0.5 rounded-lg bg-purple-200 text-stone-900 border border-stone-800 text-[10px] font-black';
      } else {
        typeBadge.textContent = 'Nhóm Công Khai';
        typeBadge.className = 'px-2 py-0.5 rounded-lg bg-cyan-200 text-stone-900 border border-stone-800 text-[10px] font-black';
      }
    }
    if (titleEl) titleEl.textContent = room.title || 'Phòng Call';
    if (miniTitle) miniTitle.textContent = room.title || 'Đang trong phòng Call';
    if (codeEl) codeEl.textContent = room.roomCode;
    if (peersList) {
      const peers = Array.isArray(room.participants) ? room.participants : [];
      peersList.innerHTML = peers.map(p => `
        <span class="px-1.5 py-0.5 rounded-full border border-stone-400 dark:border-stone-600 bg-white dark:bg-stone-800 text-[10px] font-bold">
          ${escapeHtml(p.displayName)}${p.isHost ? ' ★' : ''}
        </span>
      `).join('');
    }
    updateHeaderCallBadge();
  }

  function syncModalViewState() {
    const modal = $('modal-call');
    const lobby = $('call-lobby-view');
    const roomView = $('call-room-view');
    const minBtn = $('btn-call-minimize');
    const leaveBtn = $('btn-call-leave');
    const miniBar = $('call-mini-bar');
    const inRoom = Boolean(callState.activeRoom);

    if (lobby) lobby.classList.toggle('hidden', inRoom);
    if (roomView) roomView.classList.toggle('hidden', !inRoom);
    if (minBtn) minBtn.classList.toggle('hidden', !inRoom);
    if (leaveBtn) leaveBtn.classList.toggle('hidden', !inRoom);

    if (!modal) return;
    if (!inRoom) {
      modal.classList.remove('call-minimized');
      modal.classList.toggle('hidden', !callState.isModalOpen);
      document.body.classList.toggle('in-call-modal', Boolean(callState.isModalOpen));
      if (miniBar) miniBar.classList.add('hidden');
      return;
    }

    if (callState.isMinimized) {
      modal.classList.remove('hidden');
      modal.classList.add('call-minimized');
      document.body.classList.remove('in-call-modal');
      if (miniBar) miniBar.classList.remove('hidden');
    } else {
      modal.classList.remove('call-minimized');
      modal.classList.toggle('hidden', !callState.isModalOpen);
      document.body.classList.toggle('in-call-modal', Boolean(callState.isModalOpen));
      if (miniBar) miniBar.classList.add('hidden');
    }
  }

  function populateCreatePickers() {
    const nameInput = $('input-call-display-name');
    if (nameInput && !nameInput.value.trim()) {
      nameInput.value = getPreferredDisplayName();
    }

    const taskSelect = $('select-call-task');
    if (taskSelect && window.ScheduleAPI && typeof window.ScheduleAPI.getTasksForCallPicker === 'function') {
      const prev = taskSelect.value;
      const items = window.ScheduleAPI.getTasksForCallPicker();
      taskSelect.innerHTML = '<option value="">-- Không gắn lịch cụ thể --</option>' + items.map(it => {
        const srvHint = it.callServerMode === 'fallback' ? ' [Dự phòng]' : (it.callServerMode === 'self' ? ' [Tự host]' : '');
        return `<option value="${escapeHtml(it.eventKey)}" data-title="${escapeHtml(it.title)}" data-server="${escapeHtml(it.callServerMode || '')}" data-room="${escapeHtml(it.callRoomCode || '')}">${escapeHtml(it.title)} · ${escapeHtml(it.boardTitle)} (${escapeHtml(it.dateStr)})${escapeHtml(srvHint)}</option>`;
      }).join('');
      if (prev && Array.from(taskSelect.options).some(o => o.value === prev)) {
        taskSelect.value = prev;
      }
    }
  }

  async function refreshPeersDirectory() {
    const select = $('select-call-target-user');
    const hint = $('call-peers-hint');
    if (!select) return;
    const u = getAuthUser();
    if (!u) {
      select.innerHTML = '<option value="">-- Đăng nhập để gọi trực tiếp tài khoản / hoặc chép link --</option>';
      if (hint) hint.textContent = 'Chế độ Khách: dùng link mời';
      return;
    }
    try {
      const data = await apiJson('/api/calls/peers');
      callState.peers = Array.isArray(data.peers) ? data.peers : [];
      const onlineCount = callState.peers.filter(p => p.online).length;
      if (hint) hint.textContent = `${onlineCount} đang online`;
      const prev = select.value;
      select.innerHTML = '<option value="">-- Tạo phòng riêng &amp; chép link mời --</option>' + callState.peers.map(p => `
        <option value="${escapeHtml(p.id)}" data-name="${escapeHtml(p.displayName)}">${p.online ? '● ' : '○ '}${escapeHtml(p.displayName)} (@${escapeHtml(p.username)})${p.online ? ' - Online' : ''}</option>
      `).join('');
      if (prev && Array.from(select.options).some(o => o.value === prev)) {
        select.value = prev;
      }
    } catch (_) {}
  }

  async function refreshLobby({ silent = false } = {}) {
    try {
      const data = await apiJson('/api/calls/rooms');
      if (data.config) callState.config = { ...callState.config, ...data.config };
      callState.publicRooms = Array.isArray(data.rooms) ? data.rooms : [];
      callState.invites = Array.isArray(data.invites) ? data.invites : [];
      callState.myRooms = Array.isArray(data.myRooms) ? data.myRooms : [];
      renderLobbyLists();
    } catch (err) {
      if (!silent) showToast(err.message || 'Không tải được danh sách phòng Call.');
    }
  }

  function connectCallSSE(roomCode = '') {
    const targetRoom = String(roomCode || '');
    if (callState.sse && callState.sseRoomCode === targetRoom) return;
    disconnectCallSSE();

    const url = `/api/calls/events?room=${encodeURIComponent(targetRoom)}&peerId=${encodeURIComponent(callState.peerId)}`;
    const es = new EventSource(url);
    callState.sse = es;
    callState.sseRoomCode = targetRoom;

    es.addEventListener('connected', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (d.serverTime) updateServerOffset(d.serverTime);
      } catch (_) {}
    });

    es.addEventListener('lobby_update', () => {
      if (callState.activeRoom || !callState.isModalOpen) return;
      if (callState.lobbyRefreshTimer) clearTimeout(callState.lobbyRefreshTimer);
      callState.lobbyRefreshTimer = setTimeout(() => {
        callState.lobbyRefreshTimer = null;
        if (!callState.activeRoom && callState.isModalOpen) {
          refreshLobby({ silent: true });
        }
      }, 400);
    });

    es.addEventListener('incoming_call', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (d.serverTime) updateServerOffset(d.serverTime);
        if (d.room) {
          callState.dismissedInviteCodes.delete(d.room.roomCode);
          if (!callState.invites.some(r => r.roomCode === d.room.roomCode)) {
            callState.invites.unshift(d.room);
          }
          renderLobbyLists();
          if (window.StudioModules && typeof window.StudioModules.playGentleChime === 'function') {
            window.StudioModules.playGentleChime();
          }
        }
      } catch (_) {}
    });

    es.addEventListener('call_response', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (d.response === 'decline') {
          showToast(`${d.userName || 'Người nhận'} đã từ chối cuộc gọi.`);
        } else if (d.response === 'accept') {
          showToast(`${d.userName || 'Bạn bè'} đang vào phòng Call...`);
        }
      } catch (_) {}
    });

    es.addEventListener('room_update', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (d.serverTime) updateServerOffset(d.serverTime);
        if (d.room && callState.activeRoom && d.room.roomCode === callState.activeRoom.roomCode) {
          const curMusic = callState.activeRoom.musicState;
          callState.activeRoom = d.room;
          if (curMusic && (callState.optimisticPendingCount > 0 || (Number(d.room.musicState?.seq) || 0) < (Number(curMusic.seq) || 0))) {
            callState.activeRoom.musicState = curMusic;
          }
          renderActiveRoomHeaderAndParticipants();
          renderMusicPanelUI();
        }
      } catch (_) {}
    });

    es.addEventListener('server_switch', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (d.serverTime) updateServerOffset(d.serverTime);
        if (d.room && callState.activeRoom && d.room.roomCode === callState.activeRoom.roomCode) {
          const prevMode = callState.activeRoom.serverMode;
          callState.activeRoom = d.room;
          syncLinkedTaskCallState(d.room);
          if (prevMode !== d.room.serverMode || callState.activeMiroServer !== d.room.serverMode) {
            loadRoomIntoMiroTalkFrame(d.room, { forceProbe: d.room.serverMode === 'self', skipFallbackSync: true });
            showToast(`${d.changedBy || 'Thành viên'} đã chuyển máy chủ Call sang ${d.room.serverMode === 'fallback' ? 'Dự phòng (p2p.mirotalk.com)' : 'Tự host'}`);
          } else {
            renderServerControls(false);
          }
        }
      } catch (_) {}
    });

    es.addEventListener('music_sync', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (callState.activeRoom && d.roomCode === callState.activeRoom.roomCode && d.musicState) {
          handleIncomingMusicSync(d.musicState, {
            serverTime: d.serverTime,
            sourcePeerId: d.sourcePeerId || '',
            reqId: d.reqId || '',
            action: d.action || ''
          });
        }
      } catch (_) {}
    });

    es.addEventListener('room_closed', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (callState.activeRoom && d.roomCode === callState.activeRoom.roomCode) {
          showToast('Phòng Call đã kết thúc.');
          cleanupActiveRoomLocalState();
        }
      } catch (_) {}
    });
  }

  function disconnectCallSSE() {
    if (callState.sse) {
      try { callState.sse.close(); } catch (_) {}
      callState.sse = null;
      callState.sseRoomCode = '';
    }
  }

  function clearWsPendingAcks(reason = 'ws closed') {
    for (const [reqId, pending] of Array.from(callState.pendingWsAcks.entries())) {
      clearTimeout(pending.timer);
      callState.pendingWsAcks.delete(reqId);
      pending.reject(new Error(reason));
    }
  }

  function disconnectCallWS() {
    if (callState.wsReconnectTimer) {
      clearTimeout(callState.wsReconnectTimer);
      callState.wsReconnectTimer = null;
    }
    if (callState.wsPingTimer) {
      clearInterval(callState.wsPingTimer);
      callState.wsPingTimer = null;
    }
    clearWsPendingAcks('ws closed');
    if (callState.ws) {
      const sock = callState.ws;
      callState.ws = null;
      callState.wsConnected = false;
      callState.wsRoomCode = '';
      try { sock.onopen = sock.onmessage = sock.onerror = sock.onclose = null; sock.close(1000, 'leave'); } catch (_) {}
    }
  }

  function sendWsSyncPing() {
    if (!callState.ws || callState.ws.readyState !== WebSocket.OPEN) return;
    try {
      callState.ws.send(JSON.stringify({ type: 'sync_ping', t0: Date.now() }));
    } catch (_) {}
  }

  function connectCallWS(roomCode) {
    const targetRoom = String(roomCode || '').trim();
    if (!targetRoom) {
      disconnectCallWS();
      return;
    }
    if (callState.ws && callState.wsRoomCode === targetRoom && (callState.ws.readyState === WebSocket.OPEN || callState.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    disconnectCallWS();
    callState.wsRoomCode = targetRoom;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/calls?room=${encodeURIComponent(targetRoom)}&peerId=${encodeURIComponent(callState.peerId)}`;
    let ws;
    try {
      ws = new WebSocket(wsUrl);
    } catch (_) {
      return;
    }
    callState.ws = ws;

    ws.onopen = () => {
      if (callState.ws !== ws) return;
      callState.wsConnected = true;
      sendWsSyncPing();
      setTimeout(() => sendWsSyncPing(), 350);
      setTimeout(() => sendWsSyncPing(), 1000);
      callState.wsPingTimer = setInterval(sendWsSyncPing, 20000);
    };

    ws.onmessage = (ev) => {
      if (callState.ws !== ws) return;
      try {
        const msg = JSON.parse(ev.data || '{}');
        if (msg.type === 'connected') {
          if (msg.serverTime) updateServerOffset(msg.serverTime);
          sendWsSyncPing();
          return;
        }
        if (msg.type === 'sync_pong') {
          updateNtpOffset(msg.t0, msg.serverNow, Date.now());
          return;
        }
        if (msg.type === 'music_ack') {
          const reqId = String(msg.reqId || '');
          const pending = callState.pendingWsAcks.get(reqId);
          if (pending) {
            clearTimeout(pending.timer);
            callState.pendingWsAcks.delete(reqId);
            pending.resolve(msg);
          }
          if (msg.musicState) {
            handleIncomingMusicSync(msg.musicState, {
              serverTime: msg.serverTime,
              sourcePeerId: callState.peerId,
              reqId,
              action: msg.action || ''
            });
          }
          return;
        }
        if (msg.type === 'music_err') {
          const reqId = String(msg.reqId || '');
          const pending = callState.pendingWsAcks.get(reqId);
          const err = new Error(msg.error || 'Không thể cập nhật nhạc chung.');
          err.status = msg.status || 400;
          if (pending) {
            clearTimeout(pending.timer);
            callState.pendingWsAcks.delete(reqId);
            pending.reject(err);
          } else {
            showToast(err.message);
          }
          return;
        }
        if (msg.type === 'music_sync') {
          if (callState.activeRoom && msg.roomCode === callState.activeRoom.roomCode && msg.musicState) {
            handleIncomingMusicSync(msg.musicState, {
              serverTime: msg.serverTime,
              sourcePeerId: msg.sourcePeerId || '',
              reqId: msg.reqId || '',
              action: msg.action || ''
            });
          }
          return;
        }
        if (msg.type === 'room_update' && msg.room && callState.activeRoom && msg.room.roomCode === callState.activeRoom.roomCode) {
          if (msg.serverTime) updateServerOffset(msg.serverTime);
          const curMusic = callState.activeRoom.musicState;
          callState.activeRoom = msg.room;
          if (curMusic && (callState.optimisticPendingCount > 0 || (Number(msg.room.musicState?.seq) || 0) < (Number(curMusic.seq) || 0))) {
            callState.activeRoom.musicState = curMusic;
          }
          renderActiveRoomHeaderAndParticipants();
          renderMusicPanelUI();
          return;
        }
        if (msg.type === 'server_switch' && msg.room && callState.activeRoom && msg.room.roomCode === callState.activeRoom.roomCode) {
          if (msg.serverTime) updateServerOffset(msg.serverTime);
          const prevMode = callState.activeRoom.serverMode;
          callState.activeRoom = msg.room;
          syncLinkedTaskCallState(msg.room);
          if (prevMode !== msg.room.serverMode || callState.activeMiroServer !== msg.room.serverMode) {
            loadRoomIntoMiroTalkFrame(msg.room, { forceProbe: msg.room.serverMode === 'self', skipFallbackSync: true });
            showToast(`${msg.changedBy || 'Thành viên'} đã chuyển máy chủ Call sang ${msg.room.serverMode === 'fallback' ? 'Dự phòng (p2p.mirotalk.com)' : 'Tự host'}`);
          } else {
            renderServerControls(false);
          }
          return;
        }
        if (msg.type === 'room_closed' && callState.activeRoom && msg.roomCode === callState.activeRoom.roomCode) {
          showToast('Phòng Call đã kết thúc.');
          cleanupActiveRoomLocalState();
        }
      } catch (_) {}
    };

    ws.onclose = () => {
      if (callState.ws !== ws) return;
      callState.wsConnected = false;
      if (callState.wsPingTimer) { clearInterval(callState.wsPingTimer); callState.wsPingTimer = null; }
      clearWsPendingAcks('ws closed');
      callState.ws = null;
      if (callState.activeRoom && callState.activeRoom.roomCode === targetRoom) {
        callState.wsReconnectTimer = setTimeout(() => {
          if (callState.activeRoom && callState.activeRoom.roomCode === targetRoom) {
            connectCallWS(targetRoom);
          }
        }, 1200);
      }
    };

    ws.onerror = () => {};
  }

  function startRoomTimers() {
    stopRoomTimers();
    callState.roomHeartbeatTimer = setInterval(() => {
      if (!callState.activeRoom) return;
      apiJson('/api/calls/rooms/heartbeat', {
        method: 'POST',
        body: JSON.stringify({ roomCode: callState.activeRoom.roomCode, peerId: callState.peerId })
      }).catch(() => {});
    }, 15000);

    callState.driftTimer = setInterval(checkAndResyncDrift, 2500);
    callState.uiTickTimer = setInterval(() => {
      if (callState.activeRoom) renderMusicClockAndSeekUI();
    }, 1000);
  }

  function stopRoomTimers() {
    if (callState.roomHeartbeatTimer) { clearInterval(callState.roomHeartbeatTimer); callState.roomHeartbeatTimer = null; }
    if (callState.driftTimer) { clearInterval(callState.driftTimer); callState.driftTimer = null; }
    if (callState.uiTickTimer) { clearInterval(callState.uiTickTimer); callState.uiTickTimer = null; }
  }

  async function enterActiveRoom(room, { forceProbe = true } = {}) {
    if (!room) return;
    callState.activeRoom = room;
    callState.isModalOpen = true;
    callState.isMinimized = false;
    callState.lastMusicSeq = Number(room.musicState?.seq) || 0;
    callState.optimisticPendingCount = 0;
    callState.optimisticHoldUntil = 0;
    callState.lastOptimisticReqId = '';
    callState.isScrubbingSeek = false;
    callState.dismissedInviteCodes.add(room.roomCode);

    saveDisplayName(getPreferredDisplayName());
    syncLinkedTaskCallState(room);
    syncModalViewState();
    renderIncomingCallBanner();
    renderActiveRoomHeaderAndParticipants();
    renderMusicPanelUI();

    connectCallSSE(room.roomCode);
    connectCallWS(room.roomCode);
    startRoomTimers();
    if (window.StudioModules?.refreshCallSyncBanner) {
      window.StudioModules.refreshCallSyncBanner(true);
    }

    applyLocalVolumeToPlayers();
    if (room.musicState && (room.musicState.trackId || room.musicState.trackUrl)) {
      applyRoomMusicState(room.musicState, { forceResync: true });
    } else {
      stopAllLocalCallPlayers();
    }

    await loadRoomIntoMiroTalkFrame(room, { forceProbe });
  }

  function cleanupActiveRoomLocalState() {
    callState.probeSeq++;
    callState.activeRoom = null;
    callState.isMinimized = false;
    callState.lastMusicSeq = 0;
    callState.optimisticPendingCount = 0;
    callState.optimisticHoldUntil = 0;
    callState.lastOptimisticReqId = '';
    callState.isScrubbingSeek = false;
    callState.pendingScrubPos = null;
    if (callState.seekScrubTimer) { clearTimeout(callState.seekScrubTimer); callState.seekScrubTimer = null; }
    disconnectCallWS();
    stopRoomTimers();
    stopAllLocalCallPlayers();

    const iframe = $('call-mirotalk-iframe');
    if (iframe) iframe.src = 'about:blank';
    const overlay = $('call-probe-overlay');
    if (overlay) overlay.classList.add('hidden');
    const fb = $('call-fallback-banner');
    if (fb) fb.classList.add('hidden');

    syncModalViewState();
    updateHeaderCallBadge();
    if (window.StudioModules?.refreshCallSyncBanner) {
      window.StudioModules.refreshCallSyncBanner(false);
    }

    if (callState.isModalOpen) {
      connectCallSSE('');
      refreshLobby({ silent: true });
    } else {
      disconnectCallSSE();
    }
  }

  async function leaveActiveRoom() {
    const room = callState.activeRoom;
    cleanupActiveRoomLocalState();
    if (!room) return;
    try {
      await apiJson('/api/calls/rooms/leave', {
        method: 'POST',
        body: JSON.stringify({ roomCode: room.roomCode, peerId: callState.peerId })
      });
    } catch (_) {}
    refreshLobby({ silent: true });
  }

  async function joinRoomByCode(rawInput) {
    const roomCode = parseRoomCodeInput(rawInput);
    if (!roomCode) {
      showToast('Vui lòng nhập mã phòng hoặc link mời hợp lệ.');
      return;
    }
    const displayName = getPreferredDisplayName();
    saveDisplayName(displayName);
    try {
      const data = await apiJson('/api/calls/rooms/join', {
        method: 'POST',
        body: JSON.stringify({ roomCode, peerId: callState.peerId, displayName })
      });
      if (data.config) callState.config = { ...callState.config, ...data.config };
      await enterActiveRoom(data.room);
    } catch (err) {
      showToast(err.message || 'Không vào được phòng gọi.');
    }
  }

  async function respondInvite(roomCode, response) {
    if (!roomCode) return;
    callState.dismissedInviteCodes.add(roomCode);
    renderIncomingCallBanner();
    try {
      await apiJson('/api/calls/rooms/invite-respond', {
        method: 'POST',
        body: JSON.stringify({ roomCode, response, displayName: getPreferredDisplayName() })
      });
    } catch (_) {}
    if (response === 'accept') {
      await joinRoomByCode(roomCode);
    } else {
      await refreshLobby({ silent: true });
    }
  }

  async function handleCreateRoomSubmit(e) {
    if (e) e.preventDefault();
    const displayName = getPreferredDisplayName();
    saveDisplayName(displayName);

    const taskSelect = $('select-call-task');
    const selectedOpt = taskSelect?.selectedOptions?.[0];
    const eventKey = taskSelect?.value || '';
    const eventTitle = selectedOpt?.getAttribute('data-title') || '';

    const targetSelect = $('select-call-target-user');
    const targetOpt = targetSelect?.selectedOptions?.[0];
    const targetUserId = callState.createType === 'private' ? (targetSelect?.value || '') : '';
    const targetUserName = targetOpt?.getAttribute('data-name') || '';

    const title = $('input-call-title')?.value?.trim() || '';
    const visibility = callState.createType === 'private'
      ? 'unlisted'
      : ($('select-call-visibility')?.value === 'unlisted' ? 'unlisted' : 'public');
    const serverMode = $('select-call-server-mode')?.value === 'fallback' ? 'fallback' : 'self';
    const hostOnlyControl = Boolean($('check-call-host-music')?.checked);

    try {
      const data = await apiJson('/api/calls/rooms', {
        method: 'POST',
        body: JSON.stringify({
          peerId: callState.peerId,
          displayName,
          title,
          roomType: callState.createType,
          visibility,
          targetUserId,
          targetUserName,
          eventKey,
          eventTitle,
          serverMode,
          hostOnlyControl
        })
      });
      if (data.config) callState.config = { ...callState.config, ...data.config };
      await enterActiveRoom(data.room);
    } catch (err) {
      showToast(err.message || 'Không tạo được phòng gọi.');
    }
  }

  function switchCreateType(type) {
    callState.createType = type === 'private' ? 'private' : 'group';
    document.querySelectorAll('.btn-call-create-type').forEach(btn => {
      const active = btn.getAttribute('data-call-create-type') === callState.createType;
      btn.classList.toggle('bg-cyan-300', active);
      btn.classList.toggle('text-stone-900', active);
      btn.classList.toggle('font-black', active);
      btn.classList.toggle('border', active);
      btn.classList.toggle('border-stone-800', active);
      btn.classList.toggle('shadow-[1.5px_1.5px_0px_#292524]', active);
      btn.classList.toggle('text-stone-600', !active);
      btn.classList.toggle('dark:text-stone-300', !active);
      btn.classList.toggle('font-bold', !active);
    });
    const visWrap = $('call-visibility-wrap');
    const privWrap = $('call-private-target-wrap');
    const createLbl = $('call-create-btn-label');
    if (visWrap) visWrap.classList.toggle('hidden', callState.createType === 'private');
    if (privWrap) privWrap.classList.toggle('hidden', callState.createType !== 'private');
    if (createLbl) {
      createLbl.textContent = callState.createType === 'private'
        ? 'Bắt đầu Call Riêng ngay'
        : 'Bắt đầu Call Nhóm ngay';
    }
  }

  function switchMusicTab(tab) {
    callState.musicTab = ['youtube', 'mp3', 'ambient'].includes(tab) ? tab : 'youtube';
    document.querySelectorAll('.btn-call-music-tab').forEach(btn => {
      const t = btn.getAttribute('data-call-music-tab');
      const active = t === callState.musicTab;
      btn.classList.toggle('bg-rose-300', active && t === 'youtube');
      btn.classList.toggle('bg-purple-200', active && t === 'mp3');
      btn.classList.toggle('bg-emerald-300', active && t === 'ambient');
      btn.classList.toggle('text-stone-900', active);
      btn.classList.toggle('font-black', active);
      btn.classList.toggle('border', active);
      btn.classList.toggle('border-stone-800', active);
      btn.classList.toggle('text-stone-600', !active);
      btn.classList.toggle('dark:text-stone-300', !active);
      btn.classList.toggle('font-bold', !active);
    });
    $('call-music-panel-youtube')?.classList.toggle('hidden', callState.musicTab !== 'youtube');
    $('call-music-panel-mp3')?.classList.toggle('hidden', callState.musicTab !== 'mp3');
    $('call-music-panel-ambient')?.classList.toggle('hidden', callState.musicTab !== 'ambient');
  }

  function navigateCallTrack(delta = 1) {
    const step = delta >= 0 ? 1 : -1;
    const room = callState.activeRoom;
    const music = room?.musicState || {};
    if (music.source === 'mp3' || (!music.trackId && !music.trackUrl && callState.musicTab === 'mp3')) {
      const mp3List = window.StudioModules?.getMp3Tracks?.() || [];
      if (!mp3List.length) {
        showToast('Danh sách MP3 cá nhân trống.');
        return;
      }
      const curIdx = mp3List.findIndex(t => t.url === music.trackUrl);
      const nextIdx = ((curIdx < 0 ? 0 : curIdx) + step + mp3List.length) % mp3List.length;
      const target = mp3List[nextIdx];
      sendRoomMusicUpdate({
        action: 'change',
        source: 'mp3',
        trackId: target.id || target.url.slice(0, 64),
        trackUrl: target.url,
        title: target.title || 'Nhạc MP3',
        positionSec: 0,
        isPlaying: true
      });
      return;
    }
    if (music.source === 'ambient' || (!music.trackId && !music.trackUrl && callState.musicTab === 'ambient')) {
      const order = Object.keys(AMBIENT_LABELS);
      const idx = order.indexOf(music.trackId);
      const nextPreset = order[((idx < 0 ? 0 : idx) + step + order.length) % order.length];
      sendRoomMusicUpdate({
        action: 'change',
        source: 'ambient',
        trackId: nextPreset,
        trackUrl: '',
        title: AMBIENT_LABELS[nextPreset],
        positionSec: 0,
        isPlaying: true
      });
      return;
    }
    const ytPresets = window.StudioModules?.getYouTubePresets?.() || [
      { id: 'jfKfPfyJRdk', watchUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk', title: 'Lofi Girl Study Radio' },
      { id: '4xDzrJKXOOY', watchUrl: 'https://www.youtube.com/watch?v=4xDzrJKXOOY', title: 'Synthwave Chill Radio' },
      { id: 'Dx5qFachd3A', watchUrl: 'https://www.youtube.com/watch?v=Dx5qFachd3A', title: 'Smooth Jazz Piano' },
      { id: 'mPZkdNFkNps', watchUrl: 'https://www.youtube.com/watch?v=mPZkdNFkNps', title: 'Rain Sounds Study' }
    ];
    const searchList = callState.ytResultsList.length ? callState.ytResultsList : ytPresets;
    const curIdx = searchList.findIndex(it => it.id === music.trackId || it.url === music.trackUrl || it.watchUrl === music.trackUrl);
    const nextIdx = ((curIdx < 0 ? (step > 0 ? -1 : 0) : curIdx) + step + searchList.length) % searchList.length;
    const pick = searchList[nextIdx];
    const url = pick.url || pick.watchUrl || `https://www.youtube.com/watch?v=${pick.id}`;
    sendRoomMusicUpdate({
      action: 'change',
      source: 'youtube',
      trackId: pick.id || parseYouTubeVideoId(url),
      trackUrl: url,
      title: pick.title || 'YouTube',
      positionSec: 0,
      isPlaying: true
    });
  }

  function isPersonalSyncActive() {
    return Boolean(callState.activeRoom && canControlRoomMusic());
  }

  function syncFromPersonalDeck(action, payload = {}) {
    if (!callState.activeRoom) return;
    if (action === 'pause' || action === 'play') {
      const music = callState.activeRoom.musicState || {};
      const cur = Number.isFinite(Number(payload.positionSec))
        ? Math.max(0, Number(payload.positionSec))
        : computeEffectiveTrackPosition(music);
      sendRoomMusicUpdate({ action, positionSec: cur });
      return;
    }
    sendRoomMusicUpdate({ action, ...payload });
  }

  async function openModal() {
    callState.isModalOpen = true;
    callState.isMinimized = false;
    syncModalViewState();
    const modal = $('modal-call');
    try {
      if (modal && !modal.dataset.sketchyHydrated && window.Sketchy && typeof window.Sketchy.hydrate === 'function') {
        modal.dataset.sketchyHydrated = '1';
        window.Sketchy.hydrate(modal);
      }
    } catch (_) {}
    if (!callState.activeRoom) {
      try { populateCreatePickers(); } catch (_) {}
      try {
        await Promise.all([refreshLobby({ silent: true }), refreshPeersDirectory()]);
      } catch (_) {}
    }
    try {
      connectCallSSE(callState.activeRoom ? callState.activeRoom.roomCode : '');
    } catch (_) {}
  }

  function closeOrMinimizeModal() {
    if (callState.activeRoom) {
      callState.isMinimized = true;
      syncModalViewState();
      showToast('Đã thu gọn phòng Call — cuộc gọi & nhạc chung vẫn chạy nền.');
      return;
    }
    callState.isModalOpen = false;
    syncModalViewState();
    disconnectCallSSE();
  }

  async function openForEvent({ eventKey = '', eventTitle = '', title = '', preferredServerMode = 'self', roomCode = '' } = {}) {
    if (callState.activeRoom) {
      if (eventKey && callState.activeRoom.eventKey === eventKey) {
        callState.isModalOpen = true;
        callState.isMinimized = false;
        syncModalViewState();
        return;
      }
      await leaveActiveRoom();
    }

    await openModal();

    try {
      const q = eventKey
        ? `?eventKey=${encodeURIComponent(eventKey)}`
        : (roomCode ? `?roomCode=${encodeURIComponent(roomCode)}` : '');
      if (q) {
        const res = await apiJson(`/api/calls/rooms${q}`);
        if (res.matchedRoom) {
          await joinRoomByCode(res.matchedRoom.roomCode);
          return;
        }
      }
    } catch (_) {}

    populateCreatePickers();
    switchCreateType('group');
    const taskSel = $('select-call-task');
    if (taskSel && eventKey && Array.from(taskSel.options).some(o => o.value === eventKey)) {
      taskSel.value = eventKey;
    }
    const titleInput = $('input-call-title');
    if (titleInput) titleInput.value = title || eventTitle || '';
    const srvSel = $('select-call-server-mode');
    if (srvSel && (preferredServerMode === 'fallback' || preferredServerMode === 'self')) {
      srvSel.value = preferredServerMode;
    }
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const openBtn = e.target?.closest?.('#btn-open-call-modal');
      if (!openBtn) return;
      e.preventDefault();
      if (callState.activeRoom && callState.isMinimized) {
        callState.isModalOpen = true;
        callState.isMinimized = false;
        syncModalViewState();
      } else {
        openModal();
      }
    });

    $('modal-call')?.addEventListener('click', (e) => {
      if (e.target === $('modal-call')) {
        closeOrMinimizeModal();
      }
    });

    window.addEventListener('tanas:auth-changed', () => {
      refreshLobby({ silent: true });
      if (callState.isModalOpen) refreshPeersDirectory();
    });

    $('btn-call-close')?.addEventListener('click', closeOrMinimizeModal);
    $('btn-call-minimize')?.addEventListener('click', () => {
      if (!callState.activeRoom) return;
      callState.isMinimized = true;
      syncModalViewState();
    });
    $('btn-call-leave')?.addEventListener('click', leaveActiveRoom);
    $('btn-call-mini-restore')?.addEventListener('click', () => {
      callState.isModalOpen = true;
      callState.isMinimized = false;
      syncModalViewState();
    });
    $('btn-call-mini-leave')?.addEventListener('click', leaveActiveRoom);
    $('btn-call-mini-mute')?.addEventListener('click', () => {
      callState.localMuted = !callState.localMuted;
      try { localStorage.setItem(STORAGE_KEYS.MUTED, callState.localMuted ? '1' : '0'); } catch (_) {}
      applyLocalVolumeToPlayers();
    });

    $('btn-call-incoming-accept')?.addEventListener('click', () => {
      const code = $('call-incoming-banner')?.getAttribute('data-room-code') || '';
      if (code) respondInvite(code, 'accept');
    });
    $('btn-call-incoming-decline')?.addEventListener('click', () => {
      const code = $('call-incoming-banner')?.getAttribute('data-room-code') || '';
      if (code) respondInvite(code, 'decline');
    });

    $('btn-call-refresh-lobby')?.addEventListener('click', () => refreshLobby());
    $('btn-call-join-code')?.addEventListener('click', () => {
      joinRoomByCode($('input-call-join-code')?.value || '');
    });
    $('input-call-join-code')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        joinRoomByCode($('input-call-join-code')?.value || '');
      }
    });

    document.querySelectorAll('.btn-call-create-type').forEach(btn => {
      btn.addEventListener('click', () => switchCreateType(btn.getAttribute('data-call-create-type')));
    });
    $('select-call-task')?.addEventListener('change', (e) => {
      const opt = e.target.selectedOptions?.[0];
      if (!opt || !opt.value) return;
      const srv = opt.getAttribute('data-server');
      const ttl = opt.getAttribute('data-title');
      const srvSel = $('select-call-server-mode');
      const titleInput = $('input-call-title');
      if (srvSel && (srv === 'self' || srv === 'fallback')) srvSel.value = srv;
      if (titleInput && !titleInput.value.trim() && ttl) titleInput.value = ttl;
    });
    $('form-call-create')?.addEventListener('submit', handleCreateRoomSubmit);

    $('btn-call-copy-link')?.addEventListener('click', async () => {
      if (!callState.activeRoom) return;
      const link = buildInviteLink(callState.activeRoom.roomCode);
      try {
        await navigator.clipboard.writeText(link);
        showToast(`Đã chép link mời phòng (${callState.activeRoom.roomCode})!`);
      } catch (_) {
        showToast(`Mã phòng của bạn: ${callState.activeRoom.roomCode}`);
      }
    });

    $('btn-call-switch-server')?.addEventListener('click', () => {
      if (!callState.activeRoom) return;
      const nextMode = callState.activeRoom.serverMode === 'fallback' ? 'self' : 'fallback';
      switchRoomServerMode(nextMode);
    });
    $('btn-call-retry-self')?.addEventListener('click', () => {
      switchRoomServerMode('self');
    });

    $('call-music-host-lock')?.addEventListener('change', (e) => {
      sendRoomMusicUpdate({
        action: 'toggle_host_lock',
        hostOnlyControl: Boolean(e.target.checked)
      });
    });

    $('btn-call-music-playpause')?.addEventListener('click', () => {
      const music = callState.activeRoom?.musicState;
      if (!music || !(music.trackId || music.trackUrl)) {
        showToast('Hãy chọn một bài nhạc ở bên dưới trước khi phát.');
        return;
      }
      const cur = computeEffectiveTrackPosition(music);
      sendRoomMusicUpdate({
        action: music.isPlaying ? 'pause' : 'play',
        positionSec: cur
      });
    });

    $('btn-call-music-resync')?.addEventListener('click', () => {
      if (!callState.activeRoom?.musicState) return;
      applyRoomMusicState(callState.activeRoom.musicState, { forceResync: true });
      showToast('Đã đồng bộ lại đúng giây với phòng!');
    });

    const seekSlider = $('call-music-seek');
    seekSlider?.addEventListener('pointerdown', () => { callState.isScrubbingSeek = true; });
    seekSlider?.addEventListener('blur', () => { callState.isScrubbingSeek = false; });
    seekSlider?.addEventListener('input', (e) => {
      const val = Math.max(0, Number(e.target.value) || 0);
      const maxVal = Number(seekSlider.max) || 120;
      const pct = maxVal > 0 ? Math.max(0, Math.min(100, (val / maxVal) * 100)) : 0;
      seekSlider.style.setProperty('--seek-pct', `${pct.toFixed(1)}%`);
      const curLabel = $('call-music-time-cur');
      if (curLabel) curLabel.textContent = formatSec(val);

      callState.isScrubbingSeek = true;
      callState.pendingScrubPos = val;
      const now = Date.now();
      const elapsed = now - callState.lastSeekSentAt;
      if (!callState.seekScrubTimer) {
        if (elapsed >= 180) {
          callState.lastSeekSentAt = now;
          sendRoomMusicUpdate({ action: 'seek', positionSec: val });
        } else {
          callState.seekScrubTimer = setTimeout(() => {
            callState.seekScrubTimer = null;
            if (callState.pendingScrubPos !== null && callState.isScrubbingSeek) {
              callState.lastSeekSentAt = Date.now();
              sendRoomMusicUpdate({ action: 'seek', positionSec: callState.pendingScrubPos });
            }
          }, 180 - elapsed);
        }
      }
    });
    seekSlider?.addEventListener('change', (e) => {
      if (callState.seekScrubTimer) {
        clearTimeout(callState.seekScrubTimer);
        callState.seekScrubTimer = null;
      }
      callState.isScrubbingSeek = false;
      callState.pendingScrubPos = null;
      const pos = Math.max(0, Number(e.target.value) || 0);
      callState.lastSeekSentAt = Date.now();
      sendRoomMusicUpdate({ action: 'seek', positionSec: pos });
    });
    $('btn-call-music-back10')?.addEventListener('click', () => {
      const music = callState.activeRoom?.musicState;
      if (!music || !(music.trackId || music.trackUrl)) return;
      const pos = Math.max(0, computeEffectiveTrackPosition(music) - 10);
      sendRoomMusicUpdate({ action: 'seek', positionSec: pos });
    });
    $('btn-call-music-fwd10')?.addEventListener('click', () => {
      const music = callState.activeRoom?.musicState;
      if (!music || !(music.trackId || music.trackUrl)) return;
      const pos = Math.max(0, computeEffectiveTrackPosition(music) + 10);
      sendRoomMusicUpdate({ action: 'seek', positionSec: pos });
    });

    $('btn-call-local-mute')?.addEventListener('click', () => {
      callState.localMuted = !callState.localMuted;
      try { localStorage.setItem(STORAGE_KEYS.MUTED, callState.localMuted ? '1' : '0'); } catch (_) {}
      applyLocalVolumeToPlayers();
    });
    $('call-local-volume')?.addEventListener('input', (e) => {
      callState.localVolume = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
      if (callState.localVolume > 0 && callState.localMuted) callState.localMuted = false;
      try {
        localStorage.setItem(STORAGE_KEYS.VOLUME, String(callState.localVolume));
        localStorage.setItem(STORAGE_KEYS.MUTED, callState.localMuted ? '1' : '0');
      } catch (_) {}
      applyLocalVolumeToPlayers();
    });

    $('btn-call-music-toggle-video')?.addEventListener('click', () => {
      callState.showYtVideo = !callState.showYtVideo;
      renderMusicPanelUI();
    });

    document.querySelectorAll('.btn-call-deck-skin').forEach(btn => {
      btn.addEventListener('click', () => {
        setCallDeckSkin(btn.getAttribute('data-call-skin') || 'vinyl');
      });
    });

    $('btn-call-pull-personal')?.addEventListener('click', () => {
      const snap = window.StudioModules?.getDeckSnapshot?.();
      if (!snap || snap.source === 'none' || !snap.title) {
        showToast('Đài Radio cá nhân chưa có bài nào đang chọn.');
        return;
      }
      window.StudioModules?.pauseAllMusic?.();
      sendRoomMusicUpdate({
        action: 'change',
        source: snap.source,
        trackId: snap.trackId,
        trackUrl: snap.trackUrl,
        title: snap.title,
        positionSec: Math.max(0, Math.floor(snap.currentTime || 0)),
        isPlaying: true
      });
      showToast(`Đã đưa "${snap.title}" lên phòng Call chung!`);
    });

    $('btn-call-music-prev')?.addEventListener('click', () => navigateCallTrack(-1));
    $('btn-call-music-next')?.addEventListener('click', () => navigateCallTrack(1));

    document.querySelectorAll('.btn-call-yt-preset').forEach(btn => {
      btn.addEventListener('click', () => {
        const url = btn.getAttribute('data-yt-url') || '';
        const title = btn.getAttribute('data-yt-title') || 'YouTube';
        const vid = parseYouTubeVideoId(url);
        if (!vid) return;
        sendRoomMusicUpdate({
          action: 'change',
          source: 'youtube',
          trackId: vid,
          trackUrl: url,
          title,
          positionSec: 0,
          isPlaying: true
        });
      });
    });

    document.querySelectorAll('.btn-call-music-tab').forEach(btn => {
      btn.addEventListener('click', () => switchMusicTab(btn.getAttribute('data-call-music-tab')));
    });

    $('btn-call-yt-search')?.addEventListener('click', searchYouTubeForCall);
    $('btn-call-yt-play')?.addEventListener('click', () => {
      const raw = $('input-call-yt')?.value?.trim() || '';
      const vid = parseYouTubeVideoId(raw);
      if (vid) {
        sendRoomMusicUpdate({
          action: 'change',
          source: 'youtube',
          trackId: vid,
          trackUrl: `https://www.youtube.com/watch?v=${vid}`,
          title: `YouTube (${vid})`,
          positionSec: 0,
          isPlaying: true
        });
      } else {
        searchYouTubeForCall();
      }
    });
    $('input-call-yt')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        searchYouTubeForCall();
      }
    });

    $('btn-call-mp3-play')?.addEventListener('click', () => {
      const url = $('input-call-mp3-url')?.value?.trim() || '';
      if (!/^https?:\/\//i.test(url)) {
        showToast('Vui lòng nhập đường dẫn MP3 / audio bắt đầu bằng https:// hoặc http://.');
        return;
      }
      const rawTitle = $('input-call-mp3-title')?.value?.trim() || '';
        const fallbackName = (() => {
        try {
          const p = new URL(url).pathname.split('/').filter(Boolean).pop();
          return decodeURIComponent(p || 'Nhạc MP3');
        } catch (_) {
          return 'Nhạc MP3';
        }
      })();
      const finalTitle = rawTitle || fallbackName;
      window.StudioModules?.addMp3TrackToPersonalLibrary?.(url, finalTitle);
      sendRoomMusicUpdate({
        action: 'change',
        source: 'mp3',
        trackId: url.slice(0, 64),
        trackUrl: url,
        title: finalTitle,
        positionSec: 0,
        isPlaying: true
      });
    });

    document.querySelectorAll('.btn-call-ambient').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-call-ambient') || 'lofi';
        sendRoomMusicUpdate({
          action: 'change',
          source: 'ambient',
          trackId: preset,
          trackUrl: '',
          title: AMBIENT_LABELS[preset] || 'Chill Offline',
          positionSec: 0,
          isPlaying: true
        });
      });
    });

    // Unlock MP3 audio seamlessly on next tap if browser blocked autoplay
    $('modal-call')?.addEventListener('pointerdown', () => {
      if (callState.mp3AutoplayBlocked && callState.activeRoom?.musicState?.isPlaying && callState.activeRoom.musicState.source === 'mp3') {
        callState.mp3AutoplayBlocked = false;
        applyRoomMusicState(callState.activeRoom.musicState, { forceResync: true });
      }
    });

    // Sync MP3 duration / pending seek cleanly
    const mp3El = $('call-synced-mp3-audio');
    if (mp3El) {
      mp3El.addEventListener('loadedmetadata', () => {
        if (callState.mp3PendingSeekSec !== null && Number.isFinite(callState.mp3PendingSeekSec)) {
          const roomMusic = callState.activeRoom?.musicState;
          const liveTarget = (roomMusic && roomMusic.source === 'mp3' && roomMusic.isPlaying)
            ? computeEffectiveTrackPosition(roomMusic)
            : callState.mp3PendingSeekSec;
          try { mp3El.currentTime = Math.max(0, liveTarget); } catch (_) {}
          callState.mp3PendingSeekSec = null;
        }
        renderMusicPanelUI();
      });
    }

    // YouTube iframe telemetry for accurate position, duration, playerState & single-toast embed error handling
    window.addEventListener('message', (event) => {
      if (event.origin !== 'https://www.youtube.com') return;
      const ytFrame = $('call-yt-embed-frame');
      if (!ytFrame || event.source !== ytFrame.contentWindow) return;
      try {
        const msg = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        const msgVid = msg?.info?.videoData?.video_id;
        if (msgVid && callState.ytVideoId && msgVid !== callState.ytVideoId) return;

        const ytErrCode = msg?.event === 'onError'
          ? (msg.info ?? true)
          : msg?.info?.videoData?.errorCode;
        if (ytErrCode) {
          const brokenId = callState.ytVideoId;
          if (!brokenId || callState.lastErroredYtId === brokenId) return;
          callState.lastErroredYtId = brokenId;
          if (callState.brokenYtIds.size >= 30) callState.brokenYtIds.clear();
          callState.brokenYtIds.add(brokenId);
          callState.ytConsecutiveErrors++;

          if (canControlRoomMusic() && callState.ytConsecutiveErrors <= 3) {
            const list = callState.ytResultsList.filter(it => it?.id && !callState.brokenYtIds.has(it.id));
            if (list.length > 0) {
              showToast('Video này không khả dụng/chặn nhúng — đang chuyển bài khác...');
              const pick = list[0];
              const url = pick.url || pick.watchUrl || `https://www.youtube.com/watch?v=${pick.id}`;
              sendRoomMusicUpdate({
                action: 'change',
                source: 'youtube',
                trackId: pick.id,
                trackUrl: url,
                title: pick.title || 'YouTube',
                positionSec: 0,
                isPlaying: true
              });
            } else {
              showToast('Video này chặn nhúng trên web — hãy thử bài khác hoặc mở tab YouTube.');
            }
          }
          return;
        }

        if (msg && msg.event === 'onStateChange' && typeof msg.info === 'number') {
          callState.ytPlayerState = msg.info;
          callState.ytLastInfoAt = Date.now();
          if (msg.info === 1) {
            callState.ytConsecutiveErrors = 0;
            callState.lastErroredYtId = '';
          }
        }
        if (msg && msg.event === 'infoDelivery' && msg.info) {
          const wasReady = callState.ytIsReady;
          let durChanged = false;
          callState.ytLastInfoAt = Date.now();
          if (typeof msg.info.duration === 'number' && msg.info.duration > 0) {
            if (callState.ytDuration !== msg.info.duration) durChanged = true;
            callState.ytDuration = msg.info.duration;
          }
          if (typeof msg.info.currentTime === 'number' && msg.info.currentTime >= 0) {
            callState.ytCurrentTime = msg.info.currentTime;
          }
          if (typeof msg.info.playerState === 'number') {
            callState.ytPlayerState = msg.info.playerState;
            if (msg.info.playerState === 1) {
              callState.ytConsecutiveErrors = 0;
              callState.lastErroredYtId = '';
            }
          }
          callState.ytIsReady = true;
          if (!wasReady) applyLocalVolumeToPlayers();
          if (durChanged) renderMusicClockAndSeekUI();
        }
      } catch (_) {}
    });

    window.addEventListener('beforeunload', () => {
      if (callState.activeRoom && navigator.sendBeacon) {
        try {
          const blob = new Blob(
            [JSON.stringify({ roomCode: callState.activeRoom.roomCode, peerId: callState.peerId })],
            { type: 'application/json' }
          );
          navigator.sendBeacon('/api/calls/rooms/leave', blob);
        } catch (_) {}
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (callState.activeRoom) {
          connectCallWS(callState.activeRoom.roomCode);
          sendWsSyncPing();
          const music = callState.activeRoom.musicState;
          if (music && (music.trackId || music.trackUrl)) {
            const trackKey = `${music.source || 'youtube'}:${music.trackId || music.trackUrl || ''}`;
            // Never tear down & reload iframe when returning to the tab — gently realign drift if needed
            if (callState.loadedTrackKey !== trackKey) {
              applyRoomMusicState(music, { forceResync: false });
            } else {
              renderMusicPanelUI();
              setTimeout(() => { checkAndResyncDrift(); }, 350);
            }
          }
        } else {
          refreshLobby({ silent: true });
        }
      }
    });
  }

  function startVisibilityAwareLobbyPoll() {
    if (callState.lobbyPollTimer) clearInterval(callState.lobbyPollTimer);
    callState.lobbyPollTimer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (callState.isModalOpen || callState.activeRoom) return;
      // Only poll background lobby for logged-in users or when page visible so idle service can still scale down when all tabs closed
      if (getAuthUser()) {
        refreshLobby({ silent: true });
      }
    }, 25000);
  }

  async function initCallModule() {
    bindEvents();
    applyLocalVolumeToPlayers();
    switchCreateType('group');
    switchMusicTab('youtube');

    try {
      const cfg = await apiJson('/api/calls/config');
      callState.config = { ...callState.config, ...cfg };
    } catch (_) {}

    await refreshLobby({ silent: true });
    startVisibilityAwareLobbyPoll();

    // Handle URL deep link ?joinCall=<code>
    try {
      const params = new URLSearchParams(window.location.search);
      const deepCode = params.get('joinCall');
      if (deepCode) {
        await openModal();
        await joinRoomByCode(deepCode);
      }
    } catch (_) {}
  }

  window.CallModule = {
    openModal,
    openForEvent,
    joinRoomByCode,
    leaveActiveRoom,
    switchRoomServerMode,
    probePrimaryMiroTalk,
    refreshLobby,
    isPersonalSyncActive,
    syncFromPersonalDeck,
    getState: () => callState
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCallModule);
  } else {
    initCallModule();
  }
})();

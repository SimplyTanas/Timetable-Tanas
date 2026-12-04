/**
 * Studio Features Module for Thời Gian Biểu Tanas
 * Includes:
 * 1. Focus Music & YouTube Player Widget (YouTube Iframe + Offline Web Audio Ambient Synth)
 * 2. Pomodoro Focus Timer + Audio Chime
 * 3. Browser Notifications & Real-time Live Task Refresh
 * 4. AI Assistant Drawer with API integration (Gemini Interactions / Classic / OpenAI-Compatible + Tool Calling)
 */

(function () {
  'use strict';

  const AI_STORAGE_KEY = 'schedule_app_ai_config_v1';
  const NOTIF_STORAGE_KEY = 'schedule_app_notif_v1';
  const NOTIFIED_MAP_KEY = 'schedule_app_notified_today_v1';
  const STUDIO_PREFS_KEY = 'schedule_app_studio_prefs_v1';
  const MP3_STORAGE_KEY = 'schedule_app_mp3_tracks_v1';
  const DECK_SKIN_KEY = 'schedule_app_deck_skin_v1';
  const LAST_TRACK_KEY = 'schedule_app_last_track_v1';

  const AMBIENT_PRESETS_ORDER = ['lofi', 'rain', 'ocean', 'focus'];
  const AMBIENT_PRESET_NAMES = {
    lofi: 'Lofi Piano Nhẹ',
    rain: 'Tiếng Mưa Rơi',
    ocean: 'Sóng Biển Thư Giãn',
    focus: 'Quán Cà Phê Tập Trung'
  };
  const YT_PRESETS_LIST = [
    { id: 'jfKfPfyJRdk', title: 'Lofi Girl Study Radio', watchUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk' },
    { id: '4xDzrJKXOOY', title: 'Synthwave Chill Radio', watchUrl: 'https://www.youtube.com/watch?v=4xDzrJKXOOY' },
    { id: 'Dx5qFachd3A', title: 'Smooth Jazz Piano', watchUrl: 'https://www.youtube.com/watch?v=Dx5qFachd3A' },
    { id: 'mPZkdNFkNps', title: 'Rain Sounds Study', watchUrl: 'https://www.youtube.com/watch?v=mPZkdNFkNps' }
  ];

  // --- Shared Audio Context for Chime & Offline Ambient Synth ---
  let audioCtx = null;
  let masterGain = null;
  let ambientNodes = [];
  let ambientInterval = null;
  let ambientPlaying = false;
  let currentAmbientPreset = 'lofi';

  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      const volSlider = document.getElementById('music-volume');
      const initialVol = volSlider ? Number(volSlider.value) / 100 : 0.45;
      masterGain.gain.value = initialVol;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playGentleChime() {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.85);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.9);
    });
  }

  function createPinkNoiseBuffer(ctx, seconds = 4) {
    const bufferSize = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  function stopAmbientAudio(resetDeckState = true) {
    ambientNodes.forEach(node => {
      try {
        if (typeof node.stop === 'function') node.stop();
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch (_) {}
    });
    ambientNodes = [];
    if (ambientInterval) {
      clearInterval(ambientInterval);
      ambientInterval = null;
    }
    ambientPlaying = false;
    if (resetDeckState && deckState.source === 'ambient') {
      deckState.isPlaying = false;
    }
    updateAmbientUI();
    updateDeckUI();
  }

  function isCallDeckSyncActive() {
    const chk = document.getElementById('check-music-sync-with-call');
    const enabled = chk ? chk.checked : true;
    return Boolean(enabled && window.CallModule && typeof window.CallModule.isPersonalSyncActive === 'function' && window.CallModule.isPersonalSyncActive());
  }

  let lastCallMirrorPlaylistKey = '';

  function applyDeckMirrorFromCall(music, effectiveSec = 0, durationSec = 0) {
    const banner = document.getElementById('music-call-sync-banner');
    if (banner) {
      banner.classList.toggle('hidden', !music);
    }
    if (!music) return;
    const hasTrack = Boolean(music.trackId || music.trackUrl);
    if (!hasTrack) return;
    deckState.source = ['youtube', 'mp3', 'ambient'].includes(music.source) ? music.source : 'youtube';
    deckState.title = music.title || 'Nhạc đồng bộ Call';
    deckState.isPlaying = Boolean(music.isPlaying);
    deckState.currentTime = Math.max(0, Number(effectiveSec) || 0);
    deckState.duration = Math.max(0, Number(durationSec) || 0);
    if (music.source === 'youtube') {
      deckState.activeYtId = music.trackId || '';
      deckState.activeYtUrl = music.trackUrl || (music.trackId ? `https://www.youtube.com/watch?v=${music.trackId}` : '');
    } else if (music.source === 'mp3') {
      const idx = deckState.mp3Tracks.findIndex(t => t.url === music.trackUrl);
      deckState.mp3Idx = idx;
    } else if (music.source === 'ambient') {
      currentAmbientPreset = music.trackId || 'lofi';
    }
    updateDeckUI();
    const nextPlKey = `${deckState.source}:${deckState.mp3Idx}:${deckState.isPlaying}:${deckState.mp3Tracks.length}`;
    if (nextPlKey !== lastCallMirrorPlaylistKey) {
      lastCallMirrorPlaylistKey = nextPlKey;
      renderMp3Playlist();
    }
  }

  function refreshCallSyncBanner(inCall = false) {
    const banner = document.getElementById('music-call-sync-banner');
    if (banner) {
      banner.classList.toggle('hidden', !inCall);
    }
  }

  function getDeckSnapshot() {
    const snap = buildLastTrackSnapshot();
    const curSec = deckState.source === 'mp3'
      ? (document.getElementById('mp3-audio-player')?.currentTime || deckState.currentTime || 0)
      : (deckState.currentTime || 0);
    return {
      source: deckState.source || 'none',
      trackId: deckState.source === 'youtube' ? (deckState.activeYtId || '') : (deckState.source === 'ambient' ? (currentAmbientPreset || 'lofi') : (snap?.url?.slice(0, 64) || '')),
      trackUrl: deckState.source === 'youtube' ? (deckState.activeYtUrl || '') : (snap?.url || ''),
      title: deckState.title || snap?.title || '',
      currentTime: Math.max(0, Number(curSec) || 0),
      duration: Math.max(0, Number(deckState.duration) || 0),
      isPlaying: Boolean(deckState.isPlaying),
      skin: deckState.skin,
      mp3Tracks: [...deckState.mp3Tracks],
      relatedItems: [...lastYouTubeSearchItems]
    };
  }

  function addMp3TrackToPersonalLibrary(rawUrl, customTitle = '') {
    try {
      const urlObj = new URL(String(rawUrl || '').trim());
      if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') return false;
      const cleanUrl = urlObj.toString();
      let title = String(customTitle || '').trim();
      if (!title) {
        const seg = decodeURIComponent((urlObj.pathname.split('/').pop() || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ')).trim();
        title = seg || urlObj.hostname;
      }
      if (!deckState.mp3Tracks.some(t => t.url === cleanUrl)) {
        deckState.mp3Tracks.unshift({ id: `mp3_${Date.now()}`, title, url: cleanUrl });
        if (deckState.mp3Tracks.length > 30) deckState.mp3Tracks.length = 30;
        saveMp3TracksToStorage();
        renderMp3Playlist();
        window.TanasAuth?.queueRemoteSave();
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function startAmbientPreset(preset = 'lofi') {
    currentAmbientPreset = AMBIENT_PRESETS_ORDER.includes(preset) ? preset : 'lofi';
    if (isCallDeckSyncActive()) {
      stopAmbientAudio(false);
      pauseMp3Audio(false);
      pauseYouTubeIframe(false);
      window.CallModule.syncFromPersonalDeck('change', {
        source: 'ambient',
        trackId: currentAmbientPreset,
        trackUrl: '',
        title: AMBIENT_PRESET_NAMES[currentAmbientPreset] || 'Chill Offline',
        positionSec: 0,
        isPlaying: true
      });
      return;
    }
    stopAmbientAudio(false);
    pauseMp3Audio(false);
    pauseYouTubeIframe(false);
    const ctx = ensureAudioContext();
    if (!ctx) {
      window.ScheduleAPI?.showToast('Trình duyệt không hỗ trợ Web Audio API.');
      return;
    }

    cleanupTrackMediaResources('ambient');
    ambientPlaying = true;
    deckState.source = 'ambient';
    deckState.isPlaying = true;
    deckState.title = AMBIENT_PRESET_NAMES[currentAmbientPreset] || 'Nhạc Chill Offline';
    deckState.currentTime = 0;
    deckState.duration = 0;
    deckState.ytHasIframe = false;
    deckState.pendingSeekSec = 0;
    saveLastTrackSnapshot(true);

    if (preset === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = createPinkNoiseBuffer(ctx, 5);
      src.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 900;
      bandpass.Q.value = 0.65;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.75;

      src.connect(bandpass);
      bandpass.connect(rainGain);
      rainGain.connect(masterGain);
      src.start();
      ambientNodes.push(src, bandpass, rainGain);
    } else if (preset === 'ocean') {
      const src = ctx.createBufferSource();
      src.buffer = createPinkNoiseBuffer(ctx, 6);
      src.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 420;

      const waveGain = ctx.createGain();
      waveGain.gain.value = 0.45;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14; // ~7 second wave cycle
      lfoGain.gain.value = 0.35;

      lfo.connect(lfoGain);
      lfoGain.connect(waveGain.gain);
      src.connect(lowpass);
      lowpass.connect(waveGain);
      waveGain.connect(masterGain);

      src.start();
      lfo.start();
      ambientNodes.push(src, lfo, lfoGain, lowpass, waveGain);
    } else if (preset === 'focus') {
      const src = ctx.createBufferSource();
      src.buffer = createPinkNoiseBuffer(ctx, 5);
      src.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 260;

      const warmGain = ctx.createGain();
      warmGain.gain.value = 0.8;

      src.connect(lowpass);
      lowpass.connect(warmGain);
      warmGain.connect(masterGain);
      src.start();
      ambientNodes.push(src, lowpass, warmGain);
    } else {
      // 'lofi': Soft ambient electric piano chords + gentle vinyl warmth
      const chords = [
        [261.63, 329.63, 392.00, 493.88], // Cmaj7
        [220.00, 261.63, 329.63, 392.00], // Am7
        [174.61, 220.00, 261.63, 329.63], // Fmaj7
        [196.00, 246.94, 293.66, 329.63]  // G6
      ];
      let step = 0;

      const triggerChord = () => {
        if (!ambientPlaying || !audioCtx) return;
        const now = audioCtx.currentTime;
        const notes = chords[step % chords.length];
        step++;

        notes.forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const filter = audioCtx.createBiquadFilter();
          const g = audioCtx.createGain();

          osc.type = i % 2 === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(950, now);

          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.09, now + 0.35 + i * 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, now + 3.4);

          osc.connect(filter);
          filter.connect(g);
          g.connect(masterGain);

          osc.start(now + i * 0.06);
          osc.stop(now + 3.5);
        });
      };

      triggerChord();
      ambientInterval = setInterval(triggerChord, 3200);
    }

    updateAmbientUI();
    updateDeckUI();
  }

  function skIcon(name, opts = {}) {
    return (window.Sketchy && typeof window.Sketchy.icon === 'function')
      ? window.Sketchy.icon(name, opts)
      : '';
  }

  const deckState = {
    source: 'none', // 'none' | 'youtube' | 'mp3' | 'ambient'
    skin: (() => {
      try {
        const s = localStorage.getItem(DECK_SKIN_KEY);
        return ['vinyl', 'cassette', 'bunny'].includes(s) ? s : 'vinyl';
      } catch (_) {
        return 'vinyl';
      }
    })(),
    showVideo: false,
    isPlaying: false,
    title: 'Chọn một bản nhạc để thư giãn ✨',
    currentTime: 0,
    duration: 0,
    ytHasIframe: false,
    activeYtUrl: '',
    activeYtId: '',
    pendingSeekSec: 0,
    mp3Tracks: (() => {
      try {
        const raw = JSON.parse(localStorage.getItem(MP3_STORAGE_KEY) || '[]');
        return Array.isArray(raw) ? raw.filter(t => t && t.url) : [];
      } catch (_) {
        return [];
      }
    })(),
    mp3Idx: -1
  };
  let lastRenderedDeckIllustrationKey = '';
  let ytCommandReadyTimer = null;
  let lastTrackSavedMs = 0;
  let ytConsecutiveErrors = 0;
  const brokenYtIds = new Set();
  const relatedFetchedIds = new Set();

  function cleanupTrackMediaResources(nextSource = 'none') {
    clearInterval(ytCommandReadyTimer);
    if (nextSource !== 'ambient' && ambientPlaying) {
      stopAmbientAudio(false);
    }
    const ytContainer = document.getElementById('yt-player-container');
    if (ytContainer && (nextSource !== 'youtube' || deckState.ytHasIframe)) {
      ytContainer.innerHTML = '';
    }
    if (nextSource !== 'youtube') {
      deckState.ytHasIframe = false;
      deckState.activeYtId = '';
      deckState.activeYtUrl = '';
    }
    const mp3Audio = document.getElementById('mp3-audio-player');
    if (mp3Audio && nextSource !== 'mp3') {
      try {
        mp3Audio.pause();
        mp3Audio.removeAttribute('src');
        mp3Audio.load();
      } catch (_) {}
    }
  }

  function buildLastTrackSnapshot() {
    if (!deckState.source || deckState.source === 'none') return null;
    const base = {
      source: deckState.source,
      title: String(deckState.title || '').slice(0, 140),
      currentTime: Math.max(0, Math.floor(Number(deckState.currentTime) || 0)),
      updatedAt: Date.now()
    };
    if (deckState.source === 'youtube' && deckState.activeYtUrl) {
      return { ...base, id: deckState.activeYtId || '', watchUrl: deckState.activeYtUrl };
    }
    if (deckState.source === 'mp3') {
      const tr = deckState.mp3Tracks[deckState.mp3Idx];
      if (!tr || !tr.url) return null;
      return { ...base, url: tr.url, title: tr.title || base.title };
    }
    if (deckState.source === 'ambient') {
      return { ...base, preset: currentAmbientPreset || 'lofi', currentTime: 0 };
    }
    return null;
  }

  function saveLastTrackSnapshot(forceSyncRemote = false) {
    const now = Date.now();
    if (!forceSyncRemote && now - lastTrackSavedMs < 5000) return;
    lastTrackSavedMs = now;

    const snap = buildLastTrackSnapshot();
    if (!snap) return;
    try {
      // Always overwrite a single small entry (~250 bytes) and never accumulate history
      localStorage.setItem(LAST_TRACK_KEY, JSON.stringify(snap));
    } catch (_) {}
    if (forceSyncRemote) {
      window.TanasAuth?.queueRemoteSave();
    }
  }

  function restoreLastTrackSnapshot(snap) {
    if (!snap || typeof snap !== 'object' || !snap.source) return false;
    if (snap.source === 'youtube' && snap.watchUrl && parseYouTubeUrl(snap.watchUrl)) {
      const parsed = parseYouTubeUrl(snap.watchUrl);
      deckState.source = 'youtube';
      deckState.title = snap.title || `Video (${parsed.id})`;
      deckState.activeYtUrl = parsed.watchUrl;
      deckState.activeYtId = parsed.id;
      deckState.currentTime = Math.max(0, Number(snap.currentTime) || 0);
      deckState.pendingSeekSec = deckState.currentTime;
      deckState.duration = 0;
      deckState.ytHasIframe = false;
      deckState.isPlaying = false;
      const inputEl = document.getElementById('input-yt-url');
      if (inputEl) inputEl.value = parsed.watchUrl;
      switchMusicTab('youtube');
      updateDeckUI();
      hydrateRelatedYouTubeQueue(parsed.id);
      return true;
    }
    if (snap.source === 'mp3' && snap.url) {
      let idx = deckState.mp3Tracks.findIndex(t => t.url === snap.url);
      if (idx < 0 && /^https?:\/\//i.test(snap.url)) {
        deckState.mp3Tracks.unshift({ id: `mp3_${Date.now()}`, title: snap.title || 'Nhạc MP3', url: snap.url });
        if (deckState.mp3Tracks.length > 30) deckState.mp3Tracks.length = 30;
        idx = 0;
        saveMp3TracksToStorage();
      }
      if (idx >= 0) {
        deckState.source = 'mp3';
        deckState.mp3Idx = idx;
        deckState.title = deckState.mp3Tracks[idx].title;
        deckState.currentTime = Math.max(0, Number(snap.currentTime) || 0);
        deckState.pendingSeekSec = deckState.currentTime;
        deckState.duration = 0;
        deckState.ytHasIframe = false;
        deckState.isPlaying = false;
        switchMusicTab('mp3');
        renderMp3Playlist();
        updateDeckUI();
        return true;
      }
    }
    if (snap.source === 'ambient' && AMBIENT_PRESETS_ORDER.includes(snap.preset)) {
      currentAmbientPreset = snap.preset;
      deckState.source = 'ambient';
      deckState.title = AMBIENT_PRESET_NAMES[snap.preset] || snap.title || 'Nhạc Chill Offline';
      deckState.currentTime = 0;
      deckState.duration = 0;
      deckState.isPlaying = false;
      switchMusicTab('ambient');
      updateAmbientUI();
      return true;
    }
    return false;
  }

  function loadLocalLastTrack() {
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_TRACK_KEY) || 'null');
      if (saved && deckState.source === 'none') {
        restoreLastTrackSnapshot(saved);
      }
    } catch (_) {}
  }

  function formatDurationSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function getMasterVolumePct() {
    const volSlider = document.getElementById('music-volume');
    const v = volSlider ? Number(volSlider.value) : 45;
    return Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 45;
  }

  function syncAudioVolumes(volPct = getMasterVolumePct()) {
    const pct = Math.max(0, Math.min(100, Math.round(volPct)));
    const pctLabel = document.getElementById('music-volume-pct');
    if (pctLabel) pctLabel.textContent = `${pct}%`;

    if (masterGain && audioCtx) {
      masterGain.gain.setValueAtTime(pct / 100, audioCtx.currentTime);
    }
    const mp3Audio = document.getElementById('mp3-audio-player');
    if (mp3Audio) mp3Audio.volume = pct / 100;

    if (deckState.ytHasIframe) {
      sendYouTubeCommand('setVolume', [pct]);
    }
  }

  function sendYouTubeCommand(func, args = []) {
    const iframe = document.querySelector('#yt-player-container iframe');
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

  function subscribeYouTubeEvents(iframe) {
    if (!iframe || !iframe.contentWindow) return;
    const ping = () => {
      try {
        iframe.contentWindow.postMessage(
          JSON.stringify({ event: 'listening', id: 'tanas_yt_deck' }),
          'https://www.youtube.com'
        );
      } catch (_) {}
    };
    ping();
    clearInterval(ytCommandReadyTimer);
    let attempts = 0;
    ytCommandReadyTimer = setInterval(() => {
      attempts++;
      ping();
      if (attempts >= 6 || deckState.source !== 'youtube') {
        clearInterval(ytCommandReadyTimer);
      }
    }, 650);
  }

  function pauseYouTubeIframe(updateState = true) {
    if (deckState.ytHasIframe) {
      sendYouTubeCommand('pauseVideo');
    }
    if (updateState && deckState.source === 'youtube') {
      deckState.isPlaying = false;
      updateDeckUI();
    }
  }

  function pauseMp3Audio(updateState = true) {
    const mp3Audio = document.getElementById('mp3-audio-player');
    if (mp3Audio && !mp3Audio.paused) {
      try { mp3Audio.pause(); } catch (_) {}
    }
    if (updateState && deckState.source === 'mp3') {
      deckState.isPlaying = false;
      updateDeckUI();
    }
  }

  function setDeckSkin(skin) {
    if (!['vinyl', 'cassette', 'bunny'].includes(skin)) return;
    deckState.skin = skin;
    try { localStorage.setItem(DECK_SKIN_KEY, skin); } catch (_) {}
    lastRenderedDeckIllustrationKey = '';
    updateDeckUI();
  }

  function toggleDeckVideoVisibility(force = null) {
    deckState.showVideo = typeof force === 'boolean' ? force : !deckState.showVideo;
    updateDeckUI();
  }

  function updateDeckUI() {
    const cover = document.getElementById('sketchy-deck-cover');
    const illEl = document.getElementById('sketchy-deck-illustration');
    const titleEl = document.getElementById('deck-track-title');
    const badgeEl = document.getElementById('deck-source-badge');
    const toggleVidBtn = document.getElementById('btn-toggle-deck-video');
    const toggleVidLbl = document.getElementById('deck-video-toggle-label');
    const playIcon = document.getElementById('icon-music-play-pause');
    const playBtn = document.getElementById('btn-music-play-pause');
    const seekEl = document.getElementById('music-seek-slider');
    const curEl = document.getElementById('music-time-cur');
    const totalEl = document.getElementById('music-time-total');
    const miniPill = document.getElementById('music-mini-pill');
    const miniLabel = document.getElementById('music-mini-label');

    // Skin chips styling
    document.querySelectorAll('.btn-deck-skin').forEach(btn => {
      const active = btn.getAttribute('data-skin') === deckState.skin;
      btn.classList.toggle('bg-pink-200', active);
      btn.classList.toggle('text-stone-900', active);
      btn.classList.toggle('font-black', active);
      btn.classList.toggle('text-stone-600', !active);
      btn.classList.toggle('dark:text-stone-300', !active);
      btn.classList.toggle('font-bold', !active);
    });

    // Show cover overlay unless viewing YouTube video / special YouTube notice card directly
    const showingRawYtContainer = deckState.source === 'youtube' && (deckState.showVideo || !deckState.ytHasIframe);
    if (cover) {
      cover.classList.toggle('hidden', showingRawYtContainer);
    }

    if (toggleVidBtn) {
      const canToggleVideo = deckState.source === 'youtube' && deckState.ytHasIframe;
      toggleVidBtn.classList.toggle('hidden', !canToggleVideo);
      if (toggleVidLbl) {
        toggleVidLbl.textContent = deckState.showVideo ? 'Hình vẽ' : 'Xem Video';
      }
    }

    const extYtBtn = document.getElementById('btn-open-yt-external');
    if (extYtBtn) {
      extYtBtn.classList.toggle('hidden', deckState.source !== 'youtube' || !deckState.activeYtUrl);
    }

    // Re-render SVG illustration only when skin or playing state changes so vinyl/cassette spin never resets
    const illKey = `${deckState.skin}:${deckState.isPlaying ? '1' : '0'}`;
    if (illEl && window.Sketchy?.musicIllustration && illKey !== lastRenderedDeckIllustrationKey) {
      lastRenderedDeckIllustrationKey = illKey;
      illEl.innerHTML = window.Sketchy.musicIllustration(deckState.skin, deckState.isPlaying);
    }

    if (titleEl) {
      titleEl.textContent = deckState.title || 'Chọn một bản nhạc để thư giãn ✨';
    }

    if (badgeEl) {
      if (deckState.source === 'youtube') {
        badgeEl.textContent = deckState.isPlaying ? '▶ YouTube · Ẩn UI' : '❚❚ YouTube';
        badgeEl.className = 'px-2 py-0.5 rounded-full bg-rose-200 text-stone-900 border border-stone-800 text-[9.5px] font-black flex-shrink-0';
      } else if (deckState.source === 'mp3') {
        badgeEl.textContent = deckState.isPlaying ? '▶ MP3 · Không QC' : '❚❚ MP3';
        badgeEl.className = 'px-2 py-0.5 rounded-full bg-purple-200 text-stone-900 border border-stone-800 text-[9.5px] font-black flex-shrink-0';
      } else if (deckState.source === 'ambient') {
        badgeEl.textContent = deckState.isPlaying ? '▶ Chill Offline · 0 QC' : '❚❚ Chill Offline';
        badgeEl.className = 'px-2 py-0.5 rounded-full bg-emerald-200 text-stone-900 border border-stone-800 text-[9.5px] font-black flex-shrink-0';
      } else {
        badgeEl.textContent = 'Sẵn sàng';
        badgeEl.className = 'px-2 py-0.5 rounded-full bg-amber-200 text-stone-900 border border-stone-800 text-[9.5px] font-black flex-shrink-0';
      }
    }

    if (playIcon) {
      const targetIcon = deckState.isPlaying ? 'pause' : 'play';
      if (playIcon.getAttribute('data-sketchy') !== targetIcon || !playIcon.innerHTML) {
        playIcon.setAttribute('data-sketchy', targetIcon);
        playIcon.innerHTML = skIcon(targetIcon, { size: 16 });
      }
    }
    if (playBtn) {
      playBtn.classList.toggle('bg-emerald-300', deckState.isPlaying);
      playBtn.classList.toggle('hover:bg-emerald-400', deckState.isPlaying);
      playBtn.classList.toggle('bg-pink-300', !deckState.isPlaying);
      playBtn.classList.toggle('hover:bg-pink-400', !deckState.isPlaying);
    }

    // Progress seekbar
    const hasFiniteDuration = deckState.duration > 0 && Number.isFinite(deckState.duration) && deckState.source !== 'ambient';
    if (curEl) {
      curEl.textContent = deckState.source === 'ambient' ? '∞' : formatDurationSec(deckState.currentTime);
    }
    if (totalEl) {
      totalEl.textContent = hasFiniteDuration ? formatDurationSec(deckState.duration) : (deckState.source === 'ambient' ? 'Chill' : '--:--');
    }
    if (seekEl) {
      if (hasFiniteDuration) {
        const pct = Math.max(0, Math.min(100, (deckState.currentTime / deckState.duration) * 100));
        seekEl.max = String(Math.floor(deckState.duration));
        seekEl.value = String(Math.floor(Math.min(deckState.duration, deckState.currentTime)));
        seekEl.style.setProperty('--seek-pct', `${pct.toFixed(1)}%`);
        seekEl.disabled = false;
      } else {
        seekEl.max = '100';
        seekEl.value = '0';
        seekEl.style.setProperty('--seek-pct', '0%');
        seekEl.disabled = deckState.source !== 'youtube' && deckState.source !== 'mp3';
      }
    }

    if (miniLabel) {
      miniLabel.textContent = deckState.source !== 'none'
        ? (deckState.isPlaying ? `▶ ${deckState.title}` : `❚❚ ${deckState.title}`)
        : 'Góc Nhạc';
    }
    if (miniPill && document.getElementById('music-widget')?.classList.contains('hidden') && deckState.isPlaying) {
      miniPill.classList.remove('hidden');
    }
  }

  function updateAmbientUI() {
    const btnToggle = document.getElementById('btn-ambient-toggle');
    const statusLabel = document.getElementById('ambient-status-label');

    document.querySelectorAll('.btn-ambient-preset').forEach(btn => {
      const p = btn.getAttribute('data-preset');
      if (p === currentAmbientPreset && ambientPlaying) {
        btn.classList.add('ring-2', 'ring-emerald-500', 'bg-emerald-100', 'dark:bg-emerald-950/60');
      } else {
        btn.classList.remove('ring-2', 'ring-emerald-500', 'bg-emerald-100', 'dark:bg-emerald-950/60');
      }
    });

    if (btnToggle) {
      btnToggle.innerHTML = ambientPlaying
        ? `${skIcon('pause', { size: 14 })}<span>Tạm Dừng</span>`
        : `${skIcon('play', { size: 14 })}<span>Phát Nhạc</span>`;
      btnToggle.classList.toggle('bg-rose-300', ambientPlaying);
      btnToggle.classList.toggle('bg-emerald-300', !ambientPlaying);
    }
    if (statusLabel) {
      statusLabel.textContent = ambientPlaying
        ? `Đang phát: ${AMBIENT_PRESET_NAMES[currentAmbientPreset] || 'Nhạc Chill'}`
        : 'Đang tạm dừng';
    }
    updateDeckUI();
  }

  // --- Music Widget & YouTube URL Parser ---
  function parseYouTubeUrl(rawUrl) {
    if (!rawUrl) return null;
    const str = rawUrl.trim();
    try {
      // Handle bare 11-char video ID
      if (/^[a-zA-Z0-9_-]{11}$/.test(str)) {
        return { type: 'video', id: str, watchUrl: `https://www.youtube.com/watch?v=${str}` };
      }
      const url = new URL(str.startsWith('http') ? str : `https://${str}`);
      const host = url.hostname.replace(/^www\./, '');
      const listId = url.searchParams.get('list');

      if (host === 'youtu.be') {
        const vid = url.pathname.split('/').filter(Boolean)[0];
        if (vid) return { type: 'video', id: vid, listId, watchUrl: str };
      }
      if (host.includes('youtube.com')) {
        if (url.pathname.startsWith('/playlist') && listId) {
          return { type: 'playlist', id: listId, watchUrl: str };
        }
        const vParam = url.searchParams.get('v');
        if (vParam) return { type: 'video', id: vParam, listId, watchUrl: str };

        const parts = url.pathname.split('/').filter(Boolean);
        if (['embed', 'shorts', 'live'].includes(parts[0]) && parts[1]) {
          return { type: 'video', id: parts[1], listId, watchUrl: `https://www.youtube.com/watch?v=${parts[1]}` };
        }
      }
    } catch (_) {}
    return null;
  }

  function switchMusicTab(tabName) {
    const ytPanel = document.getElementById('music-panel-youtube');
    const mp3Panel = document.getElementById('music-panel-mp3');
    const ambPanel = document.getElementById('music-panel-ambient');
    document.querySelectorAll('.btn-music-tab').forEach(btn => {
      const isTarget = btn.getAttribute('data-tab') === tabName;
      btn.classList.toggle('bg-rose-300', isTarget && tabName === 'youtube');
      btn.classList.toggle('bg-purple-200', isTarget && tabName === 'mp3');
      btn.classList.toggle('bg-emerald-300', isTarget && tabName === 'ambient');
      btn.classList.toggle('text-stone-900', isTarget);
      btn.classList.toggle('font-black', isTarget);
      btn.classList.toggle('border', isTarget);
      btn.classList.toggle('border-stone-800', isTarget);
      btn.classList.toggle('text-stone-600', !isTarget);
    });
    if (ytPanel) ytPanel.classList.toggle('hidden', tabName !== 'youtube');
    if (mp3Panel) mp3Panel.classList.toggle('hidden', tabName !== 'mp3');
    if (ambPanel) ambPanel.classList.toggle('hidden', tabName !== 'ambient');
  }

  function openMusicWidget(tab = null) {
    const widget = document.getElementById('music-widget');
    const miniPill = document.getElementById('music-mini-pill');
    if (widget) widget.classList.remove('hidden');
    if (miniPill) miniPill.classList.add('hidden');
    if (tab) switchMusicTab(tab);
    updateDeckUI();
  }

  function saveMp3TracksToStorage() {
    try {
      localStorage.setItem(MP3_STORAGE_KEY, JSON.stringify(deckState.mp3Tracks));
    } catch (_) {}
  }

  function renderMp3Playlist() {
    const listEl = document.getElementById('mp3-playlist-list');
    if (!listEl) return;

    if (!deckState.mp3Tracks.length) {
      listEl.innerHTML = `
        <div class="p-2.5 rounded-xl border border-dashed border-stone-400 dark:border-stone-600 text-[10.5px] text-stone-500 dark:text-stone-400 text-center">
          Chưa có link MP3 nào. Hãy dán URL file nhạc (hoặc nhờ Trợ lý AI mở link MP3) để nghe 100% không quảng cáo!
        </div>
      `;
      return;
    }

    listEl.innerHTML = deckState.mp3Tracks.map((tr, idx) => {
      const isCurrent = deckState.source === 'mp3' && deckState.mp3Idx === idx;
      return `
        <div class="flex items-center gap-1.5 px-2 py-1.5 rounded-xl border ${
          isCurrent
            ? 'border-stone-800 bg-purple-200 dark:bg-purple-900/60 text-stone-900 dark:text-purple-100 font-black'
            : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 font-bold'
        }">
          <button type="button" data-mp3-play="${idx}" class="flex-1 min-w-0 text-left flex items-center gap-1.5 truncate">
            <span>${isCurrent && deckState.isPlaying ? '▶' : `${idx + 1}.`}</span>
            <span class="truncate">${escapeAttrHtml(tr.title)}</span>
          </button>
          <button type="button" data-mp3-del="${idx}" class="p-1 rounded hover:bg-rose-200 dark:hover:bg-rose-900/50 text-stone-500 hover:text-rose-700 flex-shrink-0" title="Xóa bài này">
            ${skIcon('trash', { size: 12, animate: false })}
          </button>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-mp3-play]').forEach(btn => {
      btn.addEventListener('click', () => {
        playMp3AtIndex(Number(btn.getAttribute('data-mp3-play')));
      });
    });
    listEl.querySelectorAll('[data-mp3-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-mp3-del'));
        if (Number.isNaN(idx)) return;
        const wasPlaying = deckState.source === 'mp3' && deckState.mp3Idx === idx;
        deckState.mp3Tracks.splice(idx, 1);
        if (deckState.mp3Idx >= deckState.mp3Tracks.length) deckState.mp3Idx = deckState.mp3Tracks.length - 1;
        saveMp3TracksToStorage();
        if (wasPlaying) {
          pauseMp3Audio(false);
          if (deckState.mp3Tracks.length > 0) {
            playMp3AtIndex(Math.max(0, deckState.mp3Idx));
          } else {
            deckState.source = 'none';
            deckState.isPlaying = false;
            deckState.title = 'Chọn một bản nhạc để thư giãn ✨';
            updateDeckUI();
          }
        }
        renderMp3Playlist();
        window.TanasAuth?.queueRemoteSave();
      });
    });
  }

  function playMp3Url(rawUrl, customTitle = '') {
    let urlObj;
    try {
      urlObj = new URL(String(rawUrl || '').trim());
    } catch (_) {
      window.ScheduleAPI?.showToast('Link MP3 / Audio chưa hợp lệ.');
      return false;
    }
    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
      window.ScheduleAPI?.showToast('Chỉ hỗ trợ link HTTP hoặc HTTPS.');
      return false;
    }

    const cleanUrl = urlObj.toString();
    let title = String(customTitle || '').trim();
    if (!title) {
      const seg = decodeURIComponent((urlObj.pathname.split('/').pop() || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ')).trim();
      title = seg || urlObj.hostname;
    }

    let idx = deckState.mp3Tracks.findIndex(t => t.url === cleanUrl);
    if (idx < 0) {
      deckState.mp3Tracks.unshift({ id: `mp3_${Date.now()}`, title, url: cleanUrl });
      if (deckState.mp3Tracks.length > 30) deckState.mp3Tracks.length = 30;
      idx = 0;
      saveMp3TracksToStorage();
      window.TanasAuth?.queueRemoteSave();
    }
    return playMp3AtIndex(idx);
  }

  function playMp3AtIndex(idx) {
    const item = deckState.mp3Tracks[idx];
    if (!item) return false;

    if (isCallDeckSyncActive()) {
      cleanupTrackMediaResources('none');
      deckState.source = 'mp3';
      deckState.mp3Idx = idx;
      deckState.title = item.title;
      deckState.isPlaying = true;
      renderMp3Playlist();
      updateDeckUI();
      window.CallModule.syncFromPersonalDeck('change', {
        source: 'mp3',
        trackId: item.id || item.url.slice(0, 64),
        trackUrl: item.url,
        title: item.title,
        positionSec: 0,
        isPlaying: true
      });
      return true;
    }

    if (ambientPlaying) stopAmbientAudio(false);
    cleanupTrackMediaResources('mp3');
    openMusicWidget('mp3');

    const audio = document.getElementById('mp3-audio-player');
    if (!audio) return false;

    const resumeAt = (deckState.source === 'mp3' && deckState.mp3Idx === idx && deckState.pendingSeekSec > 0)
      ? deckState.pendingSeekSec
      : 0;
    deckState.source = 'mp3';
    deckState.mp3Idx = idx;
    deckState.title = item.title;
    deckState.currentTime = resumeAt;
    deckState.pendingSeekSec = resumeAt;
    deckState.duration = 0;
    deckState.isPlaying = true;
    deckState.ytHasIframe = false;

    audio.volume = getMasterVolumePct() / 100;
    if (audio.src !== item.url) {
      audio.src = item.url;
    }
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        deckState.isPlaying = false;
        updateDeckUI();
      });
    }
    saveLastTrackSnapshot(true);
    renderMp3Playlist();
    updateDeckUI();
    window.ScheduleAPI?.showToast(`Đang phát MP3: ${item.title}`);
    return true;
  }

  function playYouTubeUrl(url, title = '', forceEmbed = false, keepSearchResults = false, startSec = 0) {
    const parsed = parseYouTubeUrl(url);
    if (!parsed) {
      window.ScheduleAPI?.showToast('Link YouTube chưa đúng định dạng.');
      return false;
    }

    if (!keepSearchResults) {
      const resultsEl = document.getElementById('yt-search-results');
      if (resultsEl) {
        resultsEl.innerHTML = '';
        resultsEl.classList.add('hidden');
      }
      lastYouTubeSearchItems = [];
    }

    const startSecClean = Math.max(0, Math.floor(Number(startSec) || 0));
    const displayTitle = title || (parsed.type === 'playlist' ? 'Playlist YouTube' : `Video (${parsed.id})`);

    if (isCallDeckSyncActive()) {
      cleanupTrackMediaResources('none');
      deckState.source = 'youtube';
      deckState.title = displayTitle;
      deckState.activeYtUrl = parsed.watchUrl;
      deckState.activeYtId = parsed.id;
      deckState.currentTime = startSecClean;
      deckState.isPlaying = true;
      updateDeckUI();
      if (parsed.type === 'video') hydrateRelatedYouTubeQueue(parsed.id);
      window.CallModule.syncFromPersonalDeck('change', {
        source: 'youtube',
        trackId: parsed.id,
        trackUrl: parsed.watchUrl,
        title: displayTitle,
        positionSec: startSecClean,
        isPlaying: true
      });
      return true;
    }

    cleanupTrackMediaResources('youtube');
    openMusicWidget('youtube');

    const inputEl = document.getElementById('input-yt-url');
    if (inputEl) inputEl.value = url;

    const container = document.getElementById('yt-player-container');
    const titleEl = document.getElementById('yt-current-title');
    const extBtn = document.getElementById('btn-open-yt-external');
    const tipEl = document.getElementById('yt-file-protocol-tip');

    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    const originParam = isHttp ? `&origin=${encodeURIComponent(window.location.origin)}` : '';
    const startParam = startSecClean > 2 ? `&start=${startSecClean}` : '';
    const hiddenUiParams = 'controls=0&modestbranding=1&iv_load_policy=3&disablekb=1&rel=0&playsinline=1&enablejsapi=1';
    const embedSrc = parsed.type === 'playlist'
      ? `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(parsed.id)}&autoplay=1&${hiddenUiParams}${originParam}`
      : `https://www.youtube.com/embed/${encodeURIComponent(parsed.id)}?autoplay=1&${hiddenUiParams}${startParam}${originParam}${parsed.listId ? `&list=${encodeURIComponent(parsed.listId)}` : ''}`;

    deckState.source = 'youtube';
    deckState.title = displayTitle;
    deckState.activeYtUrl = parsed.watchUrl;
    deckState.activeYtId = parsed.id;
    deckState.currentTime = startSecClean;
    deckState.pendingSeekSec = 0;
    deckState.duration = 0;

    if (container) {
      if (!isHttp && !forceEmbed) {
        deckState.ytHasIframe = false;
        deckState.isPlaying = false;
        const thumbUrl = parsed.type === 'video'
          ? `https://i.ytimg.com/vi/${encodeURIComponent(parsed.id)}/hqdefault.jpg`
          : '';
        container.innerHTML = `
          <div class="relative w-full h-full flex flex-col items-center justify-center p-3 gap-2 text-center bg-stone-950 overflow-hidden">
            ${thumbUrl ? `<img src="${thumbUrl}" alt="YouTube preview" class="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none">` : ''}
            <div class="relative z-10 space-y-2 max-w-[270px]">
              <p class="text-[11px] font-bold text-stone-100 leading-snug">
                Trình duyệt ẩn Referer khi mở trực tiếp <code class="px-1 py-0.5 rounded bg-stone-800 text-amber-300">file://</code> (gây Lỗi 153 trên YouTube).
              </p>
              <div class="flex flex-wrap items-center justify-center gap-1.5">
                <a href="${parsed.watchUrl}" target="_blank" rel="noopener noreferrer" class="btn-cute bg-rose-400 hover:bg-rose-500 text-stone-900 px-2.5 py-1 text-[11px] font-black">Mở YouTube ↗</a>
                <button type="button" id="btn-yt-force-embed" class="px-2 py-1 rounded-lg border border-stone-500 bg-stone-800/90 hover:bg-stone-700 text-stone-200 text-[10px] font-bold">Thử phát tại đây</button>
                <button type="button" id="btn-yt-switch-offline" class="px-2 py-1 rounded-lg border border-emerald-500 bg-emerald-900/80 hover:bg-emerald-800 text-emerald-200 text-[10px] font-bold">Nhạc Offline</button>
              </div>
            </div>
          </div>
        `;
        document.getElementById('btn-yt-force-embed')?.addEventListener('click', () => {
          playYouTubeUrl(url, title, true, keepSearchResults);
        });
        document.getElementById('btn-yt-switch-offline')?.addEventListener('click', () => {
          switchMusicTab('ambient');
        });
      } else {
        deckState.ytHasIframe = true;
        deckState.isPlaying = true;
        container.innerHTML = `<iframe class="w-full h-full" src="${embedSrc}" title="YouTube player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
        const iframe = container.querySelector('iframe');
        if (iframe) {
          iframe.addEventListener('load', () => {
            subscribeYouTubeEvents(iframe);
            sendYouTubeCommand('setVolume', [getMasterVolumePct()]);
          }, { once: true });
        }
      }
    }
    if (titleEl) {
      titleEl.textContent = `${displayTitle} · controls=0`;
    }
    if (extBtn) {
      extBtn.href = parsed.watchUrl;
      extBtn.classList.remove('hidden');
    }
    if (tipEl) {
      tipEl.classList.toggle('hidden', isHttp);
    }
    saveLastTrackSnapshot(true);
    updateDeckUI();
    if (isHttp && parsed.type === 'video') {
      hydrateRelatedYouTubeQueue(parsed.id);
    }
    window.ScheduleAPI?.showToast(`Đang mở YouTube: ${displayTitle}`);
    return true;
  }

  function openYouTubeSearchCard(rawQuery) {
    const query = String(rawQuery || '').trim();
    if (!query) return false;
    if (ambientPlaying) stopAmbientAudio(false);
    pauseMp3Audio(false);
    openMusicWidget('youtube');

    deckState.source = 'youtube';
    deckState.ytHasIframe = false;
    deckState.isPlaying = false;
    deckState.title = `Tìm: ${query}`;
    deckState.currentTime = 0;
    deckState.duration = 0;

    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const safeQuery = query
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const container = document.getElementById('yt-player-container');
    const titleEl = document.getElementById('yt-current-title');
    const extBtn = document.getElementById('btn-open-yt-external');
    const tipEl = document.getElementById('yt-file-protocol-tip');

    if (container) {
      container.innerHTML = `
        <div class="w-full h-full flex flex-col items-center justify-center p-3 gap-2 text-center bg-gradient-to-br from-stone-900 via-stone-950 to-rose-950/60">
          <div class="inline-flex items-center gap-1.5 text-rose-300 font-black text-xs">
            ${skIcon('youtube', { size: 16, accent: '#fda4af', animate: false })}
            <span>Tìm trên YouTube: "${safeQuery}"</span>
          </div>
          <p class="text-[10px] text-stone-300 leading-snug max-w-[270px]">
            Mở kết quả YouTube để chọn bài ưng ý, rồi dán link video vào ô phía trên nếu muốn phát trực tiếp trong app.
          </p>
          <div class="flex flex-wrap items-center justify-center gap-1.5">
            <a href="${searchUrl}" target="_blank" rel="noopener noreferrer" class="btn-cute bg-rose-400 hover:bg-rose-500 text-stone-900 px-3 py-1 text-[11px] font-black">Mở tìm "${safeQuery}" ↗</a>
            <button type="button" id="btn-yt-fallback-lofi" class="px-2.5 py-1 rounded-lg border border-emerald-500 bg-emerald-900/80 hover:bg-emerald-800 text-emerald-200 text-[10px] font-bold">Nghe Lofi ngay</button>
          </div>
        </div>
      `;
      document.getElementById('btn-yt-fallback-lofi')?.addEventListener('click', () => {
        playYouTubeUrl('https://www.youtube.com/watch?v=jfKfPfyJRdk', 'Lofi Girl Study Radio');
      });
    }
    if (titleEl) titleEl.textContent = `Tìm YouTube: ${query}`;
    if (extBtn) {
      extBtn.href = searchUrl;
      extBtn.classList.remove('hidden');
    }
    if (tipEl) tipEl.classList.add('hidden');
    updateDeckUI();
    window.ScheduleAPI?.showToast(`Đã chuẩn bị tìm YouTube: ${query}`);
    return searchUrl;
  }

  let lastYouTubeSearchItems = [];

  function escapeAttrHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function trimYouTubeQueueAroundActive(activeId = deckState.activeYtId) {
    if (!Array.isArray(lastYouTubeSearchItems) || lastYouTubeSearchItems.length === 0) return;
    // Drop broken videos (except keep active if it just errored mid-transition)
    lastYouTubeSearchItems = lastYouTubeSearchItems.filter(it => !brokenYtIds.has(it.id) || it.id === activeId);
    const curIdx = lastYouTubeSearchItems.findIndex(it => it.id === activeId);
    // Prune already-played tracks older than 2 steps back so RAM stays bounded after every song
    if (curIdx > 2) {
      lastYouTubeSearchItems = lastYouTubeSearchItems.slice(curIdx - 2);
    }
    if (lastYouTubeSearchItems.length > 18) {
      lastYouTubeSearchItems = lastYouTubeSearchItems.slice(0, 18);
    }
  }

  async function hydrateRelatedYouTubeQueue(videoId) {
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return;
    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    if (!isHttp) return;

    trimYouTubeQueueAroundActive(videoId);
    const curIdx = lastYouTubeSearchItems.findIndex(it => it.id === videoId);
    const remainingAhead = curIdx >= 0 ? (lastYouTubeSearchItems.length - 1 - curIdx) : lastYouTubeSearchItems.length;
    if (remainingAhead >= 5 || relatedFetchedIds.has(videoId)) return;

    if (relatedFetchedIds.size > 30) relatedFetchedIds.clear();
    relatedFetchedIds.add(videoId);

    try {
      const data = await fetchJsonWithTimeout(
        `/api/youtube/related?v=${encodeURIComponent(videoId)}`,
        { method: 'GET', credentials: 'same-origin' },
        6500
      );
      if (!data || !data.ok || !Array.isArray(data.items) || !data.items.length) return;
      if (deckState.source !== 'youtube' || deckState.activeYtId !== videoId) return;

      if (lastYouTubeSearchItems.length === 0) {
        lastYouTubeSearchItems = [{
          id: videoId,
          title: deckState.title || `Video (${videoId})`,
          watchUrl: deckState.activeYtUrl || `https://www.youtube.com/watch?v=${videoId}`
        }];
      }

      const existingIds = new Set(lastYouTubeSearchItems.map(it => it.id));
      for (const rel of data.items) {
        if (!rel || !rel.id || existingIds.has(rel.id) || brokenYtIds.has(rel.id)) continue;
        existingIds.add(rel.id);
        lastYouTubeSearchItems.push(rel);
      }
      trimYouTubeQueueAroundActive(videoId);
      renderYouTubeSearchResults(lastYouTubeSearchItems, videoId);
    } catch (_) {}
  }

  function renderYouTubeSearchResults(items = [], activeId = '') {
    lastYouTubeSearchItems = Array.isArray(items) ? items.slice() : [];
    trimYouTubeQueueAroundActive(activeId);
    const resultsEl = document.getElementById('yt-search-results');
    if (!resultsEl) return;

    if (!lastYouTubeSearchItems.length) {
      resultsEl.innerHTML = '';
      resultsEl.classList.add('hidden');
      return;
    }

    resultsEl.innerHTML = lastYouTubeSearchItems.map((it, idx) => {
      const isActive = it.id === activeId;
      const shortTitle = it.title.length > 26 ? `${it.title.slice(0, 26)}…` : it.title;
      return `
        <button type="button" data-yt-pick-idx="${idx}" class="btn-yt-result flex-shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-bold transition inline-flex items-center gap-1 ${
          isActive
            ? 'bg-rose-300 text-stone-900 border-stone-800 shadow-sm'
            : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-400 hover:bg-rose-100 dark:hover:bg-rose-950/50'
        }" title="${escapeAttrHtml(it.title)}${it.channel ? ` · ${escapeAttrHtml(it.channel)}` : ''}">
          <span>${isActive ? '▶' : `${idx + 1}.`}</span>
          <span>${escapeAttrHtml(shortTitle)}</span>
        </button>
      `;
    }).join('');
    resultsEl.classList.remove('hidden');

    resultsEl.querySelectorAll('.btn-yt-result').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-yt-pick-idx'));
        const item = lastYouTubeSearchItems[idx];
        if (!item) return;
        playYouTubeUrl(item.watchUrl, item.title, false, true);
        renderYouTubeSearchResults(lastYouTubeSearchItems, item.id);
      });
    });
  }

  async function searchAndPlayYouTube(rawQuery, preferredTitle = '') {
    const query = String(rawQuery || '').trim();
    if (!query) return { ok: false, error: 'Chưa có từ khóa bài hát.' };

    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    if (!isHttp) {
      const searchUrl = openYouTubeSearchCard(query);
      return {
        ok: true,
        openedSearch: true,
        searchUrl,
        actionLabel: `Đã mở tìm YouTube: ${query}`
      };
    }

    openMusicWidget('youtube');
    const titleEl = document.getElementById('yt-current-title');
    if (titleEl) titleEl.textContent = `Đang tìm "${query}"...`;

    try {
      const data = await fetchJsonWithTimeout(
        `/api/youtube/search?q=${encodeURIComponent(query)}`,
        { method: 'GET', credentials: 'same-origin' },
        8000
      );
      if (data && data.ok && Array.isArray(data.items) && data.items.length > 0) {
        const top = data.items[0];
        playYouTubeUrl(top.watchUrl, preferredTitle || top.title, false, true);
        renderYouTubeSearchResults(data.items, top.id);
        return {
          ok: true,
          autoPlayed: true,
          video: top,
          alternativesCount: data.items.length,
          actionLabel: `Đang phát YouTube: ${top.title}`
        };
      }
    } catch (_) {}

    const searchUrl = openYouTubeSearchCard(query);
    return {
      ok: true,
      openedSearch: true,
      searchUrl,
      note: 'Không tự lấy được kết quả nhúng trực tiếp, đã mở thẻ tìm YouTube để chọn bài.',
      actionLabel: `Đã mở tìm YouTube: ${query}`
    };
  }

  async function handleYouTubeInputSubmit(rawValue) {
    const val = String(rawValue || '').trim();
    if (!val) return;
    if (parseYouTubeUrl(val)) {
      playYouTubeUrl(val);
      return;
    }
    if (/^https?:\/\//i.test(val)) {
      window.ScheduleAPI?.showToast('Link YouTube chưa đúng định dạng.');
      return;
    }
    await searchAndPlayYouTube(val);
  }

  function getActiveYouTubeQueue() {
    if (Array.isArray(lastYouTubeSearchItems) && lastYouTubeSearchItems.length > 0) {
      return { list: lastYouTubeSearchItems, fromSearch: true };
    }
    return { list: YT_PRESETS_LIST, fromSearch: false };
  }

  function navigateDeckTrack(delta = 1) {
    const step = delta >= 0 ? 1 : -1;

    if (deckState.source === 'mp3' || (!deckState.source || deckState.source === 'none') && !document.getElementById('music-panel-mp3')?.classList.contains('hidden')) {
      if (!deckState.mp3Tracks.length) {
        window.ScheduleAPI?.showToast('Chưa có danh sách MP3 để chuyển bài.');
        return { ok: false, error: 'Chưa có danh sách MP3.' };
      }
      const nextIdx = (Math.max(0, deckState.mp3Idx) + step + deckState.mp3Tracks.length) % deckState.mp3Tracks.length;
      playMp3AtIndex(nextIdx);
      return { ok: true, title: deckState.title };
    }

    if (deckState.source === 'ambient' || (!deckState.source || deckState.source === 'none') && !document.getElementById('music-panel-ambient')?.classList.contains('hidden')) {
      const idx = AMBIENT_PRESETS_ORDER.indexOf(currentAmbientPreset);
      const nextIdx = ((idx < 0 ? 0 : idx) + step + AMBIENT_PRESETS_ORDER.length) % AMBIENT_PRESETS_ORDER.length;
      const nextPreset = AMBIENT_PRESETS_ORDER[nextIdx];
      startAmbientPreset(nextPreset);
      persistLocalStudioPrefs();
      window.TanasAuth?.queueRemoteSave();
      return { ok: true, title: AMBIENT_PRESET_NAMES[nextPreset] || nextPreset };
    }

    // Default YouTube queue (search results if any, else study presets)
    const { list, fromSearch } = getActiveYouTubeQueue();
    if (!list.length) return { ok: false, error: 'Chưa có danh sách phát.' };
    const filtered = list.filter(it => !brokenYtIds.has(it.id) || it.id === deckState.activeYtId);
    const usable = filtered.length ? filtered : list;
    const curIdx = usable.findIndex(item => item.id === deckState.activeYtId || item.watchUrl === deckState.activeYtUrl);
    const nextIdx = ((curIdx < 0 ? (step > 0 ? -1 : 0) : curIdx) + step + usable.length) % usable.length;
    const target = usable[nextIdx];
    playYouTubeUrl(target.watchUrl, target.title, false, fromSearch);
    if (fromSearch) renderYouTubeSearchResults(usable, target.id);
    return { ok: true, title: target.title };
  }

  function seekDeckTo(targetSec) {
    const clamped = Math.max(0, Number(targetSec) || 0);
    if (isCallDeckSyncActive()) {
      const bounded = deckState.duration > 0 ? Math.min(deckState.duration, clamped) : clamped;
      deckState.currentTime = bounded;
      updateDeckUI();
      window.CallModule.syncFromPersonalDeck('seek', { positionSec: bounded });
      return true;
    }
    if (deckState.source === 'mp3') {
      const audio = document.getElementById('mp3-audio-player');
      if (audio) {
        audio.currentTime = deckState.duration > 0 ? Math.min(deckState.duration, clamped) : clamped;
        deckState.currentTime = audio.currentTime;
        updateDeckUI();
      }
      return true;
    }
    if (deckState.source === 'youtube' && deckState.ytHasIframe) {
      const bounded = deckState.duration > 0 ? Math.min(deckState.duration, clamped) : clamped;
      deckState.currentTime = bounded;
      sendYouTubeCommand('seekTo', [bounded, true]);
      updateDeckUI();
      return true;
    }
    return false;
  }

  function seekDeckBy(deltaSec) {
    if (deckState.source === 'ambient') {
      window.ScheduleAPI?.showToast('Nhạc Chill Offline phát liên tục không giới hạn thời gian.');
      return false;
    }
    if (deckState.source !== 'mp3' && !(deckState.source === 'youtube' && deckState.ytHasIframe)) {
      return false;
    }
    return seekDeckTo((deckState.currentTime || 0) + deltaSec);
  }

  function toggleDeckPlayPause() {
    if (isCallDeckSyncActive()) {
      const roomMusic = window.CallModule?.getState?.()?.activeRoom?.musicState;
      if (roomMusic && (roomMusic.trackId || roomMusic.trackUrl)) {
        const nextAct = roomMusic.isPlaying ? 'pause' : 'play';
        window.CallModule.syncFromPersonalDeck(nextAct, {});
        return nextAct === 'play';
      }
    }
    if (deckState.source === 'mp3') {
      const audio = document.getElementById('mp3-audio-player');
      if (!audio) return false;
      if (audio.paused) {
        const p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        deckState.isPlaying = true;
      } else {
        audio.pause();
        deckState.isPlaying = false;
      }
      renderMp3Playlist();
      updateDeckUI();
      return deckState.isPlaying;
    }

    if (deckState.source === 'youtube') {
      if (!deckState.ytHasIframe) {
        if (deckState.activeYtUrl) {
          playYouTubeUrl(
            deckState.activeYtUrl,
            deckState.title,
            true,
            lastYouTubeSearchItems.length > 0,
            deckState.pendingSeekSec || deckState.currentTime || 0
          );
          return true;
        }
        const first = YT_PRESETS_LIST[0];
        playYouTubeUrl(first.watchUrl, first.title);
        return true;
      }
      if (deckState.isPlaying) {
        sendYouTubeCommand('pauseVideo');
        deckState.isPlaying = false;
      } else {
        sendYouTubeCommand('playVideo');
        deckState.isPlaying = true;
      }
      saveLastTrackSnapshot(true);
      updateDeckUI();
      return deckState.isPlaying;
    }

    if (deckState.source === 'ambient') {
      if (ambientPlaying) {
        stopAmbientAudio();
      } else {
        startAmbientPreset(currentAmbientPreset);
      }
      return ambientPlaying;
    }

    // Nothing active yet: start according to currently visible tab
    if (!document.getElementById('music-panel-mp3')?.classList.contains('hidden')) {
      if (deckState.mp3Tracks.length > 0) {
        return playMp3AtIndex(0);
      }
      window.ScheduleAPI?.showToast('Hãy dán một link MP3 vào ô bên dưới để phát nhé!');
      return false;
    }
    if (!document.getElementById('music-panel-ambient')?.classList.contains('hidden')) {
      startAmbientPreset(currentAmbientPreset);
      return true;
    }
    const first = YT_PRESETS_LIST[0];
    playYouTubeUrl(first.watchUrl, first.title);
    return true;
  }

  // --- Pomodoro Timer ---
  const pomo = {
    minutes: 25,
    remainingSec: 25 * 60,
    running: false,
    intervalId: null,
    taskTitle: 'Phiên tập trung tự do'
  };

  function formatMMSS(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function updatePomoUI() {
    const display = document.getElementById('pomo-time-display');
    const headerLabel = document.getElementById('header-pomo-label');
    const btnToggle = document.getElementById('btn-pomo-toggle');
    const taskLabel = document.getElementById('pomo-active-task');

    const str = formatMMSS(pomo.remainingSec);
    if (display) display.textContent = str;
    if (headerLabel) headerLabel.textContent = str;
    if (btnToggle) {
      btnToggle.innerHTML = pomo.running
        ? `${skIcon('pause', { size: 13 })}<span>Tạm dừng</span>`
        : `${skIcon('play', { size: 13 })}<span>Bắt đầu</span>`;
    }
    if (taskLabel) {
      taskLabel.textContent = pomo.taskTitle;
    }
    if (pomo.running) {
      document.title = `(${str}) Thời Gian Biểu Tanas`;
    } else {
      document.title = 'Thời Gian Biểu Tanas';
    }
  }

  function stopPomodoroInterval() {
    if (pomo.intervalId) {
      clearInterval(pomo.intervalId);
      pomo.intervalId = null;
    }
    pomo.running = false;
  }

  function startPomodoro(minutes = null, taskTitle = null) {
    if (minutes !== null && !isNaN(minutes)) {
      stopPomodoroInterval();
      pomo.minutes = Number(minutes);
      pomo.remainingSec = pomo.minutes * 60;
    }
    if (taskTitle) {
      pomo.taskTitle = taskTitle;
    }

    const widget = document.getElementById('pomodoro-widget');
    if (widget) widget.classList.remove('hidden');

    if (!pomo.running) {
      pomo.running = true;
      pomo.intervalId = setInterval(() => {
        if (pomo.remainingSec > 0) {
          pomo.remainingSec--;
          updatePomoUI();
        } else {
          stopPomodoroInterval();
          updatePomoUI();
          playGentleChime();
          sendScheduleNotification('Hết phiên Pomodoro!', `Đã hoàn thành ${pomo.minutes} phút cho "${pomo.taskTitle}". Nghỉ ngơi chút nhé!`);
          window.ScheduleAPI?.showToast(`Hoàn thành ${pomo.minutes} phút tập trung!`, 5000);
        }
      }, 1000);
    }
    updatePomoUI();
  }

  function pausePomodoro() {
    stopPomodoroInterval();
    updatePomoUI();
  }

  function syncPomoModeButtons(minutes) {
    const mins = Number(minutes) || 25;
    document.querySelectorAll('.btn-pomo-mode').forEach(b => {
      const active = Number(b.getAttribute('data-minutes')) === mins;
      b.classList.toggle('bg-pink-200', active);
      b.classList.toggle('text-stone-900', active);
      b.classList.toggle('border-stone-800', active);
      b.classList.toggle('bg-stone-100', !active);
      b.classList.toggle('dark:bg-stone-800', !active);
      b.classList.toggle('text-stone-700', !active);
      b.classList.toggle('dark:text-stone-300', !active);
      b.classList.toggle('border-stone-400', !active);
    });
  }

  function resetPomodoro(minutes = pomo.minutes) {
    stopPomodoroInterval();
    pomo.minutes = Number(minutes);
    pomo.remainingSec = pomo.minutes * 60;
    syncPomoModeButtons(pomo.minutes);
    updatePomoUI();
  }

  // --- Notifications & Live Schedule Checker ---
  let notificationsEnabled = localStorage.getItem(NOTIF_STORAGE_KEY) === '1';

  function updateNotificationBellUI() {
    const icon = document.getElementById('icon-notif-bell');
    const btn = document.getElementById('btn-toggle-notifications');
    const iconName = notificationsEnabled ? 'bell' : 'bell-off';
    if (icon) {
      icon.setAttribute('data-sketchy', iconName);
      icon.setAttribute('data-accent', notificationsEnabled ? '#fef08a' : '');
      icon.innerHTML = skIcon(iconName, { size: 16, accent: notificationsEnabled ? '#fef08a' : '' });
    }
    if (btn) {
      btn.classList.toggle('bg-yellow-200', notificationsEnabled);
      btn.classList.toggle('bg-stone-100', !notificationsEnabled);
      btn.title = notificationsEnabled ? 'Đang bật thông báo nhắc lịch' : 'Bật thông báo nhắc lịch';
    }
  }

  function sendScheduleNotification(title, body) {
    if (notificationsEnabled && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch (_) {}
    }
  }

  function parseHHMMToMinutes(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return null;
    const [h, m] = hhmm.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  }

  function checkLiveAndReminders() {
    if (!window.ScheduleAPI) return;
    window.ScheduleAPI.refreshUI();

    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const todayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const todayItems = typeof window.ScheduleAPI.getTasksForDate === 'function'
      ? window.ScheduleAPI.getTasksForDate(todayDate)
      : [];

    let notifiedMap = {};
    try {
      const saved = JSON.parse(localStorage.getItem(NOTIFIED_MAP_KEY) || '{}');
      if (saved.date === todayDate) notifiedMap = saved.items || {};
    } catch (_) {}

    let changed = false;
    todayItems.forEach(item => {
      const task = item.task;
      const vTask = item.viewTask || task;
      if (item.completed || !vTask.remindMinutes || Number(vTask.remindMinutes) <= 0) return;

      const startMins = parseHHMMToMinutes(vTask.startTime);
      if (startMins === null) return;
      const triggerAt = startMins - Number(vTask.remindMinutes);

      if (nowMins >= triggerAt && nowMins <= startMins + 1 && !notifiedMap[task.id]) {
        notifiedMap[task.id] = true;
        changed = true;
        playGentleChime();
        const msg = Number(vTask.remindMinutes) === 1
          ? `Đến giờ: ${vTask.title} (${vTask.startTime})`
          : `Sắp tới giờ (${vTask.startTime}): ${vTask.title}`;
        window.ScheduleAPI.showToast(`🔔 ${msg}`, 6000);
        sendScheduleNotification('Nhắc Lịch Thời Gian Biểu', msg);
      }
    });

    if (changed) {
      localStorage.setItem(NOTIFIED_MAP_KEY, JSON.stringify({ date: todayDate, items: notifiedMap }));
    }
  }

  // --- AI Assistant Configuration & Tool Calling ---
  const AI_TOOLS = [
    {
      name: 'get_schedule',
      description: 'Lấy thời gian hiện tại, chế độ xem (Ngày/Tuần/Tháng), và danh sách các công việc kèm ID (`id`), giờ, ghi chú theo cả tuần hoặc theo ngày/bảng cụ thể (có cả lịch sử quá khứ).',
      parameters: {
        type: 'object',
        properties: {
          scope: { type: 'string', enum: ['week', 'day'], description: '"week" để xem cả tuần đang mở (mặc định khi không truyền ngày), hoặc "day" để xem 1 ngày cụ thể.' },
          date: { type: 'string', description: 'Ngày cần xem định dạng YYYY-MM-DD (tùy chọn).' },
          board: { type: 'string', description: 'Tên bảng/thứ cần lọc, ví dụ "Thứ Ba", "hôm nay" (tùy chọn).' },
          query: { type: 'string', description: 'Từ khóa tìm công việc cụ thể (tùy chọn).' }
        }
      }
    },
    {
      name: 'add_note_or_task',
      description: 'CHỈ dùng khi tạo một công việc hoặc ghi chú HOÀN TOÀN MỚI. KHÔNG dùng để sửa, thêm ghi chú vào việc đã có, hay xóa việc (hãy dùng update_task hoặc delete_task).',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Tên công việc hoặc nội dung ghi chú ngắn gọn.' },
          board: { type: 'string', description: 'Tên ngày/bảng, ví dụ: "hôm nay", "hôm qua", "ngày mai", "Thứ Hai", "Thứ Ba", "Chủ Nhật"... Mặc định là hôm nay.' },
          date: { type: 'string', description: 'Ngày cụ thể YYYY-MM-DD nếu người dùng chỉ rõ ngày.' },
          repeatWeekly: { type: 'boolean', description: 'True nếu muốn lặp lại hàng tuần cố định.' },
          startTime: { type: 'string', description: 'Giờ bắt đầu định dạng HH:MM (24h), ví dụ "20:00".' },
          endTime: { type: 'string', description: 'Giờ kết thúc định dạng HH:MM (24h), ví dụ "21:30".' },
          category: { type: 'string', description: 'Một trong: "Học bài", "Công việc", "Thể thao", "Sáng tạo & Chill", "Ăn uống & Nghỉ ngơi", "Mục tiêu quan trọng", "Việc cá nhân".' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'], description: 'Mức độ ưu tiên.' },
          notes: { type: 'string', description: 'Ghi chú chi tiết thêm nếu có.' },
          youtubeUrl: { type: 'string', description: 'Link YouTube đính kèm nếu người dùng cung cấp.' },
          sketchyKey: { type: 'string', description: 'Tên icon vẽ tay Sketchy phù hợp (tùy chọn): dumbbell, soccer, runner, code, flask, book, briefcase, palette, headphones, coffee, food, gamepad, cat, rabbit, sun, pencil. Nếu bỏ trống sẽ tự chọn icon vẽ tay phù hợp.' },
          subtasks: { type: 'array', items: { type: 'string' }, description: 'Danh sách các đầu việc con nhỏ bên trong nếu có.' },
          isHabit: { type: 'boolean', description: 'True nếu là thói quen lặp lại.' }
        },
        required: ['title']
      }
    },
    {
      name: 'update_task',
      description: 'Chỉnh sửa công việc ĐÃ CÓ sẵn trong thời gian biểu: thêm/sửa/xóa ghi chú (notes / appendNotes), sửa tiêu đề, đổi giờ (startTime/endTime), chuyển sang ngày hoặc thứ khác (newBoard/newDate), đổi mức ưu tiên, danh mục, link YouTube hoặc trạng thái xong/chưa xong. LUÔN dùng tool này khi người dùng muốn chỉnh sửa hoặc thêm ghi chú cho việc đã tồn tại.',
      parameters: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'ID chính xác của công việc cần sửa (ưu tiên truyền ID lấy từ ngữ cảnh hoặc get_schedule).' },
          query: { type: 'string', description: 'Tên hoặc từ khóa công việc đang có cần sửa (nếu chưa có taskId).' },
          board: { type: 'string', description: 'Bảng/thứ hiện tại của công việc cần tìm, ví dụ "Thứ Ba", "hôm nay".' },
          date: { type: 'string', description: 'Ngày hiện tại YYYY-MM-DD của công việc cần tìm (nếu biết).' },
          title: { type: 'string', description: 'Tiêu đề mới (chỉ truyền nếu muốn đổi tên).' },
          notes: { type: 'string', description: 'Nội dung ghi chú mới (truyền "" nếu muốn xóa ghi chú).' },
          appendNotes: { type: 'string', description: 'Nội dung muốn nối thêm vào ghi chú hiện có mà không ghi đè ghi chú cũ.' },
          startTime: { type: 'string', description: 'Giờ bắt đầu mới định dạng HH:MM (chỉ truyền nếu muốn đổi giờ).' },
          endTime: { type: 'string', description: 'Giờ kết thúc mới định dạng HH:MM (chỉ truyền nếu muốn đổi giờ).' },
          newBoard: { type: 'string', description: 'Tên thứ/bảng mới nếu muốn chuyển lịch sang ngày khác.' },
          newDate: { type: 'string', description: 'Ngày mới YYYY-MM-DD nếu muốn dời lịch sang ngày khác.' },
          category: { type: 'string', description: 'Danh mục mới.' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'], description: 'Mức ưu tiên mới.' },
          youtubeUrl: { type: 'string', description: 'Link YouTube mới (hoặc "" để bỏ).' },
          sketchyKey: { type: 'string', description: 'Đổi hoặc thêm icon vẽ tay Sketchy cho việc này (ví dụ: dumbbell, soccer, runner, code, image, flask, book, briefcase, palette, headphones, coffee, food, gamepad, cat, rabbit, sun, pencil).' },
          removeSticker: { type: 'boolean', description: 'True để xóa hình sticker/icon khỏi công việc này.' },
          completed: { type: 'boolean', description: 'True để đánh dấu xong, false để bỏ đánh dấu xong.' },
          repeatWeekly: { type: 'boolean', description: 'Bật/tắt lặp lại hàng tuần.' },
          subtasks: { type: 'array', items: { type: 'string' }, description: 'Danh sách đầu việc con mới (nếu muốn thay thế).' }
        }
      }
    },
    {
      name: 'delete_task',
      description: 'Xóa một công việc hoặc ghi chú khỏi thời gian biểu. Dùng khi người dùng yêu cầu xóa, bỏ, hủy việc hoặc xóa việc AI vừa thêm (TUYỆT ĐỐI KHÔNG dùng add_note_or_task để xóa).',
      parameters: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'ID chính xác của công việc cần xóa (ưu tiên truyền ID từ danh sách hoặc việc vừa thao tác).' },
          query: { type: 'string', description: 'Từ khóa/tên công việc cần xóa nếu chưa có taskId.' },
          board: { type: 'string', description: 'Thứ/bảng chứa công việc cần xóa (ví dụ "Thứ Ba", "hôm nay").' },
          date: { type: 'string', description: 'Ngày YYYY-MM-DD chứa công việc cần xóa.' },
          scope: { type: 'string', enum: ['auto', 'single_occurrence', 'from_now', 'all'], description: 'Mặc định "auto" (xóa việc đơn hoặc dừng lịch lặp); "single_occurrence" nếu chỉ bỏ 1 ngày cụ thể của việc lặp; "all" để xóa hẳn.' }
        }
      }
    },
    {
      name: 'complete_task',
      description: 'Đánh dấu hoàn thành (hoặc bỏ đánh dấu hoàn thành) cho một công việc trong thời gian biểu.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Từ khóa hoặc tên công việc cần đánh dấu.' },
          taskId: { type: 'string', description: 'ID công việc (tùy chọn).' },
          board: { type: 'string', description: 'Bảng/thứ (tùy chọn).' },
          date: { type: 'string', description: 'Ngày thực hiện YYYY-MM-DD (tùy chọn, mặc định là ngày đang xem hoặc hôm nay).' },
          completed: { type: 'boolean', description: 'True để đánh dấu xong (mặc định), false để bỏ xong.' }
        },
        required: ['query']
      }
    },
    {
      name: 'manage_stickers',
      description: 'Bật, tắt, tự động thêm/gắn icon vẽ tay Sketchy hoặc xóa sticker/icon hiển thị trên các thẻ công việc. Dùng NGAY tool này khi người dùng nói "thêm icon cho tất cả", "gắn icon cho mọi việc", "tắt sticker đi", "bỏ hết sticker", "bật lại sticker", "thêm icon cho X", hoặc xóa sticker khỏi 1 việc cụ thể.',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['assign_all', 'enable_all', 'disable_all', 'add_to_task', 'remove_from_task'], description: '"assign_all" hoặc "enable_all" để bật hiển thị và tự động gắn icon vẽ tay Sketchy phù hợp cho TẤT CẢ các thẻ công việc còn đang thiếu icon; "disable_all" để tắt/ẩn toàn bộ sticker; "add_to_task" để gắn hoặc đổi icon cho 1 công việc; "remove_from_task" để chỉ xóa sticker của 1 công việc.' },
          sketchyKey: { type: 'string', description: 'Tên icon vẽ tay Sketchy muốn gắn (chỉ dùng khi action="add_to_task", nếu bỏ trống sẽ tự chọn theo tên việc): dumbbell, soccer, runner, code, image, flask, book, briefcase, palette, headphones, coffee, food, gamepad, cat, rabbit, sun, pencil.' },
          taskId: { type: 'string', description: 'ID công việc cần thêm/bỏ sticker (chỉ dùng khi action="add_to_task" hoặc "remove_from_task").' },
          query: { type: 'string', description: 'Tên công việc cần thêm/bỏ sticker (dùng khi action="add_to_task" hoặc "remove_from_task" nếu chưa có taskId).' },
          board: { type: 'string', description: 'Bảng/thứ của công việc (tùy chọn).' },
          date: { type: 'string', description: 'Ngày YYYY-MM-DD (tùy chọn).' }
        },
        required: ['action']
      }
    },
    {
      name: 'control_music',
      description: 'Điều khiển góc nghe nhạc: mở nhạc chill offline, tự tìm & phát YouTube (giao diện hình vẽ Sketchy ẩn UI YouTube), phát link MP3 không quảng cáo, chuyển bài tiếp / bài trước, hoặc tạm dừng / phát tiếp.',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['play_ambient', 'play_youtube', 'play_mp3', 'next', 'prev', 'pause', 'resume'], description: 'Loại thao tác điều khiển nhạc.' },
          preset: { type: 'string', enum: ['lofi', 'rain', 'ocean', 'focus'], description: 'Thể loại nhạc chill offline (khi action là play_ambient).' },
          youtubeUrl: { type: 'string', description: 'Link YouTube thật (chỉ truyền khi user đưa link hoặc kênh mẫu). KHÔNG tự bịa URL.' },
          mp3Url: { type: 'string', description: 'Link file nhạc MP3 / Audio trực tiếp (khi action là play_mp3).' },
          searchQuery: { type: 'string', description: 'Tên bài hát, ca sĩ hoặc từ khóa để tự tìm và phát ngay video YouTube khi user yêu cầu theo tên (ví dụ: "Sơn Tùng M-TP", "nhạc chill").' },
          title: { type: 'string', description: 'Tên hiển thị cho video/bản nhạc.' }
        },
        required: ['action']
      }
    },
    {
      name: 'control_pomodoro',
      description: 'Điều khiển đồng hồ đếm ngược tập trung Pomodoro.',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['start', 'pause', 'reset'], description: 'Hành động.' },
          minutes: { type: 'number', description: 'Số phút (mặc định 25, nghỉ 5 hoặc 15).' },
          taskTitle: { type: 'string', description: 'Tên việc đang tập trung làm.' }
        },
        required: ['action']
      }
    }
  ];

  let aiConfig = {
    provider: 'gemini',
    model: 'gemini-3.8-flash',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    apiKey: ''
  };

  let chatMessages = [];
  let pendingAIImages = [];
  let currentInteractionId = null;
  let aiActiveController = null;
  let aiThinkingStatus = '';
  let lastAIAffectedTask = null;

  function loadAIConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(AI_STORAGE_KEY) || '{}');
      aiConfig = { ...aiConfig, ...saved };
    } catch (_) {}

    const providerEl = document.getElementById('ai-provider');
    const endpointEl = document.getElementById('ai-endpoint');
    const modelSelEl = document.getElementById('ai-model-select');
    const modelCustomEl = document.getElementById('ai-model-custom');
    const keyEl = document.getElementById('ai-api-key');

    if (providerEl) providerEl.value = aiConfig.provider || 'gemini';
    if (endpointEl) endpointEl.value = aiConfig.endpoint || 'https://api.openai.com/v1/chat/completions';
    if (keyEl) keyEl.value = aiConfig.apiKey || '';

    syncAIProviderUI();

    if (aiConfig.provider === 'openai') {
      if (modelCustomEl) modelCustomEl.value = aiConfig.model || 'gpt-4o-mini';
    } else if (modelSelEl) {
      const exists = Array.from(modelSelEl.options).some(o => o.value === aiConfig.model);
      modelSelEl.value = exists ? aiConfig.model : 'gemini-3.8-flash';
    }
    updateAIBadge();
  }

  function syncAIProviderUI() {
    const provider = document.getElementById('ai-provider')?.value || 'gemini';
    const endpointGroup = document.getElementById('ai-endpoint-group');
    const modelSel = document.getElementById('ai-model-select');
    const modelCustom = document.getElementById('ai-model-custom');
    if (provider === 'openai') {
      if (endpointGroup) endpointGroup.classList.remove('hidden');
      if (modelSel) modelSel.classList.add('hidden');
      if (modelCustom) modelCustom.classList.remove('hidden');
    } else {
      if (endpointGroup) endpointGroup.classList.add('hidden');
      if (modelSel) modelSel.classList.remove('hidden');
      if (modelCustom) modelCustom.classList.add('hidden');
    }
  }

  function updateAIBadge() {
    const badge = document.getElementById('ai-model-badge');
    if (!badge) return;
    if (aiConfig.apiKey) {
      badge.textContent = aiConfig.model || 'Đã kết nối';
      badge.className = 'text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-200 text-emerald-900 border border-emerald-500';
    } else {
      badge.textContent = 'Chưa gắn Key';
      badge.className = 'text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-amber-200 text-amber-900 border border-amber-500';
    }
  }

  function formatTaskForAIContext(it) {
    const stickersHidden = Boolean(window.ScheduleAPI?.getStickersHidden?.());
    return {
      id: it.task.id,
      date: it.dateStr,
      board: it.board ? it.board.title : it.viewTask.boardId,
      title: it.viewTask.title,
      startTime: it.viewTask.startTime,
      endTime: it.viewTask.endTime,
      completed: Boolean(it.completed),
      repeatWeekly: !it.task.date,
      hasSticker: Boolean(!stickersHidden && (it.viewTask.iconUrl || it.viewTask.sketchyKey)),
      notes: it.viewTask.notes || ''
    };
  }

  function recordLastAIAffectedTask(task, boardTitle = '', dateStr = '') {
    if (!task || !task.id) return;
    lastAIAffectedTask = {
      id: task.id,
      title: task.title || '',
      boardTitle: boardTitle || '',
      date: dateStr || task.date || '',
      startTime: task.startTime || '',
      endTime: task.endTime || ''
    };
  }

  function buildSystemInstruction() {
    const timeInfo = window.ScheduleAPI?.getCurrentTimeInfo() || { date: '', weekday: '', time: '' };
    const viewCtx = window.ScheduleAPI?.getViewContext?.() || { viewMode: 'week', cursorDate: timeInfo.date };
    const stateSnap = window.ScheduleAPI?.getState() || { boards: [], tasks: [] };
    const boardSummary = stateSnap.boards.map(b => b.title).join(', ');
    const weekItems = window.ScheduleAPI?.getTasksForWeek
      ? window.ScheduleAPI.getTasksForWeek(viewCtx.cursorDate || timeInfo.date)
      : [];
    const stickersHidden = Boolean(window.ScheduleAPI?.getStickersHidden?.());
    const taskLines = weekItems.slice(0, 55).map(it => {
      const t = formatTaskForAIContext(it);
      const tags = [
        t.repeatWeekly ? 'lặp hàng tuần' : '1 ngày',
        t.completed ? 'đã xong' : 'chưa xong',
        t.hasSticker ? 'có sticker' : '',
        t.notes ? `notes="${String(t.notes).slice(0, 80)}"` : ''
      ].filter(Boolean).join(', ');
      return `- id="${t.id}" | ${t.board} (${t.date}) | ${t.startTime}-${t.endTime} | "${t.title}" [${tags}]`;
    });

    const recentStillExists = lastAIAffectedTask
      && Array.isArray(stateSnap.tasks)
      && stateSnap.tasks.some(t => t.id === lastAIAffectedTask.id);

    return [
      'Bạn là Trợ Lý AI thân thiện, thông minh tích hợp trong ứng dụng Thời Gian Biểu Tanas.',
      `Thời điểm hiện tại: ${timeInfo.weekday}, ngày ${timeInfo.date}, lúc ${timeInfo.time}.`,
      `Người dùng đang xem chế độ: ${viewCtx.viewMode} (mốc ngày: ${viewCtx.cursorDate}).`,
      `Các bảng hiện có: ${boardSummary}.`,
      `Hiển thị sticker/icon trên thẻ công việc: ${stickersHidden ? 'ĐANG TẮT (không hiện sticker)' : 'ĐANG BẬT'}.`,
      taskLines.length
        ? `Danh sách việc tuần đang mở:\n${taskLines.join('\n')}`
        : 'Tuần đang mở hiện chưa có công việc nào.',
      recentStillExists
        ? `Công việc AI vừa thêm/sửa gần nhất: id="${lastAIAffectedTask.id}" ("${lastAIAffectedTask.title}" · ${lastAIAffectedTask.boardTitle} ${lastAIAffectedTask.date} ${lastAIAffectedTask.startTime}-${lastAIAffectedTask.endTime}). Nếu người dùng bảo sửa/xóa "cái vừa thêm" hoặc "cái đó", dùng đúng id này.`
        : '',
      'Quy tắc dùng công cụ bắt buộc:',
      '- TẠO VIỆC MỚI hoàn toàn: gọi `add_note_or_task` (icon sẽ dùng nét vẽ tay Sketchy tự động khớp nội dung, không dùng emoji/ảnh mặc định).',
      '- KHI NGƯỜI DÙNG GỬI ẢNH (thời khóa biểu, bài tập, ảnh chụp màn hình): hãy đọc kỹ nội dung trong ảnh và thực hiện yêu cầu (lên lịch, sửa lịch, giải đáp...).',
      '- THÊM/SỬA/XÓA GHI CHÚ, ĐỔI TÊN, ĐỔI GIỜ, CHUYỂN NGÀY/THỨ cho một việc ĐÃ CÓ SẴN trong danh sách trên: BẮT BUỘC gọi `update_task` (truyền đúng `taskId` từ danh sách nếu thấy, hoặc `query` + `board`/`date`). TUYỆT ĐỐI KHÔNG gọi `add_note_or_task` để tạo thêm thẻ trùng lặp.',
      '- XÓA / HỦY / BỎ một công việc hoặc ghi chú (bao gồm "xóa cái bạn vừa thêm"): BẮT BUỘC gọi `delete_task` (truyền `taskId` hoặc `query` + `board`/`date`). Nếu người dùng chỉ muốn TẠM HỦY / NGHỈ RIÊNG TRONG TUẦN NÀY (tuần sau vẫn giữ), truyền `scope: "single_occurrence"`. TUYỆT ĐỐI KHÔNG gọi `add_note_or_task` để xóa.',
      '- BẬT / THÊM / TẮT / BỎ STICKER hoặc ICON MINH HỌA trên thẻ công việc ("thêm icon cho tất cả", "gắn icon cho các việc còn lại", "tắt sticker đi", "bỏ hết sticker", "bật lại sticker", "thêm icon cho X", "bỏ hình ở Tập Calis"): BẮT BUỘC gọi `manage_stickers` (`action: "assign_all"` hoặc `"enable_all"` để bật & tự động gắn icon vẽ tay cho tất cả các việc còn thiếu; `"disable_all"` để tắt tất cả; `"add_to_task"` hoặc `"remove_from_task"` cho 1 việc). TUYỆT ĐỐI KHÔNG nói đã thêm/tắt sticker nếu chưa gọi tool thành công!',
      '- ĐÁNH DẤU XONG / BỎ XONG: gọi `complete_task` hoặc `update_task`.',
      '- MỞ NHẠC / ĐỔI BÀI / MP3 / YOUTUBE: gọi `control_music` (`play_ambient`, `play_mp3`, `play_youtube` với `searchQuery`, hoặc `next` / `prev` / `pause` / `resume`).',
      '- BẬT ĐỒNG HỒ TẬP TRUNG / POMODORO: gọi `control_pomodoro`.',
      '- Trả lời ngắn gọn, trung thực bằng tiếng Việt theo đúng kết quả công cụ trả về (không nói đã xóa/sửa nếu tool chưa chạy thành công).'
    ].filter(Boolean).join('\n');
  }

  async function executeAITool(name, args = {}) {
    switch (name) {
      case 'get_schedule': {
        const info = window.ScheduleAPI.getCurrentTimeInfo();
        const viewCtx = window.ScheduleAPI.getViewContext ? window.ScheduleAPI.getViewContext() : { viewMode: 'week', cursorDate: info.date };
        const { boards } = window.ScheduleAPI.getState();
        const useDayScope = args.scope === 'day' || Boolean(args.date) || Boolean(args.board);

        let rawItems = [];
        let targetDate = args.date || viewCtx.cursorDate || info.date;

        if (!useDayScope && window.ScheduleAPI.getTasksForWeek) {
          rawItems = window.ScheduleAPI.getTasksForWeek(targetDate);
        } else if (args.board && !args.date && window.ScheduleAPI.findTasks) {
          rawItems = window.ScheduleAPI.findTasks({ board: args.board, query: args.query || '' });
          if (rawItems.length > 0 && rawItems[0].dateStr) targetDate = rawItems[0].dateStr;
        } else {
          rawItems = window.ScheduleAPI.getTasksForDate
            ? window.ScheduleAPI.getTasksForDate(targetDate)
            : [];
        }

        if (args.query && window.ScheduleAPI.findTasks && !args.board) {
          const filtered = window.ScheduleAPI.findTasks({
            query: args.query,
            date: args.date || (useDayScope ? targetDate : null),
            board: args.board || null
          });
          if (filtered.length > 0 || args.query.trim()) rawItems = filtered;
        }

        return {
          ok: true,
          now: info,
          viewContext: viewCtx,
          scope: useDayScope ? 'day' : 'week',
          targetDate,
          boards: boards.map(b => ({ id: b.id, title: b.title })),
          tasks: rawItems.map(formatTaskForAIContext)
        };
      }
      case 'add_note_or_task': {
        const created = window.ScheduleAPI.createTask(args);
        recordLastAIAffectedTask(created.task, created.boardTitle, created.date);
        const dateNote = created.task.date ? ` (${created.task.date})` : ' (lặp hàng tuần)';
        return {
          ok: true,
          taskId: created.task.id,
          actionLabel: `Đã ghi vào ${created.boardTitle}${dateNote}: "${created.task.title}" (${created.task.startTime} - ${created.task.endTime}) [id:${created.task.id}]`,
          task: created.task
        };
      }
      case 'update_task': {
        if (!window.ScheduleAPI.updateTask) {
          return { ok: false, error: 'Chức năng sửa công việc chưa sẵn sàng.' };
        }
        const res = window.ScheduleAPI.updateTask(args);
        if (!res || !res.ok) {
          return { ok: false, error: res?.error || 'Không tìm thấy công việc để cập nhật.' };
        }
        recordLastAIAffectedTask(res.task, res.boardTitle, res.date);
        const dateNote = res.task.date ? ` (${res.task.date})` : ' (lặp hàng tuần)';
        return {
          ok: true,
          taskId: res.task.id,
          updatedFields: res.updatedFields,
          actionLabel: `Đã sửa ở ${res.boardTitle}${dateNote}: "${res.task.title}" (${res.task.startTime} - ${res.task.endTime}) [id:${res.task.id}]`,
          task: {
            id: res.task.id,
            title: res.task.title,
            boardTitle: res.boardTitle,
            date: res.date,
            startTime: res.task.startTime,
            endTime: res.task.endTime,
            notes: res.task.notes || ''
          }
        };
      }
      case 'delete_task': {
        if (!window.ScheduleAPI.deleteTask) {
          return { ok: false, error: 'Chức năng xóa công việc chưa sẵn sàng.' };
        }
        const effectiveArgs = { ...args };
        if (!effectiveArgs.taskId && !effectiveArgs.query && lastAIAffectedTask?.id) {
          effectiveArgs.taskId = lastAIAffectedTask.id;
        }
        const res = window.ScheduleAPI.deleteTask(effectiveArgs);
        if (!res || !res.ok) {
          return { ok: false, error: res?.error || 'Không tìm thấy công việc để xóa.' };
        }
        if (lastAIAffectedTask && lastAIAffectedTask.id === res.deletedTask?.id) {
          lastAIAffectedTask = null;
        }
        const modeTxt = res.mode === 'skipped_single'
          ? `Đã tạm hủy trong tuần (${res.date})`
          : (res.mode === 'ended_recurring' ? `Đã ngừng lặp từ ${res.date}` : `Đã xóa khỏi ${res.boardTitle || 'sổ'}`);
        return {
          ok: true,
          mode: res.mode,
          deletedTask: res.deletedTask,
          actionLabel: `${modeTxt}: "${res.deletedTask.title}" (${res.deletedTask.startTime} - ${res.deletedTask.endTime})`
        };
      }
      case 'complete_task': {
        const updated = window.ScheduleAPI.completeTask(args);
        if (!updated) {
          return { ok: false, error: `Không tìm thấy việc khớp với "${args.query || args.taskId || ''}"` };
        }
        const wantCompleted = typeof args.completed === 'boolean' ? args.completed : true;
        return {
          ok: true,
          actionLabel: wantCompleted
            ? `Đã đánh dấu hoàn thành: "${updated.title}"`
            : `Đã bỏ đánh dấu hoàn thành: "${updated.title}"`,
          taskTitle: updated.title
        };
      }
      case 'manage_stickers': {
        if (!window.ScheduleAPI?.manageStickers) {
          return { ok: false, error: 'Chức năng quản lý sticker chưa sẵn sàng.' };
        }
        const res = window.ScheduleAPI.manageStickers(args);
        if (!res || !res.ok) {
          return { ok: false, error: res?.error || 'Không thực hiện được thao tác sticker.' };
        }
        window.TanasAuth?.queueRemoteSave?.();
        const label = res.action === 'disable_all'
          ? 'Đã tắt toàn bộ sticker trên các thẻ công việc'
          : ((res.action === 'enable_all' || res.action === 'assign_all')
            ? (res.assignedCount > 0
              ? `Đã bật và tự gắn icon vẽ tay Sketchy cho ${res.assignedCount} việc còn thiếu`
              : 'Đã bật lại sticker trên các thẻ công việc')
            : (res.action === 'add_to_task'
              ? `Đã gắn icon Sketchy (${res.sketchyKey}) cho "${res.title}"`
              : `Đã bỏ sticker khỏi "${res.title}"`));
        return { ...res, actionLabel: label };
      }
      case 'control_music': {
        if (args.action === 'pause') {
          if (ambientPlaying) stopAmbientAudio();
          pauseMp3Audio();
          pauseYouTubeIframe();
          return { ok: true, actionLabel: 'Đã tạm dừng nhạc' };
        }
        if (args.action === 'resume') {
          const playing = toggleDeckPlayPause();
          return { ok: true, playing, actionLabel: playing ? `Đang phát: ${deckState.title}` : 'Đã mở bảng nhạc' };
        }
        if (args.action === 'next' || args.action === 'prev') {
          const resNav = navigateDeckTrack(args.action === 'next' ? 1 : -1);
          return {
            ok: resNav.ok,
            title: resNav.title || '',
            actionLabel: resNav.ok ? `${args.action === 'next' ? 'Bài tiếp' : 'Bài trước'}: ${resNav.title}` : (resNav.error || 'Không chuyển được bài')
          };
        }
        if (args.action === 'play_mp3') {
          const ok = playMp3Url(args.mp3Url || args.youtubeUrl || '', args.title || '');
          return {
            ok,
            actionLabel: ok ? `Đang phát MP3: ${deckState.title}` : 'Link MP3 không hợp lệ'
          };
        }
        if (args.action === 'play_youtube') {
          const searchQ = (args.searchQuery || '').trim();
          const rawUrl = (args.youtubeUrl || '').trim();
          if (rawUrl && parseYouTubeUrl(rawUrl)) {
            const ok = playYouTubeUrl(rawUrl, args.title || 'YouTube Study');
            return {
              ok,
              actionLabel: ok ? `Đã mở YouTube: ${args.title || rawUrl}` : 'Link YouTube không hợp lệ'
            };
          }
          let extractedQuery = searchQ;
          if (!extractedQuery && rawUrl) {
            if (/^https?:\/\//i.test(rawUrl)) {
              try {
                const u = new URL(rawUrl);
                extractedQuery = (u.searchParams.get('search_query') || '').trim();
              } catch (_) {}
            } else {
              extractedQuery = rawUrl;
            }
          }
          const queryText = extractedQuery || (args.title || '').trim();
          if (queryText) {
            return await searchAndPlayYouTube(queryText, args.title || '');
          }
          const fallbackUrl = 'https://www.youtube.com/watch?v=jfKfPfyJRdk';
          const ok = playYouTubeUrl(fallbackUrl, args.title || 'Lofi Study Girl');
          return {
            ok,
            actionLabel: ok ? `Đã mở YouTube: ${args.title || 'Lofi Study Girl'}` : 'Link YouTube không hợp lệ'
          };
        }
        const preset = args.preset || 'lofi';
        openMusicWidget('ambient');
        startAmbientPreset(preset);
        const names = { lofi: 'Lofi Piano', rain: 'Tiếng Mưa Rơi', ocean: 'Sóng Biển', focus: 'Quán Cà Phê' };
        return {
          ok: true,
          actionLabel: `Đang phát nhạc chill: ${names[preset] || preset}`
        };
      }
      case 'control_pomodoro': {
        if (args.action === 'pause') {
          pausePomodoro();
          return { ok: true, actionLabel: 'Đã tạm dừng Pomodoro' };
        }
        if (args.action === 'reset') {
          resetPomodoro(args.minutes || 25);
          return { ok: true, actionLabel: 'Đã đặt lại đồng hồ Pomodoro' };
        }
        const mins = Number(args.minutes) || 25;
        startPomodoro(mins, args.taskTitle || 'Tập trung cùng Trợ Lý AI');
        return { ok: true, actionLabel: `Đang đếm Pomodoro ${mins} phút` };
      }
      default:
        return { ok: false, error: `Tool không hỗ trợ: ${name}` };
    }
  }

  function formatSafeChatText(text) {
    if (!text) return '';
    const escaped = String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return escaped
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-stone-200 dark:bg-stone-700 font-mono text-[10px]">$1</code>')
      .replace(/\n/g, '<br>');
  }

  function renderChatMessages() {
    const container = document.getElementById('ai-chat-messages');
    if (!container) return;

    if (chatMessages.length === 0) {
      container.innerHTML = `
        <div class="p-3 rounded-2xl border-2 border-stone-800 dark:border-stone-600 bg-white dark:bg-stone-900 shadow-sm space-y-1.5">
          <div class="font-black text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1.5">
            ${skIcon('bot', { size: 16, accent: '#c7d2fe' })}
            <span>Xin chào! Mình là Trợ Lý AI Sổ Tay</span>
          </div>
          <p class="text-stone-600 dark:text-stone-300 leading-relaxed">
            Bạn có thể trò chuyện với mình, hoặc nhờ mình làm nhanh:
          </p>
          <ul class="list-disc pl-4 space-y-0.5 text-stone-600 dark:text-stone-300">
            <li><em>"Ghi giúp mình 20:00 học tiếng Anh hôm nay"</em></li>
            <li><em>"Sửa ghi chú hoặc xóa việc Tập gym Thứ Ba"</em></li>
            <li><em>"Mở nhạc Lofi chill"</em> hoặc <em>"Bật tiếng mưa rơi"</em></li>
            <li><em>"Mở video YouTube https://..."</em></li>
            <li><em>"Bắt đầu đồng hồ Pomodoro 25 phút"</em></li>
          </ul>
          ${!aiConfig.apiKey ? `
            <div class="pt-1">
              <button type="button" onclick="document.getElementById('ai-settings-panel').classList.remove('hidden')" class="px-2.5 py-1 rounded-xl bg-amber-200 text-stone-900 border border-stone-800 font-black text-[11px] hover:bg-amber-300 transition inline-flex items-center gap-1.5">
                ${skIcon('settings', { size: 13 })}
                <span>Bấm vào đây để gắn API Key (Gemini / OpenAI)</span>
              </button>
            </div>
          ` : ''}
        </div>
      `;
      return;
    }

    container.innerHTML = chatMessages.map(msg => {
      if (msg.role === 'user') {
        const imgsHtml = (Array.isArray(msg.images) && msg.images.length > 0)
          ? `<div class="mb-1.5 flex flex-wrap gap-1">${msg.images.map(img => `<img src="${img.dataUrl}" alt="${formatSafeChatText(img.name || 'Ảnh đính kèm')}" class="max-h-36 max-w-full rounded-xl border border-stone-800 object-contain bg-black/20">`).join('')}</div>`
          : '';
        return `
          <div class="flex justify-end">
            <div class="max-w-[85%] px-3 py-2 rounded-2xl rounded-tr-sm bg-indigo-500 text-white font-semibold shadow-sm border border-stone-800">
              ${imgsHtml}
              ${msg.text ? `<div>${formatSafeChatText(msg.text)}</div>` : ''}
            </div>
          </div>
        `;
      }
      const actionsHtml = (msg.actions && msg.actions.length > 0)
        ? `<div class="mt-2 flex flex-wrap gap-1">${msg.actions.map(a => `<span class="inline-block px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 border border-emerald-400 text-[10px] font-bold">${formatSafeChatText(a)}</span>`).join('')}</div>`
        : '';

      return `
        <div class="flex justify-start">
          <div class="max-w-[90%] px-3 py-2 rounded-2xl rounded-tl-sm bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-100 border-2 border-stone-800 dark:border-stone-600 shadow-sm">
            <div class="leading-relaxed">${formatSafeChatText(msg.text)}</div>
            ${actionsHtml}
          </div>
        </div>
      `;
    }).join('') + (aiActiveController ? `
      <div class="flex justify-start">
        <div class="max-w-[90%] px-3 py-2 rounded-2xl rounded-tl-sm bg-amber-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-2 border-dashed border-stone-500 dark:border-stone-400 shadow-sm inline-flex items-center gap-2">
          <span class="animate-spin inline-block w-3 h-3 rounded-full border-2 border-indigo-500 border-t-transparent flex-shrink-0"></span>
          <span class="font-bold">${formatSafeChatText(aiThinkingStatus || 'Đang suy nghĩ...')}</span>
        </div>
      </div>
    ` : '');

    container.scrollTop = container.scrollHeight;
  }

  function setAIThinkingStatus(statusText) {
    aiThinkingStatus = statusText || 'Đang suy nghĩ...';
    if (aiActiveController) renderChatMessages();
  }

  async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 25000, externalSignal = null) {
    const controller = new AbortController();
    let abortReason = null;

    const onExternalAbort = () => {
      abortReason = externalSignal?.reason || 'USER_ABORT';
      controller.abort(abortReason);
    };
    if (externalSignal) {
      if (externalSignal.aborted) {
        const err = new Error('Đã dừng yêu cầu AI theo thao tác của bạn.');
        err.isUserAbort = true;
        throw err;
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timer = setTimeout(() => {
      abortReason = 'TIMEOUT';
      controller.abort('TIMEOUT');
    }, timeoutMs);

    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        const httpErr = new Error(`HTTP ${res.status}: ${errText.slice(0, 220)}`);
        httpErr.status = res.status;
        throw httpErr;
      }
      return await res.json();
    } catch (err) {
      if (err && err.isUserAbort) throw err;
      if (controller.signal.aborted || err?.name === 'AbortError') {
        if (abortReason === 'USER_ABORT' || externalSignal?.aborted) {
          const stopErr = new Error('Đã dừng yêu cầu AI theo thao tác của bạn.');
          stopErr.isUserAbort = true;
          throw stopErr;
        }
        const timeoutErr = new Error(`Kết nối AI quá thời gian (${Math.round(timeoutMs / 1000)} giây). Vui lòng thử lại hoặc kiểm tra Model/mạng.`);
        timeoutErr.isTimeout = true;
        throw timeoutErr;
      }
      throw err;
    } finally {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }

  async function safeExecuteAITool(name, args = {}) {
    try {
      return await executeAITool(name, args || {});
    } catch (err) {
      return { ok: false, error: `Lỗi chạy công cụ ${name}: ${err?.message || 'Không xác định'}` };
    }
  }

  function compressImageFileForAI(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        const img = new Image();
        img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
        img.onload = () => {
          const maxDim = 1280;
          let w = img.naturalWidth || img.width || 1;
          let h = img.naturalHeight || img.height || 1;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            const commaIdx = rawDataUrl.indexOf(',');
            const mimeMatch = rawDataUrl.match(/^data:([^;]+);base64,/);
            resolve({
              name: file.name || 'image.png',
              mimeType: mimeMatch ? mimeMatch[1] : (file.type || 'image/png'),
              base64: commaIdx >= 0 ? rawDataUrl.slice(commaIdx + 1) : '',
              dataUrl: rawDataUrl
            });
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const outMime = (file.type === 'image/png' && w * h <= 650000) ? 'image/png' : 'image/jpeg';
          const outUrl = canvas.toDataURL(outMime, 0.86);
          const commaIdx = outUrl.indexOf(',');
          resolve({
            name: file.name || 'image',
            mimeType: outMime,
            base64: commaIdx >= 0 ? outUrl.slice(commaIdx + 1) : '',
            dataUrl: outUrl
          });
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderAIImagePreviewBar() {
    const bar = document.getElementById('ai-image-preview-bar');
    if (!bar) return;
    if (!pendingAIImages.length) {
      bar.innerHTML = '';
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    bar.innerHTML = pendingAIImages.map((img, idx) => `
      <div class="relative w-12 h-12 rounded-xl border-2 border-stone-800 dark:border-stone-400 overflow-hidden bg-stone-100 dark:bg-stone-800 flex-shrink-0">
        <img src="${img.dataUrl}" alt="preview" class="w-full h-full object-cover">
        <button type="button" data-remove-ai-img="${idx}" class="absolute top-0 right-0 w-4 h-4 bg-rose-500 text-white text-[10px] font-black leading-none flex items-center justify-center rounded-bl-lg" title="Bỏ ảnh">✕</button>
      </div>
    `).join('');
  }

  async function addPendingAIImageFiles(fileList) {
    const files = Array.from(fileList || []).filter(f => f && String(f.type || '').startsWith('image/'));
    if (!files.length) return;
    for (const f of files) {
      if (pendingAIImages.length >= 4) {
        window.ScheduleAPI?.showToast?.('Chỉ đính kèm tối đa 4 ảnh mỗi lượt.');
        break;
      }
      try {
        const compressed = await compressImageFileForAI(f);
        if (compressed && compressed.base64) {
          pendingAIImages.push(compressed);
        }
      } catch (_) {}
    }
    renderAIImagePreviewBar();
  }

  async function callGeminiInteractions(userText, actionLabels, signal, userImages = []) {
    const model = aiConfig.model || 'gemini-3.8-flash';
    const tools = AI_TOOLS.map(t => ({
      type: 'function',
      name: t.name,
      description: t.description,
      parameters: t.parameters
    }));

    const callEndpoint = (payload) => fetchJsonWithTimeout(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': aiConfig.apiKey,
          'Api-Revision': '2026-05-20'
        },
        body: JSON.stringify(payload)
      },
      25000,
      signal
    );

    const sysInstruction = buildSystemInstruction();
    const interactionInput = Array.isArray(userImages) && userImages.length > 0
      ? [
          ...(userText ? [{ type: 'text', text: userText }] : []),
          ...userImages.map(img => ({ type: 'image', data: img.base64, mime_type: img.mimeType }))
        ]
      : userText;
    let payload = {
      model,
      system_instruction: sysInstruction,
      input: interactionInput,
      tools,
      store: true
    };
    if (currentInteractionId) {
      payload.previous_interaction_id = currentInteractionId;
    }

    let data = await callEndpoint(payload);
    if (data.id) currentInteractionId = data.id;

    let safetyTurns = 0;
    while (safetyTurns < 5) {
      safetyTurns++;
      const steps = Array.isArray(data.steps) ? data.steps : (Array.isArray(data.outputs) ? data.outputs : []);
      const fnCalls = steps.filter(s => s.type === 'function_call');
      if (fnCalls.length === 0) {
        const textParts = [];
        steps.filter(s => s.type === 'model_output').forEach(s => {
          if (Array.isArray(s.content)) {
            s.content.forEach(c => {
              if (c.type === 'text' && c.text) textParts.push(c.text);
            });
          } else if (typeof s.text === 'string') {
            textParts.push(s.text);
          }
        });
        return textParts.join('\n').trim() || (actionLabels.length ? 'Mình đã thực hiện xong rồi nhé!' : 'Đã nhận!');
      }

      setAIThinkingStatus('Đang thực hiện thao tác...');
      const fnResults = [];
      for (const fc of fnCalls) {
        const out = await safeExecuteAITool(fc.name, fc.arguments || {});
        if (out.actionLabel) actionLabels.push(out.actionLabel);
        fnResults.push({
          type: 'function_result',
          name: fc.name,
          call_id: fc.id,
          result: out
        });
      }

      data = await callEndpoint({
        model,
        system_instruction: sysInstruction,
        previous_interaction_id: data.id || currentInteractionId,
        input: fnResults,
        tools,
        store: true
      });
      if (data.id) currentInteractionId = data.id;
    }
    return 'Đã xử lý xong các thao tác bạn yêu cầu!';
  }

  function buildGeminiUserParts(text, images = []) {
    const parts = [];
    if (text) parts.push({ text });
    if (Array.isArray(images)) {
      images.forEach(img => {
        if (img && img.base64 && img.mimeType) {
          parts.push({ inlineData: { mimeType: img.mimeType, data: img.base64 } });
        }
      });
    }
    return parts.length ? parts : [{ text: '' }];
  }

  async function callGeminiClassic(userText, actionLabels, signal, userImages = []) {
    const model = aiConfig.model || 'gemini-3.8-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(aiConfig.apiKey)}`;

    const contents = [];
    for (const m of chatMessages.slice(-8, -1)) {
      const role = m.role === 'user' ? 'user' : 'model';
      const actionNote = role === 'model' && Array.isArray(m.actions) && m.actions.length
        ? `\n[Đã thực hiện: ${m.actions.join(' ; ')}]`
        : '';
      const txt = `${String(m.text || '').trim()}${actionNote}`.trim();
      const imgs = role === 'user' && Array.isArray(m.images) ? m.images : [];
      if (!txt && !imgs.length) continue;
      if (contents.length === 0 && role !== 'user') continue;
      const msgParts = role === 'user' ? buildGeminiUserParts(txt, imgs) : [{ text: txt }];
      const prev = contents[contents.length - 1];
      if (prev && prev.role === role) {
        prev.parts.push(...msgParts);
      } else {
        contents.push({ role, parts: msgParts });
      }
    }
    if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
      contents.pop();
    }
    contents.push({ role: 'user', parts: buildGeminiUserParts(userText, userImages) });

    const tools = [{
      functionDeclarations: AI_TOOLS.map(t => ({
        name: t.name,
        description: t.description,
        parameters: t.parameters
      }))
    }];

    for (let turn = 0; turn < 5; turn++) {
      const data = await fetchJsonWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: buildSystemInstruction() }] },
            contents,
            tools
          })
        },
        25000,
        signal
      );
      const parts = data.candidates?.[0]?.content?.parts || [];
      const fnParts = parts.filter(p => p.functionCall);

      if (fnParts.length === 0) {
        const visibleText = parts.filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
        const fallbackText = visibleText || parts.map(p => p.text || '').join('').trim();
        return fallbackText || (actionLabels.length ? 'Mình đã thực hiện xong rồi nhé!' : 'Mình đã xử lý xong nhé!');
      }

      setAIThinkingStatus('Đang thực hiện thao tác...');
      contents.push({ role: 'model', parts });
      const responseParts = [];
      for (const fp of fnParts) {
        const fc = fp.functionCall;
        const out = await safeExecuteAITool(fc.name, fc.args || {});
        if (out.actionLabel) actionLabels.push(out.actionLabel);
        responseParts.push({
          functionResponse: {
            name: fc.name,
            response: out
          }
        });
      }
      contents.push({ role: 'user', parts: responseParts });
      setAIThinkingStatus('Đang hoàn tất câu trả lời...');
    }
    return 'Đã thực hiện xong!';
  }

  function buildOpenAIMessageContent(text, images = []) {
    if (!Array.isArray(images) || images.length === 0) return text;
    const parts = [];
    if (text) parts.push({ type: 'text', text });
    images.forEach(img => {
      if (img && img.dataUrl) {
        parts.push({ type: 'image_url', image_url: { url: img.dataUrl } });
      }
    });
    return parts;
  }

  async function callOpenAICompatible(userText, actionLabels, signal, userImages = []) {
    const endpoint = aiConfig.endpoint || 'https://api.openai.com/v1/chat/completions';
    const model = aiConfig.model || 'gpt-4o-mini';

    const messages = [
      { role: 'system', content: buildSystemInstruction() },
      ...chatMessages.slice(-10, -1).map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.role === 'user'
          ? buildOpenAIMessageContent(m.text, m.images)
          : (Array.isArray(m.actions) && m.actions.length
            ? `${m.text}\n[Đã thực hiện: ${m.actions.join(' ; ')}]`
            : m.text)
      })),
      { role: 'user', content: buildOpenAIMessageContent(userText, userImages) }
    ];

    const tools = AI_TOOLS.map(t => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters
      }
    }));

    for (let turn = 0; turn < 5; turn++) {
      const data = await fetchJsonWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${aiConfig.apiKey}`
          },
          body: JSON.stringify({ model, messages, tools })
        },
        25000,
        signal
      );
      const msg = data.choices?.[0]?.message;
      if (!msg) throw new Error('Không nhận được phản hồi hợp lệ từ API.');

      const toolCalls = msg.tool_calls || [];
      if (toolCalls.length === 0) {
        return (msg.content || '').trim() || 'Đã xử lý xong!';
      }

      setAIThinkingStatus('Đang thực hiện thao tác...');
      messages.push(msg);
      for (const tc of toolCalls) {
        let parsedArgs = {};
        try {
          parsedArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
        } catch (_) {}
        const out = await safeExecuteAITool(tc.function?.name, parsedArgs);
        if (out.actionLabel) actionLabels.push(out.actionLabel);
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(out)
        });
      }
      setAIThinkingStatus('Đang hoàn tất câu trả lời...');
    }
    return 'Đã xử lý xong!';
  }

  function updateAISendButtonUI(isThinking) {
    const sendBtn = document.getElementById('btn-ai-send');
    if (!sendBtn) return;
    sendBtn.disabled = false;
    if (isThinking) {
      sendBtn.textContent = 'Dừng';
      sendBtn.title = 'Bấm để dừng yêu cầu đang chạy';
      sendBtn.classList.remove('bg-indigo-400', 'hover:bg-indigo-500');
      sendBtn.classList.add('bg-rose-300', 'hover:bg-rose-400');
    } else {
      sendBtn.textContent = 'Gửi';
      sendBtn.title = 'Gửi tin nhắn cho Trợ lý AI';
      sendBtn.classList.remove('bg-rose-300', 'hover:bg-rose-400');
      sendBtn.classList.add('bg-indigo-400', 'hover:bg-indigo-500');
    }
  }

  async function handleAISubmit(userText) {
    if (aiActiveController) {
      aiActiveController.abort('USER_ABORT');
      return;
    }

    const attachedImages = pendingAIImages.slice();
    const rawText = (userText || '').trim();
    if (!rawText && attachedImages.length === 0) return;
    const cleanText = rawText || 'Hãy xem ảnh này giúp mình nhé.';

    pendingAIImages = [];
    renderAIImagePreviewBar();
    chatMessages.push({ role: 'user', text: cleanText, images: attachedImages });

    if (!aiConfig.apiKey) {
      renderChatMessages();
      document.getElementById('ai-settings-panel')?.classList.remove('hidden');
      chatMessages.push({
        role: 'assistant',
        text: 'Bạn chưa nhập **API Key**. Vui lòng mở mục **⚙️ Cài đặt** bên trên để dán Gemini API Key (hoặc OpenAI-Compatible Key) trước khi trò chuyện với AI nhé!'
      });
      renderChatMessages();
      return;
    }

    const controller = new AbortController();
    aiActiveController = controller;
    aiThinkingStatus = attachedImages.length
      ? `Đang gửi ảnh tới ${aiConfig.model || 'AI'}...`
      : `Đang kết nối ${aiConfig.model || 'AI'}...`;
    updateAISendButtonUI(true);
    renderChatMessages();

    const actionLabels = [];
    try {
      let reply = '';
      if (aiConfig.provider === 'openai') {
        reply = await callOpenAICompatible(cleanText, actionLabels, controller.signal, attachedImages);
      } else if (aiConfig.provider === 'gemini-interactions') {
        try {
          reply = await callGeminiInteractions(cleanText, actionLabels, controller.signal, attachedImages);
        } catch (err) {
          if (err && err.isUserAbort) throw err;
          setAIThinkingStatus('Đang chuyển sang cổng Gemini chuẩn...');
          reply = await callGeminiClassic(cleanText, actionLabels, controller.signal, attachedImages);
        }
      } else {
        reply = await callGeminiClassic(cleanText, actionLabels, controller.signal, attachedImages);
      }
      chatMessages.push({ role: 'assistant', text: reply, actions: actionLabels });
    } catch (error) {
      if (error && error.isUserAbort) {
        chatMessages.push({
          role: 'assistant',
          text: actionLabels.length
            ? 'Đã dừng phản hồi sau khi thực hiện các thao tác bên dưới.'
            : 'Đã dừng yêu cầu trò chuyện.',
          actions: actionLabels
        });
      } else {
        const extraHint = String(error?.message || '').includes('404')
          ? ' (Model hiện tại không tìm thấy — bạn thử chọn hoặc nhập model khác như `gemini-2.5-flash` trong ⚙️ Cài đặt nhé!)'
          : '';
        chatMessages.push({
          role: 'assistant',
          text: `Không gọi được API (${error?.message || 'Lỗi kết nối'}). Bạn hãy kiểm tra lại API Key, Model hoặc kết nối mạng trong phần ⚙️ Cài đặt nhé!${extraHint}`,
          actions: actionLabels
        });
      }
    } finally {
      if (aiActiveController === controller) {
        aiActiveController = null;
        aiThinkingStatus = '';
      }
      updateAISendButtonUI(false);
      renderChatMessages();
    }
  }

  // --- Event Setup ---
  function getPreferences(includeSecret = false) {
    const volSlider = document.getElementById('music-volume');
    const volume = volSlider ? Math.max(0, Math.min(100, Number(volSlider.value))) : 45;
    const out = {
      notificationsEnabled: Boolean(notificationsEnabled),
      ambientPreset: currentAmbientPreset || 'lofi',
      musicVolume: Number.isFinite(volume) ? volume : 45,
      deckSkin: deckState.skin || 'vinyl',
      mp3Tracks: Array.isArray(deckState.mp3Tracks) ? deckState.mp3Tracks.slice(0, 30) : [],
      lastTrack: buildLastTrackSnapshot(),
      hideStickers: Boolean(window.ScheduleAPI?.getStickersHidden?.()),
      pomoMinutes: Math.max(1, Math.min(180, Number(pomo.minutes) || 25)),
      aiProvider: ['openai', 'gemini-classic', 'gemini-interactions'].includes(aiConfig.provider)
        ? aiConfig.provider
        : 'gemini',
      aiEndpoint: aiConfig.endpoint || 'https://api.openai.com/v1/chat/completions',
      aiModel: aiConfig.model || 'gemini-3.8-flash'
    };
    if (includeSecret) {
      out.aiApiKey = aiConfig.apiKey || '';
    }
    return out;
  }

  function persistLocalStudioPrefs() {
    const prefs = getPreferences();
    try {
      localStorage.setItem(STUDIO_PREFS_KEY, JSON.stringify({
        ambientPreset: prefs.ambientPreset,
        musicVolume: prefs.musicVolume,
        deckSkin: prefs.deckSkin,
        pomoMinutes: prefs.pomoMinutes
      }));
    } catch (_) {}
  }

  function loadLocalStudioPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STUDIO_PREFS_KEY) || '{}');
      if (saved && typeof saved === 'object') {
        applyPreferences(saved, true);
      }
    } catch (_) {}
  }

  function applyPreferences(prefs, silent = false) {
    if (!prefs || typeof prefs !== 'object') return false;

    if (typeof prefs.notificationsEnabled === 'boolean') {
      notificationsEnabled = prefs.notificationsEnabled;
      localStorage.setItem(NOTIF_STORAGE_KEY, notificationsEnabled ? '1' : '0');
      updateNotificationBellUI();
    }

    if (typeof prefs.ambientPreset === 'string' && ['lofi', 'rain', 'ocean', 'focus'].includes(prefs.ambientPreset)) {
      currentAmbientPreset = prefs.ambientPreset;
      updateAmbientUI();
    }

    if (typeof prefs.musicVolume === 'number' && Number.isFinite(prefs.musicVolume)) {
      const vol = Math.max(0, Math.min(100, Math.round(prefs.musicVolume)));
      const volSlider = document.getElementById('music-volume');
      if (volSlider) volSlider.value = String(vol);
      syncAudioVolumes(vol);
    }

    if (typeof prefs.deckSkin === 'string' && ['vinyl', 'cassette', 'bunny'].includes(prefs.deckSkin)) {
      setDeckSkin(prefs.deckSkin);
    }

    if (Array.isArray(prefs.mp3Tracks)) {
      deckState.mp3Tracks = prefs.mp3Tracks.filter(t => t && typeof t.url === 'string' && /^https?:\/\//i.test(t.url)).slice(0, 30);
      saveMp3TracksToStorage();
      renderMp3Playlist();
    }

    if (prefs.lastTrack && typeof prefs.lastTrack === 'object' && deckState.source === 'none') {
      restoreLastTrackSnapshot(prefs.lastTrack);
    }

    if (typeof prefs.hideStickers === 'boolean' && window.ScheduleAPI?.setStickersHidden) {
      window.ScheduleAPI.setStickersHidden(prefs.hideStickers, true);
    }

    if (typeof prefs.pomoMinutes === 'number' && Number.isFinite(prefs.pomoMinutes) && !pomo.running) {
      const mins = Math.max(1, Math.min(180, Math.round(prefs.pomoMinutes)));
      pomo.minutes = mins;
      pomo.remainingSec = mins * 60;
      syncPomoModeButtons(mins);
      updatePomoUI();
    }

    if (prefs.aiProvider || prefs.aiModel || prefs.aiEndpoint || Object.prototype.hasOwnProperty.call(prefs, 'aiApiKey')) {
      const allowedProviders = ['gemini', 'gemini-classic', 'gemini-interactions', 'openai'];
      const provider = allowedProviders.includes(prefs.aiProvider)
        ? prefs.aiProvider
        : (allowedProviders.includes(aiConfig.provider) ? aiConfig.provider : 'gemini');
      const nextKey = Object.prototype.hasOwnProperty.call(prefs, 'aiApiKey') && (prefs.resetAiKey || prefs.aiApiKey)
        ? String(prefs.aiApiKey || '')
        : aiConfig.apiKey;
      aiConfig = {
        ...aiConfig,
        provider,
        endpoint: typeof prefs.aiEndpoint === 'string' && prefs.aiEndpoint.trim()
          ? prefs.aiEndpoint.trim()
          : (aiConfig.endpoint || 'https://api.openai.com/v1/chat/completions'),
        model: typeof prefs.aiModel === 'string' && prefs.aiModel.trim()
          ? prefs.aiModel.trim()
          : (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-3.8-flash'),
        apiKey: nextKey
      };
      try {
        localStorage.setItem(AI_STORAGE_KEY, JSON.stringify(aiConfig));
      } catch (_) {}
      loadAIConfig();
      renderChatMessages();
    }

    if (!silent) {
      persistLocalStudioPrefs();
    }
    return true;
  }

  function initStudio() {
    // Music widget controls
    const btnMusicHeader = document.getElementById('btn-toggle-music-widget');
    const musicWidget = document.getElementById('music-widget');
    const musicMiniPill = document.getElementById('music-mini-pill');

    btnMusicHeader?.addEventListener('click', () => {
      if (musicWidget?.classList.contains('hidden')) {
        openMusicWidget();
      } else {
        musicWidget?.classList.add('hidden');
      }
    });
    document.getElementById('btn-minimize-music')?.addEventListener('click', () => {
      musicWidget?.classList.add('hidden');
      musicMiniPill?.classList.remove('hidden');
      updateAmbientUI();
    });
    document.getElementById('btn-close-music')?.addEventListener('click', () => {
      musicWidget?.classList.add('hidden');
      musicMiniPill?.classList.add('hidden');
    });
    musicMiniPill?.addEventListener('click', () => openMusicWidget());

    document.querySelectorAll('.btn-music-tab').forEach(btn => {
      btn.addEventListener('click', () => switchMusicTab(btn.getAttribute('data-tab')));
    });

    document.getElementById('btn-play-yt')?.addEventListener('click', () => {
      const val = document.getElementById('input-yt-url')?.value || '';
      handleYouTubeInputSubmit(val);
    });
    document.getElementById('input-yt-url')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleYouTubeInputSubmit(e.target.value);
      }
    });
    document.querySelectorAll('.btn-yt-preset').forEach(btn => {
      btn.addEventListener('click', () => {
        playYouTubeUrl(btn.getAttribute('data-yt-url'), btn.getAttribute('data-yt-title'));
      });
    });

    // Shared Sketchy Deck & MP3 / Transport Controls
    document.querySelectorAll('.btn-deck-skin').forEach(btn => {
      btn.addEventListener('click', () => {
        setDeckSkin(btn.getAttribute('data-skin'));
        persistLocalStudioPrefs();
        window.TanasAuth?.queueRemoteSave();
      });
    });
    document.getElementById('btn-toggle-deck-video')?.addEventListener('click', () => toggleDeckVideoVisibility());
    document.getElementById('btn-music-prev')?.addEventListener('click', () => navigateDeckTrack(-1));
    document.getElementById('btn-music-next')?.addEventListener('click', () => navigateDeckTrack(1));
    document.getElementById('btn-music-rewind')?.addEventListener('click', () => seekDeckBy(-10));
    document.getElementById('btn-music-forward')?.addEventListener('click', () => seekDeckBy(10));
    document.getElementById('btn-music-play-pause')?.addEventListener('click', () => toggleDeckPlayPause());

    const seekSlider = document.getElementById('music-seek-slider');
    seekSlider?.addEventListener('input', (e) => {
      seekDeckTo(Number(e.target.value));
    });

    const addMp3FromInputs = () => {
      const urlVal = document.getElementById('input-mp3-url')?.value || '';
      const titleVal = document.getElementById('input-mp3-title')?.value || '';
      if (playMp3Url(urlVal, titleVal)) {
        const uEl = document.getElementById('input-mp3-url');
        const tEl = document.getElementById('input-mp3-title');
        if (uEl) uEl.value = '';
        if (tEl) tEl.value = '';
      }
    };
    document.getElementById('btn-add-mp3')?.addEventListener('click', addMp3FromInputs);
    document.getElementById('input-mp3-url')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addMp3FromInputs();
      }
    });

    const mp3Audio = document.getElementById('mp3-audio-player');
    if (mp3Audio) {
      mp3Audio.addEventListener('loadedmetadata', () => {
        if (deckState.source === 'mp3') {
          deckState.duration = Number.isFinite(mp3Audio.duration) ? mp3Audio.duration : 0;
          if (deckState.pendingSeekSec > 0 && deckState.duration > deckState.pendingSeekSec) {
            mp3Audio.currentTime = deckState.pendingSeekSec;
            deckState.pendingSeekSec = 0;
          }
          updateDeckUI();
        }
      });
      mp3Audio.addEventListener('timeupdate', () => {
        if (deckState.source === 'mp3') {
          deckState.currentTime = mp3Audio.currentTime || 0;
          if (Number.isFinite(mp3Audio.duration) && mp3Audio.duration > 0) {
            deckState.duration = mp3Audio.duration;
          }
          saveLastTrackSnapshot(false);
          updateDeckUI();
        }
      });
      mp3Audio.addEventListener('play', () => {
        if (deckState.source === 'mp3') {
          deckState.isPlaying = true;
          saveLastTrackSnapshot(false);
          renderMp3Playlist();
          updateDeckUI();
        }
      });
      mp3Audio.addEventListener('pause', () => {
        if (deckState.source === 'mp3') {
          deckState.isPlaying = false;
          saveLastTrackSnapshot(true);
          renderMp3Playlist();
          updateDeckUI();
        }
      });
      mp3Audio.addEventListener('ended', () => {
        if (deckState.source === 'mp3') {
          if (deckState.mp3Tracks.length > 1) {
            navigateDeckTrack(1);
          } else {
            deckState.isPlaying = false;
            deckState.currentTime = 0;
            renderMp3Playlist();
            updateDeckUI();
          }
        }
      });
      mp3Audio.addEventListener('error', () => {
        if (deckState.source === 'mp3') {
          deckState.isPlaying = false;
          updateDeckUI();
          window.ScheduleAPI?.showToast('Không phát được link MP3 này (kiểm tra link trực tiếp tới file âm thanh).');
        }
      });
    }

    // YouTube Iframe telemetry listener (strictly scoped to personal #yt-player-container iframe)
    window.addEventListener('message', (e) => {
      if (!e.origin || (!e.origin.includes('youtube.com') && !e.origin.includes('youtube-nocookie.com'))) return;
      if (!deckState.ytHasIframe) return;
      const callYtIframe = document.getElementById('call-yt-embed-frame');
      if (callYtIframe && e.source && e.source === callYtIframe.contentWindow) return;
      const personalYtIframe = document.querySelector('#yt-player-container iframe');
      if (!personalYtIframe) return;
      if (e.source && e.source !== personalYtIframe.contentWindow) return;
      let msg;
      try {
        msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      } catch (_) {
        return;
      }
      if (!msg || deckState.source !== 'youtube') return;

      const ytErrCode = msg.event === 'onError'
        ? (msg.info ?? true)
        : msg.info?.videoData?.errorCode;
      if (ytErrCode) {
        if (deckState.activeYtId) {
          if (brokenYtIds.size >= 25) brokenYtIds.clear();
          brokenYtIds.add(deckState.activeYtId);
        }
        ytConsecutiveErrors += 1;
        deckState.isPlaying = false;
        if (ytConsecutiveErrors <= 4) {
          window.ScheduleAPI?.showToast('Video này không khả dụng/chặn nhúng — đang chuyển bài khác...');
          navigateDeckTrack(1);
        } else {
          updateDeckUI();
        }
        return;
      }

      if (msg.event === 'infoDelivery' && msg.info) {
        let dirty = false;
        if (typeof msg.info.currentTime === 'number') {
          deckState.currentTime = msg.info.currentTime;
          saveLastTrackSnapshot(false);
          dirty = true;
        }
        if (typeof msg.info.duration === 'number' && msg.info.duration > 0) {
          deckState.duration = msg.info.duration;
          dirty = true;
        }
        if (typeof msg.info.playerState === 'number') {
          if (msg.info.playerState === 1) {
            ytConsecutiveErrors = 0;
            deckState.isPlaying = true;
            dirty = true;
          } else if (msg.info.playerState === 2) {
            deckState.isPlaying = false;
            saveLastTrackSnapshot(true);
            dirty = true;
          } else if (msg.info.playerState === 0) {
            deckState.isPlaying = false;
            navigateDeckTrack(1);
            return;
          }
        }
        if (dirty) updateDeckUI();
      }
    });

    document.querySelectorAll('.btn-ambient-preset').forEach(btn => {
      btn.addEventListener('click', () => {
        startAmbientPreset(btn.getAttribute('data-preset'));
        persistLocalStudioPrefs();
        window.TanasAuth?.queueRemoteSave();
      });
    });
    document.getElementById('btn-ambient-toggle')?.addEventListener('click', () => {
      if (ambientPlaying) {
        stopAmbientAudio();
      } else {
        startAmbientPreset(currentAmbientPreset);
      }
    });
    const volSlider = document.getElementById('music-volume');
    volSlider?.addEventListener('input', (e) => {
      syncAudioVolumes(Number(e.target.value));
    });
    volSlider?.addEventListener('change', () => {
      persistLocalStudioPrefs();
      window.TanasAuth?.queueRemoteSave();
    });
    document.getElementById('btn-music-open-call')?.addEventListener('click', () => {
      window.CallModule?.openModal?.();
    });

    loadLocalLastTrack();
    renderMp3Playlist();
    updateDeckUI();

    // Pomodoro widget controls
    const pomoWidget = document.getElementById('pomodoro-widget');
    document.getElementById('btn-toggle-pomo-widget')?.addEventListener('click', () => {
      pomoWidget?.classList.toggle('hidden');
    });
    document.getElementById('btn-close-pomo')?.addEventListener('click', () => {
      pomoWidget?.classList.add('hidden');
    });
    document.querySelectorAll('.btn-pomo-mode').forEach(btn => {
      btn.addEventListener('click', () => {
        const mins = Number(btn.getAttribute('data-minutes')) || 25;
        resetPomodoro(mins);
        persistLocalStudioPrefs();
        window.TanasAuth?.queueRemoteSave();
      });
    });
    document.getElementById('btn-pomo-toggle')?.addEventListener('click', () => {
      if (pomo.running) {
        pausePomodoro();
      } else {
        startPomodoro();
      }
    });
    document.getElementById('btn-pomo-reset')?.addEventListener('click', () => resetPomodoro());
    updatePomoUI();

    // Browser Notifications toggle
    updateNotificationBellUI();
    document.getElementById('btn-toggle-notifications')?.addEventListener('click', async () => {
      if (!notificationsEnabled) {
        if ('Notification' in window && Notification.permission === 'default') {
          try {
            await Notification.requestPermission();
          } catch (_) {}
        }
        notificationsEnabled = true;
        localStorage.setItem(NOTIF_STORAGE_KEY, '1');
        playGentleChime();
        window.ScheduleAPI?.showToast('Đã bật nhắc lịch (kèm chuông báo trong ứng dụng)!');
      } else {
        notificationsEnabled = false;
        localStorage.setItem(NOTIF_STORAGE_KEY, '0');
        window.ScheduleAPI?.showToast('Đã tắt thông báo nhắc lịch.');
      }
      updateNotificationBellUI();
      window.TanasAuth?.queueRemoteSave();
    });

    // AI Assistant controls
    const aiPanel = document.getElementById('ai-chat-panel');
    const aiFab = document.getElementById('btn-ai-fab');
    const openAIPanel = () => {
      aiPanel?.classList.remove('hidden');
      aiFab?.classList.add('hidden');
      renderChatMessages();
    };
    const closeAIPanel = () => {
      aiPanel?.classList.add('hidden');
      aiFab?.classList.remove('hidden');
    };

    document.getElementById('btn-toggle-ai-drawer')?.addEventListener('click', () => {
      if (aiPanel?.classList.contains('hidden')) openAIPanel();
      else closeAIPanel();
    });
    aiFab?.addEventListener('click', openAIPanel);
    document.getElementById('btn-ai-close')?.addEventListener('click', closeAIPanel);

    document.getElementById('btn-ai-settings-toggle')?.addEventListener('click', () => {
      document.getElementById('ai-settings-panel')?.classList.toggle('hidden');
    });
    document.getElementById('btn-ai-clear')?.addEventListener('click', () => {
      if (aiActiveController) aiActiveController.abort('USER_ABORT');
      chatMessages = [];
      pendingAIImages = [];
      currentInteractionId = null;
      lastAIAffectedTask = null;
      renderAIImagePreviewBar();
      renderChatMessages();
    });
    document.getElementById('ai-provider')?.addEventListener('change', syncAIProviderUI);
    document.getElementById('btn-toggle-key-vis')?.addEventListener('click', () => {
      const input = document.getElementById('ai-api-key');
      if (input) input.type = input.type === 'password' ? 'text' : 'password';
    });
    document.getElementById('btn-save-ai-settings')?.addEventListener('click', () => {
      const provider = document.getElementById('ai-provider')?.value || 'gemini';
      const endpoint = document.getElementById('ai-endpoint')?.value.trim() || 'https://api.openai.com/v1/chat/completions';
      const model = provider === 'openai'
        ? (document.getElementById('ai-model-custom')?.value.trim() || 'gpt-4o-mini')
        : (document.getElementById('ai-model-select')?.value || 'gemini-3.8-flash');
      const apiKey = document.getElementById('ai-api-key')?.value.trim() || '';

      aiConfig = { provider, endpoint, model, apiKey };
      localStorage.setItem(AI_STORAGE_KEY, JSON.stringify(aiConfig));
      currentInteractionId = null;
      updateAIBadge();
      document.getElementById('ai-settings-panel')?.classList.add('hidden');
      renderChatMessages();
      window.TanasAuth?.queueRemoteSave();
      window.ScheduleAPI?.showToast('Đã lưu cài đặt API Trợ Lý AI!');
    });

    document.querySelectorAll('.btn-ai-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        if (aiActiveController) {
          window.ScheduleAPI?.showToast?.('Trợ lý đang xử lý — bấm Dừng nếu muốn hủy.');
          return;
        }
        const prompt = btn.getAttribute('data-prompt');
        handleAISubmit(prompt);
      });
    });

    document.getElementById('btn-ai-attach-image')?.addEventListener('click', () => {
      document.getElementById('input-ai-image')?.click();
    });
    document.getElementById('input-ai-image')?.addEventListener('change', (e) => {
      if (e.target?.files?.length) addPendingAIImageFiles(e.target.files);
      if (e.target) e.target.value = '';
    });
    document.getElementById('ai-image-preview-bar')?.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('[data-remove-ai-img]');
      if (!removeBtn) return;
      const idx = Number(removeBtn.getAttribute('data-remove-ai-img'));
      if (Number.isInteger(idx) && idx >= 0 && idx < pendingAIImages.length) {
        pendingAIImages.splice(idx, 1);
        renderAIImagePreviewBar();
      }
    });
    document.getElementById('input-ai-prompt')?.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files = [];
      for (const it of items) {
        if (it.kind === 'file' && String(it.type || '').startsWith('image/')) {
          const f = it.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length) addPendingAIImageFiles(files);
    });
    aiPanel?.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
    });
    aiPanel?.addEventListener('drop', (e) => {
      if (e.dataTransfer?.files?.length) {
        const hasImg = Array.from(e.dataTransfer.files).some(f => String(f.type || '').startsWith('image/'));
        if (hasImg) {
          e.preventDefault();
          addPendingAIImageFiles(e.dataTransfer.files);
        }
      }
    });

    document.getElementById('form-ai-chat')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('input-ai-prompt');
      if (!input) return;
      const text = input.value;
      input.value = '';
      handleAISubmit(text);
    });

    loadAIConfig();
    loadLocalStudioPrefs();
    renderChatMessages();
    setupDraggableWindows();
    setupHorizontalDragScroll();

    // Live check loop every 30 seconds
    setInterval(checkLiveAndReminders, 30000);
    setTimeout(checkLiveAndReminders, 1500);
  }

  // --- Draggable Floating Tabs & Modals (.drag-window-handle) ---
  function setupDraggableWindows() {
    let activeDrag = null;

    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const handle = e.target.closest('.drag-window-handle');
      if (!handle) return;
      if (e.target.closest('button, a, input, select, textarea, label, [role="button"]')) return;

      const win = handle.closest('.sketch-box');
      if (!win || win.offsetWidth === 0) return;

      const rect = win.getBoundingClientRect();
      activeDrag = {
        win,
        handle,
        startX: e.clientX,
        startY: e.clientY,
        origLeft: rect.left,
        origTop: rect.top,
        width: rect.width,
        moved: false
      };
      e.preventDefault();
    });

    document.addEventListener('pointermove', (e) => {
      if (!activeDrag) return;
      const dx = e.clientX - activeDrag.startX;
      const dy = e.clientY - activeDrag.startY;
      if (!activeDrag.moved && Math.hypot(dx, dy) < 3) return;

      if (!activeDrag.moved) {
        activeDrag.moved = true;
        const { win, origLeft, origTop, width } = activeDrag;
        win.style.position = 'fixed';
        win.style.left = `${origLeft}px`;
        win.style.top = `${origTop}px`;
        win.style.right = 'auto';
        win.style.bottom = 'auto';
        win.style.width = `${width}px`;
        win.style.transform = 'none';
        win.style.margin = '0';
        win.classList.add('is-window-dragging');
      }

      const maxLeft = Math.max(8, window.innerWidth - activeDrag.width - 8);
      const maxTop = Math.max(10, window.innerHeight - 52);
      const nextLeft = Math.min(Math.max(8, activeDrag.origLeft + dx), maxLeft);
      const nextTop = Math.min(Math.max(10, activeDrag.origTop + dy), maxTop);

      activeDrag.win.style.left = `${nextLeft}px`;
      activeDrag.win.style.top = `${nextTop}px`;
    });

    const endDrag = () => {
      if (!activeDrag) return;
      activeDrag.win.classList.remove('is-window-dragging');
      activeDrag = null;
    };
    document.addEventListener('pointerup', endDrag);
    document.addEventListener('pointercancel', endDrag);

    // Double-click title bar to snap floating panel or modal back to its default position
    document.addEventListener('dblclick', (e) => {
      const handle = e.target.closest('.drag-window-handle');
      if (!handle || e.target.closest('button, a, input, select')) return;
      const win = handle.closest('.sketch-box');
      if (!win) return;
      win.style.position = '';
      win.style.left = '';
      win.style.top = '';
      win.style.right = '';
      win.style.bottom = '';
      win.style.width = '';
      win.style.transform = '';
      win.style.margin = '';
      win.classList.remove('is-window-dragging');
    });
  }

  // --- Horizontal Drag-to-Scroll for Boards & Pill Strips (.drag-scroll-x) ---
  function setupHorizontalDragScroll() {
    let panState = null;

    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      if (e.button !== 0) return;
      const container = e.target.closest('.drag-scroll-x');
      if (!container) return;
      if (container.scrollWidth <= container.clientWidth + 2) return;
      if (e.target.closest('input, textarea, select, [draggable="true"], .drag-window-handle')) return;

      panState = {
        container,
        startX: e.clientX,
        startScrollLeft: container.scrollLeft,
        isPanning: false
      };
    });

    document.addEventListener('pointermove', (e) => {
      if (!panState) return;
      const dx = e.clientX - panState.startX;
      if (!panState.isPanning && Math.abs(dx) < 6) return;

      if (!panState.isPanning) {
        panState.isPanning = true;
        panState.container.classList.add('dragging-scroll');
      }
      panState.container.scrollLeft = panState.startScrollLeft - dx;
    });

    const endPan = () => {
      if (!panState) return;
      const wasPanning = panState.isPanning;
      panState.container.classList.remove('dragging-scroll');
      panState = null;

      if (wasPanning) {
        const blockClick = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        document.addEventListener('click', blockClick, { capture: true, once: true });
        setTimeout(() => document.removeEventListener('click', blockClick, { capture: true }), 80);
      }
    };
    document.addEventListener('pointerup', endPan);
    document.addEventListener('pointercancel', endPan);
  }

  // Expose public studio hooks
  window.StudioModules = {
    playYouTubeUrl,
    playMp3Url,
    navigateDeckTrack,
    toggleDeckPlayPause,
    seekDeckBy,
    setDeckSkin,
    startAmbientPreset,
    stopAmbientAudio,
    pauseAllMusic: () => {
      stopAmbientAudio(true);
      pauseMp3Audio(true);
      pauseYouTubeIframe(true);
    },
    getDeckSnapshot,
    getMp3Tracks: () => [...deckState.mp3Tracks],
    getYouTubePresets: () => [...YT_PRESETS_LIST],
    addMp3TrackToPersonalLibrary,
    applyDeckMirrorFromCall,
    refreshCallSyncBanner,
    startPomodoro,
    pausePomodoro,
    resetPomodoro,
    playGentleChime,
    getPreferences,
    applyPreferences
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStudio);
  } else {
    initStudio();
  }
})();

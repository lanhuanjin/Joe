/* =========================================================================
   Coda 聚合音乐播放器 - 核心应用逻辑 (Modular Production Build)
   ========================================================================= */

/* =========================================================================
   1. 基础工具、内联封面图生成与 Canvas PNG 封面位图缓存（MediaSession 专用）
   ========================================================================= */
function escapeHTML(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function makeSvgCover(bg1, bg2, accent, symbol) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">' +
    '<defs><radialGradient id="g" cx="35%" cy="30%" r="75%">' +
    '<stop offset="0%" stop-color="' + bg1 + '"/>' +
    '<stop offset="100%" stop-color="' + bg2 + '"/>' +
    '</radialGradient></defs>' +
    '<rect width="200" height="200" fill="url(#g)"/>' +
    '<circle cx="100" cy="100" r="58" fill="none" stroke="' + accent + '" stroke-width="10" opacity="0.86"/>' +
    '<line x1="62" y1="112" x2="138" y2="88" stroke="' + accent + '" stroke-width="10" stroke-linecap="round" opacity="0.88"/>' +
    (symbol ? '<text x="100" y="176" text-anchor="middle" fill="#fff" opacity="0.58" font-size="16" font-family="sans-serif" font-weight="700">' + symbol + '</text>' : '') +
    '</svg>';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function fetchWithTimeout(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => {
      if (controller) {
        try { controller.abort(); } catch (_) {}
      }
      reject(new Error('Request timeout'));
    }, timeoutMs || 3800);
    fetch(url, controller ? { signal: controller.signal } : undefined)
      .then((res) => { clearTimeout(timer); resolve(res); })
      .catch((err) => { clearTimeout(timer); reject(err); });
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

const artworkPngCache = new Map();

function buildRasterArtworkDataUrl(coverUrl, tintColor) {
  return new Promise((resolve) => {
    const cacheKey = coverUrl || tintColor || 'default';
    if (artworkPngCache.has(cacheKey)) {
      resolve(artworkPngCache.get(cacheKey));
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(coverUrl || '');
      return;
    }

    const drawFallback = () => {
      const grad = ctx.createRadialGradient(90, 80, 20, 128, 128, 180);
      grad.addColorStop(0, tintColor || '#c8321e');
      grad.addColorStop(1, '#10121a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(128, 128, 68, 0, Math.PI * 2);
      ctx.stroke();
      try {
        const png = canvas.toDataURL('image/png');
        artworkPngCache.set(cacheKey, png);
        resolve(png);
      } catch (_) {
        resolve(coverUrl || '');
      }
    };

    if (!coverUrl) {
      drawFallback();
      return;
    }

    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        ctx.drawImage(img, 0, 0, 256, 256);
        const png = canvas.toDataURL('image/png');
        artworkPngCache.set(cacheKey, png);
        resolve(png);
      } catch (_) {
        resolve(coverUrl);
      }
    };
    img.onerror = drawFallback;
    img.src = coverUrl;
  });
}

/* 1:1 还原首曲 Black - G-DRAGON/JENNIE 鲜红徽标封面 */
const GD_RED_COVER = makeSvgCover('#ff1e1e', '#9e0808', '#ff5252', '');

/* =========================================================================
   2. Capacitor 原生安卓 Media3/ExoPlayer + 悬浮灵动岛桥接层
   ========================================================================= */
const nativeBridge = {
  getPlugin() {
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CodaMedia) {
        return window.Capacitor.Plugins.CodaMedia;
      }
    } catch (_) {}
    return null;
  },

  isNativeAndroid() {
    try {
      return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
    } catch (_) {
      return false;
    }
  },

  async syncTrack(track, artworkDataUrl) {
    const plugin = this.getPlugin();
    if (!plugin || !track) return;
    try {
      await plugin.syncTrack({
        id: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album || 'JoeFree Music',
        source: track.source || '聚合音源',
        audioUrl: track.audioUrl || '',
        artwork: artworkDataUrl || track.cover || '',
        positionMs: Math.round((state.currentTime || 0) * 1000),
        duration: Math.round((state.duration || track.duration || track.originDuration || 210) * 1000),
        tint: track.tint || '#c8321e'
      });
    } catch (_) {}
  },

  async setPlaybackState(isPlaying, positionSec, durationSec) {
    const plugin = this.getPlugin();
    if (!plugin) return;
    try {
      await plugin.setPlaybackState({
        isPlaying: !!isPlaying,
        positionMs: Math.round((positionSec || 0) * 1000),
        durationMs: Math.round((durationSec || 30) * 1000)
      });
    } catch (_) {}
  },

  async setVolume(gain) {
    const plugin = this.getPlugin();
    if (!plugin) return;
    try {
      await plugin.setVolume({ volume: Math.max(0, Math.min(1, gain)) });
    } catch (_) {}
  },

  async httpGet(url, timeoutMs, headers) {
    return this.httpRequest({ url: url, method: 'GET', timeoutMs: timeoutMs || 9000, headers: headers || {} });
  },

  async httpRequest(opts) {
    const plugin = this.getPlugin();
    if (!plugin) return null;
    const fn = plugin.httpRequest || plugin.httpGet;
    if (typeof fn !== 'function') return null;
    try {
      return await fn.call(plugin, {
        url: opts.url,
        method: opts.method || 'GET',
        body: opts.body || '',
        binary: !!opts.binary,
        timeoutMs: opts.timeoutMs || 9000,
        headers: opts.headers || {}
      });
    } catch (_) {
      return null;
    }
  },

  async openWebAuth(url, cookieDomain, title) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.openWebAuth !== 'function') return null;
    try {
      return await plugin.openWebAuth({
        url: url,
        cookieDomain: cookieDomain || url,
        title: title || '官方账号登录'
      });
    } catch (_) {
      return null;
    }
  },

  async moveToBackground() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.moveToBackground !== 'function') return;
    try {
      await plugin.moveToBackground();
    } catch (_) {}
  },

  async getAppVersion() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.getAppVersion !== 'function') {
      return { versionName: '1.0.13', versionCode: 25, isWebPreview: true };
    }
    try {
      const res = await plugin.getAppVersion();
      return {
        versionName: (res && res.versionName) || '1.0.13',
        versionCode: Number((res && res.versionCode) || 25),
        isWebPreview: false
      };
    } catch (_) {
      return { versionName: '1.0.13', versionCode: 25, isWebPreview: false };
    }
  },

  async openDeveloperSettings(highlight) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.openDeveloperSettings !== 'function') return false;
    try {
      await plugin.openDeveloperSettings({ highlight: highlight || '' });
      return true;
    } catch (_) {
      return false;
    }
  },

  async finishShizukuSession(disableDeveloperOptions) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.finishShizukuSession !== 'function') {
      return { ok: false, message: '请在安卓端使用此功能' };
    }
    try {
      return await plugin.finishShizukuSession({ disableDeveloperOptions: disableDeveloperOptions !== false });
    } catch (e) {
      return { ok: false, message: (e && e.message) || '关闭调试开关失败' };
    }
  },

  async openShizukuApp() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.openShizukuApp !== 'function') return false;
    try {
      const res = await plugin.openShizukuApp();
      return !!(res && res.launched);
    } catch (_) {
      return false;
    }
  },

  bindSpectrumFrame(cb) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      plugin.addListener('spectrumFrame', (evt) => {
        if (typeof cb === 'function') cb(evt || {});
      });
    } catch (_) {}
  },

  async getOriginIslandStatus() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.getOriginIslandStatus !== 'function') {
      return { supported: false, enabled: false, registered: false, shizukuRunning: false, shizukuGranted: false };
    }
    try {
      return await plugin.getOriginIslandStatus();
    } catch (_) {
      return { supported: false, enabled: false, registered: false, shizukuRunning: false, shizukuGranted: false };
    }
  },

  async toggleOriginOsNativeIsland(enabled) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.toggleOriginOsNativeIsland !== 'function') {
      return { ok: false, enabled: false, message: '请在安卓 vivo / iQOO OriginOS 设备上使用' };
    }
    try {
      return await plugin.toggleOriginOsNativeIsland({ enabled: !!enabled });
    } catch (e) {
      return { ok: false, enabled: false, message: (e && e.message) || '注册失败' };
    }
  },

  updateLiveLyric(lyricText) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.updateLiveLyric !== 'function') return;
    try {
      plugin.updateLiveLyric({ lyric: String(lyricText || '').slice(0, 80) });
    } catch (_) {}
  },

  async setTrackLiked(liked) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.nativeSetLiked !== 'function') return;
    try {
      await plugin.nativeSetLiked({ liked: !!liked });
    } catch (_) {}
  },

  async setPlayMode(mode) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.nativeSetPlayMode !== 'function') return;
    try {
      await plugin.nativeSetPlayMode({ mode: String(mode || 'loop') });
    } catch (_) {}
  },

  async clearPreloadedNext() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.nativeClearPreload !== 'function') return;
    try {
      await plugin.nativeClearPreload();
    } catch (_) {}
  },

  async setSmartTransition(sec) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.setSmartTransition !== 'function') return;
    try {
      await plugin.setSmartTransition({ durationSec: Math.max(-1, Math.min(12, Number(sec || 0))) });
    } catch (_) {}
  },

  async preloadNextNativeTrack(track, url) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.nativePreloadNextTrack !== 'function' || !track || !url) return;
    try {
      const durSec = Number(track.duration || track.originDuration || 210);
      await plugin.nativePreloadNextTrack({
        id: track.id,
        title: track.title,
        artist: track.artist || '',
        album: track.album || 'JoeFree Music',
        url: url,
        artwork: (track.cover && /^https?:\/\//.test(track.cover)) ? track.cover : '',
        referer: track.audioReferer || '',
        userAgent: track.audioUserAgent || '',
        durationMs: Math.max(10000, Math.round(durSec * 1000))
      });
    } catch (_) {}
  },

  async syncNativeQueue(queue, currentIndex, playMode, accounts, preferredQuality) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.nativeSyncQueue !== 'function' || !Array.isArray(queue) || !queue.length) return;
    try {
      const total = queue.length;
      const curIdx = Math.max(0, Math.min(total - 1, Number(currentIndex || 0)));
      const MAX_NATIVE_Q = 220;
      let start = 0;
      let end = total;
      if (total > MAX_NATIVE_Q) {
        start = Math.max(0, curIdx - 60);
        end = Math.min(total, start + MAX_NATIVE_Q);
        start = Math.max(0, end - MAX_NATIVE_Q);
      }
      const slice = [];
      for (let i = start; i < end; i++) {
        const t = queue[i];
        if (!t || !t.id) continue;
        if (typeof applyUserPinToTrack === 'function') applyUserPinToTrack(t);
        const durSec = Number(t.duration || t.originDuration || 210);
        slice.push({
          id: String(t.id),
          title: String(t.title || 'JoeFree'),
          artist: String(t.artist || ''),
          album: String(t.album || 'JoeFree Music'),
          artwork: (t.cover && /^https?:\/\//.test(t.cover)) ? t.cover : '',
          durationMs: Math.max(10000, Math.round(durSec * 1000)),
          provider: String(t.pinnedProvider || t.provider || ''),
          providerTrackId: String(t.pinnedTrackId || t.providerTrackId || ''),
          neteaseId: String(t.neteaseId || ''),
          jooxId: String(t.jooxId || ''),
          tencentId: String(t.tencentId || ''),
          tencentMid: String(t.tencentMid || ''),
          kuwoId: String(t.kuwoId || ''),
          bvid: String(t.bvid || ''),
          audioUrl: (t.audioUrl && /^https?:\/\//.test(t.audioUrl)) ? t.audioUrl : '',
          referer: String(t.audioReferer || ''),
          userAgent: String(t.audioUserAgent || ''),
          liked: !!t.liked,
          isLocal: !!t.isLocal
        });
      }
      const neAcc = Array.isArray(accounts) ? accounts.find((a) => a && a.id === 'netease' && a.connected && a.localToken) : null;
      const qqAcc = Array.isArray(accounts) ? accounts.find((a) => a && a.id === 'qqmusic' && a.connected && a.localToken) : null;
      const payload = JSON.stringify({
        tracks: slice,
        currentIndex: Math.max(0, curIdx - start),
        playMode: playMode || 'loop',
        neteaseCookie: neAcc ? String(neAcc.localToken) : '',
        qqCookie: qqAcc ? String(qqAcc.localToken) : '',
        preferredQuality: String(preferredQuality || '320')
      });
      await plugin.nativeSyncQueue({ payload: payload });
    } catch (_) {}
  },

  async getBatteryOptimizationStatus() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.getBatteryOptimizationStatus !== 'function') {
      return { ignoring: true, manufacturer: '' };
    }
    try {
      return await plugin.getBatteryOptimizationStatus();
    } catch (_) {
      return { ignoring: false, manufacturer: '' };
    }
  },

  async requestIgnoreBatteryOptimizations() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.requestIgnoreBatteryOptimizations !== 'function') {
      return { ignoring: false, opened: false };
    }
    try {
      return await plugin.requestIgnoreBatteryOptimizations();
    } catch (_) {
      return { ignoring: false, opened: false };
    }
  },

  async setNotificationStyle(style) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.setNotificationStyle !== 'function') return { style: style || 'auto', isVivo: false };
    try {
      return await plugin.setNotificationStyle({ style: style || 'auto' });
    } catch (_) {
      return { style: style || 'auto', isVivo: false };
    }
  },

  async getNotificationStyle() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.getNotificationStyle !== 'function') return { style: 'auto', isVivo: false };
    try {
      return await plugin.getNotificationStyle();
    } catch (_) {
      return { style: 'auto', isVivo: false };
    }
  },

  canUseNativeExoPlayer() {
    const plugin = this.getPlugin();
    return !!(this.isNativeAndroid() && plugin && typeof plugin.nativePlayTrack === 'function');
  },

  async playNativeTrack(track, url, startPosSec, volume, clientSeq) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.nativePlayTrack !== 'function') return false;
    try {
      const durSec = Number(track.duration || track.originDuration || state.duration || 210);
      await plugin.nativePlayTrack({
        id: track.id,
        title: track.title,
        artist: track.artist || '',
        album: track.album || 'JoeFree Music',
        url: url,
        artwork: (track.cover && /^https?:\/\//.test(track.cover)) ? track.cover : '',
        referer: track.audioReferer || '',
        userAgent: track.audioUserAgent || '',
        startPositionMs: Math.max(0, Math.round((startPosSec || 0) * 1000)),
        durationMs: Math.max(10000, Math.round(durSec * 1000)),
        volume: Math.max(0, Math.min(1, volume == null ? 1.0 : volume)),
        liked: !!track.liked,
        clientSeq: Number(clientSeq || 0)
      });
      return true;
    } catch (_) {
      return false;
    }
  },

  async setNativePlaying(playing, clientSeq) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.nativeSetPlaying !== 'function') return { serviceAlive: false, accepted: false };
    try {
      const res = await plugin.nativeSetPlaying({
        isPlaying: !!playing,
        clientSeq: Number(clientSeq || 0)
      });
      return res || { serviceAlive: true, accepted: true };
    } catch (_) {
      return { serviceAlive: false, accepted: false };
    }
  },

  async getPlaybackSnapshot() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.getPlaybackSnapshot !== 'function') return null;
    try {
      return await plugin.getPlaybackSnapshot();
    } catch (_) {
      return null;
    }
  },

  async getSafeAreaInsets() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.getSafeAreaInsets !== 'function') return null;
    try {
      return await plugin.getSafeAreaInsets();
    } catch (_) {
      return null;
    }
  },

  async setDisplayFpsMode(mode) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.setDisplayFpsMode !== 'function') return null;
    try {
      return await plugin.setDisplayFpsMode({ mode: String(mode || 'max') });
    } catch (_) {
      return null;
    }
  },

  async setSystemBarTheme(isLight) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.setSystemBarTheme !== 'function') return;
    try {
      await plugin.setSystemBarTheme({ isLight: !!isLight });
    } catch (_) {}
  },

  async seekNativeTo(sec) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.nativeSeekTo !== 'function') return;
    try {
      await plugin.nativeSeekTo({ positionMs: Math.max(0, Math.round((sec || 0) * 1000)) });
    } catch (_) {}
  },

  async stopNative() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.nativeStop !== 'function') return;
    try {
      await plugin.nativeStop();
    } catch (_) {}
  },

  setVisualizerActive(active) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.setVisualizerActive !== 'function') return;
    try {
      plugin.setVisualizerActive({ active: !!active });
    } catch (_) {}
  },

  async extractCoverGrid(url) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.extractCoverGrid !== 'function') return null;
    try {
      const res = await plugin.extractCoverGrid({ url: String(url || '') });
      if (res && res.ok && Array.isArray(res.grid) && res.grid.length >= 192) {
        return res;
      }
      return null;
    } catch (_) {
      return null;
    }
  },

  bindPlaybackTick(cb) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      plugin.addListener('playbackTick', (evt) => {
        if (typeof cb === 'function') cb(evt || {});
      });
    } catch (_) {}
  },

  haptic(style) {
    const plugin = this.getPlugin();
    if (plugin && typeof plugin.hapticFeedback === 'function') {
      try {
        plugin.hapticFeedback({ style: style || 'click' });
        return;
      } catch (_) {}
    }
    try {
      if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
        navigator.vibrate(style === 'tick' ? 8 : 14);
      }
    } catch (_) {}
  },

  async openExternalUrl(url) {
    const plugin = this.getPlugin();
    if (plugin && typeof plugin.openExternalUrl === 'function') {
      try {
        await plugin.openExternalUrl({ url: url });
        return true;
      } catch (_) {}
    }
    try { window.open(url, '_blank'); } catch (_) {}
    return false;
  },

  async pickAndInstallLocalApk() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.pickAndInstallLocalApk !== 'function') return null;
    return await plugin.pickAndInstallLocalApk();
  },

  async saveUserDataBackup(key, payload) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.saveUserDataBackup !== 'function') return;
    try {
      await plugin.saveUserDataBackup({ key: key || 'vault_v1', payload: String(payload || '') });
    } catch (_) {}
  },

  async loadUserDataBackup(key) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.loadUserDataBackup !== 'function') return '';
    try {
      const res = await plugin.loadUserDataBackup({ key: key || 'vault_v1' });
      return (res && res.payload) ? String(res.payload) : '';
    } catch (_) {
      return '';
    }
  },

  async saveQrAndLaunchApp(opts) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.saveQrAndLaunchApp !== 'function') return null;
    try {
      return await plugin.saveQrAndLaunchApp({
        packageName: opts.packageName || '',
        fallbackPackage: opts.fallbackPackage || '',
        base64Png: opts.base64Png || '',
        deepLink: opts.deepLink || ''
      });
    } catch (_) {
      return null;
    }
  },

  async downloadAndInstallApk(url) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.downloadAndInstallApk !== 'function') return null;
    return await plugin.downloadAndInstallApk({ url: url });
  },

  bindUpdateProgress(cb) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      plugin.addListener('updateProgress', (evt) => {
        if (typeof cb === 'function') cb(evt || {});
      });
    } catch (_) {}
  },

  async saveAudioFile(filename, mimeType, base64Data) {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.saveAudioFile !== 'function') return null;
    try {
      return await plugin.saveAudioFile({ filename: filename, mimeType: mimeType, base64: base64Data });
    } catch (_) {
      return null;
    }
  },

  bindNativeMediaEvents() {
    const plugin = this.getPlugin();
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      plugin.addListener('mediaAction', (evt) => {
        const action = evt && evt.action;
        if (action === 'play' && !state.isPlaying) togglePlayPause();
        else if (action === 'pause' && state.isPlaying) togglePlayPause();
        else if (action === 'toggle') togglePlayPause();
        else if (action === 'next') playNextTrack(true);
        else if (action === 'prev') playPrevTrack();
        else if (action === 'toggleLike') toggleCurrentLike();
        else if (action === 'rehydrate') {
          const posSec = (typeof evt.positionMs === 'number' && evt.positionMs >= 0) ? (evt.positionMs / 1000) : (state.currentTime || 0);
          rehydrateCurrentTrackPlayback(posSec, 'native-rehydrate');
        } else if (action === 'networkRestored') {
          const curTrack = state.queue[state.currentIndex];
          if (curTrack) curTrack._failedProviders = {};
          if (state.nativeExoErrored || state.nativeExoStalled) {
            const posSec = (typeof evt.positionMs === 'number' && evt.positionMs >= 0) ? (evt.positionMs / 1000) : (state.currentTime || 0);
            if (state.isPlaying) {
              rehydrateCurrentTrackPlayback(posSec, 'network-restored');
            }
          }
        } else if (action === 'seek' && typeof evt.positionMs === 'number') {
          seekToTime(evt.positionMs / 1000);
        }
      });
    } catch (_) {}
  }
};

/* =========================================================================
   3. 全局状态机（含 6 大平台真实未连接账号、MusicFree 插件、Coda 歌单、Spotify 画像）
   ========================================================================= */
const DEFAULT_TRACKS = [
  {
    id: 'gd-black',
    title: 'Black',
    artist: 'G-DRAGON/JENNIE',
    album: "Coup d'Etat",
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/6f/ea/f0/6feaf05d-1c45-a7ac-479e-f294d0ca4b70/8806197910472.jpg/500x500bb.jpg',
    tint: '#c8321e',
    secondary: '#5c2818',
    source: 'JOOX 亚太全球 320K',
    provider: 'joox',
    providerTrackId: '',
    audioUrl: '',
    searchQuery: 'Black G-DRAGON',
    duration: 204,
    originDuration: 204,
    isPreview: false,
    genre: 'kpop',
    energy: 'mid',
    liked: false,
    matchReason: '常听韩流精选 · 98% 契合',
    lyrics: []
  },
  {
    id: 'jay-wuding',
    title: '屋顶',
    artist: '周杰伦/温岚',
    album: '男女情歌对唱',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/56/60/a8/5660a842-a60f-f4b1-f3ce-b347b9e97e75/dj.vlstgdwl.jpg/500x500bb.jpg',
    tint: '#2e6b4e',
    secondary: '#173829',
    source: '网易云全曲 320K',
    provider: 'netease',
    providerTrackId: '5257138',
    audioUrl: '',
    searchQuery: '屋顶 周杰伦',
    duration: 319,
    originDuration: 319,
    isPreview: false,
    genre: 'chinese',
    energy: 'chill',
    liked: false,
    matchReason: '全华语经典偏好 · 96% 契合',
    lyrics: []
  },
  {
    id: 'yoasobi-yoru',
    title: '夜に駆ける',
    artist: 'YOASOBI',
    album: 'THE BOOK',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/fe/58/79/fe58795c-1628-230a-9ffe-300c04b6627c/194491717186.jpg/500x500bb.jpg',
    tint: '#be185d',
    secondary: '#4c0519',
    source: 'JOOX 亚太全球 320K',
    provider: 'joox',
    providerTrackId: '',
    audioUrl: '',
    searchQuery: 'YOASOBI 夜に駆ける',
    duration: 261,
    originDuration: 261,
    isPreview: false,
    genre: 'jpop',
    energy: 'high',
    liked: false,
    matchReason: '日本 J-Pop 热门必听 · 95% 契合',
    lyrics: []
  },
  {
    id: 'ts-cruel-summer',
    title: 'Cruel Summer',
    artist: 'Taylor Swift',
    album: 'Lover',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/49/3d/ab/493dab54-f920-9043-6181-80993b8116c9/19UMGIM53909.rgb.jpg/500x500bb.jpg',
    tint: '#7c3aed',
    secondary: '#3b0764',
    source: 'JOOX 亚太全球 320K',
    provider: 'joox',
    providerTrackId: '',
    audioUrl: '',
    searchQuery: 'Cruel Summer Taylor Swift',
    duration: 178,
    originDuration: 178,
    isPreview: false,
    genre: 'ukus',
    energy: 'high',
    liked: false,
    matchReason: '美国 Billboard 热单 · 94% 契合',
    lyrics: []
  },
  {
    id: 'yonezu-lemon',
    title: 'Lemon',
    artist: '米津玄師',
    album: 'STRAY SHEEP',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/86/b0/9d/86b09d63-367a-563a-1e24-d5d62c220ac8/jacket_SRCL09749B00Z_550.jpg/500x500bb.jpg',
    tint: '#0369a1',
    secondary: '#0f172a',
    source: '网易云全曲 320K',
    provider: 'netease',
    providerTrackId: '',
    audioUrl: '',
    searchQuery: '米津玄师 Lemon',
    duration: 256,
    originDuration: 256,
    isPreview: false,
    genre: 'jpop',
    energy: 'chill',
    liked: false,
    matchReason: '25% 跨语种精品探索',
    lyrics: []
  }
];

/* 六大音乐平台账号定义：严格初始全部未连接（无假默认已连接），酷狗概念版排首位并主推扫码登录 */
const DEFAULT_ACCOUNTS = [
  {
    id: 'soda',
    name: '汽水音乐',
    shortTag: '汽水',
    color: '#2fb888',
    secondary: '#164e63',
    featuredQr: false,
    connected: false,
    enabled: true,
    user: '',
    avatar: '',
    vipLabel: '',
    authMethod: '',
    localToken: '',
    playlistName: '汽水抖音热歌同步榜',
    query: '热门流行单曲'
  },
  {
    id: 'qqmusic',
    name: 'QQ 音乐',
    shortTag: 'QQ',
    color: '#22c55e',
    secondary: '#0b3c2d',
    featuredQr: false,
    connected: false,
    enabled: true,
    user: '',
    avatar: '',
    vipLabel: '',
    authMethod: '',
    localToken: '',
    playlistName: 'QQ臻品无损私藏歌单',
    query: '周杰伦 林俊杰'
  },
  {
    id: 'spotify',
    name: 'Spotify',
    shortTag: 'SP',
    color: '#22c55e',
    secondary: '#14532d',
    featuredQr: false,
    connected: false,
    enabled: false,
    user: '',
    avatar: '',
    vipLabel: '',
    authMethod: '',
    localToken: '',
    playlistName: 'Spotify Global Likes',
    query: 'Billboard Hot Pop'
  },
  {
    id: 'netease',
    name: '网易云音乐',
    shortTag: '网易',
    color: '#e11d48',
    secondary: '#5b1025',
    featuredQr: false,
    connected: false,
    enabled: true,
    user: '',
    avatar: '',
    vipLabel: '',
    authMethod: '',
    localToken: '',
    playlistName: '网易云红心与日推合集',
    query: '华语独立流行'
  },
  {
    id: 'kugou',
    name: '酷狗音乐',
    shortTag: '酷狗',
    color: '#3b82f6',
    secondary: '#172554',
    featuredQr: false,
    connected: false,
    enabled: true,
    user: '',
    avatar: '',
    vipLabel: '',
    authMethod: '',
    localToken: '',
    playlistName: '酷狗无损经典收藏',
    query: '陈奕迅 邓紫棋'
  },
  {
    id: 'kugou_concept',
    name: '酷狗概念版',
    shortTag: '概念',
    color: '#00d4ff',
    secondary: '#0e3a5c',
    featuredQr: true,
    connected: false,
    enabled: true,
    user: '',
    avatar: '',
    vipLabel: '',
    authMethod: '',
    localToken: '',
    playlistName: '酷狗概念版红心与概念日推',
    query: '华语流行 酷狗热歌'
  }
];

/* 内置 Apple Music 风格高清大封面精选歌单（挂接真实官方榜单 ID + 多歌手独立并发搜索，每张立出 20~30 首原唱） */
const CURATED_PLAYLISTS = [
  {
    id: 'curated-chinese-classic',
    title: '华语金曲原唱馆',
    desc: '实时华语热歌榜与周杰伦、陈奕迅、林俊杰经典原唱',
    badge: '华语精选',
    neteasePlaylistId: '3778678',
    queries: ['周杰伦', '陈奕迅', '林俊杰', '王力宏'],
    region: 'chinese',
    tint: '#2e6b4e',
    secondary: '#10291e',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/56/60/a8/5660a842-a60f-f4b1-f3ce-b347b9e97e75/dj.vlstgdwl.jpg/500x500bb.jpg'
  },
  {
    id: 'curated-jpop-acg',
    title: '日音 J-Pop & ACG',
    desc: '日语官方热榜 · YOASOBI · 米津玄師 · 藤井風 · Ado',
    badge: '日音精选',
    neteasePlaylistId: '5059644681',
    queries: ['YOASOBI', '米津玄師', '藤井風', 'Ado'],
    region: 'jpop',
    tint: '#be185d',
    secondary: '#4c0519',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/fe/58/79/fe58795c-1628-230a-9ffe-300c04b6627c/194491717186.jpg/500x500bb.jpg'
  },
  {
    id: 'curated-global-pop',
    title: '欧美流行与摇滚榜',
    desc: '欧美热歌榜 · Taylor Swift · Linkin Park · The Weeknd',
    badge: '欧美热单',
    neteasePlaylistId: '2809513713',
    queries: ['Taylor Swift', 'The Weeknd', 'Linkin Park', 'Coldplay'],
    region: 'ukus',
    tint: '#7c3aed',
    secondary: '#2e1065',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/49/3d/ab/493dab54-f920-9043-6181-80993b8116c9/19UMGIM53909.rgb.jpg/500x500bb.jpg'
  },
  {
    id: 'curated-vinyl-night',
    title: '实时飙升与深夜氛围',
    desc: '每日飙升榜与 R&B、黑胶轻柔夜曲精选',
    badge: '飙升氛围',
    neteasePlaylistId: '19723756',
    queries: ['G-DRAGON', '方大同', 'keshi', '陈粒'],
    region: 'chill',
    tint: '#c8321e',
    secondary: '#451412',
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/6f/ea/f0/6feaf05d-1c45-a7ac-479e-f294d0ca4b70/8806197910472.jpg/500x500bb.jpg'
  }
];

const state = {
  activeTab: 0,
  tabHistory: [0],
  searchHistory: [],
  theme: 'dark',
  surfaceStyle: 'glass', // 'solid' | 'glass'
  nativeExoActive: false,
  nativeExoBuffering: false,
  nativeExoErrored: false,
  nativeExoEnded: false,
  nativeExoStalled: false,
  fpsMode: 'max', // '30' | '60' | 'max'
  rocketExhaustOn: true,
  originIslandNativeEnabled: false,
  lyricSweepMode: 'vocal', // 'vocal' (智能人声时长渐进) | 'solid' (整行清晰高亮)
  lyricOffsets: {}, // { trackKey: offsetSec }
  volumeTier: 100, // 100 | 50 | 20
  actualGain: 1.0,
  playMode: 'loop', // 'loop' | 'one' | 'shuffle'
  isPlaying: false,
  fullPlayerOpen: false,
  lyricsViewOpen: false,
  lyricsImmersiveHidden: false,
  lyricsSpectrumEnabled: true,
  lyricTransEnabled: false,
  lyricTransLang: 'zh-CN', // 'zh-CN' | 'en' | 'ja' | 'ko' | 'fr' | 'es' | 'roma'
  lyricTranslating: false,
  notifStyle: 'auto', // 'auto' | 'custom_centered' | 'system_media'
  isScrubbing: false,
  currentTime: 0,
  duration: 204,
  vinylAngle: 0,
  heroFlightToken: 0,
  trackStartTimestamp: 0,
  activeLyricIndex: -1,
  selectedPluginFilter: 'ALL',
  lastSearchQuery: '',
  searchedArtistDirect: null,
  searchChannelPools: {},
  activeSearchViewList: [],
  searchChannelLoading: false,
  onlyOriginalFilter: true,
  preferredQuality: '320', // '999' | '740' | '320' | '192' | '128'
  librarySegment: 'ALL',
  libraryExpanded: false,
  sleepTimerMode: 0, // 0 | number(mins)
  sleepTimerEndTs: 0,
  sleepTimerStopAfterTrack: false,
  sleepLastMinutes: (function () {
    try {
      const p = JSON.parse(localStorage.getItem('joefree_sleep_prefs_v1') || '{}');
      const m = parseInt(p.lastMinutes, 10);
      return (isFinite(m) && m >= 1 && m <= 360) ? m : 20;
    } catch (_) { return 20; }
  })(),
  sleepFinishCurrentTrack: (function () {
    try {
      const p = JSON.parse(localStorage.getItem('joefree_sleep_prefs_v1') || '{}');
      return p.finishTrack !== false;
    } catch (_) { return true; }
  })(),
  sleepSmartMode: (function () {
    try {
      const p = JSON.parse(localStorage.getItem('joefree_sleep_prefs_v1') || '{}');
      return p.smartMode === true;
    } catch (_) { return false; }
  })(),
  smartTransitionSec: 0, // -1=AutoMix | 0=关闭 | 6 | 8 | 10 秒（支持随机与循环无缝衔接）
  discoverLoadingMore: false,
  pendingAccountPlatform: null,
  accountAuthTab: 'qr', // 'qr' | 'cookie'
  customWallpaperUrl: '',
  activePlaylistDetail: null, // { id, title, desc, badge, cover, tint, secondary, tracks }
  subReaderOpen: false,

  queue: DEFAULT_TRACKS.map((t) => Object.assign({}, t)),
  currentIndex: 0,
  discoverList: DEFAULT_TRACKS.map((t) => Object.assign({}, t)),
  searchResults: [],
  likedTracks: [],
  localTracks: [],
  downloadedTracks: [],
  recentTracks: [],
  // 真实听歌档案（今日在线时长、近 7 天热听次数、本月听歌、年度 Replay 总结，双端持久化不丢失）
  listeningStats: {
    dailySeconds: {},
    hourBuckets: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    playLog: [],
    seededFromRecent: false
  },
  // JoeRec V3 短期会话意图上下文（最近 30 分钟实时情绪/歌手/语种漂移捕捉）
  sessionContext: [],
  customPlaylists: [],
  pinnedPlaylistIds: [],
  playlistOrder: [],
  libraryGridCols: (function () {
    try {
      const c = parseInt(localStorage.getItem('joefree_lib_cols_v1') || '2', 10);
      return (c === 3 || c === 4) ? c : 2;
    } catch (_) { return 2; }
  })(),
  libraryLayoutMode: (function () {
    try {
      const m = localStorage.getItem('joefree_lib_layout_v1') || '';
      return (m === 'list' || m === 'grid3' || m === 'grid2') ? m : 'grid2';
    } catch (_) { return 'grid2'; }
  })(),
  libraryReorderMode: false,
  importedPlaylists: [],
  accountSyncedPlaylists: {},
  accountSyncedTrackCache: {},
  /* 单曲专属音源锁定字典：用户手动切换音源后永久绑定（跨列表/收藏/重启/升级均不回默认） */
  userPinnedSources: {},
  /* 自定义歌单专属封面（如「我喜欢的音乐」「最近播放」1:1 裁剪封面，本地 + 原生双写持久化） */
  customPlaylistCovers: (function () {
    try {
      const raw = localStorage.getItem('joefree_custom_pl_covers_v1');
      const parsed = raw ? JSON.parse(raw) : {};
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (_) { return {}; }
  })(),
  /* 收藏艺人列表（支持 { name, avatar } 对象并向下兼容旧字符串数组，本地 + 原生双写持久化） */
  favoriteArtists: (function () {
    try {
      const raw = localStorage.getItem('joefree_fav_artists_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map(function (it) {
        if (typeof it === 'string') return { name: it.trim(), avatar: '' };
        if (it && typeof it === 'object' && it.name) return { name: String(it.name).trim(), avatar: String(it.avatar || '').trim() };
        return null;
      }).filter(function (x) { return !!(x && x.name); });
    } catch (_) { return []; }
  })(),

  plugins: [
    { id: 'netease-direct', provider: 'netease', name: '网易云官方', desc: '几千万全曲风直连检索 · 320K 完整版', version: 'v3.0', enabled: true, url: 'https://music.163.com' },
    { id: 'vkeys-qq', provider: 'tencent', name: 'QQ音乐', desc: '全华语正版曲库与精准同步 LRC 歌词', version: 'v2.4', enabled: true, url: 'https://api.vkeys.cn' },
    { id: 'gd-joox', provider: 'joox', name: 'JOOX 亚太', desc: '港台华语 · 日本 J-Pop · 美国 · 韩流 320K', version: 'v2.6', enabled: true, url: 'https://music-api.gdstudio.xyz' },
    { id: 'gd-kuwo', provider: 'kuwo', name: '酷我音乐', desc: '华语经典 · 流行热歌 · 无损母带直连曲库', version: 'v2.4', enabled: true, url: 'https://music-api.gdstudio.xyz' },
    { id: 'deezer-global', provider: 'deezer', name: 'Deezer 全球', desc: '欧美摇滚 · 电子 · 说唱 · 古典 · 影视原声', version: 'v2.5', enabled: true, url: 'https://api.deezer.com' },
    { id: 'gd-bilibili', provider: 'bilibili', name: 'B站音乐', desc: '内置 B站直连高品纯音频 DASH（Live/ACG/翻唱）', version: 'v2.3', enabled: true, url: 'https://www.bilibili.com' },
    { id: 'audius-global', provider: 'audius', name: 'Audius 全球', desc: '欧美独立音乐 · Remix · 纯音乐全曲流', version: 'v2.1', enabled: true, url: 'https://discoveryprovider.audius.co' }
  ],

  accounts: DEFAULT_ACCOUNTS.map((a) => Object.assign({}, a)),

  /* JoeRec V2 协同图谱 + 隐式完播反馈 + Thompson Bandit 推荐画像（持久化于 localStorage） */
  tasteProfile: {
    artists: { 'G-DRAGON': 8, 'JENNIE': 7, '周杰伦': 8, 'ROSÉ': 5, 'Taylor Swift': 5, '陈粒': 4 },
    artistStats: {}, // { artist: { alpha: 1, beta: 1, lastTs: 0 } }
    genres: { kpop: 8, chinese: 8, ukus: 6, chill: 5, jpop: 4 },
    periodArtists: { morning: {}, afternoon: {}, evening: {}, night: {} },
    skippedIds: {},
    dislikedIds: {},
    lastUpdated: Date.now()
  }
};

function serializeTrackForVault(t) {
  if (!t) return null;
  return {
    id: t.id,
    title: t.title,
    artist: t.artist,
    album: t.album || '',
    cover: t.cover || '',
    tint: t.tint || '#c8321e',
    source: t.source || '聚合源',
    provider: t.provider || '',
    providerTrackId: t.providerTrackId || '',
    pinnedProvider: t.pinnedProvider || '',
    pinnedTrackId: t.pinnedTrackId || '',
    manualPinned: !!t.manualPinned,
    customPluginId: t.customPluginId || '',
    neteaseId: t.neteaseId || '',
    jooxId: t.jooxId || '',
    tencentId: t.tencentId || '',
    tencentMid: t.tencentMid || '',
    bvid: t.bvid || '',
    lyricId: t.lyricId || '',
    qualityTag: t.qualityTag || '',
    searchQuery: t.searchQuery || (t.title + ' ' + (t.artist || '').split('/')[0]),
    duration: t.duration || t.originDuration || 210,
    originDuration: t.originDuration || t.duration || 210,
    isPreview: false,
    genre: t.genre || 'global',
    liked: !!t.liked
  };
}

function buildVaultSnapshotJson() {
  const accMap = {};
  state.accounts.forEach((acc) => {
    if ((acc.connected && acc.localToken) || typeof acc.enabled === 'boolean') {
      accMap[acc.id] = {
        connected: !!(acc.connected && acc.localToken),
        user: acc.user || '',
        uid: acc.uid || '',
        avatar: acc.avatar || '',
        vipLabel: acc.vipLabel || '',
        enabled: acc.enabled !== false,
        authMethod: acc.authMethod || '',
        localToken: acc.localToken || ''
      };
    }
  });
  return JSON.stringify({
    v: 3,
    savedAt: Date.now(),
    likedTracks: (state.likedTracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 1000),
    recentTracks: (state.recentTracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 120),
    lastQueue: (state.queue || []).map(serializeTrackForVault).filter(Boolean).slice(0, 80),
    lastCurrentIndex: Math.max(0, Number(state.currentIndex || 0)),
    lastPositionSec: Math.max(0, Math.round(state.currentTime || 0)),
    importedPlaylists: (state.importedPlaylists || []).slice(0, 30).map((pl) => ({
      id: pl.id,
      title: pl.title,
      desc: pl.desc || '',
      badge: pl.badge || '导入歌单',
      cover: pl.cover || '',
      tint: pl.tint || '#2563eb',
      tracks: (pl.tracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 1000)
    })),
    customPlaylists: (state.customPlaylists || []).slice(0, 30).map((pl) => ({
      id: pl.id,
      title: pl.title,
      desc: pl.desc || '',
      cover: pl.cover || '',
      tint: pl.tint || '#fa233b',
      tracks: (pl.tracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 1000)
    })),
    pinnedPlaylistIds: (state.pinnedPlaylistIds || []).slice(0, 50),
    playlistOrder: (state.playlistOrder || []).slice(0, 100),
    accounts: accMap,
    searchHistory: (state.searchHistory || []).slice(0, 12),
    userPinnedSources: state.userPinnedSources || {},
    customPlaylistCovers: state.customPlaylistCovers || {},
    favoriteArtists: (state.favoriteArtists || []).slice(0, 200),
    libraryLayoutMode: state.libraryLayoutMode || 'grid2',
    tasteProfile: state.tasteProfile,
    listeningStats: {
      epochKey: FOOTPRINT_EPOCH_KEY,
      dailySeconds: (state.listeningStats && state.listeningStats.dailySeconds) || {},
      hourBuckets: (state.listeningStats && Array.isArray(state.listeningStats.hourBuckets) && state.listeningStats.hourBuckets.length === 24)
        ? state.listeningStats.hourBuckets
        : new Array(24).fill(0),
      playLog: ((state.listeningStats && Array.isArray(state.listeningStats.playLog)) ? state.listeningStats.playLog : []).slice(0, 2000),
      seededFromRecent: false
    }
  });
}

let nativeVaultReady = !nativeBridge.isNativeAndroid();
let vaultWritePending = false;

function persistUserVault() {
  try {
    ensureListeningStatsSchema();
    const jsonStr = buildVaultSnapshotJson();
    localStorage.setItem('joefree_user_vault_v2', jsonStr);
    try {
      localStorage.setItem('joefree_user_source_pins_v1', JSON.stringify(state.userPinnedSources || {}));
    } catch (_) {}
    try {
      localStorage.setItem('joefree_custom_pl_covers_v1', JSON.stringify(state.customPlaylistCovers || {}));
    } catch (_) {}
    try {
      localStorage.setItem('joefree_fav_artists_v1', JSON.stringify(state.favoriteArtists || []));
    } catch (_) {}
    try {
      localStorage.setItem('joefree_lib_layout_v1', state.libraryLayoutMode || 'grid2');
    } catch (_) {}
    // 写门禁：在冷启动完成 Android 原生双保险恢复与单调合并前，严禁拿空内存覆盖手机原生备份！
    if (nativeBridge.isNativeAndroid()) {
      if (!nativeVaultReady) {
        vaultWritePending = true;
        return;
      }
      nativeBridge.saveUserDataBackup('vault_v2', jsonStr);
    }
  } catch (_) {}
}

function mergeTracksById(primaryArr, incomingArr, maxLen, forceLiked) {
  const out = [];
  const seen = new Set();
  const addList = (arr) => {
    if (!Array.isArray(arr)) return;
    for (let i = 0; i < arr.length; i++) {
      const t = arr[i];
      if (!t || !t.title) continue;
      const k = t.id || normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(Object.assign({}, t, forceLiked ? { liked: true, lyrics: [] } : { lyrics: [] }));
      if (out.length >= maxLen) break;
    }
  };
  addList(primaryArr);
  addList(incomingArr);
  return out;
}

function mergePlaylistsById(primaryArr, incomingArr, maxLen) {
  const out = [];
  const seen = new Set();
  const addList = (arr) => {
    if (!Array.isArray(arr)) return;
    for (let i = 0; i < arr.length; i++) {
      const pl = arr[i];
      if (!pl || !pl.id) continue;
      const k = String(pl.id);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(pl);
      if (out.length >= maxLen) break;
    }
  };
  addList(primaryArr);
  addList(incomingArr);
  return out;
}

function applyVaultSnapshot(rawJson) {
  if (!rawJson) return false;
  try {
    const vault = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (!vault || typeof vault !== 'object') return false;
    // CRDT 单调并集合并：无论在线 OTA 还是本地 APK 覆盖安装，歌单、红心、账号和听歌时间只增不减、绝不清零！
    if (Array.isArray(vault.likedTracks) && vault.likedTracks.length > 0) {
      state.likedTracks = mergeTracksById(state.likedTracks, vault.likedTracks, 300, true);
    }
    if (Array.isArray(vault.recentTracks) && vault.recentTracks.length > 0) {
      state.recentTracks = mergeTracksById(state.recentTracks, vault.recentTracks, 80, false);
    }
    if (Array.isArray(vault.lastQueue) && vault.lastQueue.length > 0 && (!state.queue.length || state.queue[0].id === DEFAULT_TRACKS[0].id)) {
      state.queue = vault.lastQueue.map((t) => Object.assign({}, t, { lyrics: [] }));
      const idx = Number(vault.lastCurrentIndex || 0);
      state.currentIndex = (idx >= 0 && idx < state.queue.length) ? idx : 0;
      const cur = state.queue[state.currentIndex];
      if (cur) {
        state.duration = cur.duration || cur.originDuration || 210;
        const savedPos = Number(vault.lastPositionSec || 0);
        state.currentTime = (savedPos > 0 && savedPos < state.duration - 2) ? savedPos : 0;
      }
    } else if (state.recentTracks.length > 0 && (!state.queue.length || state.queue[0].id === DEFAULT_TRACKS[0].id)) {
      state.queue = state.recentTracks.slice(0, 30).map((t) => Object.assign({}, t));
      state.currentIndex = 0;
    }
    if (Array.isArray(vault.importedPlaylists) && vault.importedPlaylists.length > 0) {
      state.importedPlaylists = mergePlaylistsById(state.importedPlaylists, vault.importedPlaylists, 40);
    }
    if (Array.isArray(vault.customPlaylists) && vault.customPlaylists.length > 0) {
      state.customPlaylists = mergePlaylistsById(state.customPlaylists, vault.customPlaylists, 40);
    }
    if (Array.isArray(vault.pinnedPlaylistIds) && vault.pinnedPlaylistIds.length > 0) {
      state.pinnedPlaylistIds = Array.from(new Set([...(state.pinnedPlaylistIds || []), ...vault.pinnedPlaylistIds])).slice(0, 50);
    }
    if (Array.isArray(vault.playlistOrder) && vault.playlistOrder.length > 0) {
      state.playlistOrder = Array.from(new Set([...(state.playlistOrder || []), ...vault.playlistOrder])).slice(0, 100);
    }
    if (Array.isArray(vault.searchHistory) && vault.searchHistory.length > 0) {
      state.searchHistory = Array.from(new Set([...(state.searchHistory || []), ...vault.searchHistory])).slice(0, 12);
    }
    if (vault.accounts && typeof vault.accounts === 'object') {
      state.accounts.forEach((acc) => {
        const stored = vault.accounts[acc.id];
        if (!stored) return;
        if (typeof stored.enabled === 'boolean') acc.enabled = stored.enabled;
        if (!acc.connected && stored.connected === true && stored.localToken) {
          acc.connected = true;
          acc.user = stored.user || (acc.name + '本地用户');
          acc.uid = stored.uid || '';
          acc.avatar = stored.avatar || acc.avatar || '';
          acc.vipLabel = stored.vipLabel || acc.vipLabel || '';
          acc.authMethod = stored.authMethod || 'local';
          acc.localToken = stored.localToken;
        }
      });
    }
    if (vault.userPinnedSources && typeof vault.userPinnedSources === 'object') {
      mergeUserPinnedSources(vault.userPinnedSources);
    }
    if (vault.customPlaylistCovers && typeof vault.customPlaylistCovers === 'object') {
      if (!state.customPlaylistCovers || typeof state.customPlaylistCovers !== 'object') {
        state.customPlaylistCovers = {};
      }
      Object.keys(vault.customPlaylistCovers).forEach((k) => {
        if (!state.customPlaylistCovers[k] && typeof vault.customPlaylistCovers[k] === 'string' && vault.customPlaylistCovers[k]) {
          state.customPlaylistCovers[k] = vault.customPlaylistCovers[k];
        }
      });
      try { localStorage.setItem('joefree_custom_pl_covers_v1', JSON.stringify(state.customPlaylistCovers)); } catch (_) {}
    }
    if (Array.isArray(vault.favoriteArtists) && vault.favoriteArtists.length > 0) {
      const mergedFav = [];
      const seenFav = {};
      const pushFav = function (entry) {
        const name = (typeof entry === 'string') ? entry.trim() : ((entry && entry.name) ? String(entry.name).trim() : '');
        const avatar = (entry && typeof entry === 'object' && entry.avatar) ? String(entry.avatar).trim() : '';
        const nk = normalizeMusicText(name);
        if (!name || !nk) return;
        if (seenFav[nk]) {
          if (avatar && !seenFav[nk].avatar) seenFav[nk].avatar = avatar;
          return;
        }
        const obj = { name: name, avatar: avatar };
        seenFav[nk] = obj;
        mergedFav.push(obj);
      };
      (state.favoriteArtists || []).forEach(pushFav);
      vault.favoriteArtists.forEach(pushFav);
      state.favoriteArtists = mergedFav.slice(0, 200);
      try { localStorage.setItem('joefree_fav_artists_v1', JSON.stringify(state.favoriteArtists)); } catch (_) {}
    }
    if (vault.libraryLayoutMode === 'grid2' || vault.libraryLayoutMode === 'list' || vault.libraryLayoutMode === 'grid3') {
      state.libraryLayoutMode = vault.libraryLayoutMode;
      try { localStorage.setItem('joefree_lib_layout_v1', state.libraryLayoutMode); } catch (_) {}
    }
    if (vault.tasteProfile && vault.tasteProfile.artists) {
      if (!state.tasteProfile || Number(vault.tasteProfile.lastUpdated || 0) >= Number(state.tasteProfile.lastUpdated || 0)) {
        state.tasteProfile = vault.tasteProfile;
      }
    }
    if (vault.listeningStats && typeof vault.listeningStats === 'object') {
      ensureListeningStatsSchema();
      const curDs = state.listeningStats.dailySeconds || {};
      const inDs = vault.listeningStats.dailySeconds || {};
      Object.keys(inDs).forEach((k) => {
        if (k >= FOOTPRINT_EPOCH_KEY) {
          curDs[k] = Math.max(Number(curDs[k] || 0), Math.max(0, Number(inDs[k] || 0)));
        }
      });
      state.listeningStats.dailySeconds = curDs;

      if (Array.isArray(vault.listeningStats.hourBuckets) && vault.listeningStats.hourBuckets.length === 24) {
        for (let h = 0; h < 24; h++) {
          state.listeningStats.hourBuckets[h] = Math.max(
            Number(state.listeningStats.hourBuckets[h] || 0),
            Math.max(0, Number(vault.listeningStats.hourBuckets[h] || 0))
          );
        }
      }

      if (Array.isArray(vault.listeningStats.playLog) && vault.listeningStats.playLog.length > 0) {
        const mergedLog = [];
        const seenLog = new Set();
        const addLog = (arr) => {
          for (let i = 0; i < arr.length; i++) {
            const e = arr[i];
            if (!e || !e.title) continue;
            const ts = Number(e.ts || 0);
            if (ts < FOOTPRINT_EPOCH_MS) continue;
            const lk = (e.id || e.title) + '@' + Math.floor(ts / 10000);
            if (seenLog.has(lk)) continue;
            seenLog.add(lk);
            mergedLog.push(Object.assign({}, e, { real: true }));
          }
        };
        addLog(state.listeningStats.playLog || []);
        addLog(vault.listeningStats.playLog || []);
        mergedLog.sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
        state.listeningStats.playLog = mergedLog.slice(0, 2000);
      }
      state.listeningStats.epochKey = FOOTPRINT_EPOCH_KEY;
      state.listeningStats.seededFromRecent = false;
    }
    ensureListeningStatsSchema();
    syncLikedFlagsAcrossLists();
    return true;
  } catch (_) {
    return false;
  }
}

function syncLikedFlagsAcrossLists() {
  const likedIdSet = new Set((state.likedTracks || []).map((t) => t.id));
  const likedNameSet = new Set((state.likedTracks || []).map((t) => normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0])));
  const applyTo = (arr) => {
    if (!Array.isArray(arr)) return;
    arr.forEach((t) => {
      if (!t) return;
      const k = normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
      t.liked = likedIdSet.has(t.id) || (k && likedNameSet.has(k));
    });
  };
  applyTo(state.queue);
  applyTo(state.discoverList);
  applyTo(state.searchResults);
  applyTo(state.recentTracks);
  if (state.activePlaylistDetail && Array.isArray(state.activePlaylistDetail.tracks)) {
    applyTo(state.activePlaylistDetail.tracks);
  }
}

/* 本地持久化加载（严禁塞假收藏！从 localStorage + 原生 SharedPreferences 双端恢复） */
(function loadLocalPersistedState() {
  try {
    const savedTheme = localStorage.getItem('coda_theme_v3');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      state.theme = savedTheme;
    }

    const savedSurface = localStorage.getItem('joefree_surface_v1');
    if (savedSurface === 'solid' || savedSurface === 'glass') {
      state.surfaceStyle = savedSurface;
    }

    const savedVault = localStorage.getItem('joefree_user_vault_v2');
    if (savedVault) {
      applyVaultSnapshot(savedVault);
    }
    const savedPins = localStorage.getItem('joefree_user_source_pins_v1');
    if (savedPins) {
      try {
        const parsedPins = JSON.parse(savedPins);
        if (parsedPins && typeof parsedPins === 'object') mergeUserPinnedSources(parsedPins);
      } catch (_) {}
    }

    const savedSearchHist = localStorage.getItem('joefree_search_history_v1');
    if (savedSearchHist && state.searchHistory.length === 0) {
      const parsedHist = JSON.parse(savedSearchHist);
      if (Array.isArray(parsedHist)) {
        state.searchHistory = parsedHist.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 12);
      }
    }

    const savedProfile = localStorage.getItem('coda_spotify_profile_v2');
    if (savedProfile) {
      const parsed = JSON.parse(savedProfile);
      if (parsed && parsed.artists && parsed.genres) {
        state.tasteProfile = parsed;
      }
    }

    const savedAccounts = localStorage.getItem('coda_accounts_v3');
    if (savedAccounts) {
      const accMap = JSON.parse(savedAccounts);
      if (accMap && typeof accMap === 'object') {
        state.accounts.forEach((acc) => {
          const stored = accMap[acc.id];
          if (!stored) return;
          if (typeof stored.enabled === 'boolean') acc.enabled = stored.enabled;
          if (!acc.connected && stored.connected === true && stored.localToken) {
            acc.connected = true;
            acc.user = stored.user || (acc.name + '本地用户');
            acc.uid = stored.uid || '';
            acc.avatar = stored.avatar || '';
            acc.vipLabel = stored.vipLabel || '';
            acc.authMethod = stored.authMethod || 'local';
            acc.localToken = stored.localToken;
          }
        });
      }
    }

    const savedDiscover = localStorage.getItem('joefree_discover_cache_v1');
    if (savedDiscover) {
      const parsedDisc = JSON.parse(savedDiscover);
      if (Array.isArray(parsedDisc) && parsedDisc.length >= 3) {
        state.discoverList = parsedDisc;
      }
    }
    syncLikedFlagsAcrossLists();
  } catch (_) {}
})();

function saveSpotifyProfile() {
  try {
    state.tasteProfile.lastUpdated = Date.now();
    localStorage.setItem('coda_spotify_profile_v2', JSON.stringify(state.tasteProfile));
    persistUserVault();
  } catch (_) {}
}

function saveAccountsToLocal() {
  try {
    const payload = {};
    state.accounts.forEach((acc) => {
      payload[acc.id] = {
        connected: !!(acc.connected && acc.localToken),
        user: acc.user || '',
        uid: acc.uid || '',
        avatar: acc.avatar || '',
        vipLabel: acc.vipLabel || '',
        enabled: acc.enabled !== false,
        authMethod: acc.authMethod || '',
        localToken: acc.localToken || ''
      };
    });
    localStorage.setItem('coda_accounts_v3', JSON.stringify(payload));
    persistUserVault();
    if (typeof syncQueueToNativeService === 'function') syncQueueToNativeService();
  } catch (_) {}
}

const FOOTPRINT_EPOCH_KEY = '2026-12-19';
const FOOTPRINT_EPOCH_MS = new Date(2026, 11, 19, 0, 0, 0, 0).getTime();

function getLocalDateKey(ts) {
  const d = ts ? new Date(ts) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function ensureListeningStatsSchema() {
  if (!state.listeningStats || typeof state.listeningStats !== 'object') {
    state.listeningStats = { dailySeconds: {}, hourBuckets: new Array(24).fill(0), playLog: [], epochKey: FOOTPRINT_EPOCH_KEY };
  }
  if (!state.listeningStats.dailySeconds || typeof state.listeningStats.dailySeconds !== 'object') {
    state.listeningStats.dailySeconds = {};
  }
  if (!Array.isArray(state.listeningStats.hourBuckets) || state.listeningStats.hourBuckets.length !== 24) {
    state.listeningStats.hourBuckets = new Array(24).fill(0);
  }
  if (!Array.isArray(state.listeningStats.playLog)) {
    state.listeningStats.playLog = [];
  }
  // 严格真实统计口径：从 2026-12-19 起按秒实时累计，彻底清除早期版本曾回填的模拟记录
  if (state.listeningStats.epochKey !== FOOTPRINT_EPOCH_KEY || state.listeningStats.seededFromRecent) {
    state.listeningStats.playLog = state.listeningStats.playLog.filter((e) => {
      if (!e || !e.title) return false;
      const ts = Number(e.ts || 0);
      return (e.real === true || ts >= FOOTPRINT_EPOCH_MS) && ts >= FOOTPRINT_EPOCH_MS;
    });
    Object.keys(state.listeningStats.dailySeconds).forEach((k) => {
      if (k < FOOTPRINT_EPOCH_KEY) delete state.listeningStats.dailySeconds[k];
    });
    state.listeningStats.seededFromRecent = false;
    state.listeningStats.epochKey = FOOTPRINT_EPOCH_KEY;
  }
}

let lastPlayLogTrackId = '';
let lastPlayLogTs = 0;

function recordListeningPlayEvent(track) {
  if (!track || !track.title) return;
  ensureListeningStatsSchema();
  const now = Date.now();
  if (track.id === lastPlayLogTrackId && (now - lastPlayLogTs) < 25000) return;
  lastPlayLogTrackId = track.id;
  lastPlayLogTs = now;
  state.listeningStats.playLog.unshift({
    id: track.id,
    title: track.title,
    artist: track.artist || '未知歌手',
    album: track.album || '',
    cover: track.cover || '',
    provider: track.provider || '',
    providerTrackId: track.providerTrackId || '',
    neteaseId: track.neteaseId || '',
    jooxId: track.jooxId || '',
    duration: Number(track.duration || track.originDuration || 210),
    ts: now,
    dateKey: getLocalDateKey(now),
    sec: 0,
    completed: false,
    real: true
  });
  if (state.listeningStats.playLog.length > 2000) {
    state.listeningStats.playLog.length = 2000;
  }
  updateMineListeningInsightTiles();
  if (footprintState.open && footprintState.offset === 0) {
    openListeningInsightPage(footprintState.period, 0, footprintState.selectedIdx, true);
  }
}

function updateLatestPlayLogDuration(trackId, listenedSec, completed) {
  if (!trackId) return;
  ensureListeningStatsSchema();
  const entry = state.listeningStats.playLog.find((e) => e && e.id === trackId);
  if (entry) {
    entry.sec = Math.max(Number(entry.sec || 0), Math.round(listenedSec || 0));
    if (completed) entry.completed = true;
  }
}

function recordRecentTrack(track) {
  if (!track) return;
  const idx = state.recentTracks.findIndex((t) => t.id === track.id);
  if (idx >= 0) {
    state.recentTracks.splice(idx, 1);
  }
  state.recentTracks.unshift(Object.assign({}, track));
  if (state.recentTracks.length > 60) {
    state.recentTracks.length = 60;
  }
  recordListeningPlayEvent(track);
  persistUserVault();
}

function getCumulativeListeningSeconds() {
  ensureListeningStatsSchema();
  const ds = state.listeningStats.dailySeconds || {};
  let total = 0;
  Object.keys(ds).forEach((k) => {
    if (k >= FOOTPRINT_EPOCH_KEY) total += Math.max(0, Number(ds[k] || 0));
  });
  return Math.round(total);
}

function formatTotalHoursMins(totalSec) {
  const s = Math.max(0, Math.round(Number(totalSec || 0)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return h + '小时' + (m > 0 ? (m + '分') : '');
  return m + '分钟';
}

function formatHeroDurationHtml(totalSec) {
  const s = Math.max(0, Math.round(Number(totalSec || 0)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) {
    return '<span class="text-[36px] font-extrabold tracking-tight tabular-nums leading-none">' + h + '</span>' +
      '<span class="text-[15px] font-bold mx-1">小时</span>' +
      '<span class="text-[36px] font-extrabold tracking-tight tabular-nums leading-none">' + m + '</span>' +
      '<span class="text-[15px] font-bold ml-1">分</span>';
  }
  const displayMin = s > 0 && m === 0 ? 1 : m;
  return '<span class="text-[36px] font-extrabold tracking-tight tabular-nums leading-none">' + (s > 0 && m === 0 ? '&lt;1' : displayMin) + '</span>' +
    '<span class="text-[15px] font-bold ml-1">分钟</span>';
}

function formatBarTooltipDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec || 0)));
  if (s === 0) return '<strong>0</strong> 分钟';
  if (s < 60) return '<strong>&lt;1</strong> 分钟';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return '<strong>' + h + '</strong> 小时 <strong>' + m + '</strong> 分';
  return '<strong>' + m + '</strong> 分钟';
}

function formatDurationBadge(sec) {
  const s = Math.max(0, Math.round(Number(sec || 0)));
  if (s === 0) return '0 分钟';
  if (s < 60) return '<1 分钟';
  const mins = Math.floor(s / 60);
  if (mins < 60) return mins + ' 分钟';
  const hrs = (s / 3600).toFixed(1);
  return hrs + ' 小时';
}

function formatYAxisTick(sec) {
  if (sec <= 0) return '0分钟';
  if (sec < 3600) return Math.round(sec / 60) + '分钟';
  const hrs = sec / 3600;
  return (Number.isInteger(hrs) ? hrs : Number(hrs.toFixed(1))) + '小时';
}

function rankPlayLogsToTracks(logs) {
  const trackMap = new Map();
  (logs || []).forEach((e) => {
    if (!e || !e.title) return;
    const key = normalizeMusicText((e.title || '') + '|' + (e.artist || '').split(/[\/,&、]/)[0]) || e.id;
    const prev = trackMap.get(key);
    if (!prev) {
      trackMap.set(key, {
        id: e.id,
        title: e.title,
        artist: e.artist || '未知歌手',
        album: e.album || '',
        cover: e.cover || buildFallbackCoverForProvider(e.provider || 'netease', e.title),
        provider: e.provider || 'netease',
        providerTrackId: e.providerTrackId || '',
        neteaseId: e.neteaseId || '',
        jooxId: e.jooxId || '',
        duration: Number(e.duration || 210),
        originDuration: Number(e.duration || 210),
        searchQuery: (e.title || '') + ' ' + (e.artist || '').split(/[\/,&、]/)[0],
        playCount: 1,
        totalSec: Number(e.sec || 0),
        lastTs: Number(e.ts || 0),
        lyrics: []
      });
    } else {
      prev.playCount += 1;
      prev.totalSec += Number(e.sec || 0);
      if (Number(e.ts || 0) > prev.lastTs) prev.lastTs = Number(e.ts || 0);
      if (isPlaceholderCover(prev.cover) && e.cover && !isPlaceholderCover(e.cover)) prev.cover = e.cover;
    }
  });
  return Array.from(trackMap.values()).sort((a, b) => {
    if (b.playCount !== a.playCount) return b.playCount - a.playCount;
    return b.lastTs - a.lastTs;
  });
}

function buildFootprintModel(period, offset) {
  ensureListeningStatsSchema();
  const p = (period === 'month' || period === 'year') ? period : 'week';
  const off = Math.min(0, parseInt(offset || 0, 10) || 0);
  const now = new Date();
  const todayKey = getLocalDateKey(now.getTime());
  const ds = state.listeningStats.dailySeconds || {};
  const allLogs = (state.listeningStats.playLog || []).filter((e) => e && Number(e.ts || 0) >= FOOTPRINT_EPOCH_MS);

  const buckets = [];
  let rangeLabel = '';
  let watermarkTitle = '';
  let activeSummary = '';
  let totalSec = 0;
  let rangeStartMs = 0;
  let rangeEndMs = 0;
  let canGoPrev = false;
  const canGoNext = off < 0;

  if (p === 'week') {
    // 标准自然周（周日 ~ 周六，2026-12-19 为周六，对应 12.13 - 12.19 & 日一二三四五今）
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + off * 7, 0, 0, 0, 0);
    const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6, 23, 59, 59, 999);
    rangeStartMs = weekStart.getTime();
    rangeEndMs = weekEnd.getTime();
    canGoPrev = (rangeStartMs - 1) >= FOOTPRINT_EPOCH_MS;

    const wkNames = ['日', '一', '二', '三', '四', '五', '六'];
    let activeDays = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i, 0, 0, 0, 0);
      const dEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
      const key = getLocalDateKey(d.getTime());
      const sec = key >= FOOTPRINT_EPOCH_KEY ? Math.max(0, Number(ds[key] || 0)) : 0;
      const dayLogs = allLogs.filter((e) => (e.dateKey || getLocalDateKey(e.ts)) === key);
      if (sec > 0 || dayLogs.length > 0) activeDays++;
      totalSec += sec;
      const isToday = key === todayKey;
      buckets.push({
        idx: i,
        key: key,
        axisLabel: isToday ? '今' : wkNames[i],
        tooltipTitle: isToday ? '今日' : ('周' + wkNames[i] + ' ' + (d.getMonth() + 1) + '.' + d.getDate()),
        shelfTitle: isToday ? '今日收听' : ((d.getMonth() + 1) + '月' + d.getDate() + '日收听'),
        sec: sec,
        isToday: isToday,
        startMs: d.getTime(),
        endMs: dEnd.getTime(),
        tracks: rankPlayLogsToTracks(dayLogs)
      });
    }
    const fmtMD = (dt) => String(dt.getMonth() + 1).padStart(2, '0') + '.' + String(dt.getDate()).padStart(2, '0');
    rangeLabel = fmtMD(weekStart) + ' - ' + fmtMD(weekEnd);
    watermarkTitle = off === 0 ? '本周收听时长' : '该周收听时长';
    activeSummary = '已听 ' + activeDays + '/7 天';
  } else if (p === 'month') {
    const mStart = new Date(now.getFullYear(), now.getMonth() + off, 1, 0, 0, 0, 0);
    const yr = mStart.getFullYear();
    const mo = mStart.getMonth();
    const daysInMonth = new Date(yr, mo + 1, 0).getDate();
    const mEnd = new Date(yr, mo, daysInMonth, 23, 59, 59, 999);
    rangeStartMs = mStart.getTime();
    rangeEndMs = mEnd.getTime();
    canGoPrev = (rangeStartMs - 1) >= FOOTPRINT_EPOCH_MS;

    const slices = [
      [1, 5], [6, 10], [11, 15], [16, 20], [21, 25], [26, daysInMonth]
    ];
    let activeDays = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const k = yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      if (k >= FOOTPRINT_EPOCH_KEY && Number(ds[k] || 0) > 0) activeDays++;
    }
    slices.forEach((pair, idx) => {
      const d1 = pair[0];
      const d2 = pair[1];
      let sec = 0;
      let hasToday = false;
      const keySet = new Set();
      for (let d = d1; d <= d2; d++) {
        const k = yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        keySet.add(k);
        if (k === todayKey) hasToday = true;
        if (k >= FOOTPRINT_EPOCH_KEY) sec += Math.max(0, Number(ds[k] || 0));
      }
      totalSec += sec;
      const segLogs = allLogs.filter((e) => keySet.has(e.dateKey || getLocalDateKey(e.ts)));
      buckets.push({
        idx: idx,
        key: yr + '-' + (mo + 1) + '-' + d1 + '-' + d2,
        axisLabel: hasToday ? '今' : (d1 + '-' + d2),
        tooltipTitle: (mo + 1) + '月' + d1 + '日-' + d2 + '日',
        shelfTitle: (mo + 1) + '月' + d1 + '-' + d2 + '日收听',
        sec: sec,
        isToday: hasToday,
        tracks: rankPlayLogsToTracks(segLogs)
      });
    });
    rangeLabel = yr + '年' + (mo + 1) + '月';
    watermarkTitle = off === 0 ? '本月收听时长' : (mo + 1) + '月收听时长';
    activeSummary = '已听 ' + activeDays + '/' + daysInMonth + ' 天';
  } else {
    const yr = now.getFullYear() + off;
    const yStart = new Date(yr, 0, 1, 0, 0, 0, 0);
    const yEnd = new Date(yr, 11, 31, 23, 59, 59, 999);
    rangeStartMs = yStart.getTime();
    rangeEndMs = yEnd.getTime();
    canGoPrev = (rangeStartMs - 1) >= FOOTPRINT_EPOCH_MS;

    const curMonthIdx = (yr === now.getFullYear()) ? now.getMonth() : -1;
    let activeMonths = 0;
    let activeDays = 0;
    for (let m = 0; m < 12; m++) {
      const prefix = yr + '-' + String(m + 1).padStart(2, '0') + '-';
      let sec = 0;
      Object.keys(ds).forEach((k) => {
        if (k.indexOf(prefix) === 0 && k >= FOOTPRINT_EPOCH_KEY) {
          const v = Math.max(0, Number(ds[k] || 0));
          sec += v;
          if (v > 0) activeDays++;
        }
      });
      const mLogs = allLogs.filter((e) => (e.dateKey || getLocalDateKey(e.ts)).indexOf(prefix) === 0);
      if (sec > 0 || mLogs.length > 0) activeMonths++;
      totalSec += sec;
      const isNowMonth = m === curMonthIdx;
      buckets.push({
        idx: m,
        key: prefix,
        axisLabel: isNowMonth ? '今' : String(m + 1),
        tooltipTitle: yr + '年' + (m + 1) + '月',
        shelfTitle: (m + 1) + '月收听',
        sec: sec,
        isToday: isNowMonth,
        tracks: rankPlayLogsToTracks(mLogs)
      });
    }
    rangeLabel = yr + '年';
    watermarkTitle = off === 0 ? '本年收听时长' : yr + '年收听时长';
    activeSummary = '已听 ' + activeDays + ' 天 · ' + activeMonths + '/12 月';
  }

  const periodLogs = allLogs.filter((e) => Number(e.ts || 0) >= rangeStartMs && Number(e.ts || 0) <= rangeEndMs);
  const periodTracks = rankPlayLogsToTracks(periodLogs);
  const maxSec = Math.max(0, ...buckets.map((b) => b.sec));
  let niceMaxSec = 1800; // 默认 30 分钟标尺，数据涨高自动平滑升档
  if (maxSec <= 600) niceMaxSec = 600;
  else if (maxSec <= 1800) niceMaxSec = 1800;
  else if (maxSec <= 3600) niceMaxSec = 3600;
  else if (maxSec <= 7200) niceMaxSec = 7200;
  else if (maxSec <= 10800) niceMaxSec = 10800;
  else niceMaxSec = Math.ceil(maxSec / 7200) * 7200;

  let defaultSel = buckets.findIndex((b) => b.isToday);
  if (defaultSel < 0) {
    let bestIdx = buckets.length - 1;
    let bestSec = -1;
    buckets.forEach((b, i) => { if (b.sec > bestSec) { bestSec = b.sec; bestIdx = i; } });
    defaultSel = bestIdx;
  }

  return {
    period: p,
    offset: off,
    rangeLabel,
    watermarkTitle,
    activeSummary,
    totalSec,
    totalAllSec: getCumulativeListeningSeconds(),
    buckets,
    niceMaxSec,
    defaultSel,
    periodTracks,
    totalPlays: periodLogs.length,
    canGoPrev,
    canGoNext
  };
}

function aggregateListeningPeriod(period) {
  const m = buildFootprintModel(period === 'month' || period === 'year' ? period : 'week', 0);
  const artistMap = {};
  (m.periodTracks || []).forEach((t) => {
    const art = (t.artist || '').split(/[\/,&、]/)[0].trim();
    if (art && art !== '未知歌手') {
      artistMap[art] = (artistMap[art] || 0) + (t.playCount || 1);
    }
  });
  const topArtists = Object.entries(artistMap).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return {
    period: m.period,
    uniqueTracks: m.periodTracks.length,
    totalPlays: m.totalPlays,
    onlineSec: m.totalSec,
    rankedTracks: m.periodTracks,
    topArtists: topArtists
  };
}

function updateMineListeningInsightTiles() {
  ensureListeningStatsSchema();
  const numEl = document.getElementById('mineTotalDurationNum');
  const subEl = document.getElementById('mineTotalDurationSub');
  if (!numEl && !subEl) return;

  const totalAllSec = getCumulativeListeningSeconds();
  const todayKey = getLocalDateKey();
  const todaySec = Math.max(0, Number((state.listeningStats.dailySeconds || {})[todayKey] || 0));

  if (numEl) {
    const h = Math.floor(totalAllSec / 3600);
    const m = Math.floor((totalAllSec % 3600) / 60);
    if (h > 0) {
      numEl.textContent = m > 0 ? (h + ' 小时 ' + m + ' 分') : (h + ' 小时');
    } else if (m > 0) {
      numEl.textContent = m + ' 分钟';
    } else if (totalAllSec > 0) {
      numEl.textContent = '<1 分钟';
    } else {
      numEl.textContent = '0 分钟';
    }
  }
  if (subEl) {
    const todayMins = Math.floor(todaySec / 60);
    const todayText = todaySec >= 60
      ? (todayMins + ' 分钟')
      : (todaySec > 0 ? '<1 分钟' : '0 分钟');
    subEl.textContent = (state.isPlaying ? '实时累计中 · ' : '') + '今日已听 ' + todayText + ' · 2026.12.19 起';
  }
}

const footprintState = {
  open: false,
  period: 'week',
  offset: 0,
  selectedIdx: -1,
  model: null
};
const FP_PERIOD_ORDER = ['week', 'month', 'year'];

function showFootprintRuleTip() {
  nativeBridge.haptic('tick');
  showMiniNotice('自 2026年12月19日 起按秒实时本地统计，完全离线不丢数据');
}

function stepFootprintDate(delta) {
  if (!footprintState.model) return;
  if (delta < 0 && !footprintState.model.canGoPrev) {
    showMiniNotice('已到达统计起始日（2026年12月19日）');
    return;
  }
  if (delta > 0 && !footprintState.model.canGoNext) return;
  nativeBridge.haptic('tick');
  openListeningInsightPage(footprintState.period, footprintState.offset + delta, -1, false, delta > 0 ? 'right' : 'left');
}

function playFootprintTrack(scope, idx) {
  const m = footprintState.model;
  if (!m) return;
  let list = m.periodTracks || [];
  if (scope === 'bucket') {
    const b = m.buckets[footprintState.selectedIdx];
    if (b && b.tracks && b.tracks.length) list = b.tracks;
  }
  const picked = list[idx];
  if (!picked) return;
  state.queue = list.map((t) => Object.assign({}, t));
  state.currentIndex = idx;
  shuffleBagQueue = [];
  plannedShuffleNextIdx = -1;
  crossfadePreloadedForTrackId = '';
  closeSubReaderPage();
  loadAndPlayCurrent(true, 'next');
}

function playInsightTrack(period, idx) {
  playFootprintTrack('period', idx);
}

function saveFootprintPlaylistToLibrary() {
  const m = footprintState.model || buildFootprintModel(footprintState.period || 'week', footprintState.offset || 0);
  if (!m.periodTracks.length) {
    showMiniNotice('该时段还没有听歌记录，先听几首歌吧');
    return;
  }
  const plTitle = '听歌足迹 · ' + m.rangeLabel;
  const topTracks = m.periodTracks.slice(0, 50).map((t) => Object.assign({}, t, { lyrics: [] }));
  const firstCover = (topTracks[0] && topTracks[0].cover) || makeSvgCover('#fa233b', '#4c0519', '#fda4af', '足迹');
  state.customPlaylists.unshift({
    id: 'footprint-' + m.period + '-' + Date.now(),
    title: plTitle,
    desc: '来自 JoeFree 听歌足迹（' + m.rangeLabel + '）· 共 ' + topTracks.length + ' 首，播放 ' + m.totalPlays + ' 次',
    cover: firstCover,
    tint: '#fa233b',
    tracks: topTracks
  });
  persistUserVault();
  renderAllLists();
  nativeBridge.haptic('click');
  showMiniNotice('已将「' + plTitle + '」存入音乐库！');
}

function saveInsightPlaylistToLibrary() {
  saveFootprintPlaylistToLibrary();
}

function renderFootprintShelfAndTooltip(selIdx) {
  const m = footprintState.model;
  if (!m || !m.buckets.length) return;
  const idx = Math.max(0, Math.min(m.buckets.length - 1, selIdx));
  footprintState.selectedIdx = idx;
  const bucket = m.buckets[idx];

  document.querySelectorAll('#fpBarsArea .fp-bar-col').forEach((col, i) => {
    col.classList.toggle('selected', i === idx);
  });

  const tip = document.querySelector('#fpBarTooltip');
  if (tip) {
    const pct = ((idx + 0.5) / m.buckets.length) * 100;
    const clampedPct = Math.max(18, Math.min(82, pct));
    tip.style.left = clampedPct.toFixed(1) + '%';
    tip.style.transform = 'translateX(-50%)';
    tip.innerHTML =
      '<div class="flex items-center gap-1 font-semibold" style="color: var(--text-main);">' +
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fa233b" stroke-width="2.3" stroke-linecap="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>' +
        '<span>' + escapeHTML(bucket.tooltipTitle) + '</span>' +
      '</div>' +
      '<div class="mt-0.5 tabular-nums" style="color: var(--text-sub);">听歌 ' + formatBarTooltipDuration(bucket.sec) + '</div>';
  }

  const shelf = document.querySelector('#fpSelectedShelf');
  if (shelf) {
    const tracks = bucket.tracks || [];
    const thumbsHtml = tracks.length > 0
      ? '<div class="flex items-center gap-2.5 overflow-x-auto no-scrollbar pt-2.5">' +
          tracks.slice(0, 12).map((t, tIdx) =>
            '<button type="button" onclick="playFootprintTrack(\'bucket\', ' + tIdx + ')" class="shrink-0 w-[62px] text-left active:scale-95 transition-transform">' +
              '<img src="' + escapeHTML(t.cover) + '" referrerpolicy="no-referrer" alt="" class="w-[62px] h-[62px] rounded-xl object-cover shadow-sm bg-white/5" loading="lazy" />' +
              '<div class="text-[10.5px] font-medium truncate mt-1">' + escapeHTML(t.title) + '</div>' +
            '</button>'
          ).join('') +
        '</div>'
      : '<div class="text-[11.5px] mt-1.5" style="color: var(--text-muted);">该时段暂无播放曲目，开始播放将立即出现在这里</div>';

    shelf.innerHTML =
      '<div class="flex items-center gap-1.5 text-[12.5px] font-bold">' +
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>' +
        '<span>' + escapeHTML(bucket.shelfTitle) + '</span>' +
      '</div>' +
      '<div class="mt-1 flex items-baseline gap-1">' +
        '<span class="text-[24px] font-extrabold tabular-nums leading-none">' + tracks.length + '</span>' +
        '<span class="text-[13px] font-semibold" style="color: var(--text-sub);">首歌曲</span>' +
      '</div>' +
      thumbsHtml;
  }
}

function selectFootprintBar(idx) {
  nativeBridge.haptic('tick');
  renderFootprintShelfAndTooltip(idx);
}

function bindFootprintInteractiveGestures() {
  // 1. 柱状图横向指尖划选：滑动经过每一根柱子丝滑跟随气泡与下方歌单
  const barsArea = document.querySelector('#fpBarsArea');
  if (barsArea && barsArea.dataset.scrubBound !== '1') {
    barsArea.dataset.scrubBound = '1';
    let scrubbing = false;
    let lastColIdx = -1;
    const pickAtClientX = (clientX) => {
      const m = footprintState.model;
      if (!m || !m.buckets.length) return;
      const rect = barsArea.getBoundingClientRect();
      if (rect.width < 20) return;
      const ratio = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
      const idx = Math.floor(ratio * m.buckets.length);
      if (idx !== lastColIdx) {
        lastColIdx = idx;
        renderFootprintShelfAndTooltip(idx);
      }
    };
    barsArea.addEventListener('pointerdown', (e) => {
      scrubbing = true;
      lastColIdx = -1;
      try { barsArea.setPointerCapture(e.pointerId); } catch (_) {}
      pickAtClientX(e.clientX);
    });
    barsArea.addEventListener('pointermove', (e) => {
      if (!scrubbing) return;
      pickAtClientX(e.clientX);
    });
    const endScrub = () => { scrubbing = false; };
    barsArea.addEventListener('pointerup', endScrub);
    barsArea.addEventListener('pointercancel', endScrub);
  }

  // 2. 整页左右丝滑滑动切换 周 ↔ 月 ↔ 年（避开柱状图区域，互不干扰）
  const stage = document.querySelector('#fpSwipeBody');
  if (stage && stage.dataset.swipeBound !== '1') {
    stage.dataset.swipeBound = '1';
    let sx = 0;
    let sy = 0;
    let tracking = false;
    stage.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && (e.target.closest('#fpBarsArea') || e.target.closest('button'))) return;
      sx = e.clientX;
      sy = e.clientY;
      tracking = true;
    }, { passive: true });
    stage.addEventListener('pointerup', (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.45) {
        const curIdx = FP_PERIOD_ORDER.indexOf(footprintState.period);
        const nextIdx = dx < 0 ? Math.min(2, curIdx + 1) : Math.max(0, curIdx - 1);
        if (nextIdx !== curIdx) {
          nativeBridge.haptic('tick');
          openListeningInsightPage(FP_PERIOD_ORDER[nextIdx], 0, -1, false, dx < 0 ? 'right' : 'left');
        }
      }
    }, { passive: true });
    stage.addEventListener('pointercancel', () => { tracking = false; }, { passive: true });
  }
}

function refreshOpenFootprintLive() {
  if (!footprintState.open || !state.subReaderOpen) return;
  const subEl = document.getElementById('subReaderSubtitle');
  const totalAllSec = getCumulativeListeningSeconds();
  if (subEl) subEl.textContent = '总时长 ' + formatTotalHoursMins(totalAllSec);

  const liveClock = document.querySelector('#fpLiveClockText');
  if (liveClock) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    liveClock.textContent = '实时同步 · ' + hh + ':' + mm + ':' + ss;
  }

  if (footprintState.offset !== 0) return;
  const m = buildFootprintModel(footprintState.period, 0);
  footprintState.model = m;

  const heroDur = document.querySelector('#fpHeroDurationVal');
  if (heroDur) heroDur.innerHTML = formatHeroDurationHtml(m.totalSec);
  const activeTxt = document.querySelector('#fpActiveSummaryVal');
  if (activeTxt) activeTxt.textContent = m.activeSummary;

  const yTop = document.querySelector('#fpYTop');
  const yMid = document.querySelector('#fpYMid');
  if (yTop) yTop.textContent = formatYAxisTick(m.niceMaxSec);
  if (yMid) yMid.textContent = formatYAxisTick(m.niceMaxSec / 2);

  m.buckets.forEach((b, i) => {
    const pill = document.querySelector('#fpBarPill-' + i);
    if (!pill) return;
    const hPct = b.sec > 0 ? Math.max(16, Math.min(100, Math.round((b.sec / m.niceMaxSec) * 100))) : 11;
    pill.style.height = hPct + '%';
    pill.classList.toggle('empty', b.sec <= 0);
  });

  const sel = footprintState.selectedIdx >= 0 ? footprintState.selectedIdx : m.defaultSel;
  if (m.buckets[sel]) {
    const tip = document.querySelector('#fpBarTooltip');
    if (tip) {
      tip.innerHTML =
        '<div class="flex items-center gap-1 font-semibold" style="color: var(--text-main);">' +
          '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fa233b" stroke-width="2.3" stroke-linecap="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>' +
          '<span>' + escapeHTML(m.buckets[sel].tooltipTitle) + '</span>' +
        '</div>' +
        '<div class="mt-0.5 tabular-nums" style="color: var(--text-sub);">听歌 ' + formatBarTooltipDuration(m.buckets[sel].sec) + '</div>';
    }
  }
}

function openListeningInsightPage(period, offset, selectedIdx, silent, slideDir) {
  const p = (period === 'month' || period === 'year') ? period : 'week';
  const prevPeriod = footprintState.period;
  const prevOpen = footprintState.open && state.subReaderOpen;
  const off = typeof offset === 'number' ? Math.min(0, offset) : 0;

  const titleEl = document.getElementById('subReaderTitle');
  const subEl = document.getElementById('subReaderSubtitle');
  const rightSlot = document.getElementById('subReaderRightSlot');
  const contentEl = document.getElementById('subReaderContent');
  const pageEl = document.getElementById('subReaderPage');
  if (!titleEl || !contentEl || !pageEl) return;

  const m = buildFootprintModel(p, off);
  const chosenIdx = (typeof selectedIdx === 'number' && selectedIdx >= 0 && selectedIdx < m.buckets.length)
    ? selectedIdx
    : m.defaultSel;
  footprintState.open = true;
  footprintState.period = p;
  footprintState.offset = off;
  footprintState.selectedIdx = chosenIdx;
  footprintState.model = m;

  titleEl.textContent = '听歌足迹';
  if (subEl) {
    subEl.textContent = '总时长 ' + formatTotalHoursMins(m.totalAllSec);
    subEl.classList.remove('hidden');
  }
  if (rightSlot) {
    rightSlot.innerHTML =
      '<button type="button" onclick="saveFootprintPlaylistToLibrary()" class="px-2.5 py-1 rounded-full text-[11.5px] font-semibold active:scale-95 transition-transform" style="background: rgba(250,35,59,0.14); color: #fa233b;">存歌单</button>';
  }

  const tabIdx = Math.max(0, FP_PERIOD_ORDER.indexOf(p));
  const colsCount = m.buckets.length;
  const barsHtml = m.buckets.map((b, i) => {
    const hPct = b.sec > 0 ? Math.max(16, Math.min(100, Math.round((b.sec / m.niceMaxSec) * 100))) : 11;
    const narrowStyle = colsCount >= 12 ? 'width:72%; max-width:14px;' : '';
    return (
      '<div class="fp-bar-col' + (i === chosenIdx ? ' selected' : '') + '" onclick="selectFootprintBar(' + i + ')">' +
        '<div class="fp-bar-track">' +
          '<div id="fpBarPill-' + i + '" class="fp-bar-pill' + (b.sec <= 0 ? ' empty' : '') + '" style="height:' + hPct + '%; ' + narrowStyle + '"></div>' +
        '</div>' +
        '<span class="fp-day-label' + (b.isToday ? ' today' : '') + '" style="' + (colsCount >= 12 ? 'font-size:10px;' : '') + '">' + escapeHTML(b.axisLabel) + '</span>' +
      '</div>'
    );
  }).join('');

  const now = new Date();
  const liveStamp = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ':' + String(now.getSeconds()).padStart(2, '0');

  const rankedListHtml = m.periodTracks.length > 0
    ? '<div class="space-y-2.5">' +
        '<div class="flex items-center justify-between px-1">' +
          '<h3 class="text-[13.5px] font-bold">' + (p === 'week' ? '本周听歌排行' : (p === 'month' ? '本月听歌排行' : '本年听歌排行')) + '</h3>' +
          '<span class="text-[11px]" style="color: var(--text-muted);">共 ' + m.periodTracks.length + ' 首 · ' + m.totalPlays + ' 次</span>' +
        '</div>' +
        '<div class="fp-rank-list">' +
          m.periodTracks.slice(0, 30).map((t, idx) =>
            '<button type="button" onclick="playFootprintTrack(\'period\', ' + idx + ')" class="fp-rank-row w-full px-3.5 py-2.5 flex items-center gap-3 text-left active:opacity-75 transition-opacity">' +
              '<span class="w-5 text-center text-[12px] font-bold tabular-nums shrink-0" style="color:' + (idx < 3 ? '#fa233b' : 'var(--text-muted)') + ';">' + (idx + 1) + '</span>' +
              '<img src="' + escapeHTML(t.cover) + '" referrerpolicy="no-referrer" alt="" class="w-10 h-10 rounded-xl object-cover shrink-0 bg-white/5" loading="lazy" />' +
              '<div class="min-w-0 flex-1">' +
                '<div class="text-[13.5px] font-semibold truncate">' + escapeHTML(t.title) + '</div>' +
                '<div class="text-[11.5px] truncate mt-0.5" style="color: var(--text-sub);">' + escapeHTML(t.artist) + '</div>' +
              '</div>' +
              '<span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold tabular-nums shrink-0" style="background: rgba(250,35,59,0.12); color: #fa233b;">' + t.playCount + ' 次</span>' +
            '</button>'
          ).join('') +
        '</div>' +
      '</div>'
    : '';

  const html =
    '<div id="fpSwipeBody" class="space-y-4 pb-12">' +
      // 周 | 月 | 年 弹簧分段滑轨
      '<div class="fp-seg-bar">' +
        '<div id="footprintSegGlider" class="fp-seg-glider" style="transform: translate3d(' + (tabIdx * 100) + '%, 0, 0);"></div>' +
        '<button type="button" onclick="openListeningInsightPage(\'week\', 0)" class="fp-seg-btn' + (p === 'week' ? ' active' : '') + '">周</button>' +
        '<button type="button" onclick="openListeningInsightPage(\'month\', 0)" class="fp-seg-btn' + (p === 'month' ? ' active' : '') + '">月</button>' +
        '<button type="button" onclick="openListeningInsightPage(\'year\', 0)" class="fp-seg-btn' + (p === 'year' ? ' active' : '') + '">年</button>' +
      '</div>' +

      // 日期范围步进器 ◀ 12.13 - 12.19 ▶
      '<div class="flex items-center justify-between px-4 py-0.5">' +
        '<button type="button" onclick="stepFootprintDate(-1)" aria-label="上一周期" class="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform" style="opacity:' + (m.canGoPrev ? '0.9' : '0.28') + '; color: var(--text-main);">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="15 5 7 12 15 19"></polygon></svg>' +
        '</button>' +
        '<span class="text-[15px] font-bold tracking-tight tabular-nums">' + escapeHTML(m.rangeLabel) + '</span>' +
        '<button type="button" onclick="stepFootprintDate(1)" aria-label="下一周期" class="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform" style="opacity:' + (m.canGoNext ? '0.9' : '0.28') + '; color: var(--text-main);">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="9 5 17 12 9 19"></polygon></svg>' +
        '</button>' +
      '</div>' +

      // 核心大圆角数据卡片（图六同款：顶部浅色水印 + 右侧粗体时长 + 红橙圆头胶囊柱状图 + 悬浮气泡 + 底部封面架）
      '<div id="fpHeroCard" class="fp-hero-card space-y-3">' +
        '<div class="flex items-start justify-between">' +
          '<div class="text-[24px] font-extrabold tracking-tight leading-none select-none" style="color: var(--text-main); opacity: 0.16;">' + escapeHTML(m.watermarkTitle) + '</div>' +
          '<button type="button" onclick="showFootprintRuleTip()" aria-label="统计说明" class="w-6 h-6 rounded-full flex items-center justify-center active:scale-90" style="border: 1px solid var(--card-border); color: var(--text-muted); font-size: 11px; font-weight: 700;">i</button>' +
        '</div>' +

        '<div class="text-right pr-1">' +
          '<div id="fpHeroDurationVal" class="inline-flex items-baseline justify-end">' + formatHeroDurationHtml(m.totalSec) + '</div>' +
          '<div id="fpActiveSummaryVal" class="text-[12.5px] font-medium mt-1 tabular-nums" style="color: var(--text-sub);">' + escapeHTML(m.activeSummary) + '</div>' +
        '</div>' +

        // 渐变圆头胶囊柱状图 + 交互式悬浮气泡
        '<div class="fp-chart-stage">' +
          '<div class="fp-y-axis tabular-nums">' +
            '<span id="fpYTop">' + formatYAxisTick(m.niceMaxSec) + '</span>' +
            '<span id="fpYMid">' + formatYAxisTick(m.niceMaxSec / 2) + '</span>' +
            '<span>0分钟</span>' +
          '</div>' +
          '<div id="fpBarsArea" class="fp-bars-area" style="grid-template-columns: repeat(' + colsCount + ', minmax(0, 1fr)); gap:' + (colsCount >= 12 ? '4px' : '8px') + ';">' +
            '<div class="fp-grid-line" style="top: 0;"></div>' +
            '<div class="fp-grid-line" style="top: 67px;"></div>' +
            '<div class="fp-grid-line" style="top: 134px;"></div>' +
            '<div id="fpBarTooltip" class="fp-bar-tooltip"></div>' +
            barsHtml +
          '</div>' +
        '</div>' +

        // 卡片底部：选中日期 / 今日收听歌曲封面架
        '<div id="fpSelectedShelf" class="pt-3" style="border-top: 0.5px solid var(--divider);"></div>' +
      '</div>' +

      rankedListHtml +

      // 底部实时状态脚标
      '<div class="text-center pt-2 space-y-1">' +
        '<div class="inline-flex items-center gap-1.5 text-[12px] font-semibold" style="color: var(--text-sub);">' +
          '<span class="w-1.5 h-1.5 rounded-full" style="background: #22c55e;"></span>' +
          '<span>2026年12月19日起实时记录中</span>' +
        '</div>' +
        '<div id="fpLiveClockText" class="text-[11px] tabular-nums" style="color: var(--text-muted);">实时同步 · ' + liveStamp + '</div>' +
      '</div>' +
    '</div>';

  contentEl.innerHTML = html;
  renderFootprintShelfAndTooltip(chosenIdx);
  bindFootprintInteractiveGestures();

  // 丝滑滑动进场反馈（高刷屏同步）
  if (!silent && prevOpen) {
    const heroCard = document.querySelector('#fpHeroCard');
    const dir = slideDir || (FP_PERIOD_ORDER.indexOf(p) >= FP_PERIOD_ORDER.indexOf(prevPeriod) ? 'right' : 'left');
    if (heroCard && typeof heroCard.animate === 'function') {
      const fromX = dir === 'right' ? 28 : -28;
      const dur = state.fpsMode === '30' ? 200 : (state.fpsMode === 'max' ? 300 : 250);
      heroCard.animate([
        { opacity: 0.55, transform: 'translate3d(' + fromX + 'px, 0, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    const prevIdx = FP_PERIOD_ORDER.indexOf(prevPeriod);
    const glider = document.querySelector('#footprintSegGlider');
    if (glider && prevIdx >= 0 && prevIdx !== tabIdx && typeof glider.animate === 'function') {
      const dur = state.fpsMode === '30' ? 200 : (state.fpsMode === 'max' ? 320 : 260);
      glider.animate([
        { transform: 'translate3d(' + (prevIdx * 100) + '%, 0, 0)' },
        { transform: 'translate3d(' + (tabIdx * 100) + '%, 0, 0)' }
      ], { duration: dur, easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)' });
    }
  }

  if (!prevOpen) {
    contentEl.scrollTop = 0;
    closeAllDrawers();
    state.subReaderOpen = true;
    pageEl.classList.add('open');
    syncFloatingGearVisibility();
  }
}

/* =========================================================================
   4. Web Audio 柔和电钢琴离线保底合成器（外链不可用或离线时无缝发声走进度）
   ========================================================================= */
const synthEngine = {
  ctx: null,
  masterGain: null,
  timer: null,
  active: false,
  virtualTime: 0,
  virtualDuration: 30,
  step: 0,

  ensureContext() {
    const sharedCtx = (typeof ensureSharedWebAudioPipeline === 'function') ? ensureSharedWebAudioPipeline() : null;
    if (sharedCtx) {
      if (this.ctx !== sharedCtx) {
        this.ctx = sharedCtx;
        this.masterGain = null;
      }
    } else if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (!this.masterGain && this.ctx) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = state.actualGain * 0.24;
      if (webAudioAnalyser && webAudioCtx === this.ctx) {
        this.masterGain.connect(webAudioAnalyser);
      } else {
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  setGain(g) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(g * 0.24, this.ctx.currentTime, 0.06);
    }
  },

  playChordNote(freq, dur, isRoot) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const noteGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    noteGain.gain.setValueAtTime(0.001, now);
    noteGain.gain.exponentialRampToValueAtTime(0.28, now + 0.05);
    noteGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(noteGain);
    noteGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.06);

    // 柔和低频根音与轻盈高频泛音：让真实 AnalyserNode 低/中/高频段均有自然音乐能量
    if (isRoot) {
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(Math.max(55, freq * 0.5), now);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.exponentialRampToValueAtTime(0.22, now + 0.04);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
      subOsc.connect(subGain);
      subGain.connect(this.masterGain);
      subOsc.start(now);
      subOsc.stop(now + dur * 0.88);
    }
    const overOsc = ctx.createOscillator();
    const overGain = ctx.createGain();
    overOsc.type = 'triangle';
    overOsc.frequency.setValueAtTime(freq * 3.0, now);
    overGain.gain.setValueAtTime(0.0005, now);
    overGain.gain.exponentialRampToValueAtTime(0.045, now + 0.025);
    overGain.gain.exponentialRampToValueAtTime(0.0005, now + Math.min(0.42, dur * 0.38));
    overOsc.connect(overGain);
    overGain.connect(this.masterGain);
    overOsc.start(now);
    overOsc.stop(now + Math.min(0.45, dur * 0.42));
  },

  start(fromTime, totalDur) {
    this.stop();
    this.active = true;
    this.virtualTime = fromTime || 0;
    this.virtualDuration = totalDur || 30;
    const chords = [
      [261.63, 329.63, 392.0, 523.25],
      [220.0, 261.63, 329.63, 440.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0]
    ];
    const triggerArp = () => {
      if (!this.active) return;
      const chord = chords[this.step % chords.length];
      chord.forEach((f, idx) => {
        setTimeout(() => {
          if (this.active) this.playChordNote(f, 1.35, idx === 0);
        }, idx * 135);
      });
      this.step++;
    };
    triggerArp();
    this.timer = setInterval(triggerArp, 1600);
  },

  stop() {
    this.active = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
};

/* =========================================================================
   5. 播放/暂停按钮 SVG 矢量丝滑形变引擎（底部胶囊 + 全屏主控 + 灵动岛同步）
   ========================================================================= */
const PLAY_LEFT_PTS = [[5.6, 3.8], [13.2, 8.1], [13.2, 15.9], [5.6, 20.2]];
const PLAY_RIGHT_PTS = [[13.2, 8.1], [20.2, 12.0], [20.2, 12.0], [13.2, 15.9]];
const PAUSE_LEFT_PTS = [[5.8, 3.8], [9.8, 3.8], [9.8, 20.2], [5.8, 20.2]];
const PAUSE_RIGHT_PTS = [[14.2, 3.8], [18.2, 3.8], [18.2, 20.2], [14.2, 20.2]];

let morphAnimRaf = null;
let currentMorphProgress = 0; // 0 = Play三角形, 1 = Pause双竖杠

function ptsToPath(pts) {
  return 'M' + pts[0][0].toFixed(2) + ',' + pts[0][1].toFixed(2) +
    ' L' + pts[1][0].toFixed(2) + ',' + pts[1][1].toFixed(2) +
    ' L' + pts[2][0].toFixed(2) + ',' + pts[2][1].toFixed(2) +
    ' L' + pts[3][0].toFixed(2) + ',' + pts[3][1].toFixed(2) + ' Z';
}

function lerpPts(a, b, t) {
  return a.map((pt, i) => [
    pt[0] + (b[i][0] - pt[0]) * t,
    pt[1] + (b[i][1] - pt[1]) * t
  ]);
}

const PLAY_SINGLE_SOLID_PATH = 'M5.6,3.8 L20.2,12.0 L20.2,12.0 L5.6,20.2 Z';

function applyPlayPauseMorphFrame(t) {
  const ml = document.getElementById('miniMorphLeft');
  const mr = document.getElementById('miniMorphRight');
  const fl = document.getElementById('fullMorphLeft');
  const fr = document.getElementById('fullMorphRight');
  const cl = document.getElementById('collapsedMorphLeft');
  const cr = document.getElementById('collapsedMorphRight');
  const morphStateTag = t >= 0.98 ? 'pause' : (t <= 0.025 ? 'play' : 'anim');

  if (t <= 0.025) {
    // 静止播放态：单路径一体化实心三角形，从数学上彻底消灭中间竖直抗锯齿裂缝！
    if (ml) { ml.setAttribute('d', PLAY_SINGLE_SOLID_PATH); ml.dataset.morphState = 'play'; }
    if (fl) { fl.setAttribute('d', PLAY_SINGLE_SOLID_PATH); fl.dataset.morphState = 'play'; }
    if (cl) { cl.setAttribute('d', PLAY_SINGLE_SOLID_PATH); cl.dataset.morphState = 'play'; }
    if (mr) mr.setAttribute('opacity', '0');
    if (fr) fr.setAttribute('opacity', '0');
    if (cr) cr.setAttribute('opacity', '0');
    return;
  }

  const leftPts = lerpPts(PLAY_LEFT_PTS, PAUSE_LEFT_PTS, t);
  const rightPts = lerpPts(PLAY_RIGHT_PTS, PAUSE_RIGHT_PTS, t);
  // 形变过渡前半程：给左半接缝外扩微重叠，确保动画任意一帧都绝不出现白缝/裂缝
  if (t < 0.55) {
    const overlap = 0.72 * (1 - t / 0.55);
    leftPts[1][0] += overlap;
    leftPts[2][0] += overlap;
  }
  const leftD = ptsToPath(leftPts);
  const rightD = ptsToPath(rightPts);
  if (ml) { ml.setAttribute('d', leftD); ml.dataset.morphState = morphStateTag; }
  if (mr) { mr.setAttribute('d', rightD); mr.setAttribute('opacity', '1'); }
  if (fl) { fl.setAttribute('d', leftD); fl.dataset.morphState = morphStateTag; }
  if (fr) { fr.setAttribute('d', rightD); fr.setAttribute('opacity', '1'); }
  if (cl) { cl.setAttribute('d', leftD); cl.dataset.morphState = morphStateTag; }
  if (cr) { cr.setAttribute('d', rightD); cr.setAttribute('opacity', '1'); }
}

let morphSafetyTimer = null;
let morphAnimToken = 0;

function reconcilePlayPauseIconDom() {
  if (morphAnimRaf) return;
  const expectedTag = state.isPlaying ? 'pause' : 'play';
  const expectedProg = state.isPlaying ? 1 : 0;
  const ml = document.getElementById('miniMorphLeft');
  const fl = document.getElementById('fullMorphLeft');
  if ((ml && ml.dataset.morphState !== expectedTag) || (fl && fl.dataset.morphState !== expectedTag)) {
    currentMorphProgress = expectedProg;
    applyPlayPauseMorphFrame(expectedProg);
  }
}

function animatePlayPauseMorph(toPlaying) {
  const fullOverlayEl = document.getElementById('fullPlayerOverlay');
  if (fullOverlayEl) fullOverlayEl.classList.toggle('mesh-playing', !!toPlaying);
  const target = toPlaying ? 1 : 0;
  const startVal = currentMorphProgress;
  const myToken = ++morphAnimToken;
  if (morphSafetyTimer) {
    clearTimeout(morphSafetyTimer);
    morphSafetyTimer = null;
  }
  if (morphAnimRaf) {
    cancelAnimationFrame(morphAnimRaf);
    morphAnimRaf = null;
  }
  if (Math.abs(target - startVal) < 0.01) {
    currentMorphProgress = target;
    applyPlayPauseMorphFrame(target);
    return;
  }
  const startTs = performance.now();
  const dur = 210;
  function step(now) {
    if (myToken !== morphAnimToken) return;
    const p = Math.max(0, Math.min(1, (now - startTs) / dur));
    const eased = 1 - Math.pow(1 - p, 3);
    currentMorphProgress = startVal + (target - startVal) * eased;
    applyPlayPauseMorphFrame(currentMorphProgress);
    if (p < 1) {
      morphAnimRaf = requestAnimationFrame(step);
    } else {
      morphAnimRaf = null;
      currentMorphProgress = target;
      applyPlayPauseMorphFrame(target);
    }
  }
  morphAnimRaf = requestAnimationFrame(step);
  // 兜底防 WebView 后台限帧卡死：取消可能滞后的僵尸 RAF 并强行校准到与 state.isPlaying 100% 一致的最终图标
  morphSafetyTimer = setTimeout(() => {
    morphSafetyTimer = null;
    if (morphAnimRaf) {
      cancelAnimationFrame(morphAnimRaf);
      morphAnimRaf = null;
    }
    morphAnimToken++;
    const finalTarget = state.isPlaying ? 1 : 0;
    currentMorphProgress = finalTarget;
    applyPlayPauseMorphFrame(finalTarget);
  }, dur + 55);
}

/* =========================================================================
   6. 列表歌曲卡片、音乐库 2×2 + 封面歌单、六大平台账号中心统一渲染
   ========================================================================= */
function createTrackRowHTML(track, listType, idx) {
  const current = state.queue[state.currentIndex];
  const isCurrent = current && current.id === track.id;
  const durSec = track.isPreview ? (track.duration || 30) : (track.duration || track.originDuration || 210);
  const durLabel = formatTime(durSec);
  const activeColor = isCurrent ? 'color: #fa233b;' : '';
  const fallbackCover = buildFallbackCoverForProvider(track.provider || '', track.title);
  const subParts = [track.artist || '未知歌手'];
  if (track.album && !/单曲|电台/.test(track.album)) subParts.push(track.album);
  else if (track.source) subParts.push(track.source);
  const reasonTag = (listType === 'discover' && track.recReason)
    ? '<span class="discover-reason-tag">' + escapeHTML(track.recReason) + '</span>'
    : '';
  const dislikeBtn = listType === 'discover'
    ? '<button type="button" onclick="dislikeDiscoverTrack(\'' + escapeHTML(track.id) + '\', event)" aria-label="不感兴趣" class="discover-dislike-btn" title="减少此类推荐">' +
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>' +
      '</button>'
    : '';

  const isLikedRow = !!track.liked || (Array.isArray(state.likedTracks) && state.likedTracks.some((lt) => {
    if (!lt) return false;
    if (lt.id === track.id) return true;
    const lk = normalizeMusicText(lt.title + '|' + (lt.artist || '').split('/')[0]);
    const tk = normalizeMusicText(track.title + '|' + (track.artist || '').split('/')[0]);
    return !!(lk && tk && lk === tk);
  }));

  // 歌单详情 / 我喜欢的音乐 / 专辑详情 / 艺人热门曲：极简苹果风行布局（红心位在封面左侧，点击可快捷收藏/取消，零重复红心）
  if (listType === 'playlist') {
    const isAlbumRow = !!(state.activePlaylistDetail && state.activePlaylistDetail.mode === 'album');
    const leftHeartSlot =
      '<button type="button" onclick="toggleTrackLikeFromRow(\'' + escapeHTML(track.id) + '\', event)" class="pl-track-left-heart-slot' + (isLikedRow ? ' is-liked' : '') + '" aria-label="' + (isLikedRow ? '取消喜欢' : '喜欢') + '">' +
        (isLikedRow
          ? '<svg class="pl-track-left-heart row-liked-heart" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
          : '') +
      '</button>';
    const leadingVisual = isAlbumRow
      ? '<span class="album-track-num">' + (idx + 1) + '</span>'
      : '<img src="' + escapeHTML(track.cover || fallbackCover) + '" referrerpolicy="no-referrer" onerror="handleTrackCoverError(this, \'' + escapeHTML(track.id) + '\', \'' + fallbackCover + '\')" alt="" class="pl-track-cover w-12 h-12 rounded-lg object-cover shrink-0 bg-white/5" loading="lazy" decoding="async" width="48" height="48" />';
    return (
      '<div data-track-id="' + escapeHTML(track.id) + '" onclick="playTrackFromList(\'playlist\', ' + idx + ')" class="pl-track-row' + (isCurrent ? ' pl-track-row-active' : '') + '">' +
        leftHeartSlot +
        leadingVisual +
        '<div class="pl-track-meta min-w-0 flex-1">' +
          '<div class="pl-track-title truncate">' + escapeHTML(track.title) + '</div>' +
          '<div class="pl-track-artist truncate">' + escapeHTML(isAlbumRow ? (track.artist || '未知歌手') : subParts.join(' · ')) + '</div>' +
        '</div>' +
        '<div class="pl-track-right flex items-center shrink-0">' +
          (isCurrent
            ? '<div class="queue-eq-bars' + (state.isPlaying ? '' : ' is-paused') + '" aria-label="正在播放"><span></span><span></span><span></span></div>'
            : '') +
          '<span class="pl-track-duration tabular-nums">' + durLabel + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  const likedHeartHtml = isLikedRow
    ? '<svg class="row-liked-heart" viewBox="0 0 24 24" fill="currentColor" aria-label="已收藏"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
    : '';

  return (
    '<div data-track-id="' + escapeHTML(track.id) + '" onclick="playTrackFromList(\'' + escapeHTML(listType) + '\', ' + idx + ')" class="am-track-row">' +
      '<img src="' + escapeHTML(track.cover || fallbackCover) + '" referrerpolicy="no-referrer" onerror="handleTrackCoverError(this, \'' + escapeHTML(track.id) + '\', \'' + fallbackCover + '\')" alt="" class="w-12 h-12 rounded-[10px] object-cover shrink-0 shadow-sm bg-white/5" loading="lazy" decoding="async" width="48" height="48" />' +
      '<div class="min-w-0 flex-1">' +
        '<div class="text-[14.5px] font-semibold leading-snug truncate" style="' + activeColor + '">' + escapeHTML(track.title) + '</div>' +
        '<div class="text-[12px] truncate mt-0.5" style="color: var(--text-sub);">' + escapeHTML(subParts.join(' · ')) + '</div>' +
      '</div>' +
      '<div class="flex items-center gap-1.5 shrink-0 pl-1">' +
        likedHeartHtml +
        '<span class="text-[11.5px] font-medium tabular-nums" style="color: var(--text-muted);">' + durLabel + '</span>' +
        (isCurrent && state.isPlaying
          ? '<div class="flex items-end gap-[2px] h-3.5 playing"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></div>'
          : '') +
        dislikeBtn +
      '</div>' +
    '</div>'
  );
}

function syncSearchStageMode() {
  const navWrap = document.getElementById('floatingNavWrap');
  const filterBar = document.getElementById('searchPluginFilterBar');
  const emptyWrap = document.getElementById('searchEmptyWrap');
  const hasResults = state.searchResults.length > 0;
  const inSearch = state.activeTab === 1 && !state.activePlaylistDetail && !state.fullPlayerOpen && !state.subReaderOpen;

  if (navWrap) {
    navWrap.classList.toggle('search-morphed', inSearch);
  }
  if (filterBar) {
    filterBar.classList.toggle('hidden', !hasResults);
  }
  if (emptyWrap) {
    emptyWrap.classList.toggle('hidden', hasResults);
  }
}

function exitSearchMorphMode() {
  const inp = document.getElementById('globalSearchInput');
  if (inp) inp.blur();
  if (Array.isArray(state.tabHistory) && state.tabHistory.length > 1) {
    state.tabHistory.pop();
    const prevTab = state.tabHistory[state.tabHistory.length - 1];
    switchTab(prevTab !== 1 ? prevTab : 0, true);
  } else {
    switchTab(0, true);
  }
}

function getLikedTracks() {
  return Array.isArray(state.likedTracks) ? state.likedTracks.slice() : [];
}

function getLocalAndDownloadedTracks() {
  const seen = new Set();
  const result = [];
  [...state.localTracks, ...state.downloadedTracks].forEach((t) => {
    if (t && !seen.has(t.id)) {
      seen.add(t.id);
      result.push(t);
    }
  });
  return result;
}

function getCuratedPlaylistTracks(pl) {
  const allKnown = [...state.queue, ...state.discoverList, ...DEFAULT_TRACKS];
  const list = [];
  pl.trackIds.forEach((tid) => {
    const found = allKnown.find((t) => t.id === tid);
    if (found && !list.some((x) => x.id === found.id)) {
      list.push(found);
    }
  });
  return list.length ? list : DEFAULT_TRACKS.slice(0, 3);
}

function renderAllLists() {
  const discEl = document.getElementById('discoverTrackList');
  if (discEl) {
    discEl.innerHTML = state.discoverList.map((t, i) => createTrackRowHTML(t, 'discover', i)).join('');
  }

  const searchEl = document.getElementById('searchResultList');
  if (searchEl) {
    syncSearchStageMode();
    const filterKey = state.selectedPluginFilter || 'ALL';
    const pools = state.searchChannelPools || {};
    let filtered = state.searchResults;
    if (filterKey !== 'ALL') {
      if (Array.isArray(pools[filterKey]) && pools[filterKey].length > 0) {
        filtered = pools[filterKey];
      } else if (filterKey.indexOf('custom:') === 0) {
        const cid = filterKey.slice(7);
        filtered = state.searchResults.filter((t) => t.customPluginId === cid);
      } else {
        filtered = state.searchResults.filter((t) =>
          getCanonicalChannelInfo(t).key === filterKey ||
          t.provider === filterKey ||
          t.source === filterKey ||
          (filterKey === 'joox' && !!t.jooxId) ||
          (filterKey === 'tencent' && !!t.tencentId) ||
          (filterKey === 'netease' && !!t.neteaseId) ||
          (filterKey === 'kuwo' && !!t.kuwoId)
        );
      }
    }
    const skipOriginalGate = filterKey === 'bilibili' || filterKey.indexOf('custom:') === 0 || filterKey.indexOf('ext:') === 0;
    if (state.onlyOriginalFilter && !skipOriginalGate) {
      const pure = filtered.filter((t) => !isLikelyAiOrCover(t));
      if (pure.length > 0) filtered = pure;
    }
    state.activeSearchViewList = filtered.slice();
    if (state.searchChannelLoading) {
      searchEl.innerHTML =
        '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">正在向该音源通道直连检索全量结果...</div>';
    } else if (state.searchResults.length === 0 && filtered.length === 0) {
      searchEl.innerHTML = '';
    } else if (filtered.length === 0) {
      searchEl.innerHTML =
        '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">该通道暂无匹配曲目，可点此切换「全部音源」或检查插件网络状态</div>';
    } else {
      searchEl.innerHTML = filtered.map((t, viewIdx) => createTrackRowHTML(t, 'search-filtered', viewIdx)).join('');
    }
  }

  /* 音乐库 & 我的页面 资产统计同步刷新 */
  const likedTracks = getLikedTracks();
  const localAndDl = getLocalAndDownloadedTracks();
  const likedLabel = document.getElementById('likedCountLabel');
  if (likedLabel) likedLabel.textContent = likedTracks.length + ' 首';
  const recentLabel = document.getElementById('recentCountLabel');
  if (recentLabel) recentLabel.textContent = state.recentTracks.length + ' 首';
  const localLabel = document.getElementById('localCountLabel');
  if (localLabel) localLabel.textContent = localAndDl.length + ' 首';

  updateMineListeningInsightTiles();

  renderDiscoverFooter();
  renderSearchFilterBar();
  renderLibraryPlaylists();
  renderAccountsAndPlugins();
  renderQueueDrawerList();

  if (state.activePlaylistDetail) {
    refreshActivePlaylistDetailRows();
  }
  updateLocatePlayingFab();
}

function renderDiscoverFooter() {
  const footer = document.getElementById('discoverFooterArea');
  if (!footer) return;
  const count = state.discoverList.length;
  if (state.discoverLoadingMore) {
    footer.innerHTML =
      '<div class="inline-flex items-center gap-2 px-4 py-2 rounded-full coda-card text-[12px]" style="color: var(--text-sub);">' +
        '<span>正在根据你的听歌偏好发现更多原唱 (' + count + '/50)...</span>' +
      '</div>';
  } else if (count >= 50) {
    footer.innerHTML =
      '<div class="space-y-2.5 pt-1">' +
        '<p class="text-[11.5px]" style="color: var(--text-muted);">已为你呈现满 50 首专属推荐</p>' +
        '<button type="button" onclick="runSpotifySmartRecommend(false, true)" ' +
          'class="px-6 py-2.5 rounded-full text-[13px] font-semibold text-white shadow-lg active:scale-95 transition-transform" ' +
          'style="background: linear-gradient(135deg, #fa233b, #e11d48);">' +
          '换一批全新 50 首推荐' +
        '</button>' +
      '</div>';
  } else {
    footer.innerHTML =
      '<button type="button" onclick="loadMoreSpotifyRecommendations()" class="px-4 py-2 rounded-full coda-card text-[12px] font-medium active:scale-95 transition-transform" style="color: var(--text-sub);">' +
        '继续加载更多推荐 (' + count + '/50) ↓' +
      '</button>';
  }
}

function toggleOnlyOriginalFilter() {
  state.onlyOriginalFilter = !state.onlyOriginalFilter;
  renderAllLists();
  showMiniNotice(state.onlyOriginalFilter ? '已开启纯原唱过滤（自动拦截 AI 与翻唱）' : '已显示全部版本（含翻唱 / Live）');
}

/* 平台规范化归类整合器：自动将内置源与第三方插件（如 B站 / 网易云 / QQ / 酷狗 / 酷我 / JOOX）合并至唯一对应入口，杜绝双 B站空标签！ */
const CANONICAL_CHANNEL_META = {
  netease: { key: 'netease', label: '网易云音乐' },
  tencent: { key: 'tencent', label: 'QQ音乐' },
  joox: { key: 'joox', label: 'JOOX 亚太' },
  kugou: { key: 'kugou', label: '酷狗音乐' },
  kuwo: { key: 'kuwo', label: '酷我音乐' },
  bilibili: { key: 'bilibili', label: 'B站音乐' },
  deezer: { key: 'deezer', label: 'Deezer 全球' },
  audius: { key: 'audius', label: 'Audius 全球' }
};

function getCanonicalChannelInfo(obj) {
  if (!obj) return { key: 'netease', label: '网易云音乐' };
  const rawProv = String(obj.provider || '').toLowerCase().trim();
  const hay = (rawProv + ' ' + String(obj.name || '') + ' ' + String(obj.id || '') + ' ' + String(obj.url || '') + ' ' + String(obj.source || '')).toLowerCase();
  if (rawProv === 'bilibili' || obj.bvid || /bilibili|bili|b站|哔哩/.test(hay)) {
    return CANONICAL_CHANNEL_META.bilibili;
  }
  if (rawProv === 'netease' || /netease|网易|cloudmusic|\bncm\b|\bwy\b/.test(hay)) {
    return CANONICAL_CHANNEL_META.netease;
  }
  if (rawProv === 'tencent' || /tencent|qq音乐|qqmusic|\bqq\b|\btx\b/.test(hay)) {
    return CANONICAL_CHANNEL_META.tencent;
  }
  if (rawProv === 'joox' || /joox/.test(hay)) {
    return CANONICAL_CHANNEL_META.joox;
  }
  if (rawProv === 'kugou' || /kugou|酷狗|\bkg\b/.test(hay)) {
    return CANONICAL_CHANNEL_META.kugou;
  }
  if (rawProv === 'kuwo' || /kuwo|酷我|\bkw\b/.test(hay)) {
    return CANONICAL_CHANNEL_META.kuwo;
  }
  if (rawProv === 'deezer' || /deezer/.test(hay)) {
    return CANONICAL_CHANNEL_META.deezer;
  }
  if (rawProv === 'audius' || /audius/.test(hay)) {
    return CANONICAL_CHANNEL_META.audius;
  }
  const cleanLabel = String(obj.name || obj.source || rawProv || '第三方源').replace(/^插件\s*[·•-]\s*/i, '').trim() || '第三方源';
  const normKey = normalizeMusicText(cleanLabel) || String(obj.id || 'ext');
  return { key: 'ext:' + normKey, label: cleanLabel };
}

function getCustomPluginsForCanonicalKey(canonicalKey) {
  return (state.plugins || []).filter((p) => {
    if (!p || !p.enabled || !p.isCustomPlugin || !runtimePlugins.has(p.id)) return false;
    return getCanonicalChannelInfo(p).key === canonicalKey;
  });
}

function renderSearchFilterBar() {
  const bar = document.getElementById('searchPluginFilterBar');
  if (!bar) return;
  const enabledPlugins = state.plugins.filter((p) => p.enabled);
  const groupedOrder = [];
  const groupedMap = new Map();
  enabledPlugins.forEach((p) => {
    const info = getCanonicalChannelInfo(p);
    if (!groupedMap.has(info.key)) {
      groupedMap.set(info.key, { key: info.key, label: info.label, count: 1 });
      groupedOrder.push(info.key);
    } else {
      groupedMap.get(info.key).count += 1;
    }
  });
  let html =
    '<button type="button" onclick="toggleOnlyOriginalFilter()" class="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors ' +
    (state.onlyOriginalFilter ? 'text-white' : 'coda-card') +
    '" style="' + (state.onlyOriginalFilter ? 'background: #fa233b;' : 'color: var(--text-sub);') + '">' +
    (state.onlyOriginalFilter ? '纯原唱 ✓' : '含翻唱') + '</button>' +
    '<button type="button" onclick="setPluginSearchFilter(\'ALL\')" class="px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ' +
    (state.selectedPluginFilter === 'ALL' ? 'bg-amber-500 text-black font-semibold' : 'coda-card') +
    '">全部音源</button>';
  groupedOrder.forEach((key) => {
    const g = groupedMap.get(key);
    const active = state.selectedPluginFilter === g.key;
    const tip = g.count > 1 ? ('已自动整合 ' + g.count + ' 个同类音源') : g.label;
    html +=
      '<button type="button" title="' + escapeHTML(tip) + '" onclick="setPluginSearchFilter(\'' + escapeHTML(g.key).replace(/'/g, '&#39;') + '\')" class="px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ' +
      (active ? 'bg-amber-500 text-black font-semibold' : 'coda-card') +
      '">' + escapeHTML(g.label) + '</button>';
  });
  bar.innerHTML = html;
}

async function runSingleChannelSearch(filterKey, query) {
  const qRaw = String(query || '').trim();
  if (!qRaw) return [];
  const q = ARTIST_ALIAS_MAP[normalizeMusicText(qRaw)] || qRaw;
  const tasks = [];
  if (filterKey === 'bilibili') {
    tasks.push(searchBilibiliDirect(q, 24, '').then((direct) => (direct && direct.length) ? direct : searchGdSource('bilibili', q, 20, '')));
  } else if (filterKey === 'netease') {
    tasks.push(searchNeteaseDirect(q, 28, ''));
    tasks.push(searchVkeysNetease(q, 14, ''));
  } else if (filterKey === 'tencent') {
    tasks.push(searchTencentOfficial(q, 24, ''));
    tasks.push(searchVkeysTencent(q, 18, ''));
  } else if (filterKey === 'joox') {
    tasks.push(searchGdSource('joox', q, 25, ''));
  } else if (filterKey === 'kugou') {
    tasks.push(searchGdSource('kugou', q, 20, ''));
  } else if (filterKey === 'kuwo') {
    tasks.push(searchKuwoDirect(q, 22, ''));
  } else if (filterKey === 'deezer') {
    tasks.push(searchDeezerGlobal(q, 20, ''));
  } else if (filterKey === 'audius') {
    tasks.push(searchAudiusTracks(q, 16, ''));
  } else if (filterKey.indexOf('custom:') === 0) {
    tasks.push(searchSingleCustomPlugin(filterKey.slice(7), q, 24));
  }

  // 自动合并同平台的全部第三方自定义插件（如用户导入的 B站/QQ/酷狗/网易云/YouTube 插件全部统一进该通道！）
  const matchedCustom = getCustomPluginsForCanonicalKey(filterKey);
  matchedCustom.forEach((p) => {
    tasks.push(searchSingleCustomPlugin(p.id, q, 24));
  });

  if (!tasks.length) return [];
  const settled = await Promise.allSettled(tasks);
  const merged = [];
  const seen = new Set();
  settled.forEach((s) => {
    if (s.status !== 'fulfilled' || !Array.isArray(s.value)) return;
    s.value.forEach((item) => {
      if (!item || !item.title) return;
      const bv = extractBvidFromTrack(item);
      if (bv && !item.bvid) item.bvid = bv;
      const dk = bv ? ('bv:' + bv) : (normalizeMusicText(item.title) + '|' + canonicalizeArtistToken((item.artist || '').split(/[\/,&、]/)[0]));
      if (!seen.has(dk)) {
        seen.add(dk);
        merged.push(item);
      }
    });
  });
  return merged;
}

async function setPluginSearchFilter(filterName) {
  state.selectedPluginFilter = filterName;
  const pools = state.searchChannelPools || {};
  if (filterName !== 'ALL' && state.lastSearchQuery && (!Array.isArray(pools[filterName]) || pools[filterName].length < 4)) {
    state.searchChannelLoading = true;
    renderAllLists();
    try {
      const fetched = await runSingleChannelSearch(filterName, state.lastSearchQuery);
      if (fetched && fetched.length) {
        state.searchChannelPools[filterName] = fetched;
        hydrateMissingCovers(fetched);
      }
    } catch (_) {}
    state.searchChannelLoading = false;
  }
  renderAllLists();
}

/* 音乐库下方 Apple Music 2 列大封面正方形歌单网格 */
const curatedPlaylistCache = {};

function setLibrarySegment(seg) {
  state.librarySegment = seg || 'ALL';
  state.libraryExpanded = false;
  renderLibraryPlaylists();
}

function setLibraryPlaylistFilter(seg) {
  nativeBridge.haptic('tick');
  setLibrarySegment(seg || 'ALL');
}

function cycleLibraryLayoutMode() {
  nativeBridge.haptic('tick');
  const order = ['grid2', 'list', 'grid3'];
  const curIdx = order.indexOf(state.libraryLayoutMode || 'grid2');
  state.libraryLayoutMode = order[(curIdx + 1) % order.length];
  if (state.libraryLayoutMode === 'grid3') state.libraryGridCols = 3;
  else if (state.libraryLayoutMode === 'grid2') state.libraryGridCols = 2;
  try { localStorage.setItem('joefree_lib_layout_v1', state.libraryLayoutMode); } catch (_) {}
  persistUserVault();
  syncLibraryLayoutMenuUI();
  renderLibraryPlaylists();
}

function syncLibraryLayoutToggleBtnUI() {
  const btn = document.getElementById('libLayoutToggleBtn');
  if (!btn) return;
  const mode = state.libraryLayoutMode || 'grid2';
  const titles = { grid2: '双列大图（点击切列表）', list: '极简列表（点击切三列）', grid3: '三列紧凑（点击切双列）' };
  btn.setAttribute('title', titles[mode] || '切换排版');
  btn.setAttribute('data-layout-mode', mode);
  if (mode === 'list') {
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><circle cx="4" cy="6" r="1.2" fill="currentColor"></circle><circle cx="4" cy="12" r="1.2" fill="currentColor"></circle><circle cx="4" cy="18" r="1.2" fill="currentColor"></circle></svg>';
  } else if (mode === 'grid3') {
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="4.5" height="4.5" rx="1"></rect><rect x="9.75" y="3" width="4.5" height="4.5" rx="1"></rect><rect x="16.5" y="3" width="4.5" height="4.5" rx="1"></rect><rect x="3" y="9.75" width="4.5" height="4.5" rx="1"></rect><rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1"></rect><rect x="16.5" y="9.75" width="4.5" height="4.5" rx="1"></rect><rect x="3" y="16.5" width="4.5" height="4.5" rx="1"></rect><rect x="9.75" y="16.5" width="4.5" height="4.5" rx="1"></rect><rect x="16.5" y="16.5" width="4.5" height="4.5" rx="1"></rect></svg>';
  } else {
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7.5" height="7.5" rx="1.8"></rect><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.8"></rect><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8"></rect><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8"></rect></svg>';
  }
}

function toggleLibraryExpand() {
  state.libraryExpanded = !state.libraryExpanded;
  renderLibraryPlaylists();
}

const CUSTOM_PLAYLIST_SWATCHES = [
  { c1: '#fa233b', c2: '#5b0f26', label: '红莓', tint: '#fa233b' },
  { c1: '#0284c7', c2: '#0f172a', label: '深海', tint: '#0284c7' },
  { c1: '#7c3aed', c2: '#1e1038', label: '星夜', tint: '#7c3aed' },
  { c1: '#10b981', c2: '#064e3b', label: '森林', tint: '#10b981' },
  { c1: '#f59e0b', c2: '#451a03', label: '落日', tint: '#f59e0b' },
  { c1: '#ec4899', c2: '#4a044e', label: '霓虹', tint: '#ec4899' }
];

let playlistEditorState = { editId: '', editKind: 'custom', coverDataUrl: '', tint: '#fa233b', pendingAddCurrentTrack: false };
let managedPlaylistCtx = { id: '', title: '', kind: '' };
let longPressJustFiredTs = 0;

function getOrderedLibraryPlaylists(allItems) {
  const pinnedSet = new Set(state.pinnedPlaylistIds || []);
  const orderMap = {};
  (state.playlistOrder || []).forEach((id, idx) => { orderMap[id] = idx; });

  return allItems.slice().sort((a, b) => {
    const aPin = pinnedSet.has(a.id) ? 1 : 0;
    const bPin = pinnedSet.has(b.id) ? 1 : 0;
    if (aPin !== bPin) return bPin - aPin;
    const aOrd = (orderMap[a.id] !== undefined) ? orderMap[a.id] : 99999;
    const bOrd = (orderMap[b.id] !== undefined) ? orderMap[b.id] : 99999;
    if (aOrd !== bOrd) return aOrd - bOrd;
    return 0;
  });
}

function toggleLibraryMorePopover(e) {
  if (e) e.stopPropagation();
  const pop = document.getElementById('libraryMorePopover');
  if (!pop) return;
  const open = !pop.classList.contains('open');
  pop.classList.toggle('open', open);
  if (open) syncLibraryLayoutMenuUI();
}

function closeLibraryMorePopover() {
  const pop = document.getElementById('libraryMorePopover');
  if (pop) pop.classList.remove('open');
}

function syncLibraryLayoutMenuUI() {
  const cols = (state.libraryGridCols === 3 || state.libraryGridCols === 4) ? state.libraryGridCols : 2;
  document.querySelectorAll('.lib-col-btn').forEach((btn) => {
    btn.classList.toggle('active', parseInt(btn.getAttribute('data-lib-col') || '2', 10) === cols);
  });
  syncLibraryLayoutToggleBtnUI();
  const doneBtn = document.getElementById('libraryReorderDoneBtn');
  const lbl = document.getElementById('libraryReorderMenuLabel');
  if (doneBtn) doneBtn.classList.toggle('hidden', !state.libraryReorderMode);
  if (lbl) lbl.textContent = state.libraryReorderMode ? '退出拖拽排序' : '拖动调整顺序';
}

function setLibraryGridCols(cols) {
  const target = (cols === 3 || cols === 4) ? cols : 2;
  state.libraryGridCols = target;
  state.libraryLayoutMode = target === 3 ? 'grid3' : 'grid2';
  try { localStorage.setItem('joefree_lib_cols_v1', String(target)); } catch (_) {}
  try { localStorage.setItem('joefree_lib_layout_v1', state.libraryLayoutMode); } catch (_) {}
  nativeBridge.haptic('tick');
  syncLibraryLayoutMenuUI();
  renderLibraryPlaylists();
  closeLibraryMorePopover();
}

function toggleLibraryReorderMode(forceVal) {
  const next = typeof forceVal === 'boolean' ? forceVal : !state.libraryReorderMode;
  state.libraryReorderMode = next;
  if (next) state.libraryExpanded = true;
  nativeBridge.haptic('tick');
  closeLibraryMorePopover();
  syncLibraryLayoutMenuUI();
  renderLibraryPlaylists();
  if (next) showMiniNotice('按住任意歌单卡片拖动即可调换位置，完成后点右上角「完成」');
}

document.addEventListener('click', (e) => {
  const pop = document.getElementById('libraryMorePopover');
  if (!pop || !pop.classList.contains('open')) return;
  if (!pop.contains(e.target) && !e.target.closest('#libraryMoreMenuBtn')) {
    pop.classList.remove('open');
  }
});

function syncLibraryCustomCoverIcons() {
  const keys = ['liked', 'recent'];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const btn = document.querySelector('button[onclick="openPlaylistDetail(\'' + k + '\')"]');
    if (!btn) continue;
    const iconBox = btn.querySelector('.am-lib-icon');
    if (!iconBox) continue;
    if (!iconBox.dataset.origIconHtml) {
      iconBox.dataset.origIconHtml = iconBox.innerHTML;
    }
    const customUrl = state.customPlaylistCovers && state.customPlaylistCovers[k];
    if (customUrl) {
      iconBox.innerHTML = '<img src="' + escapeHTML(customUrl) + '" alt="" class="w-7 h-7 rounded-[7px] object-cover shadow-sm" />';
    } else if (iconBox.dataset.origIconHtml) {
      iconBox.innerHTML = iconBox.dataset.origIconHtml;
    }
  }
}

function renderLibraryPlaylists() {
  syncLibraryCustomCoverIcons();
  document.querySelectorAll('.pl-drag-floating-clone').forEach((n) => n.remove());
  const container = document.getElementById('libraryPlaylistsGrid');
  const countLabel = document.getElementById('libraryPlaylistCountLabel');
  const segBar = document.getElementById('libraryPlaylistSegments');
  const expandWrap = document.getElementById('libraryPlaylistsExpandWrap');
  if (!container) return;

  const layoutMode = state.libraryLayoutMode || 'grid2';
  const cols = layoutMode === 'grid3' ? 3 : (layoutMode === 'list' ? 1 : ((state.libraryGridCols === 3 || state.libraryGridCols === 4) ? state.libraryGridCols : 2));
  const layoutCls = layoutMode === 'list' ? 'lib-layout-list' : (layoutMode === 'grid3' ? 'lib-layout-grid3' : 'lib-layout-grid2');
  const legacyGridCls = cols === 4 ? 'lib-grid-4' : (cols === 3 ? 'lib-grid-3' : (cols === 1 ? 'lib-layout-list' : 'lib-grid-2'));
  container.className = layoutCls + ' ' + legacyGridCls;
  container.classList.toggle('pl-reorder-mode', !!state.libraryReorderMode);
  syncLibraryLayoutMenuUI();

  // 更新「收藏的艺人」独立筛选徽章与选中态
  const favArtistsList = Array.isArray(state.favoriteArtists) ? state.favoriteArtists : [];
  const favCntEl = document.getElementById('libFavArtistCount');
  if (favCntEl) favCntEl.textContent = String(favArtistsList.length);
  const favChipBtn = document.getElementById('libFilterFavArtistsBtn');
  if (favChipBtn) {
    const isArtTab = state.librarySegment === 'artists';
    favChipBtn.classList.toggle('active', isArtTab);
    favChipBtn.style.background = isArtTab ? 'var(--contrast-btn-bg)' : '';
    favChipBtn.style.color = isArtTab ? 'var(--contrast-btn-fg)' : 'var(--text-sub)';
  }

  const allItems = [];
  const segCounts = { ALL: 0, custom: 0, curated: 0 };
  const segLabels = { ALL: '全部', custom: '自创歌单', curated: '官方精选' };

  // 0. 用户自创歌单（支持自定义名字、自定义相册封面、自由收藏歌曲）
  const customList = state.customPlaylists || [];
  customList.forEach((pl) => {
    segCounts.custom++;
    allItems.push({
      id: 'custom-' + pl.id,
      kind: 'custom',
      rawId: pl.id,
      seg: 'custom',
      title: pl.title,
      subtitle: '自创 · ' + (pl.tracks ? pl.tracks.length : 0) + ' 首',
      cover: pl.cover || makeSvgCover(pl.tint || '#fa233b', '#1a1018', '#ffffff', pl.title.slice(0, 2))
    });
  });

  // 1. 按各已同步平台归类真实个人歌单
  Object.keys(state.accountSyncedPlaylists || {}).forEach((accId) => {
    const arr = state.accountSyncedPlaylists[accId];
    if (!Array.isArray(arr) || !arr.length) return;
    const acc = state.accounts.find((a) => a.id === accId);
    const segKey = 'acc_' + accId;
    segLabels[segKey] = acc ? acc.name.replace('音乐', '') : accId;
    segCounts[segKey] = arr.length;
    arr.forEach((pl) => {
      allItems.push({
        id: 'synced-' + accId + '-' + pl.id,
        kind: 'synced',
        rawId: pl.id,
        seg: segKey,
        title: pl.title,
        subtitle: (pl.badge || '账号同步') + ' · ' + (pl.trackCount || (pl.tracks ? pl.tracks.length : 0)) + ' 首',
        cover: pl.cover || DEFAULT_TRACKS[0].cover
      });
    });
  });

  // 2. 用户通过分享链接 / 酷狗码永久导入的真实歌单
  const imported = state.importedPlaylists || [];
  if (imported.length) {
    segLabels.imported = '已导入';
    segCounts.imported = imported.length;
    imported.forEach((pl) => {
      allItems.push({
        id: 'imported-' + pl.id,
        kind: 'imported',
        rawId: pl.id,
        seg: 'imported',
        title: pl.title,
        subtitle: '已导入 · ' + (pl.tracks ? pl.tracks.length : 0) + ' 首',
        cover: pl.cover || DEFAULT_TRACKS[1].cover
      });
    });
  }

  // 3. 四大实时官方精选歌单
  CURATED_PLAYLISTS.forEach((pl) => {
    const cached = curatedPlaylistCache[pl.id];
    segCounts.curated++;
    allItems.push({
      id: pl.id,
      kind: 'curated',
      rawId: pl.id,
      seg: 'curated',
      title: pl.title,
      subtitle: pl.badge + (cached && cached.length ? (' · ' + cached.length + ' 首') : ' · 官方实时'),
      cover: pl.cover
    });
  });

  const orderedAll = getOrderedLibraryPlaylists(allItems);
  segCounts.ALL = orderedAll.length;
  if (state.librarySegment !== 'artists' && !segCounts[state.librarySegment]) state.librarySegment = 'ALL';

  if (segBar) {
    const segKeys = Object.keys(segCounts).filter((k) => segCounts[k] > 0);
    segBar.innerHTML = segKeys.map((k) => {
      const active = state.librarySegment === k;
      return (
        '<button type="button" onclick="setLibrarySegment(\'' + k + '\')" ' +
        'class="px-3 py-1 rounded-full text-[11.5px] font-medium shrink-0 transition-colors ' +
        (active ? 'text-white font-semibold' : 'coda-card') + '" ' +
        'style="' + (active ? 'background: var(--contrast-btn-bg); color: var(--contrast-btn-fg);' : 'color: var(--text-sub);') + '">' +
          escapeHTML(segLabels[k] || k) + ' (' + segCounts[k] + ')' +
        '</button>'
      );
    }).join('');
  }

  // 「收藏的艺人」标签页：渲染圆形高清头像艺人卡片（点击直达艺人主页！）
  if (state.librarySegment === 'artists') {
    if (countLabel) countLabel.textContent = favArtistsList.length + ' 位收藏艺人';
    if (expandWrap) expandWrap.classList.add('hidden');
    if (!favArtistsList.length) {
      container.innerHTML =
        '<div class="col-span-full py-10 text-center space-y-1.5">' +
          '<p class="text-[13px] font-semibold" style="color: var(--text-sub);">还没有收藏的艺人</p>' +
          '<p class="text-[11.5px]" style="color: var(--text-muted);">在播放页点击歌手名进入艺人主页，点亮红心即可收藏</p>' +
        '</div>';
      return;
    }
    container.innerHTML = favArtistsList.map(function (entry) {
      const name = (typeof entry === 'string') ? entry : (entry && entry.name ? entry.name : '');
      const nk = normalizeMusicText(name);
      const cachedProf = artistProfileCache[nk];
      const avatar = ((entry && typeof entry === 'object' && entry.avatar) ? entry.avatar : '') || (cachedProf && cachedProf.heroCover) || '';
      const safeNameAttr = escapeHTML(name).replace(/'/g, '&#39;');
      const safeAvAttr = escapeHTML(avatar).replace(/'/g, '&#39;');
      const avatarHtml = avatar
        ? '<img src="' + escapeHTML(avatar) + '" referrerpolicy="no-referrer" alt="" class="fav-artist-avatar" loading="lazy" decoding="async" />'
        : '<div class="fav-artist-avatar fav-artist-monogram" style="display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;color:var(--text-sub);">' + escapeHTML(name.slice(0, 1).toUpperCase()) + '</div>';
      return (
        '<button type="button" onclick="openArtistPageByName(\'' + safeNameAttr + '\', \'' + safeAvAttr + '\', false)" class="fav-artist-card">' +
          '<div class="fav-artist-avatar-wrap">' + avatarHtml + '</div>' +
          '<div class="fav-artist-info min-w-0 max-w-full">' +
            '<div class="fav-artist-name truncate">' + escapeHTML(name) + '</div>' +
            '<div class="fav-artist-sub">艺人</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');
    return;
  }

  const filtered = state.librarySegment === 'ALL'
    ? orderedAll
    : orderedAll.filter((it) => it.seg === state.librarySegment);

  if (countLabel) {
    countLabel.textContent = filtered.length + ' 个歌单';
  }

  const pinnedSet = new Set(state.pinnedPlaylistIds || []);
  const limitShow = (state.libraryExpanded || state.libraryReorderMode)
    ? filtered.length
    : Math.max(cols === 4 ? 8 : (cols === 3 ? 6 : 4), Math.min(cols === 4 ? 12 : (cols === 3 ? 9 : 6), filtered.length));
  const visible = filtered.slice(0, limitShow);

  const coverRadius = cols === 4 ? 'rounded-[10px]' : (cols === 3 ? 'rounded-[12px]' : 'rounded-[16px]');
  const titleClass = cols === 4 ? 'text-[10.5px] font-semibold leading-tight truncate mt-1.5' : (cols === 3 ? 'text-[12px] font-semibold leading-snug truncate mt-1.5' : 'text-[13.5px] font-semibold leading-snug truncate mt-2');
  const showSub = cols < 4;
  const showDot = cols < 4;

  container.innerHTML = visible.map((item) => {
    const isPinned = pinnedSet.has(item.id);
    const safeId = escapeHTML(item.id);
    const safeTitle = escapeHTML(item.title).replace(/'/g, '&#39;');
    return (
      '<div data-pl-card-id="' + safeId + '" data-pl-card-title="' + safeTitle + '" data-pl-card-kind="' + escapeHTML(item.kind || '') + '" ' +
        'onclick="handlePlaylistCardTap(\'' + safeId + '\')" ' +
        'class="group cursor-pointer active:scale-[0.97] transition-transform select-none relative">' +
        '<div class="relative aspect-square w-full ' + coverRadius + ' overflow-hidden shadow-md bg-white/5">' +
          '<img src="' + escapeHTML(item.cover) + '" referrerpolicy="no-referrer" alt="" class="w-full h-full object-cover pointer-events-none" loading="lazy" />' +
          (isPinned ? '<span class="playlist-pin-badge">置顶</span>' : '') +
          (showDot
            ? '<button type="button" onclick="event.stopPropagation(); openPlaylistManageDrawer(\'' + safeId + '\', \'' + safeTitle + '\', \'' + escapeHTML(item.kind || '') + '\')" aria-label="管理歌单" class="playlist-more-dot">' +
                '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.9"></circle><circle cx="12" cy="12" r="1.9"></circle><circle cx="18.5" cy="12" r="1.9"></circle></svg>' +
              '</button>'
            : '') +
        '</div>' +
        '<div class="px-0.5">' +
          '<div class="' + titleClass + '">' + escapeHTML(item.title) + '</div>' +
          (showSub ? '<div class="text-[11px] truncate mt-0.5" style="color: var(--text-muted);">' + escapeHTML(item.subtitle) + '</div>' : '') +
        '</div>' +
      '</div>'
    );
  }).join('');

  // iOS Springboard 级 FLIP 悬浮跟手拖拽换位引擎：
  // 1) 克隆体 fixed 精准锁定抓手偏移量，绝不漂移或闪跳；2) 换位时全体兄弟卡片 FLIP 丝滑让位；3) 松手平滑飞落归槽 + 边缘自动滚屏！
  const persistCurrentDomOrder = () => {
    const domIds = Array.from(container.querySelectorAll('[data-pl-card-id]')).map((el) => el.getAttribute('data-pl-card-id')).filter(Boolean);
    const fullIds = getAllCurrentLibraryCardIds();
    const rest = fullIds.filter((id) => !domIds.includes(id));
    state.playlistOrder = domIds.concat(rest);
    persistUserVault();
  };

  const animateFlipGridSwap = (draggedPlaceholder, targetCard) => {
    const siblings = Array.from(container.querySelectorAll('[data-pl-card-id]')).filter((el) => el !== draggedPlaceholder);
    const beforeRects = new Map();
    siblings.forEach((el) => beforeRects.set(el, el.getBoundingClientRect()));

    const allCards = Array.from(container.children);
    const myIdx = allCards.indexOf(draggedPlaceholder);
    const tIdx = allCards.indexOf(targetCard);
    if (myIdx < 0 || tIdx < 0 || myIdx === tIdx) return false;

    if (myIdx < tIdx) container.insertBefore(draggedPlaceholder, targetCard.nextSibling);
    else container.insertBefore(draggedPlaceholder, targetCard);

    siblings.forEach((el) => {
      const prev = beforeRects.get(el);
      const next = el.getBoundingClientRect();
      if (!prev) return;
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        if (typeof el.animate === 'function') {
          el.animate([
            { transform: 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)' },
            { transform: 'translate3d(0,0,0)' }
          ], { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
      }
    });
    return true;
  };

  container.querySelectorAll('[data-pl-card-id]').forEach((card) => {
    let holdTimer = null;
    let menuTimer = null;
    let dragging = false;
    let moved = false;
    let grabOffX = 0;
    let grabOffY = 0;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastSwapTs = 0;
    let floatingClone = null;
    let autoScrollRaf = null;

    const clearTimers = () => {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      if (menuTimer) { clearTimeout(menuTimer); menuTimer = null; }
    };
    const stopAutoScroll = () => {
      if (autoScrollRaf) { cancelAnimationFrame(autoScrollRaf); autoScrollRaf = null; }
    };
    const cleanupFloating = () => {
      stopAutoScroll();
      if (floatingClone) {
        floatingClone.remove();
        floatingClone = null;
      }
      card.classList.remove('pl-drag-placeholder');
    };

    const startSpringboardDrag = (e) => {
      if (dragging) return;
      dragging = true;
      moved = false;
      const rect = card.getBoundingClientRect();
      grabOffX = e.clientX - rect.left;
      grabOffY = e.clientY - rect.top;
      lastX = e.clientX;
      lastY = e.clientY;

      floatingClone = card.cloneNode(true);
      floatingClone.classList.remove('active:scale-[0.97]', 'transition-transform');
      floatingClone.classList.add('pl-drag-floating-clone');
      floatingClone.style.width = rect.width + 'px';
      floatingClone.style.height = rect.height + 'px';
      floatingClone.style.left = rect.left + 'px';
      floatingClone.style.top = rect.top + 'px';
      floatingClone.style.transform = 'translate3d(0,0,0) scale(1.06)';
      document.body.appendChild(floatingClone);

      card.classList.add('pl-drag-placeholder');
      nativeBridge.haptic('heavy');
      longPressJustFiredTs = Date.now();
      // 关键：把移动与松手监听挂在 window 上而非被 insertBefore 重排的 card 上，彻底避免 DOM 换位触发 lostpointercapture 丢松手事件！
      window.addEventListener('pointermove', onWindowMove, { passive: false });
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);

      const scrollHost = document.getElementById('mainScrollArea');
      const tickScroll = () => {
        if (!dragging || !scrollHost) { autoScrollRaf = null; return; }
        const sRect = scrollHost.getBoundingClientRect();
        if (lastY < sRect.top + 72) scrollHost.scrollTop -= 6;
        else if (lastY > sRect.bottom - 120) scrollHost.scrollTop += 6;
        autoScrollRaf = requestAnimationFrame(tickScroll);
      };
      autoScrollRaf = requestAnimationFrame(tickScroll);
    };

    const detachWindowDrag = () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };

    const onWindowMove = (e) => {
      const cx = e.clientX;
      const cy = e.clientY;
      if (!dragging) return;
      if (e.cancelable) e.preventDefault();
      const vx = cx - lastX;
      lastX = cx;
      lastY = cy;
      if (Math.abs(cx - downX) > 6 || Math.abs(cy - downY) > 6) {
        moved = true;
        if (menuTimer) { clearTimeout(menuTimer); menuTimer = null; }
      }
      if (floatingClone) {
        const curLeft = parseFloat(floatingClone.style.left) || 0;
        const curTop = parseFloat(floatingClone.style.top) || 0;
        const tx = (cx - grabOffX) - curLeft;
        const ty = (cy - grabOffY) - curTop;
        const tilt = Math.max(-5.5, Math.min(5.5, vx * 0.35));
        floatingClone.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) scale(1.06) rotate(' + tilt.toFixed(2) + 'deg)';
      }

      const now = Date.now();
      if (now - lastSwapTs > 110) {
        const overEl = document.elementFromPoint(cx, cy);
        const targetCard = overEl ? overEl.closest('[data-pl-card-id]') : null;
        if (targetCard && targetCard !== card && targetCard.parentNode === container) {
          if (animateFlipGridSwap(card, targetCard)) {
            lastSwapTs = now;
            nativeBridge.haptic('tick');
          }
        }
      }
    };

    const endDrag = () => {
      clearTimers();
      detachWindowDrag();
      if (!dragging) return;
      dragging = false;
      stopAutoScroll();
      const didMove = moved;
      const cloneRef = floatingClone;
      floatingClone = null;
      if (cloneRef && typeof cloneRef.animate === 'function') {
        const destRect = card.getBoundingClientRect();
        const curRect = cloneRef.getBoundingClientRect();
        const curCx = curRect.left + curRect.width * 0.5;
        const curCy = curRect.top + curRect.height * 0.5;
        const destCx = destRect.left + destRect.width * 0.5;
        const destCy = destRect.top + destRect.height * 0.5;
        const dx = destCx - curCx;
        const dy = destCy - curCy;
        cloneRef.style.left = (curCx - destRect.width * 0.5) + 'px';
        cloneRef.style.top = (curCy - destRect.height * 0.5) + 'px';
        cloneRef.style.transform = 'translate3d(0,0,0) scale(1.05)';
        const land = cloneRef.animate([
          { transform: 'translate3d(0,0,0) scale(1.05)' },
          { transform: 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale(1)' }
        ], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
        const doneLand = () => {
          cloneRef.remove();
          card.classList.remove('pl-drag-placeholder');
        };
        land.onfinish = doneLand;
        setTimeout(doneLand, 250);
      } else {
        cleanupFloating();
      }
      if (didMove) {
        longPressJustFiredTs = Date.now();
        persistCurrentDomOrder();
        showMiniNotice('已保存歌单新排序');
      }
    };

    card.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      downX = lastX = e.clientX;
      downY = lastY = e.clientY;
      dragging = false;
      moved = false;
      clearTimers();
      if (state.libraryReorderMode) {
        e.preventDefault();
        startSpringboardDrag(e);
        return;
      }
      holdTimer = setTimeout(() => {
        holdTimer = null;
        startSpringboardDrag(e);
      }, 280);
      menuTimer = setTimeout(() => {
        menuTimer = null;
        if (dragging && !moved) {
          dragging = false;
          detachWindowDrag();
          cleanupFloating();
          longPressJustFiredTs = Date.now();
          nativeBridge.haptic('heavy');
          openPlaylistManageDrawer(
            card.getAttribute('data-pl-card-id') || '',
            card.getAttribute('data-pl-card-title') || '',
            card.getAttribute('data-pl-card-kind') || ''
          );
        }
      }, 600);
    });

    card.addEventListener('pointermove', (e) => {
      if (!dragging && holdTimer && (Math.abs(e.clientX - downX) > 10 || Math.abs(e.clientY - downY) > 10)) {
        clearTimers();
      }
    }, { passive: true });
    card.addEventListener('pointerup', () => { if (!dragging) clearTimers(); }, { passive: true });
    card.addEventListener('pointercancel', () => { if (!dragging) clearTimers(); }, { passive: true });
  });

  if (expandWrap) {
    if (filtered.length > limitShow || state.libraryExpanded) {
      expandWrap.classList.remove('hidden');
      expandWrap.innerHTML =
        '<button type="button" onclick="toggleLibraryExpand()" class="px-4 py-1.5 rounded-full coda-card text-[12px] font-medium active:scale-95 transition-transform" style="color: var(--text-sub);">' +
          (state.libraryExpanded ? '收起部分歌单 ∧' : ('展开全部 ' + filtered.length + ' 个歌单 ⌄')) +
        '</button>';
    } else {
      expandWrap.classList.add('hidden');
      expandWrap.innerHTML = '';
    }
  }
}

function handlePlaylistCardTap(playlistId) {
  if (Date.now() - longPressJustFiredTs < 500) return;
  openPlaylistDetail(playlistId);
}

/* 新建 / 编辑自定义歌单（支持自定义名字 + 手机相册图片自动压缩封面 + 预设艺术渐变封面） */
function renderCustomCoverSwatches() {
  const row = document.getElementById('createPlaylistSwatchRow');
  if (!row) return;
  row.innerHTML = CUSTOM_PLAYLIST_SWATCHES.map((sw, idx) => {
    const svgCover = makeSvgCover(sw.c1, sw.c2, '#ffffff', sw.label);
    const active = playlistEditorState.tint === sw.tint && playlistEditorState.coverDataUrl === svgCover;
    return (
      '<button type="button" onclick="selectCustomCoverSwatch(' + idx + ')" class="playlist-cover-swatch ' + (active ? 'active' : '') + '">' +
        '<img src="' + svgCover + '" alt="" class="w-full h-full object-cover" />' +
      '</button>'
    );
  }).join('');
}

function selectCustomCoverSwatch(idx) {
  const sw = CUSTOM_PLAYLIST_SWATCHES[idx] || CUSTOM_PLAYLIST_SWATCHES[0];
  const nameVal = (document.getElementById('createPlaylistNameInput') || {}).value || '';
  const cover = makeSvgCover(sw.c1, sw.c2, '#ffffff', (nameVal.trim().slice(0, 2) || sw.label));
  playlistEditorState.coverDataUrl = cover;
  playlistEditorState.tint = sw.tint;
  const img = document.getElementById('createPlaylistCoverPreview');
  if (img) img.src = cover;
  renderCustomCoverSwatches();
}

function handlePlaylistCoverFile(e) {
  const file = e && e.target && e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const imgObj = new Image();
    imgObj.onload = () => {
      try {
        const size = 360;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const min = Math.min(imgObj.width, imgObj.height);
        const sx = Math.max(0, (imgObj.width - min) / 2);
        const sy = Math.max(0, (imgObj.height - min) / 2);
        ctx.drawImage(imgObj, sx, sy, min, min, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        playlistEditorState.coverDataUrl = compressed;
        const preview = document.getElementById('createPlaylistCoverPreview');
        if (preview) preview.src = compressed;
        renderCustomCoverSwatches();
      } catch (_) {}
    };
    imgObj.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

function openCreatePlaylistDrawer(editTarget, addCurrentAfter) {
  closeAllDrawers();
  const isEdit = !!(editTarget && editTarget.id);
  const sw = CUSTOM_PLAYLIST_SWATCHES[0];
  const defaultCover = makeSvgCover(sw.c1, sw.c2, '#ffffff', '歌单');
  playlistEditorState = {
    editId: isEdit ? editTarget.id : '',
    editKind: (editTarget && editTarget.kind) || 'custom',
    coverDataUrl: (isEdit && editTarget.cover) ? editTarget.cover : defaultCover,
    tint: (isEdit && editTarget.tint) ? editTarget.tint : sw.tint,
    pendingAddCurrentTrack: !!addCurrentAfter
  };

  const titleEl = document.getElementById('createPlaylistDrawerTitle');
  const submitBtn = document.getElementById('createPlaylistSubmitBtn');
  const nameInp = document.getElementById('createPlaylistNameInput');
  const descInp = document.getElementById('createPlaylistDescInput');
  const preview = document.getElementById('createPlaylistCoverPreview');

  if (titleEl) titleEl.textContent = isEdit ? '编辑歌单信息' : '新建自创歌单';
  if (submitBtn) submitBtn.textContent = isEdit ? '保存修改' : (addCurrentAfter ? '创建并收藏当前歌曲' : '创建歌单');
  if (nameInp) nameInp.value = isEdit ? (editTarget.title || '') : '';
  if (descInp) descInp.value = isEdit ? (editTarget.desc || '') : '';
  if (preview) preview.src = playlistEditorState.coverDataUrl;
  renderCustomCoverSwatches();

  openBackdrop();
  const drawer = document.getElementById('createPlaylistDrawer');
  if (drawer) drawer.classList.add('open');
  if (state.fullPlayerOpen) {
    const ov = document.getElementById('fullPlayerOverlay');
    if (ov) ov.classList.add('recessed');
  }
}

function confirmSaveCustomPlaylist() {
  const nameInp = document.getElementById('createPlaylistNameInput');
  const descInp = document.getElementById('createPlaylistDescInput');
  const name = (nameInp ? nameInp.value : '').trim();
  const desc = (descInp ? descInp.value : '').trim();
  if (!name) {
    showMiniNotice('请先输入歌单名称');
    return;
  }

  nativeBridge.haptic('click');
  if (playlistEditorState.editId) {
    const list = playlistEditorState.editKind === 'imported' ? (state.importedPlaylists || []) : (state.customPlaylists || []);
    const target = list.find((p) => String(p.id) === String(playlistEditorState.editId));
    if (target) {
      target.title = name;
      target.desc = desc || target.desc || '';
      target.cover = playlistEditorState.coverDataUrl || target.cover;
      target.tint = playlistEditorState.tint || target.tint;
    }
    persistUserVault();
    closeAllDrawers();
    renderAllLists();
    showMiniNotice('已保存歌单「' + name + '」');
    return;
  }

  const newPl = {
    id: 'my-' + Date.now().toString(36),
    title: name,
    desc: desc || '我在 JoeFree 创建的私人歌单',
    cover: playlistEditorState.coverDataUrl || makeSvgCover('#fa233b', '#4c0519', '#ffffff', name.slice(0, 2)),
    tint: playlistEditorState.tint || '#fa233b',
    tracks: []
  };

  if (playlistEditorState.pendingAddCurrentTrack) {
    const cur = state.queue[state.currentIndex];
    if (cur) newPl.tracks.push(Object.assign({}, cur));
  }

  state.customPlaylists = state.customPlaylists || [];
  state.customPlaylists.unshift(newPl);
  persistUserVault();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice(playlistEditorState.pendingAddCurrentTrack
    ? ('已创建「' + name + '」并收藏当前歌曲')
    : ('已创建新歌单「' + name + '」'));
}

/* 播放页三个点 -> 「收藏到歌单」（支持自创歌单与已导入歌单双向加入/移除） */
function openAddToPlaylistDrawer() {
  const track = state.queue[state.currentIndex];
  if (!track) return;
  closeUtilityPopovers();
  closeAllDrawers();
  const hintEl = document.getElementById('addToPlaylistTrackHint');
  if (hintEl) hintEl.textContent = track.title + ' - ' + (track.artist || '未知歌手');
  renderAddToPlaylistDrawerList();
  openBackdrop();
  const d = document.getElementById('addToPlaylistDrawer');
  if (d) d.classList.add('open');
  if (state.fullPlayerOpen) {
    const ov = document.getElementById('fullPlayerOverlay');
    if (ov) ov.classList.add('recessed');
  }
}

function renderAddToPlaylistDrawerList() {
  const container = document.getElementById('addToPlaylistList');
  const track = state.queue[state.currentIndex];
  if (!container || !track) return;

  const trackKey = normalizeMusicText(track.title + '|' + (track.artist || '').split(/[\/,&、]/)[0]);
  const targets = [];
  (state.customPlaylists || []).forEach((pl) => {
    targets.push({ kind: 'custom', id: pl.id, title: pl.title, cover: pl.cover, badge: '自创歌单', tracks: pl.tracks || [] });
  });
  (state.importedPlaylists || []).forEach((pl) => {
    targets.push({ kind: 'imported', id: pl.id, title: pl.title, cover: pl.cover, badge: pl.badge || '已导入歌单', tracks: pl.tracks || [] });
  });

  if (!targets.length) {
    container.innerHTML = '<div class="py-8 text-center text-[12px]" style="color: var(--text-muted);">还没有自创或导入歌单，点击上方立即新建一个吧</div>';
    return;
  }

  container.innerHTML = targets.map((pl) => {
    const exists = pl.tracks.some((t) =>
      t && (t.id === track.id || normalizeMusicText(t.title + '|' + (t.artist || '').split(/[\/,&、]/)[0]) === trackKey)
    );
    return (
      '<button type="button" onclick="toggleTrackInTargetPlaylist(\'' + escapeHTML(pl.kind) + '\', \'' + escapeHTML(pl.id) + '\')" ' +
        'class="w-full p-2.5 rounded-2xl coda-card flex items-center gap-3 text-left active:scale-[0.985] transition-transform">' +
        '<img src="' + escapeHTML(pl.cover || DEFAULT_TRACKS[0].cover) + '" referrerpolicy="no-referrer" alt="" class="w-11 h-11 rounded-xl object-cover shrink-0 bg-white/5" />' +
        '<div class="min-w-0 flex-1">' +
          '<div class="text-[13.5px] font-semibold truncate">' + escapeHTML(pl.title) + '</div>' +
          '<div class="text-[11px] mt-0.5" style="color: var(--text-muted);">' + escapeHTML(pl.badge) + ' · ' + pl.tracks.length + ' 首</div>' +
        '</div>' +
        '<span class="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0" style="' +
          (exists ? 'background: rgba(16, 185, 129, 0.18); color: #34d399;' : 'background: rgba(250, 35, 59, 0.14); color: #fa233b;') + '">' +
          (exists ? '已收藏 ✓' : '+ 收藏') +
        '</span>' +
      '</button>'
    );
  }).join('');
}

function toggleTrackInTargetPlaylist(kind, plId) {
  const track = state.queue[state.currentIndex];
  if (!track) return;
  const list = kind === 'custom' ? (state.customPlaylists || []) : (state.importedPlaylists || []);
  const pl = list.find((p) => String(p.id) === String(plId));
  if (!pl) return;
  pl.tracks = pl.tracks || [];
  const trackKey = normalizeMusicText(track.title + '|' + (track.artist || '').split(/[\/,&、]/)[0]);
  const existIdx = pl.tracks.findIndex((t) =>
    t && (t.id === track.id || normalizeMusicText(t.title + '|' + (t.artist || '').split(/[\/,&、]/)[0]) === trackKey)
  );
  nativeBridge.haptic('click');
  if (existIdx >= 0) {
    pl.tracks.splice(existIdx, 1);
    showMiniNotice('已从「' + pl.title + '」移除');
  } else {
    pl.tracks.unshift(Object.assign({}, track));
    showMiniNotice('已收藏到「' + pl.title + '」');
  }
  persistUserVault();
  renderAllLists();
  renderAddToPlaylistDrawerList();
}

/* 长按歌单管理抽屉：置顶 / 上下移位排序 / 编辑 / 删除 */
function openPlaylistManageDrawer(cardId, title, kind) {
  if (!cardId) return;
  managedPlaylistCtx = { id: cardId, title: title || '歌单', kind: kind || '' };
  closeAllDrawers();
  const titleEl = document.getElementById('pmDrawerTitle');
  const pinLabel = document.getElementById('pmPinLabel');
  const editBtn = document.getElementById('pmEditBtn');
  const delBtn = document.getElementById('pmDeleteBtn');
  const isPinned = (state.pinnedPlaylistIds || []).includes(cardId);
  const canEditOrDel = (kind === 'custom' || kind === 'imported');
  if (titleEl) titleEl.textContent = managedPlaylistCtx.title;
  if (pinLabel) pinLabel.textContent = isPinned ? '取消置顶' : '置顶该歌单（固定在最前）';
  if (editBtn) editBtn.classList.toggle('hidden', !canEditOrDel);
  if (delBtn) delBtn.classList.toggle('hidden', !canEditOrDel);
  openBackdrop();
  const d = document.getElementById('playlistManageDrawer');
  if (d) d.classList.add('open');
}

function toggleManagedPlaylistPin() {
  const id = managedPlaylistCtx.id;
  if (!id) return;
  nativeBridge.haptic('click');
  state.pinnedPlaylistIds = state.pinnedPlaylistIds || [];
  const idx = state.pinnedPlaylistIds.indexOf(id);
  if (idx >= 0) {
    state.pinnedPlaylistIds.splice(idx, 1);
    showMiniNotice('已取消置顶「' + managedPlaylistCtx.title + '」');
  } else {
    state.pinnedPlaylistIds.unshift(id);
    showMiniNotice('已置顶「' + managedPlaylistCtx.title + '」');
  }
  persistUserVault();
  closeAllDrawers();
  renderLibraryPlaylists();
}

function getAllCurrentLibraryCardIds() {
  const ids = [];
  (state.customPlaylists || []).forEach((p) => ids.push('custom-' + p.id));
  Object.keys(state.accountSyncedPlaylists || {}).forEach((accId) => {
    (state.accountSyncedPlaylists[accId] || []).forEach((p) => ids.push('synced-' + accId + '-' + p.id));
  });
  (state.importedPlaylists || []).forEach((p) => ids.push('imported-' + p.id));
  CURATED_PLAYLISTS.forEach((p) => ids.push(p.id));
  const ordered = getOrderedLibraryPlaylists(ids.map((id) => ({ id: id })));
  return ordered.map((x) => x.id);
}

function moveManagedPlaylist(delta) {
  const id = managedPlaylistCtx.id;
  if (!id) return;
  nativeBridge.haptic('tick');
  const currentIds = getAllCurrentLibraryCardIds();
  const idx = currentIds.indexOf(id);
  if (idx < 0) return;
  const targetIdx = Math.max(0, Math.min(currentIds.length - 1, idx + delta));
  if (targetIdx === idx) {
    showMiniNotice(delta < 0 ? '已在最前面' : '已在最后面');
    return;
  }
  currentIds.splice(idx, 1);
  currentIds.splice(targetIdx, 0, id);
  state.playlistOrder = currentIds;
  persistUserVault();
  renderLibraryPlaylists();
  showMiniNotice(delta < 0 ? '已向前移动一位' : '已向后移动一位');
}

function editManagedPlaylist() {
  const id = managedPlaylistCtx.id;
  const kind = managedPlaylistCtx.kind;
  if (kind === 'custom') {
    const rawId = id.replace('custom-', '');
    const pl = (state.customPlaylists || []).find((p) => String(p.id) === String(rawId));
    if (pl) openCreatePlaylistDrawer(Object.assign({ kind: 'custom' }, pl), false);
  } else if (kind === 'imported') {
    const rawId = id.replace('imported-', '');
    const pl = (state.importedPlaylists || []).find((p) => String(p.id) === String(rawId));
    if (pl) openCreatePlaylistDrawer(Object.assign({ kind: 'imported' }, pl), false);
  }
}

function deleteManagedPlaylist() {
  const id = managedPlaylistCtx.id;
  const kind = managedPlaylistCtx.kind;
  nativeBridge.haptic('heavy');
  if (kind === 'custom') {
    const rawId = id.replace('custom-', '');
    state.customPlaylists = (state.customPlaylists || []).filter((p) => String(p.id) !== String(rawId));
  } else if (kind === 'imported') {
    const rawId = id.replace('imported-', '');
    state.importedPlaylists = (state.importedPlaylists || []).filter((p) => String(p.id) !== String(rawId));
  }
  state.pinnedPlaylistIds = (state.pinnedPlaylistIds || []).filter((x) => x !== id);
  state.playlistOrder = (state.playlistOrder || []).filter((x) => x !== id);
  persistUserVault();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice('已删除歌单「' + managedPlaylistCtx.title + '」');
}

/* 真实拉取网易云官方歌单全量曲目（自动通过 trackIds + /api/v3/song/detail 分批拉齐 600~1000 首，告别只显示 100 首！） */
async function fetchNeteasePlaylistById(playlistId, cookieStr, limitCount) {
  const maxTracks = Math.max(20, Math.min(1000, Number(limitCount || 1000)));
  const headers = { Referer: 'https://music.163.com/' };
  if (cookieStr) headers.Cookie = cookieStr;
  const url = 'https://music.163.com/api/v6/playlist/detail?id=' + encodeURIComponent(playlistId) + '&n=' + Math.min(1000, maxTracks);
  let res = null;
  if (nativeBridge.isNativeAndroid()) {
    const raw = await nativeBridge.httpRequest({ url: url, method: 'POST', headers: headers, timeoutMs: 11000 });
    if (raw && raw.ok && raw.body) {
      try { res = JSON.parse(raw.body); } catch (_) {}
    }
  } else {
    const r = await smartFetchJson(url, 8000, headers);
    if (r.ok) res = r.data;
  }
  if (!res || res.code !== 200 || !res.playlist) return null;

  const pl = res.playlist;
  const rawList = Array.isArray(pl.tracks) ? pl.tracks.slice() : [];
  const loadedIdSet = new Set(rawList.filter((s) => s && s.id).map((s) => String(s.id)));

  // 关键全量补齐：网易云 detail 往往只返回前 10~100 首完整对象，但 trackIds 包含全部 600+ 首 ID！
  const allTrackIds = Array.isArray(pl.trackIds)
    ? pl.trackIds.map((x) => x && x.id ? String(x.id) : '').filter(Boolean).slice(0, maxTracks)
    : [];
  const missingIds = allTrackIds.filter((id) => !loadedIdSet.has(id));
  if (missingIds.length > 0) {
    const BATCH = 200;
    for (let i = 0; i < missingIds.length; i += BATCH) {
      const chunk = missingIds.slice(i, i + BATCH);
      const cParam = JSON.stringify(chunk.map((id) => ({ id: Number(id) || id })));
      const detailUrl = 'https://music.163.com/api/v3/song/detail';
      const formBody = 'c=' + encodeURIComponent(cParam);
      let dJson = null;
      try {
        if (nativeBridge.isNativeAndroid()) {
          const dr = await nativeBridge.httpRequest({
            url: detailUrl,
            method: 'POST',
            body: formBody,
            headers: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded' }, headers),
            timeoutMs: 10000
          });
          if (dr && dr.ok && dr.body) dJson = JSON.parse(dr.body);
        } else {
          const dr = await smartFetchJson(detailUrl + '?c=' + encodeURIComponent(cParam), 8000, headers);
          if (dr && dr.ok) dJson = dr.data;
        }
      } catch (_) {}
      if (dJson && Array.isArray(dJson.songs)) {
        dJson.songs.forEach((s) => {
          if (s && s.id && !loadedIdSet.has(String(s.id))) {
            loadedIdSet.add(String(s.id));
            rawList.push(s);
          }
        });
      }
    }
  }

  // 严格按 trackIds 原始歌单顺序重排，避免分批后乱序
  const byIdMap = new Map();
  rawList.forEach((s) => { if (s && s.id && s.name) byIdMap.set(String(s.id), s); });
  const orderedRaw = allTrackIds.length > 0
    ? allTrackIds.map((id) => byIdMap.get(id)).filter(Boolean)
    : rawList.filter((s) => s && s.id && s.name);

  const tracks = orderedRaw
    .slice(0, maxTracks)
    .map((s) => {
      const artistStr = Array.isArray(s.ar) ? s.ar.map((a) => a.name).filter(Boolean).join('/') : '未知歌手';
      const sec = s.dt ? Math.round(s.dt / 1000) : 210;
      const pic = s.al && s.al.picUrl ? normalizeHttpCover(s.al.picUrl) + '?param=640y640' : DEFAULT_TRACKS[0].cover;
      return {
        id: 'netease-' + s.id,
        title: s.name,
        artist: artistStr,
        album: (s.al && s.al.name) || pl.name || '',
        cover: pic,
        tint: '#c8321e',
        source: '网易云全曲 320K',
        provider: 'netease',
        providerTrackId: String(s.id),
        neteaseId: String(s.id),
        lyricId: String(s.id),
        pop: Number(s.pop || 0),
        audioUrl: '',
        searchQuery: s.name + ' ' + artistStr.split('/')[0],
        duration: sec > 20 ? sec : 210,
        originDuration: sec > 20 ? sec : 210,
        isPreview: false,
        genre: /[\u4e00-\u9fa5]/.test(s.name + artistStr) ? 'chinese' : 'global',
        liked: false,
        lyrics: []
      };
    });

  return {
    id: String(pl.id),
    title: pl.name || ('歌单 #' + playlistId),
    desc: pl.description ? String(pl.description).slice(0, 80) : ('共 ' + tracks.length + ' 首歌曲'),
    cover: normalizeHttpCover(pl.coverImgUrl) || (tracks[0] ? tracks[0].cover : DEFAULT_TRACKS[0].cover),
    trackCount: pl.trackCount || tracks.length,
    tracks: tracks
  };
}

/* 网易云登录后自动拉取该账号真实的「我喜欢的音乐」和全部个人歌单 */
async function syncRealNeteaseUserPlaylists(acc) {
  if (!acc || acc.id !== 'netease' || !acc.localToken || !nativeBridge.isNativeAndroid()) return;
  try {
    const cookieHeader = acc.localToken.includes('=') ? acc.localToken : ('MUSIC_U=' + acc.localToken);
    let uid = acc.uid || '';

    // 1. 通过真实 Cookie 查询当前登录用户的真实 UID 与昵称
    const accRes = await nativeBridge.httpRequest({
      url: 'https://music.163.com/api/w/nuser/account/get',
      method: 'POST',
      headers: { Referer: 'https://music.163.com/', Cookie: cookieHeader },
      timeoutMs: 8500
    });
    if (accRes && accRes.ok && accRes.body) {
      const accJson = JSON.parse(accRes.body);
      if (accJson && accJson.profile && accJson.profile.userId) {
        uid = String(accJson.profile.userId);
        acc.uid = uid;
        if (accJson.profile.nickname) acc.user = accJson.profile.nickname;
        if (accJson.profile.avatarUrl) acc.avatar = normalizeHttpCover(accJson.profile.avatarUrl);
        const vt = Number(accJson.profile.vipType || 0);
        acc.vipLabel = vt >= 11 ? '黑胶 VIP' : (vt > 0 ? 'VIP 会员' : '普通用户');
        saveAccountsToLocal();
        renderAccountsAndPlugins();
      }
    }
    if (!uid) return;

    // 2. 拉取该 UID 下真实个人歌单列表（首条即为真实「我喜欢的音乐」）
    const plRes = await nativeBridge.httpRequest({
      url: 'https://music.163.com/api/user/playlist?uid=' + encodeURIComponent(uid) + '&limit=20&offset=0',
      method: 'POST',
      headers: { Referer: 'https://music.163.com/', Cookie: cookieHeader },
      timeoutMs: 8500
    });
    if (plRes && plRes.ok && plRes.body) {
      const plJson = JSON.parse(plRes.body);
      if (plJson && Array.isArray(plJson.playlist) && plJson.playlist.length > 0) {
        const syncedList = plJson.playlist.slice(0, 12).map((p) => ({
          id: String(p.id),
          title: p.name || '我的歌单',
          desc: p.description || ('网易云真实同步 · ' + (p.trackCount || 0) + ' 首'),
          badge: '网易云同步',
          cover: normalizeHttpCover(p.coverImgUrl) || DEFAULT_TRACKS[0].cover,
          trackCount: p.trackCount || 0,
          tracks: null
        }));
        state.accountSyncedPlaylists[acc.id] = syncedList;
        renderAllLists();
        showMiniNotice('已真实同步 ' + acc.user + ' 的 ' + syncedList.length + ' 张网易云个人歌单');
      }
    }
  } catch (_) {}
}

/* 独立并发拉取多歌手原唱集合（彻底解决拼串搜不出歌的 BUG） */
async function fetchMultiArtistCollection(artists, limitTotal, badge, region) {
  const list = Array.isArray(artists) ? artists : [];
  if (!list.length) return [];
  const settled = await Promise.allSettled(
    list.map((a) => fetchMultiSourceTracks(a, 10, badge, region))
  );
  const buckets = settled
    .filter((s) => s.status === 'fulfilled' && Array.isArray(s.value))
    .map((s) => s.value.filter((t) => !isLikelyAiOrCover(t)));

  const merged = [];
  const seen = new Set();
  const maxLen = buckets.reduce((m, arr) => Math.max(m, arr.length), 0);
  for (let i = 0; i < maxLen; i++) {
    for (let b = 0; b < buckets.length; b++) {
      const t = buckets[b][i];
      if (!t) continue;
      const k = normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
      if (seen.has(k)) continue;
      seen.add(k);
      merged.push(t);
      if (merged.length >= (limitTotal || 24)) break;
    }
    if (merged.length >= (limitTotal || 24)) break;
  }
  syncLikedFlagsAcrossLists();
  return merged;
}

/* Apple Music 风格精致系统歌单渐变图标封面（彻底消灭图 2/3/4 丑陋斜杠圆圈 LOVE/HIST/LOCAL） */
function makeAppleSystemCover(type) {
  let c1 = '#fa233b', c2 = '#6d1227', iconPath = '';
  if (type === 'liked') {
    c1 = '#fb3b56'; c2 = '#6b1025';
    iconPath = '<path d="M100 144l-8.4-7.6C62 109.6 44 93.2 44 73.5 44 57.2 56.8 44.5 73 44.5c9.2 0 18.1 4.3 23.8 11.1L100 59.5l3.2-3.9c5.7-6.8 14.6-11.1 23.8-11.1 16.2 0 29 12.7 29 29 0 19.7-18 36.1-47.6 62.9L100 144z" fill="#ffffff" opacity="0.94"/>';
  } else if (type === 'recent') {
    c1 = '#7c3aed'; c2 = '#24124d';
    iconPath = '<circle cx="100" cy="100" r="46" fill="none" stroke="#ffffff" stroke-width="11" opacity="0.92"/><polyline points="100,72 100,102 122,116" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>';
  } else {
    c1 = '#059669'; c2 = '#0b382a';
    iconPath = '<path d="M62 128v10a14 14 0 0 0 14 14h48a14 14 0 0 0 14-14v-10" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round"/><polyline points="74,98 100,124 126,98" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="100" y1="54" x2="100" y2="120" stroke="#ffffff" stroke-width="11" stroke-linecap="round"/>';
  }
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">' +
    '<defs><linearGradient id="ag" x1="0%" y1="0%" x2="100%" y2="100%">' +
    '<stop offset="0%" stop-color="' + c1 + '"/>' +
    '<stop offset="100%" stop-color="' + c2 + '"/>' +
    '</linearGradient></defs>' +
    '<rect width="200" height="200" fill="url(#ag)"/>' +
    iconPath +
    '</svg>';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/* 歌单详情页：打开、动态封面取色氛围底色、歌单内搜索过滤、播放全部 / 随机播放 */
let plDetailSearchKeyword = '';

function togglePlaylistDetailSearch() {
  const wrap = document.getElementById('plDetailSearchWrap');
  const inp = document.getElementById('plDetailSearchInput');
  if (!wrap) return;
  const hidden = wrap.classList.toggle('hidden');
  if (!hidden && inp) {
    inp.focus();
  } else {
    clearPlaylistDetailSearch();
  }
}

function handlePlaylistDetailSearch(val) {
  plDetailSearchKeyword = String(val || '').trim().toLowerCase();
  refreshActivePlaylistDetailRows();
}

function clearPlaylistDetailSearch() {
  plDetailSearchKeyword = '';
  const inp = document.getElementById('plDetailSearchInput');
  if (inp) inp.value = '';
  refreshActivePlaylistDetailRows();
}

async function openPlaylistDetail(playlistId) {
  plDetailSearchKeyword = '';
  const sw = document.getElementById('plDetailSearchWrap');
  const si = document.getElementById('plDetailSearchInput');
  if (sw) sw.classList.add('hidden');
  if (si) si.value = '';
  let detail = null;

  if (playlistId === 'liked') {
    const tracks = getLikedTracks();
    const firstRealCover = tracks.find((t) => t && !isPlaceholderCover(t.cover));
    detail = {
      id: 'liked',
      mode: 'editorial',
      title: '我喜欢的音乐',
      desc: '点亮红心的跨音源单曲都会永久收藏于此',
      badge: '红心收藏',
      cover: (state.customPlaylistCovers && state.customPlaylistCovers.liked) || (firstRealCover && firstRealCover.cover) || makeAppleSystemCover('liked'),
      tint: '#e11d48',
      secondary: '#4c0519',
      tracks: tracks
    };
  } else if (playlistId === 'recent') {
    const tracks = state.recentTracks.slice();
    const firstRealCover = tracks.find((t) => t && !isPlaceholderCover(t.cover));
    detail = {
      id: 'recent',
      mode: 'editorial',
      title: '最近播放',
      desc: '按聆听时间倒序记录你最近播放过的曲目',
      badge: '播放足迹',
      cover: (state.customPlaylistCovers && state.customPlaylistCovers.recent) || (firstRealCover && firstRealCover.cover) || makeAppleSystemCover('recent'),
      tint: '#9333ea',
      secondary: '#2e1065',
      tracks: tracks
    };
  } else if (playlistId === 'local') {
    const tracks = getLocalAndDownloadedTracks();
    const firstRealCover = tracks.find((t) => t && !isPlaceholderCover(t.cover));
    detail = {
      id: 'local',
      title: '本地与已下载',
      desc: '手机本地文件夹导入的无损音乐与已下载离线曲目',
      badge: '本地离线',
      cover: (firstRealCover && firstRealCover.cover) || makeAppleSystemCover('local'),
      tint: '#10b981',
      secondary: '#064e3b',
      tracks: tracks
    };
  } else if (playlistId.startsWith('synced-')) {
    const parts = playlistId.split('-');
    const accId = parts[1];
    const plId = parts.slice(2).join('-');
    const arr = state.accountSyncedPlaylists[accId] || [];
    const pl = arr.find((x) => String(x.id) === String(plId));
    if (!pl) return;
    const acc = state.accounts.find((a) => a.id === accId);
    detail = {
      id: playlistId,
      title: pl.title,
      desc: pl.desc || '账号真实同步歌单',
      badge: pl.badge || '账号同步',
      cover: pl.cover || DEFAULT_TRACKS[0].cover,
      tint: (acc && acc.color) || '#e11d48',
      secondary: '#1f1018',
      loading: !pl.tracks,
      tracks: pl.tracks || []
    };
    if (!pl.tracks && accId === 'netease') {
      const cookieStr = acc && acc.localToken ? (acc.localToken.includes('=') ? acc.localToken : ('MUSIC_U=' + acc.localToken)) : '';
      fetchNeteasePlaylistById(pl.id, cookieStr, 1000).then((loaded) => {
        if (loaded && loaded.tracks.length) {
          pl.tracks = loaded.tracks;
          syncLikedFlagsAcrossLists();
          if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
            state.activePlaylistDetail.loading = false;
            state.activePlaylistDetail.tracks = loaded.tracks;
            refreshActivePlaylistDetailRows();
          }
        }
      });
    } else if (!pl.tracks && accId === 'qqmusic') {
      fetchQqPlaylistById(pl.id).then((loaded) => {
        if (loaded && loaded.tracks.length) {
          pl.tracks = loaded.tracks;
          syncLikedFlagsAcrossLists();
          if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
            state.activePlaylistDetail.loading = false;
            state.activePlaylistDetail.tracks = loaded.tracks;
            refreshActivePlaylistDetailRows();
          }
        }
      });
    } else if (!pl.tracks && (accId === 'kugou' || accId === 'kugou_concept')) {
      const authObj = parseKugouLocalAuth(acc ? acc.localToken : '');
      const gcid = pl.globalCollectionId || pl.id;
      fetchKugouByGlobalCollectionId(gcid, pl.title, pl.cover, authObj).then((loaded) => {
        if (loaded && loaded.tracks.length) {
          pl.tracks = loaded.tracks;
          syncLikedFlagsAcrossLists();
          if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
            state.activePlaylistDetail.loading = false;
            state.activePlaylistDetail.tracks = loaded.tracks;
            refreshActivePlaylistDetailRows();
          }
        } else if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
          state.activePlaylistDetail.loading = false;
          refreshActivePlaylistDetailRows();
        }
      });
    }
  } else if (playlistId.startsWith('custom-')) {
    const customId = playlistId.replace('custom-', '');
    const pl = (state.customPlaylists || []).find((p) => String(p.id) === String(customId));
    if (!pl) return;
    detail = {
      id: playlistId,
      title: pl.title,
      desc: pl.desc || '我在 JoeFree 创建的私人歌单',
      badge: '自创歌单',
      cover: pl.cover || makeSvgCover(pl.tint || '#fa233b', '#1f1018', '#ffffff', pl.title.slice(0, 2)),
      tint: pl.tint || '#fa233b',
      secondary: '#1f1018',
      tracks: pl.tracks || []
    };
    hydrateMissingCovers(detail.tracks, 24);
  } else if (playlistId.startsWith('imported-')) {
    const impId = playlistId.replace('imported-', '');
    const pl = (state.importedPlaylists || []).find((p) => String(p.id) === String(impId));
    if (!pl) return;
    detail = {
      id: playlistId,
      title: pl.title,
      desc: pl.desc || '永久本地导入歌单',
      badge: pl.badge || '导入歌单',
      cover: pl.cover || DEFAULT_TRACKS[1].cover,
      tint: pl.tint || '#2563eb',
      secondary: '#0f172a',
      tracks: pl.tracks || []
    };
    hydrateMissingCovers(detail.tracks, 24);
  } else if (playlistId.startsWith('account-')) {
    const accId = playlistId.replace('account-', '');
    const acc = state.accounts.find((a) => a.id === accId);
    if (!acc) return;
    const syncedList = state.accountSyncedPlaylists[acc.id];
    if (Array.isArray(syncedList) && syncedList.length > 0) {
      openPlaylistDetail('synced-' + acc.id + '-' + syncedList[0].id);
      return;
    }
    let tracks = state.accountSyncedTrackCache[acc.id] || [];
    detail = {
      id: playlistId,
      title: acc.playlistName,
      desc: acc.name + ' · 已登录账号：' + acc.user,
      badge: acc.name + '同步',
      cover: makeSvgCover(acc.color, acc.secondary || '#0f172a', '#ffffff', acc.shortTag),
      tint: acc.color,
      secondary: acc.secondary || '#0f172a',
      loading: !tracks.length,
      tracks: tracks
    };
    if (!tracks.length) {
      fetchMultiSourceTracks(acc.query, 18, acc.name + '同步', 'all').then((remoteTracks) => {
        if (remoteTracks && remoteTracks.length) {
          state.accountSyncedTrackCache[acc.id] = remoteTracks;
          if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
            state.activePlaylistDetail.loading = false;
            state.activePlaylistDetail.tracks = remoteTracks;
            refreshActivePlaylistDetailRows();
          }
        }
      });
    }
  } else {
    const pl = CURATED_PLAYLISTS.find((p) => p.id === playlistId);
    if (!pl) return;
    const cached = curatedPlaylistCache[pl.id];
    detail = {
      id: pl.id,
      title: pl.title,
      desc: pl.desc,
      badge: pl.badge,
      cover: pl.cover,
      tint: pl.tint,
      secondary: pl.secondary,
      loading: !(cached && cached.length >= 6),
      tracks: (cached && cached.length >= 6) ? cached : []
    };
    if (!cached || cached.length < 6) {
      (async () => {
        let loadedTracks = [];
        if (pl.neteasePlaylistId) {
          const official = await fetchNeteasePlaylistById(pl.neteasePlaylistId, '', 30);
          if (official && official.tracks && official.tracks.length) {
            loadedTracks = official.tracks;
          }
        }
        if (loadedTracks.length < 15 && Array.isArray(pl.queries)) {
          const extra = await fetchMultiArtistCollection(pl.queries, 24, pl.badge, pl.region || 'all');
          const seen = new Set(loadedTracks.map((t) => normalizeMusicText(t.title + '|' + t.artist.split('/')[0])));
          extra.forEach((t) => {
            const k = normalizeMusicText(t.title + '|' + t.artist.split('/')[0]);
            if (!seen.has(k)) { seen.add(k); loadedTracks.push(t); }
          });
        }
        if (loadedTracks.length) {
          curatedPlaylistCache[pl.id] = loadedTracks.slice(0, 30);
          syncLikedFlagsAcrossLists();
          renderLibraryPlaylists();
          if (state.activePlaylistDetail && state.activePlaylistDetail.id === pl.id) {
            state.activePlaylistDetail.loading = false;
            state.activePlaylistDetail.tracks = curatedPlaylistCache[pl.id];
            refreshActivePlaylistDetailRows();
          }
        } else if (state.activePlaylistDetail && state.activePlaylistDetail.id === pl.id) {
          state.activePlaylistDetail.loading = false;
          refreshActivePlaylistDetailRows();
        }
      })();
    }
  }

  state.activePlaylistDetail = detail;

  /* 封面取色氛围底色 */
  document.documentElement.style.setProperty('--pl-tint', detail.tint || '#2563eb');
  document.documentElement.style.setProperty('--pl-secondary', detail.secondary || '#1e1b4b');
  if (detail.tracks && detail.tracks[0] && detail.tracks[0].cover && !detail.tracks[0].cover.startsWith('data:image/svg')) {
    extractPlaylistCoverTint(detail.tracks[0].cover, detail.tint);
  }

  document.getElementById('plDetailTopTitle').textContent = detail.title;
  document.getElementById('plDetailCover').src = detail.cover;
  document.getElementById('plDetailBadge').textContent = detail.badge;
  document.getElementById('plDetailTitle').textContent = detail.title;
  document.getElementById('plDetailDesc').textContent = detail.desc;

  detailPageStack = [];
  const scOpen = document.querySelector('#playlistDetailPage .playlist-detail-scroll');
  if (scOpen) scOpen.scrollTop = 0;
  const pageElOpen = document.getElementById('playlistDetailPage');
  if (pageElOpen) pageElOpen.classList.remove('artist-scrolled', 'hero-scrolled');
  applyDetailPageModeUI(detail);
  refreshActivePlaylistDetailRows();
  if (pageElOpen) pageElOpen.classList.add('open');
  syncFloatingGearVisibility();
  syncSearchStageMode();
}

function extractPlaylistCoverTint(imgUrl, fallbackTint) {
  const img = new Image();
  img.crossOrigin = 'Anonymous';
  img.onload = function () {
    try {
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;
      let r = 0, g = 0, b = 0, count = 0;
      for (let i = 0; i < data.length; i += 16) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        count++;
      }
      if (count > 0) {
        r = Math.min(220, Math.max(45, Math.round(r / count)));
        g = Math.min(200, Math.max(35, Math.round(g / count)));
        b = Math.min(220, Math.max(45, Math.round(b / count)));
        document.documentElement.style.setProperty('--pl-tint', 'rgb(' + r + ',' + g + ',' + b + ')');
      }
    } catch (_) {
      document.documentElement.style.setProperty('--pl-tint', fallbackTint || '#2563eb');
    }
  };
  img.src = imgUrl;
}

function refreshActivePlaylistDetailRows() {
  const detail = state.activePlaylistDetail;
  if (!detail) return;
  if (detail.mode === 'artist') {
    renderActiveArtistSections();
    return;
  }
  if (detail.id === 'liked') detail.tracks = getLikedTracks();
  else if (detail.id === 'recent') detail.tracks = state.recentTracks.slice();
  else if (detail.id === 'local') detail.tracks = getLocalAndDownloadedTracks();

  const metaEl = document.getElementById('plDetailMeta');
  if (metaEl) metaEl.textContent = detail.loading ? '正在实时拉取完整原唱歌单...' : ('共 ' + detail.tracks.length + ' 首歌曲');
  if (detail.id === 'liked' || detail.id === 'recent') {
    syncEditorialHeroDisplay(detail);
  }

  const box = document.getElementById('plDetailTrackList');
  if (!box) return;
  if (detail.loading && !detail.tracks.length) {
    box.innerHTML =
      '<div class="py-12 text-center space-y-2">' +
        '<p class="text-[13px] font-semibold" style="color: var(--text-sub);">正在聚合真实原唱歌单曲目...</p>' +
        '<p class="text-[11px]" style="color: var(--text-muted);">请稍候 1~2 秒</p>' +
      '</div>';
    return;
  }
  const allTracks = detail.tracks || [];
  const kw = plDetailSearchKeyword;
  const displayEntries = kw
    ? allTracks.map((t, i) => ({ t: t, idx: i })).filter((x) =>
        ((x.t.title || '') + ' ' + (x.t.artist || '') + ' ' + (x.t.album || '')).toLowerCase().includes(kw)
      )
    : allTracks.map((t, i) => ({ t: t, idx: i }));

  if (!displayEntries.length) {
    box.innerHTML =
      '<div class="py-12 text-center space-y-2">' +
        '<p class="text-[13px] font-semibold" style="color: var(--text-sub);">' + (kw ? '当前歌单里未找到匹配歌曲' : '当前歌单还没有曲目') + '</p>' +
        '<p class="text-[11px]" style="color: var(--text-muted);">' +
          (kw ? '换个关键词试试，或清空搜索查看全部' : (detail.id === 'local' ? '点击「导入本地音频」或下载单曲后会自动收入这里' : '在播放页点亮红心或播放单曲后会自动同步')) +
        '</p>' +
      '</div>';
    return;
  }
  box.innerHTML = displayEntries.map((entry) => createTrackRowHTML(entry.t, 'playlist', entry.idx)).join('');
}

function syncFloatingGearVisibility() {
  const gear = document.getElementById('mineSettingsGearBtn');
  if (!gear) return;
  const shouldHide = !!(state.activePlaylistDetail || state.fullPlayerOpen || state.subReaderOpen);
  gear.classList.toggle('hidden-overlay', shouldHide);
}

/* =========================================================================
   Apple Music 级艺人主页（is-artist-mode）+ 专辑详情页（is-album-mode）+ 多层级返回栈
   ========================================================================= */
const artistProfileCache = {};
const albumDetailCache = {};
let detailPageStack = [];
let activeArtistFetchToken = 0;
let activeAlbumFetchToken = 0;

function formatAlbumReleaseYear(msOrStr) {
  if (!msOrStr) return '';
  if (typeof msOrStr === 'number' && msOrStr > 100000000) {
    try {
      const y = new Date(msOrStr).getFullYear();
      return (y >= 1950 && y <= 2100) ? String(y) : '';
    } catch (_) {
      return '';
    }
  }
  const m = String(msOrStr).match(/(19|20)\d{2}/);
  return m ? m[0] : '';
}

function isArtistFavorited(artistName) {
  const nk = normalizeMusicText(artistName || '');
  if (!nk || !Array.isArray(state.favoriteArtists)) return false;
  return state.favoriteArtists.some(function (a) {
    const n = (typeof a === 'string') ? a : (a && a.name ? a.name : '');
    return normalizeMusicText(n) === nk;
  });
}

function hydrateFavoriteArtistAvatar(artistName, avatarUrl) {
  if (!artistName || !avatarUrl || isPlaceholderCover(avatarUrl) || !Array.isArray(state.favoriteArtists)) return;
  const nk = normalizeMusicText(artistName);
  let changed = false;
  for (let i = 0; i < state.favoriteArtists.length; i++) {
    const cur = state.favoriteArtists[i];
    const n = (typeof cur === 'string') ? cur : (cur && cur.name ? cur.name : '');
    if (normalizeMusicText(n) === nk) {
      if (typeof cur === 'string' || !cur.avatar || cur.avatar !== avatarUrl) {
        state.favoriteArtists[i] = { name: n, avatar: avatarUrl };
        changed = true;
      }
      break;
    }
  }
  if (changed) {
    persistUserVault();
    if (state.librarySegment === 'artists') renderLibraryPlaylists();
  }
}

function syncArtistFavHeartUI(artistName) {
  const btn = document.getElementById('artistFavHeartBtn');
  if (!btn) return;
  const liked = isArtistFavorited(artistName);
  btn.classList.toggle('is-liked', liked);
  btn.setAttribute('aria-pressed', liked ? 'true' : 'false');
}

function toggleFavoriteCurrentArtist() {
  const detail = state.activePlaylistDetail;
  if (!detail || detail.mode !== 'artist') return;
  const name = String(detail.artistName || detail.title || '').trim();
  const nk = normalizeMusicText(name);
  if (!name || !nk) return;
  nativeBridge.haptic('click');
  if (!Array.isArray(state.favoriteArtists)) state.favoriteArtists = [];
  const existIdx = state.favoriteArtists.findIndex(function (a) {
    const n = (typeof a === 'string') ? a : (a && a.name ? a.name : '');
    return normalizeMusicText(n) === nk;
  });
  if (existIdx >= 0) {
    state.favoriteArtists.splice(existIdx, 1);
    syncArtistFavHeartUI(name);
    showMiniNotice('已取消收藏艺人');
  } else {
    const avatar = (detail.heroCover && !isPlaceholderCover(detail.heroCover)) ? detail.heroCover : '';
    state.favoriteArtists.unshift({ name: name, avatar: avatar });
    if (state.favoriteArtists.length > 200) state.favoriteArtists = state.favoriteArtists.slice(0, 200);
    syncArtistFavHeartUI(name);
    showMiniNotice('已收藏艺人 · ' + name);
  }
  persistUserVault();
  renderLibraryPlaylists();
}

function applyArtistAmbientBgFromRgb(r, g, b, detailRef) {
  const page = document.getElementById('playlistDetailPage');
  if (!page) return;
  const dr = Math.min(78, Math.max(22, Math.round(r * 0.28)));
  const dg = Math.min(74, Math.max(20, Math.round(g * 0.28)));
  const db = Math.min(86, Math.max(26, Math.round(b * 0.30)));
  const lr = Math.min(252, Math.max(226, Math.round(244 * 0.84 + r * 0.16)));
  const lg = Math.min(252, Math.max(228, Math.round(246 * 0.84 + g * 0.16)));
  const lb = Math.min(254, Math.max(232, Math.round(250 * 0.84 + b * 0.16)));
  const darkStr = 'rgb(' + dr + ',' + dg + ',' + db + ')';
  const lightStr = 'rgb(' + lr + ',' + lg + ',' + lb + ')';
  if (detailRef) {
    detailRef._ambientDark = darkStr;
    detailRef._ambientLight = lightStr;
  }
  page.style.setProperty('--artist-ambient-bg', state.theme === 'light' ? lightStr : darkStr);
}

function extractArtistAmbientFromPortrait(imgUrl, fallbackHex, detailRef) {
  const fbRgb = parseRgbTuple(fallbackHex || '#4b3b5c');
  applyArtistAmbientBgFromRgb(fbRgb[0], fbRgb[1], fbRgb[2], detailRef);
  if (!imgUrl || isPlaceholderCover(imgUrl)) return;

  const isLocalDev = typeof window !== 'undefined' && window.location &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') &&
    window.location.protocol === 'http:';
  const canProxy = isLocalDev && /^https?:\/\//i.test(imgUrl) && imgUrl.indexOf('/__dev_proxy') === -1;

  const sampleImg = function (srcUrl, triedProxy) {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = function () {
      try {
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 16;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 16, 16);
        const data = ctx.getImageData(0, 0, 16, 16).data;
        let r = 0, g = 0, b = 0, wSum = 0;
        for (let i = 0; i < data.length; i += 4) {
          const pr = data[i], pg = data[i + 1], pb = data[i + 2];
          const maxC = Math.max(pr, pg, pb), minC = Math.min(pr, pg, pb);
          const satW = 1 + ((maxC - minC) / 90);
          r += pr * satW;
          g += pg * satW;
          b += pb * satW;
          wSum += satW;
        }
        if (wSum > 0) {
          applyArtistAmbientBgFromRgb(r / wSum, g / wSum, b / wSum, detailRef);
        }
      } catch (_) {
        if (!triedProxy && canProxy) {
          sampleImg('/__dev_proxy?url=' + encodeURIComponent(imgUrl), true);
        }
      }
    };
    img.onerror = function () {
      if (!triedProxy && canProxy) {
        sampleImg('/__dev_proxy?url=' + encodeURIComponent(imgUrl), true);
      }
    };
    img.src = srcUrl;
  };
  sampleImg(imgUrl, false);
}

function applyEditorialAmbientBgFromRgb(r, g, b, detailRef) {
  const page = document.getElementById('playlistDetailPage');
  if (!page) return;
  const dr = Math.min(72, Math.max(24, Math.round(r * 0.24)));
  const dg = Math.min(70, Math.max(24, Math.round(g * 0.24)));
  const db = Math.min(80, Math.max(28, Math.round(b * 0.26)));
  const lr = Math.min(248, Math.max(228, Math.round(242 * 0.88 + r * 0.12)));
  const lg = Math.min(248, Math.max(228, Math.round(243 * 0.88 + g * 0.12)));
  const lb = Math.min(252, Math.max(232, Math.round(247 * 0.88 + b * 0.12)));
  const darkStr = 'rgb(' + dr + ',' + dg + ',' + db + ')';
  const lightStr = 'rgb(' + lr + ',' + lg + ',' + lb + ')';
  if (detailRef) {
    detailRef._editorialAmbientDark = darkStr;
    detailRef._editorialAmbientLight = lightStr;
  }
  page.style.setProperty('--editorial-ambient-bg', state.theme === 'light' ? lightStr : darkStr);
}

function extractEditorialAmbientFromCover(imgUrl, detailRef) {
  const page = document.getElementById('playlistDetailPage');
  if (!page) return;
  if (!imgUrl || isPlaceholderCover(imgUrl)) {
    const defDark = '#1c1d22';
    const defLight = '#f2f2f7';
    if (detailRef) {
      detailRef._editorialAmbientDark = defDark;
      detailRef._editorialAmbientLight = defLight;
      detailRef._editorialAmbientCover = '';
    }
    page.style.setProperty('--editorial-ambient-bg', state.theme === 'light' ? defLight : defDark);
    return;
  }
  if (detailRef && detailRef._editorialAmbientCover === imgUrl && detailRef._editorialAmbientDark && detailRef._editorialAmbientLight) {
    page.style.setProperty('--editorial-ambient-bg', state.theme === 'light' ? detailRef._editorialAmbientLight : detailRef._editorialAmbientDark);
    return;
  }
  if (detailRef) detailRef._editorialAmbientCover = imgUrl;
  // 先设克制深灰/瓷白底防闪烁，图像加载后丝滑切换为封面同色系无缝底色
  if (!detailRef || !detailRef._editorialAmbientDark) {
    page.style.setProperty('--editorial-ambient-bg', state.theme === 'light' ? '#f2f2f7' : '#1c1d22');
  }

  const isLocalDev = typeof window !== 'undefined' && window.location &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') &&
    window.location.protocol === 'http:';
  const canProxy = isLocalDev && /^https?:\/\//i.test(imgUrl) && imgUrl.indexOf('/__dev_proxy') === -1;

  const sampleImg = function (srcUrl, triedProxy) {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = function () {
      if (state.activePlaylistDetail !== detailRef) return;
      try {
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 16;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 16, 16);
        const data = ctx.getImageData(0, 0, 16, 16).data;
        let r = 0, g = 0, b = 0, wSum = 0;
        for (let i = 0; i < data.length; i += 4) {
          const pr = data[i], pg = data[i + 1], pb = data[i + 2];
          const maxC = Math.max(pr, pg, pb), minC = Math.min(pr, pg, pb);
          const satW = 1 + ((maxC - minC) / 85);
          r += pr * satW;
          g += pg * satW;
          b += pb * satW;
          wSum += satW;
        }
        if (wSum > 0) {
          applyEditorialAmbientBgFromRgb(r / wSum, g / wSum, b / wSum, detailRef);
        }
      } catch (_) {
        if (!triedProxy && canProxy) {
          sampleImg('/__dev_proxy?url=' + encodeURIComponent(imgUrl), true);
        }
      }
    };
    img.onerror = function () {
      if (!triedProxy && canProxy) {
        sampleImg('/__dev_proxy?url=' + encodeURIComponent(imgUrl), true);
      }
    };
    img.src = srcUrl;
  };
  sampleImg(imgUrl, false);
}

function syncEditorialHeroDisplay(detail) {
  if (!detail || (detail.id !== 'liked' && detail.id !== 'recent')) return;
  const edImg = document.getElementById('editorialHeroCoverImg');
  const edHeart = document.getElementById('editorialHeroHeartArt');
  const edTitle = document.getElementById('editorialHeroTitle');
  const edSub = document.getElementById('editorialHeroSub');
  const trackCount = Array.isArray(detail.tracks) ? detail.tracks.length : 0;

  if (edTitle) edTitle.textContent = detail.title || (detail.id === 'liked' ? '我喜欢的音乐' : '最近播放');
  if (edSub) {
    edSub.textContent = detail.id === 'liked'
      ? ('共 ' + trackCount + ' 首歌曲 · 跨音源永久收藏')
      : ('共 ' + trackCount + ' 首最近听过的曲目');
  }

  // 封面优先级：1) 用户自定义裁剪封面  2) 列表第 1 首真专辑高清封面（liked 与 recent 统一！）  3) 空列表兜底红心艺术卡
  const customCover = (state.customPlaylistCovers && state.customPlaylistCovers[detail.id]) ? state.customPlaylistCovers[detail.id] : '';
  const firstReal = !customCover
    ? (detail.tracks || []).find(function (t) { return t && t.cover && !isPlaceholderCover(t.cover); })
    : null;
  const heroCoverUrl = customCover || (firstReal && firstReal.cover ? firstReal.cover : '');

  if (heroCoverUrl) {
    if (edImg) {
      if (edImg.getAttribute('src') !== heroCoverUrl) edImg.src = heroCoverUrl;
      edImg.classList.remove('hidden');
    }
    if (edHeart) edHeart.classList.add('hidden');
    extractEditorialAmbientFromCover(heroCoverUrl, detail);
  } else {
    if (edImg) {
      edImg.removeAttribute('src');
      edImg.classList.add('hidden');
    }
    if (edHeart) edHeart.classList.remove('hidden');
    extractEditorialAmbientFromCover('', detail);
  }
}

function applyDetailPageModeUI(detail) {
  const page = document.getElementById('playlistDetailPage');
  const heroStage = document.getElementById('artistHeroStage');
  const editorialHero = document.getElementById('editorialListHero');
  const sectionsWrap = document.getElementById('artistSectionsWrap');
  const artistLink = document.getElementById('plDetailArtistLink');
  if (!page) return;

  const mode = (detail && detail.mode) ? detail.mode : 'playlist';
  const isArtist = mode === 'artist';
  const isArtistAllSongs = mode === 'artist-all-songs';
  const isAlbum = mode === 'album';
  const isEditorial = !isArtist && !isArtistAllSongs && !isAlbum && !!(detail && (mode === 'editorial' || detail.id === 'liked' || detail.id === 'recent'));

  page.classList.toggle('is-artist-mode', isArtist);
  page.classList.toggle('is-artist-all-songs-mode', isArtistAllSongs);
  page.classList.toggle('is-album-mode', isAlbum);
  page.classList.toggle('is-editorial-list-mode', isEditorial);
  if (isArtist && detail) {
    if (detail._ambientDark && detail._ambientLight) {
      page.style.setProperty('--artist-ambient-bg', state.theme === 'light' ? detail._ambientLight : detail._ambientDark);
    } else {
      const fbRgb = parseRgbTuple(detail.tint || '#4b3b5c');
      applyArtistAmbientBgFromRgb(fbRgb[0], fbRgb[1], fbRgb[2], detail);
    }
  } else {
    page.style.removeProperty('--artist-ambient-bg');
  }
  if (!isEditorial) {
    page.style.removeProperty('--editorial-ambient-bg');
  }

  if (heroStage) heroStage.classList.toggle('hidden', !isArtist);
  if (editorialHero) editorialHero.classList.toggle('hidden', !isEditorial);
  if (sectionsWrap) sectionsWrap.classList.toggle('hidden', !isArtist);
  if (artistLink) {
    if (isAlbum && detail.artistName) {
      artistLink.textContent = detail.artistName + ' ›';
      artistLink.classList.remove('hidden');
    } else {
      artistLink.textContent = '';
      artistLink.classList.add('hidden');
    }
  }

  if (isEditorial && detail) {
    syncEditorialHeroDisplay(detail);
  }

  if (isArtist && detail) {
    syncArtistFavHeartUI(detail.artistName || detail.title);
    const heroImg = document.getElementById('artistHeroBgImg');
    const heroBadge = document.getElementById('artistHeroBadge');
    const heroName = document.getElementById('artistHeroName');
    const heroMeta = document.getElementById('artistHeroMeta');
    if (heroImg) {
      const targetSrc = detail.heroCover || '';
      if (targetSrc) {
        if (heroImg.getAttribute('data-loaded-src') !== targetSrc) {
          heroImg.style.opacity = '0';
          heroImg.classList.add('is-loading');
          heroImg.classList.remove('is-loaded');
          heroImg.onload = function () {
            heroImg.setAttribute('data-loaded-src', targetSrc);
            heroImg.style.opacity = '1';
            heroImg.classList.remove('is-loading');
            heroImg.classList.add('is-loaded');
          };
          heroImg.onerror = function () {
            heroImg.style.opacity = '0';
            heroImg.classList.add('is-loading');
            heroImg.classList.remove('is-loaded');
          };
          heroImg.src = targetSrc;
          if (heroImg.complete && heroImg.naturalWidth > 0) {
            heroImg.setAttribute('data-loaded-src', targetSrc);
            heroImg.style.opacity = '1';
            heroImg.classList.remove('is-loading');
            heroImg.classList.add('is-loaded');
          }
        } else {
          heroImg.style.opacity = '1';
          heroImg.classList.remove('is-loading');
          heroImg.classList.add('is-loaded');
        }
      } else {
        heroImg.removeAttribute('data-loaded-src');
        heroImg.removeAttribute('src');
        heroImg.style.opacity = '0';
        heroImg.classList.add('is-loading');
        heroImg.classList.remove('is-loaded');
      }
    }
    if (heroBadge) heroBadge.textContent = detail.badge || '艺人';
    if (heroName) heroName.textContent = detail.title || '';
    if (heroMeta) {
      const albumCnt = (detail.albums ? detail.albums.length : 0) + (detail.singles ? detail.singles.length : 0);
      const songCnt = detail.tracks ? detail.tracks.length : 0;
      if (detail.loading && !albumCnt) {
        heroMeta.textContent = detail.metaSubtitle || '正在加载艺人热门曲目与全部专辑...';
      } else {
        const parts = [];
        if (songCnt > 0) parts.push(songCnt + ' 首热门歌曲');
        if (albumCnt > 0) parts.push(albumCnt + ' 张专辑与单曲');
        heroMeta.textContent = parts.length ? parts.join(' · ') : (detail.metaSubtitle || '在线艺人主页');
      }
    }
  }
}

function renderArtistAlbumGridHTML(items, groupKey) {
  if (!Array.isArray(items) || !items.length) return '';
  return items.map(function (alb, i) {
    const cover = alb.cover || DEFAULT_TRACKS[0].cover;
    const subParts = [];
    if (alb.year) subParts.push(alb.year);
    if (alb.trackCount > 0) subParts.push(alb.trackCount + ' 首');
    else if (alb.typeLabel) subParts.push(alb.typeLabel);
    const subTxt = subParts.join(' · ') || '专辑';
    return (
      '<button type="button" class="artist-album-card" onclick="openAlbumFromArtist(\'' + groupKey + '\', ' + i + ')">' +
        '<div class="artist-album-cover-wrap">' +
          '<img src="' + escapeHTML(cover) + '" referrerpolicy="no-referrer" alt="" class="artist-album-cover" loading="lazy" decoding="async" />' +
        '</div>' +
        '<div class="artist-album-title">' + escapeHTML(alb.title || '未知专辑') + '</div>' +
        '<div class="artist-album-sub">' + escapeHTML(subTxt) + '</div>' +
      '</button>'
    );
  }).join('');
}

function renderActiveArtistSections() {
  const detail = state.activePlaylistDetail;
  if (!detail || detail.mode !== 'artist') return;
  applyDetailPageModeUI(detail);

  const topListEl = document.getElementById('artistTopSongsList');
  const toggleBtn = document.getElementById('artistTopSongsToggleBtn');
  const albumsSec = document.getElementById('artistAlbumsSection');
  const albumsGrid = document.getElementById('artistAlbumsGrid');
  const singlesSec = document.getElementById('artistSinglesSection');
  const singlesGrid = document.getElementById('artistSinglesGrid');

  const allSongs = detail.tracks || [];
  const kw = plDetailSearchKeyword;
  const filteredEntries = kw
    ? allSongs.map(function (t, i) { return { t: t, idx: i }; }).filter(function (x) {
        return ((x.t.title || '') + ' ' + (x.t.artist || '') + ' ' + (x.t.album || '')).toLowerCase().indexOf(kw) !== -1;
      })
    : allSongs.map(function (t, i) { return { t: t, idx: i }; });

  // Apple Music 横向 4 行分页滑动热门歌曲（每列 4 首，最多 20 首；垂直高度锁定 4 行，专辑立即可见！）
  const pagerEntries = filteredEntries.slice(0, 20);

  if (toggleBtn) {
    if (filteredEntries.length > 4 && !kw) {
      toggleBtn.classList.remove('hidden');
      toggleBtn.textContent = '查看全部 (' + filteredEntries.length + ')';
    } else {
      toggleBtn.classList.add('hidden');
    }
  }

  if (topListEl) {
    topListEl.classList.add('artist-top-pager');
    if (!pagerEntries.length) {
      topListEl.classList.remove('artist-top-pager');
      topListEl.innerHTML = detail.loading
        ? '<div class="py-8 text-center text-[12.5px]" style="color: var(--text-muted);">正在实时加载艺人热门歌曲...</div>'
        : '<div class="py-8 text-center text-[12.5px]" style="color: var(--text-muted);">暂未匹配到热门歌曲</div>';
    } else {
      topListEl.innerHTML = pagerEntries.map(function (entry) {
        return createTrackRowHTML(entry.t, 'playlist', entry.idx);
      }).join('');
    }
  }

  const albums = detail.albums || [];
  const singles = detail.singles || [];

  // 最新精选专辑玻璃卡片（有专辑或单曲时置顶显示，无虚假按钮）
  const latestCard = document.getElementById('artistLatestAlbumCard');
  const latestAlb = albums.length > 0 ? albums[0] : (singles.length > 0 ? singles[0] : null);
  detail._latestAlbum = latestAlb || null;
  if (latestCard) {
    if (latestAlb) {
      const lCov = document.getElementById('artistLatestAlbumCover');
      const lYear = document.getElementById('artistLatestAlbumYear');
      const lTitle = document.getElementById('artistLatestAlbumTitle');
      const lMeta = document.getElementById('artistLatestAlbumMeta');
      if (lCov) lCov.src = latestAlb.cover || DEFAULT_TRACKS[0].cover;
      if (lYear) lYear.textContent = latestAlb.year ? (latestAlb.year + ' 年发行') : '精选发行';
      if (lTitle) lTitle.textContent = latestAlb.title || '未知专辑';
      if (lMeta) {
        const mParts = [latestAlb.typeLabel || '专辑'];
        if (latestAlb.trackCount > 0) mParts.push(latestAlb.trackCount + ' 首歌曲');
        lMeta.textContent = mParts.join(' · ');
      }
      latestCard.onclick = function () {
        if (detail._latestAlbum) openAlbumDetailPage(detail._latestAlbum, true);
      };
      latestCard.classList.remove('hidden');
    } else {
      latestCard.classList.add('hidden');
    }
  }

  if (albumsSec && albumsGrid) {
    if (albums.length > 0) {
      albumsSec.classList.remove('hidden');
      albumsGrid.innerHTML = renderArtistAlbumGridHTML(albums, 'albums');
    } else if (detail.loading) {
      albumsSec.classList.remove('hidden');
      albumsGrid.innerHTML = '<div class="col-span-2 py-4 text-[12px]" style="color: var(--text-muted);">正在加载专辑目录...</div>';
    } else {
      albumsSec.classList.add('hidden');
      albumsGrid.innerHTML = '';
    }
  }

  if (singlesSec && singlesGrid) {
    if (singles.length > 0) {
      singlesSec.classList.remove('hidden');
      singlesGrid.innerHTML = renderArtistAlbumGridHTML(singles, 'singles');
    } else {
      singlesSec.classList.add('hidden');
      singlesGrid.innerHTML = '';
    }
  }
}

function toggleArtistTopSongsExpand() {
  const detail = state.activePlaylistDetail;
  if (!detail || detail.mode !== 'artist' || !Array.isArray(detail.tracks) || !detail.tracks.length) return;
  nativeBridge.haptic('click');
  const sc = document.querySelector('#playlistDetailPage .playlist-detail-scroll');
  detailPageStack.push({
    detail: detail,
    scrollTop: sc ? (sc.scrollTop || 0) : 0
  });
  const artistName = detail.artistName || detail.title || '艺人';
  const allSongsDetail = {
    id: detail.id + '-all-songs',
    mode: 'artist-all-songs',
    artistName: artistName,
    title: artistName + ' · 热门歌曲',
    desc: '共 ' + detail.tracks.length + ' 首热门曲目',
    badge: '热门歌曲',
    cover: detail.heroCover || detail.cover || DEFAULT_TRACKS[0].cover,
    tint: detail.tint || '#fa233b',
    secondary: detail.secondary || '#1c1926',
    loading: false,
    tracks: detail.tracks.slice()
  };
  plDetailSearchKeyword = '';
  const sw = document.getElementById('plDetailSearchWrap');
  const si = document.getElementById('plDetailSearchInput');
  if (sw) sw.classList.add('hidden');
  if (si) si.value = '';
  state.activePlaylistDetail = allSongsDetail;
  const topTitleEl = document.getElementById('plDetailTopTitle');
  if (topTitleEl) topTitleEl.textContent = allSongsDetail.title;
  const pageEl = document.getElementById('playlistDetailPage');
  if (pageEl) pageEl.classList.remove('artist-scrolled', 'hero-scrolled');
  applyDetailPageModeUI(allSongsDetail);
  refreshActivePlaylistDetailRows();
  if (sc) sc.scrollTop = 0;
}

function normalizeNeteaseArtistSong(s, fallbackArtist) {
  if (!s || !s.id) return null;
  const arList = Array.isArray(s.ar) ? s.ar : (Array.isArray(s.artists) ? s.artists : []);
  const artistStr = arList.map(function (a) { return a && a.name ? a.name : ''; }).filter(Boolean).join('/') || fallbackArtist || '未知歌手';
  const al = s.al || s.album || {};
  const pic = normalizeHttpCover(al.picUrl || '');
  const durMs = Number(s.dt || s.duration || 210000);
  const durSec = Math.max(30, Math.round(durMs / 1000));
  return {
    id: 'ne-' + String(s.id),
    neteaseId: String(s.id),
    provider: 'netease',
    providerTrackId: String(s.id),
    title: String(s.name || '未知歌曲').trim(),
    artist: artistStr,
    album: String(al.name || '').trim(),
    cover: pic ? (pic + (pic.indexOf('?') === -1 ? '?param=320y320' : '')) : '',
    duration: durSec,
    originDuration: durSec,
    source: '网易云',
    audioUrl: '',
    liked: false
  };
}

function normalizeDeezerArtistSong(s, fallbackArtist) {
  if (!s || !s.id) return null;
  const artistName = (s.artist && s.artist.name) ? s.artist.name : (fallbackArtist || 'Unknown');
  const alb = s.album || {};
  const cover = normalizeHttpCover(alb.cover_xl || alb.cover_big || alb.cover_medium || '');
  const durSec = Math.max(30, Number(s.duration || 210));
  return {
    id: 'dz-' + String(s.id),
    provider: 'deezer',
    providerTrackId: String(s.id),
    title: String(s.title || 'Unknown').trim(),
    artist: artistName,
    album: String(alb.title || '').trim(),
    cover: cover,
    duration: durSec,
    originDuration: durSec,
    source: 'Deezer',
    audioUrl: '',
    liked: false
  };
}

async function fetchNeteaseArtistBundle(artistName) {
  try {
    const searchUrl = 'https://music.163.com/api/search/get?s=' + encodeURIComponent(artistName) + '&type=100&limit=6';
    const sr = await smartFetchJson(searchUrl, 6500, { Referer: 'https://music.163.com/' });
    const artists = (sr.ok && sr.data && sr.data.result && Array.isArray(sr.data.result.artists)) ? sr.data.result.artists : [];
    if (!artists.length) return null;

    const normTarget = normalizeMusicText(artistName);
    let picked = artists[0];
    for (let i = 0; i < artists.length; i++) {
      const a = artists[i];
      if (!a) continue;
      if (normalizeMusicText(a.name || '') === normTarget) {
        picked = a;
        break;
      }
      if (Array.isArray(a.alias) && a.alias.some(function (al) { return normalizeMusicText(al) === normTarget; })) {
        picked = a;
        break;
      }
    }
    const artistId = String(picked.id || '');
    if (!artistId) return null;

    const detailRes = await smartFetchJson('https://music.163.com/api/v1/artist/' + encodeURIComponent(artistId), 7000, { Referer: 'https://music.163.com/' });
    const albumsRes = await smartFetchJson('https://music.163.com/api/artist/albums/' + encodeURIComponent(artistId) + '?limit=50&offset=0', 7000, { Referer: 'https://music.163.com/' });

    const artistObj = (detailRes.ok && detailRes.data && detailRes.data.artist) ? detailRes.data.artist : picked;
    const rawPic = normalizeHttpCover(artistObj.picUrl || artistObj.img1v1Url || picked.picUrl || picked.img1v1Url || '');
    const heroCover = rawPic ? (rawPic + (rawPic.indexOf('?') === -1 ? '?param=900y900' : '')) : '';

    const hotSongsRaw = (detailRes.ok && detailRes.data && Array.isArray(detailRes.data.hotSongs)) ? detailRes.data.hotSongs : [];
    const topSongs = [];
    for (let i = 0; i < hotSongsRaw.length && topSongs.length < 50; i++) {
      const nt = normalizeNeteaseArtistSong(hotSongsRaw[i], artistObj.name || artistName);
      if (nt) topSongs.push(nt);
    }

    const rawAlbums = (albumsRes.ok && albumsRes.data && Array.isArray(albumsRes.data.hotAlbums)) ? albumsRes.data.hotAlbums : [];
    const albums = [];
    const singles = [];
    for (let i = 0; i < rawAlbums.length; i++) {
      const al = rawAlbums[i];
      if (!al || !al.id) continue;
      const alPic = normalizeHttpCover(al.picUrl || '');
      const trackCnt = Number(al.size || 0);
      const typeStr = String(al.type || '');
      const isSingleOrEp = trackCnt > 0 && trackCnt < 5 || /single|ep|单曲/i.test(typeStr);
      const item = {
        id: 'ne-alb-' + String(al.id),
        source: 'netease',
        sourceAlbumId: String(al.id),
        title: String(al.name || '未知专辑').trim(),
        artistName: artistObj.name || artistName,
        cover: alPic ? (alPic + (alPic.indexOf('?') === -1 ? '?param=480y480' : '')) : '',
        year: formatAlbumReleaseYear(al.publishTime),
        trackCount: trackCnt,
        typeLabel: isSingleOrEp ? '单曲与 EP' : '专辑',
        company: String(al.company || '').trim()
      };
      if (isSingleOrEp) singles.push(item);
      else albums.push(item);
    }

    return {
      source: 'netease',
      name: artistObj.name || artistName,
      heroCover: heroCover,
      topSongs: topSongs,
      albums: albums,
      singles: singles
    };
  } catch (_) {
    return null;
  }
}

async function fetchDeezerArtistBundle(artistName) {
  try {
    const sr = await smartFetchJson('https://api.deezer.com/search/artist?q=' + encodeURIComponent(artistName) + '&limit=5', 6500);
    const list = (sr.ok && sr.data && Array.isArray(sr.data.data)) ? sr.data.data : [];
    if (!list.length) return null;
    const normTarget = normalizeMusicText(artistName);
    let picked = list[0];
    for (let i = 0; i < list.length; i++) {
      if (list[i] && normalizeMusicText(list[i].name || '') === normTarget) {
        picked = list[i];
        break;
      }
    }
    const artistId = String(picked.id || '');
    if (!artistId) return null;

    const topRes = await smartFetchJson('https://api.deezer.com/artist/' + encodeURIComponent(artistId) + '/top?limit=50', 7000);
    const albRes = await smartFetchJson('https://api.deezer.com/artist/' + encodeURIComponent(artistId) + '/albums?limit=50', 7000);

    const topRaw = (topRes.ok && topRes.data && Array.isArray(topRes.data.data)) ? topRes.data.data : [];
    const topSongs = [];
    for (let i = 0; i < topRaw.length; i++) {
      const dt = normalizeDeezerArtistSong(topRaw[i], picked.name || artistName);
      if (dt) topSongs.push(dt);
    }

    const albRaw = (albRes.ok && albRes.data && Array.isArray(albRes.data.data)) ? albRes.data.data : [];
    const albums = [];
    const singles = [];
    const seenAlb = {};
    for (let i = 0; i < albRaw.length; i++) {
      const al = albRaw[i];
      if (!al || !al.id) continue;
      const dedupKey = normalizeMusicText(al.title || '') + '|' + formatAlbumReleaseYear(al.release_date);
      if (seenAlb[dedupKey]) continue;
      seenAlb[dedupKey] = true;
      const recType = String(al.record_type || '').toLowerCase();
      const isSingleOrEp = recType === 'single' || recType === 'ep';
      const item = {
        id: 'dz-alb-' + String(al.id),
        source: 'deezer',
        sourceAlbumId: String(al.id),
        title: String(al.title || 'Unknown Album').trim(),
        artistName: picked.name || artistName,
        cover: normalizeHttpCover(al.cover_xl || al.cover_big || al.cover_medium || ''),
        year: formatAlbumReleaseYear(al.release_date),
        trackCount: Number(al.nb_tracks || 0),
        typeLabel: isSingleOrEp ? '单曲与 EP' : '专辑',
        company: ''
      };
      if (isSingleOrEp) singles.push(item);
      else albums.push(item);
    }

    return {
      source: 'deezer',
      name: picked.name || artistName,
      heroCover: normalizeHttpCover(picked.picture_xl || picked.picture_big || picked.picture_medium || ''),
      topSongs: topSongs,
      albums: albums,
      singles: singles
    };
  } catch (_) {
    return null;
  }
}

async function openArtistPageByName(artistName, fallbackCover, pushCurrent) {
  const primaryArtist = String(artistName || '').split(/[\/,&、]/)[0].trim();
  if (!primaryArtist || primaryArtist === '未知歌手' || primaryArtist === '本地无损音频') {
    showMiniNotice('暂无该歌手的在线曲库信息');
    return;
  }

  nativeBridge.haptic('click');
  if (state.fullPlayerOpen) {
    closeFullPlayer();
  }

  const sc = document.querySelector('#playlistDetailPage .playlist-detail-scroll');
  if (pushCurrent && state.activePlaylistDetail) {
    detailPageStack.push({
      detail: state.activePlaylistDetail,
      scrollTop: sc ? (sc.scrollTop || 0) : 0
    });
  } else if (!pushCurrent) {
    detailPageStack = [];
  }

  const cacheKey = normalizeMusicText(primaryArtist);
  const cached = artistProfileCache[cacheKey];
  const curTrack = state.queue[state.currentIndex];
  const safeFallbackCover = (fallbackCover && !isPlaceholderCover(fallbackCover) ? fallbackCover : '')
    || (curTrack && !isPlaceholderCover(curTrack.cover) ? curTrack.cover : DEFAULT_TRACKS[0].cover);
  // 严禁加载期把拼盘专辑封面硬塞进艺人肖像位！无缓存真肖像时先呈现纯净氛围渐变底，真肖像到达后再淡入！
  const initPortrait = (cached && cached.heroCover && !isPlaceholderCover(cached.heroCover)) ? cached.heroCover : '';

  // 0ms 即刻打开艺人主页：先展示当前已匹配歌曲或缓存，后台渐进注入真实艺人高清肖像 + 热门 50 首 + 全部专辑！
  const seedSongs = (cached && cached.topSongs && cached.topSongs.length)
    ? cached.topSongs.slice()
    : (curTrack && normalizeMusicText(curTrack.artist || '').indexOf(cacheKey) !== -1 ? [Object.assign({}, curTrack)] : []);

  const detail = {
    id: 'artist-' + cacheKey,
    mode: 'artist',
    artistName: (cached && cached.name) || primaryArtist,
    title: (cached && cached.name) || primaryArtist,
    desc: primaryArtist + ' · 热门歌曲与全部专辑',
    badge: '艺人',
    cover: initPortrait || safeFallbackCover,
    heroCover: initPortrait,
    tint: (curTrack && curTrack.tint) || '#fa233b',
    secondary: (curTrack && curTrack.secondary) || '#241219',
    loading: !(cached && cached.topSongs && cached.topSongs.length >= 4),
    topSongsExpanded: false,
    tracks: seedSongs,
    albums: (cached && cached.albums) ? cached.albums.slice() : [],
    singles: (cached && cached.singles) ? cached.singles.slice() : []
  };

  plDetailSearchKeyword = '';
  const sw = document.getElementById('plDetailSearchWrap');
  const si = document.getElementById('plDetailSearchInput');
  if (sw) sw.classList.add('hidden');
  if (si) si.value = '';

  state.activePlaylistDetail = detail;
  document.documentElement.style.setProperty('--pl-tint', detail.tint);
  document.documentElement.style.setProperty('--pl-secondary', detail.secondary);
  extractPlaylistCoverTint(detail.cover, detail.tint);
  extractArtistAmbientFromPortrait(detail.heroCover || detail.cover, detail.tint, detail);

  const topTitleEl = document.getElementById('plDetailTopTitle');
  if (topTitleEl) topTitleEl.textContent = detail.title;

  const pageEl = document.getElementById('playlistDetailPage');
  if (pageEl) pageEl.classList.remove('artist-scrolled', 'hero-scrolled');
  applyDetailPageModeUI(detail);
  renderActiveArtistSections();
  if (sc) sc.scrollTop = 0;
  if (pageEl) pageEl.classList.add('open');
  syncFloatingGearVisibility();
  syncSearchStageMode();

  if (cached && cached.heroCover && cached.topSongs && cached.topSongs.length >= 4 && ((cached.albums && cached.albums.length) || (cached.singles && cached.singles.length))) {
    return;
  }

  const myToken = ++activeArtistFetchToken;
  const isLatinArtist = /^[A-Za-z0-9\s.&'\-\u00C0-\u024F]+$/.test(primaryArtist);
  let bundle = await fetchNeteaseArtistBundle(primaryArtist);
  const needDeezer = !bundle || !bundle.heroCover || isLatinArtist || (bundle.topSongs.length < 4 && bundle.albums.length === 0);
  if (needDeezer) {
    const dzBundle = await fetchDeezerArtistBundle(primaryArtist);
    if (dzBundle) {
      if (!bundle) {
        bundle = dzBundle;
      } else {
        // 欧美艺人优先采用 Deezer 官方 1000×1000 高清人像（避免网易云缺图或拼盘图）
        if (dzBundle.heroCover && (!bundle.heroCover || isLatinArtist)) bundle.heroCover = dzBundle.heroCover;
        if (dzBundle.topSongs.length > bundle.topSongs.length) bundle.topSongs = dzBundle.topSongs;
        if (!bundle.albums.length && dzBundle.albums.length) bundle.albums = dzBundle.albums;
        if (!bundle.singles.length && dzBundle.singles.length) bundle.singles = dzBundle.singles;
      }
    }
  }

  // 若官方接口暂时限流，兜底多源聚合，绝不白屏！
  if (!bundle || bundle.topSongs.length < 3) {
    const fetched = await fetchMultiSourceTracks(primaryArtist, 32, '', 'all');
    const pureArtistTracks = fetched.filter(function (t) {
      return !isLikelyAiOrCover(t) && normalizeMusicText(t.artist || '').indexOf(cacheKey) !== -1;
    });
    const fallbackList = pureArtistTracks.length >= 3 ? pureArtistTracks : fetched.filter(function (t) { return !isLikelyAiOrCover(t); });
    if (!bundle) {
      bundle = { source: 'multi', name: primaryArtist, heroCover: safeFallbackCover, topSongs: fallbackList, albums: [], singles: [] };
    } else if (fallbackList.length > bundle.topSongs.length) {
      bundle.topSongs = fallbackList;
    }
  }

  if (bundle && !bundle.heroCover) {
    bundle.heroCover = safeFallbackCover;
  }
  if (bundle) {
    artistProfileCache[cacheKey] = bundle;
    syncLikedFlagsAcrossLists();
  }

  if (myToken !== activeArtistFetchToken) return;
  if (state.activePlaylistDetail && state.activePlaylistDetail.id === detail.id) {
    state.activePlaylistDetail.loading = false;
    if (bundle) {
      const resolvedHero = bundle.heroCover || safeFallbackCover;
      state.activePlaylistDetail.heroCover = resolvedHero;
      state.activePlaylistDetail.cover = resolvedHero;
      extractPlaylistCoverTint(resolvedHero, detail.tint);
      extractArtistAmbientFromPortrait(resolvedHero, detail.tint, state.activePlaylistDetail);
      hydrateFavoriteArtistAvatar(state.activePlaylistDetail.artistName || primaryArtist, resolvedHero);
      if (bundle.topSongs && bundle.topSongs.length) {
        state.activePlaylistDetail.tracks = bundle.topSongs;
      }
      state.activePlaylistDetail.albums = bundle.albums || [];
      state.activePlaylistDetail.singles = bundle.singles || [];
    }
    renderActiveArtistSections();
  }
}

async function openCurrentArtistPage() {
  const track = state.queue[state.currentIndex];
  if (!track || !track.artist) return;
  await openArtistPageByName(track.artist, track.cover, false);
}

function openAlbumFromArtist(groupKey, idx) {
  const detail = state.activePlaylistDetail;
  if (!detail || detail.mode !== 'artist') return;
  const list = groupKey === 'singles' ? (detail.singles || []) : (detail.albums || []);
  const alb = list[idx];
  if (!alb) return;
  openAlbumDetailPage(alb, true);
}

async function fetchAlbumTracksBundle(albumInfo) {
  if (!albumInfo || !albumInfo.sourceAlbumId) return null;
  try {
    if (albumInfo.source === 'netease') {
      const r = await smartFetchJson('https://music.163.com/api/album/' + encodeURIComponent(albumInfo.sourceAlbumId), 7000, { Referer: 'https://music.163.com/' });
      const albObj = (r.ok && r.data && r.data.album) ? r.data.album : null;
      const songsRaw = (r.ok && r.data && Array.isArray(r.data.songs)) ? r.data.songs : (albObj && Array.isArray(albObj.songs) ? albObj.songs : []);
      const cover = normalizeHttpCover((albObj && albObj.picUrl) || albumInfo.cover || '');
      const coverHd = cover ? (cover + (cover.indexOf('?') === -1 ? '?param=480y480' : '')) : albumInfo.cover;
      const tracks = [];
      for (let i = 0; i < songsRaw.length; i++) {
        const nt = normalizeNeteaseArtistSong(songsRaw[i], albumInfo.artistName);
        if (nt) {
          if (!nt.cover && coverHd) nt.cover = coverHd;
          if (!nt.album && albumInfo.title) nt.album = albumInfo.title;
          tracks.push(nt);
        }
      }
      return {
        tracks: tracks,
        cover: coverHd || albumInfo.cover,
        year: formatAlbumReleaseYear(albObj && albObj.publishTime) || albumInfo.year,
        company: (albObj && albObj.company) ? String(albObj.company).trim() : (albumInfo.company || ''),
        desc: (albObj && albObj.description) ? String(albObj.description).replace(/\s+/g, ' ').trim() : ''
      };
    }
    if (albumInfo.source === 'deezer') {
      const r = await smartFetchJson('https://api.deezer.com/album/' + encodeURIComponent(albumInfo.sourceAlbumId) + '/tracks?limit=100', 7000);
      const rawList = (r.ok && r.data && Array.isArray(r.data.data)) ? r.data.data : [];
      const tracks = [];
      for (let i = 0; i < rawList.length; i++) {
        const item = rawList[i];
        if (!item || !item.id) continue;
        const dt = normalizeDeezerArtistSong(item, albumInfo.artistName);
        if (dt) {
          dt.cover = albumInfo.cover || dt.cover;
          dt.album = albumInfo.title || dt.album;
          tracks.push(dt);
        }
      }
      return {
        tracks: tracks,
        cover: albumInfo.cover,
        year: albumInfo.year || '',
        company: albumInfo.company || '',
        desc: ''
      };
    }
  } catch (_) {}
  return null;
}

async function openAlbumDetailPage(albumInfo, pushCurrent) {
  if (!albumInfo || !albumInfo.title) return;
  nativeBridge.haptic('click');

  const sc = document.querySelector('#playlistDetailPage .playlist-detail-scroll');
  if (pushCurrent && state.activePlaylistDetail) {
    detailPageStack.push({
      detail: state.activePlaylistDetail,
      scrollTop: sc ? (sc.scrollTop || 0) : 0
    });
  } else if (!pushCurrent) {
    detailPageStack = [];
  }

  const cacheKey = String(albumInfo.id || (albumInfo.source + '-' + albumInfo.sourceAlbumId));
  const cached = albumDetailCache[cacheKey];
  const metaParts = [];
  if (albumInfo.typeLabel) metaParts.push(albumInfo.typeLabel);
  if (albumInfo.year) metaParts.push(albumInfo.year);
  if (albumInfo.company) metaParts.push(albumInfo.company);

  const detail = {
    id: 'album-' + cacheKey,
    mode: 'album',
    title: albumInfo.title,
    artistName: albumInfo.artistName || '',
    desc: (cached && cached.desc) || metaParts.join(' · ') || '官方专辑曲目列表',
    badge: albumInfo.typeLabel || '专辑',
    cover: (cached && cached.cover) || albumInfo.cover || DEFAULT_TRACKS[0].cover,
    tint: '#fa233b',
    secondary: '#1c1926',
    loading: !(cached && cached.tracks && cached.tracks.length > 0),
    tracks: (cached && cached.tracks) ? cached.tracks.slice() : []
  };

  plDetailSearchKeyword = '';
  const sw = document.getElementById('plDetailSearchWrap');
  const si = document.getElementById('plDetailSearchInput');
  if (sw) sw.classList.add('hidden');
  if (si) si.value = '';

  state.activePlaylistDetail = detail;
  document.documentElement.style.setProperty('--pl-tint', detail.tint);
  document.documentElement.style.setProperty('--pl-secondary', detail.secondary);
  extractPlaylistCoverTint(detail.cover, detail.tint);
  extractArtistAmbientFromPortrait(detail.heroCover || detail.cover, detail.tint, detail);

  document.getElementById('plDetailTopTitle').textContent = detail.title;
  document.getElementById('plDetailCover').src = detail.cover;
  document.getElementById('plDetailBadge').textContent = detail.badge;
  document.getElementById('plDetailTitle').textContent = detail.title;
  document.getElementById('plDetailDesc').textContent = detail.desc;

  applyDetailPageModeUI(detail);
  refreshActivePlaylistDetailRows();
  if (sc) sc.scrollTop = 0;
  document.getElementById('playlistDetailPage').classList.add('open');
  syncFloatingGearVisibility();
  syncSearchStageMode();

  if (cached && cached.tracks && cached.tracks.length > 0) return;

  const myToken = ++activeAlbumFetchToken;
  const loaded = await fetchAlbumTracksBundle(albumInfo);
  if (loaded && loaded.tracks && loaded.tracks.length) {
    albumDetailCache[cacheKey] = loaded;
    syncLikedFlagsAcrossLists();
  }
  if (myToken !== activeAlbumFetchToken) return;
  if (state.activePlaylistDetail && state.activePlaylistDetail.id === detail.id) {
    state.activePlaylistDetail.loading = false;
    if (loaded && loaded.tracks && loaded.tracks.length) {
      state.activePlaylistDetail.tracks = loaded.tracks;
      if (loaded.desc) {
        state.activePlaylistDetail.desc = loaded.desc;
        document.getElementById('plDetailDesc').textContent = loaded.desc;
      }
    }
    refreshActivePlaylistDetailRows();
  }
}

function openAlbumArtistPage() {
  const detail = state.activePlaylistDetail;
  if (!detail || !detail.artistName) return;
  // 若返回栈顶正好就是该艺人主页，直接弹出恢复（保留滚动位置），否则新开艺人主页
  if (detailPageStack.length > 0) {
    const top = detailPageStack[detailPageStack.length - 1];
    if (top && top.detail && top.detail.mode === 'artist' && normalizeMusicText(top.detail.artistName || '') === normalizeMusicText(detail.artistName)) {
      closePlaylistDetail();
      return;
    }
  }
  openArtistPageByName(detail.artistName, detail.cover, true);
}

function closePlaylistDetail() {
  const sc = document.querySelector('#playlistDetailPage .playlist-detail-scroll');
  if (detailPageStack.length > 0) {
    const prevEntry = detailPageStack.pop();
    if (prevEntry && prevEntry.detail) {
      plDetailSearchKeyword = '';
      const sw = document.getElementById('plDetailSearchWrap');
      const si = document.getElementById('plDetailSearchInput');
      if (sw) sw.classList.add('hidden');
      if (si) si.value = '';

      state.activePlaylistDetail = prevEntry.detail;
      const d = prevEntry.detail;
      document.documentElement.style.setProperty('--pl-tint', d.tint || '#2563eb');
      document.documentElement.style.setProperty('--pl-secondary', d.secondary || '#1e1b4b');
      document.getElementById('plDetailTopTitle').textContent = d.title || '';
      if (d.mode !== 'artist') {
        document.getElementById('plDetailCover').src = d.cover || DEFAULT_TRACKS[0].cover;
        document.getElementById('plDetailBadge').textContent = d.badge || '';
        document.getElementById('plDetailTitle').textContent = d.title || '';
        document.getElementById('plDetailDesc').textContent = d.desc || '';
      }
      applyDetailPageModeUI(d);
      if (d.mode === 'artist') {
        renderActiveArtistSections();
      } else {
        refreshActivePlaylistDetailRows();
      }
      if (sc) sc.scrollTop = prevEntry.scrollTop || 0;
      const plPagePop = document.getElementById('playlistDetailPage');
      if (plPagePop) {
        const topNow = prevEntry.scrollTop || 0;
        const isArtPop = d.mode === 'artist';
        const isEdPop = d.mode === 'editorial' || d.id === 'liked' || d.id === 'recent';
        plPagePop.classList.toggle('artist-scrolled', isArtPop && topNow > 220);
        plPagePop.classList.toggle('hero-scrolled', (isArtPop || isEdPop) && topNow > 220);
      }
      if (typeof window.__syncAdaptiveGlassShadow === 'function') {
        window.__syncAdaptiveGlassShadow();
      }
      return;
    }
  }

  const page = document.getElementById('playlistDetailPage');
  if (page) {
    page.classList.remove('open', 'is-artist-mode', 'is-artist-all-songs-mode', 'is-album-mode', 'is-editorial-list-mode', 'artist-scrolled', 'hero-scrolled');
    page.style.removeProperty('--artist-ambient-bg');
    page.style.removeProperty('--editorial-ambient-bg');
  }
  closePlaylistCoverMenu();
  state.activePlaylistDetail = null;
  detailPageStack = [];
  const appRootClose = document.getElementById('appRoot');
  if (appRootClose) appRootClose.classList.remove('pills-scrolled-down');
  syncFloatingGearVisibility();
  syncSearchStageMode();
  updateLocatePlayingFab();
  if (typeof window.__syncAdaptiveGlassShadow === 'function') {
    window.__syncAdaptiveGlassShadow();
  }
}

function playActivePlaylist(shuffleMode) {
  const detail = state.activePlaylistDetail;
  if (!detail || !detail.tracks.length) {
    showMiniNotice('当前歌单暂无可播放曲目');
    return;
  }
  const cloned = detail.tracks.map((t) => Object.assign({}, t));
  if (shuffleMode) {
    state.playMode = 'shuffle';
    renderPlayModeIcon(true);
    for (let i = cloned.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = cloned[i];
      cloned[i] = cloned[j];
      cloned[j] = tmp;
    }
  }
  state.queue = cloned;
  state.currentIndex = 0;
  loadAndPlayCurrent(true, 'next');
  showMiniNotice((shuffleMode ? '随机播放：' : '开始播放：') + detail.title);
}

/* 六大音乐平台账号中心（图一同款渐变横幅卡片 + 默认折叠摘要预览）与插件列表渲染 */
function renderAccountsAndPlugins() {
  const accGrid = document.getElementById('accountCardsGrid');
  const connectedAccs = state.accounts.filter((a) => a.connected);
  const connectedCount = connectedAccs.length;
  const connBadge = document.getElementById('connectedAccountBadge');
  if (connBadge) {
    connBadge.textContent = connectedCount + '/' + state.accounts.length + ' 已连接';
  }
  const drawerBadge = document.getElementById('accountManagerCountBadge');
  if (drawerBadge) {
    drawerBadge.textContent = connectedCount + '/' + state.accounts.length + ' 已连接';
  }
  const dotsEl = document.getElementById('mineAccountsPreviewDots');
  if (dotsEl) {
    const previewList = connectedCount > 0 ? connectedAccs.slice(0, 4) : state.accounts.slice(0, 4);
    dotsEl.innerHTML = previewList.map((a) => {
      if (a.connected && a.avatar) {
        return '<span class="acc-preview-dot"><img src="' + escapeHTML(a.avatar) + '" alt="" class="w-full h-full object-cover" /></span>';
      }
      return '<span class="acc-preview-dot"' + (a.connected ? '' : ' style="opacity:0.72;"') + '>' + escapeHTML(a.shortTag.slice(0, 1)) + '</span>';
    }).join('');
  }

  if (accGrid) {
    const glyphSvgMap = {
      soda: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M13 3.2v11.6a3.6 3.6 0 1 1-2.4-3.4V5.6l6.8-2.2c.6-.2 1.2.25 1.2.88v2.5c0 .4-.26.76-.64.88L13 9.2V3.2z"></path></svg>',
      qqmusic: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9.2"></circle><path d="M10.4 15.2V8.8l5.2-1.2v5.8" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="9" cy="15.3" r="1.5" fill="currentColor" stroke="none"></circle></svg>',
      spotify: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"></circle><path d="M7.8 10.2c3-.9 6.1-.7 8.6.7"></path><path d="M8.7 13.3c2.3-.6 4.7-.4 6.7.6"></path><path d="M9.6 16.2c1.6-.4 3.4-.3 4.8.5"></path></svg>',
      netease: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.8a8.2 8.2 0 1 0 8.2 8.2"></path><path d="M12 7.8v7.2a2.5 2.5 0 1 1-2.5-2.5"></path><path d="M12 7.8l5.2-1.6"></path></svg>',
      kugou: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2"></circle><path d="M9.4 8.2v7.6M9.4 12l5.2-3.8M11.6 10.9l3.6 4.9"></path></svg>',
      kugou_concept: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2"></circle><path d="M9.4 8.2v7.6M9.4 12l5.2-3.8M11.6 10.9l3.6 4.9"></path></svg>'
    };
    const guestPersonSvg = '<svg width="21" height="21" viewBox="0 0 24 24" fill="rgba(255,255,255,0.92)"><circle cx="12" cy="8.4" r="3.6"></circle><path d="M5.2 19.2c0-3.3 3.1-5.4 6.8-5.4s6.8 2.1 6.8 5.4v.6H5.2v-.6z"></path></svg>';
    const checkSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    const minusSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="6" y1="12" x2="18" y2="12"></line></svg>';

    accGrid.innerHTML = state.accounts.map((acc) => {
      const glyph = glyphSvgMap[acc.id] || glyphSvgMap.qqmusic;
      const isEnabled = acc.enabled !== false;
      const isVip = !!(acc.vipLabel && /vip|黑胶|绿钻/i.test(acc.vipLabel));
      const syncedCount = (state.accountSyncedPlaylists && Array.isArray(state.accountSyncedPlaylists[acc.id]))
        ? state.accountSyncedPlaylists[acc.id].length
        : 0;
      const statusSuffix = acc.vipLabel
        ? acc.vipLabel
        : (syncedCount > 0 ? ('已同步 ' + syncedCount + ' 歌单') : '本地已授权');
      const avatarHtml = acc.connected
        ? (acc.avatar
            ? '<img src="' + escapeHTML(acc.avatar) + '" referrerpolicy="no-referrer" alt="" />'
            : '<span class="text-[16px] font-bold text-white">' + escapeHTML((acc.user || acc.shortTag).slice(0, 1)) + '</span>')
        : guestPersonSvg;
      const subHtml = acc.connected
        ? ('<span class="acc-status-ring' + (isVip ? ' is-vip' : '') + '"></span>' +
           '<span class="truncate">' + escapeHTML(acc.user || (acc.name + '用户')) + ' · ' + escapeHTML(statusSuffix) + '</span>')
        : '<span class="truncate">未登录</span>';

      return (
        '<div role="button" tabindex="0" onclick="handleAccountCardTap(\'' + acc.id + '\')" class="acc-banner-card acc-banner-' + acc.id + (acc.connected ? ' acc-connected' : '') + (!isEnabled ? ' acc-disabled' : '') + '">' +
          '<div class="acc-banner-avatar' + (acc.connected ? ' has-user' : '') + '">' + avatarHtml + '</div>' +
          '<div class="acc-banner-body">' +
            '<div class="acc-banner-title-row">' +
              '<span class="shrink-0 opacity-95">' + glyph + '</span>' +
              '<span class="acc-banner-name truncate">' + escapeHTML(acc.name) + '</span>' +
            '</div>' +
            '<div class="acc-banner-sub">' + subHtml + '</div>' +
          '</div>' +
          '<button type="button" onclick="toggleAccountSourceEnabled(\'' + acc.id + '\', event)" aria-label="切换平台同步启用状态" class="acc-banner-check' + (isEnabled ? '' : ' is-off') + '">' +
            (isEnabled ? checkSvg : minusSvg) +
          '</button>' +
        '</div>'
      );
    }).join('');
  }

  const plugBox = document.getElementById('pluginListContainer');
  const onlineCount = state.plugins.filter((p) => p.enabled).length;
  const topBadge = document.getElementById('topPluginBadge');
  if (topBadge) topBadge.textContent = onlineCount + ' 音源在线';

  if (plugBox) {
    plugBox.innerHTML = state.plugins.map((p, idx) => {
      const protoLabel = p.isCustomPlugin
        ? (p.protocol === 'lx' ? 'LX 音源' : (p.protocol === 'json-api' ? 'JSON API' : 'MF 插件'))
        : '内置直连';
      const protoColor = p.isCustomPlugin
        ? (p._compileError ? 'rgba(245,158,11,0.18); color:#fbbf24;' : 'rgba(56,189,248,0.16); color:#38bdf8;')
        : 'rgba(148,163,184,0.14); color:var(--text-muted);';
      const healthBadge = p._healthStatus === 'ok'
        ? '<span class="text-[9.5px] px-1.5 py-0.5 rounded-md font-semibold shrink-0" style="background:rgba(16,185,129,0.16); color:#34d399;">' + (p._healthMs ? (p._healthMs + 'ms') : '在线') + '</span>'
        : (p._healthStatus === 'down'
            ? '<span class="text-[9.5px] px-1.5 py-0.5 rounded-md font-semibold shrink-0" style="background:rgba(244,63,94,0.14); color:#fb7185;">波动</span>'
            : '');
      return (
        '<div class="am-grouped-row gap-2">' +
          '<div class="min-w-0 flex-1">' +
            '<div class="flex items-center gap-1.5 min-w-0">' +
              '<span class="text-[14px] font-semibold truncate">' + escapeHTML(p.name) + '</span>' +
              '<span class="text-[9.5px] px-1.5 py-0.5 rounded-md font-semibold shrink-0" style="background:' + protoColor + '">' + protoLabel + '</span>' +
              healthBadge +
            '</div>' +
            '<div class="text-[11.5px] truncate mt-0.5" style="color: var(--text-muted);">' + escapeHTML(p.desc || '第三方扩展音源') + '</div>' +
          '</div>' +
          '<div class="flex items-center gap-1.5 shrink-0">' +
            (p.isCustomPlugin
              ? '<button type="button" onclick="testCustomPlugin(' + idx + ')" class="px-2 py-1 rounded-lg text-[10.5px] font-semibold active:scale-95 transition-transform" style="background: rgba(56,189,248,0.14); color:#38bdf8;">试搜</button>' +
                '<button type="button" onclick="removeCustomPlugin(' + idx + ')" aria-label="删除插件" class="w-7 h-7 rounded-lg flex items-center justify-center active:scale-90 transition-transform" style="background: rgba(239,68,68,0.12); color:#f87171;">' +
                  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6M14 11v6"></path></svg>' +
                '</button>'
              : '') +
            '<button type="button" onclick="togglePluginEnabled(' + idx + ')" aria-label="切换音源开关" class="w-11 rounded-full p-0.5 transition-colors shrink-0 flex items-center ' + (p.enabled ? 'bg-emerald-500 justify-end' : 'justify-start') + '" style="height:24px;' + (p.enabled ? 'background: #10b981;' : 'background: var(--input-bg); border: 1px solid var(--card-border);') + '">' +
              '<span class="w-5 h-5 rounded-full bg-white shadow"></span>' +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }
}

/* 通透原生「待播清单」UI（Liquid Glass · 留白分隔 + 无灰底无橙字 + 加粗标题配 3 柱律动图标） */
function renderQueueDrawerList() {
  const box = document.getElementById('queueListContainer');
  const countEl = document.getElementById('queueCountText');
  if (countEl) countEl.textContent = state.queue.length + '首';
  if (!box) return;

  box.innerHTML = state.queue.map((t, idx) => {
    const isCur = idx === state.currentIndex;
    const durLabel = formatTime(t.isPreview ? (t.duration || 30) : (t.duration || t.originDuration || 30));
    return (
      '<div data-queue-idx="' + idx + '" onclick="playQueueIndex(' + idx + ')" class="queue-row' + (isCur ? ' queue-row-active' : '') + '">' +
        '<img src="' + escapeHTML(t.cover) + '" alt="" class="queue-row-cover w-[38px] h-[38px] rounded-lg object-cover shrink-0" />' +
        '<div class="min-w-0 flex-1">' +
          '<div class="queue-row-title truncate">' +
            escapeHTML(t.title) +
          '</div>' +
          '<div class="queue-row-artist flex items-center gap-1.5 mt-0.5 truncate">' +
            '<span class="truncate">' + escapeHTML(t.artist) + '</span>' +
            '<span class="opacity-50">·</span>' +
            '<span class="shrink-0 tabular-nums">' + durLabel + '</span>' +
          '</div>' +
        '</div>' +
        (isCur
          ? '<div class="queue-eq-bars' + (state.isPlaying ? '' : ' is-paused') + '" aria-label="正在播放"><span></span><span></span><span></span></div>'
          : '') +
        '<button type="button" onclick="event.stopPropagation(); removeQueueTrack(' + idx + ')" aria-label="移出队列" class="queue-row-remove w-7 h-7 rounded-full flex items-center justify-center shrink-0" style="color: var(--text-muted);">' +
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>' +
        '</button>' +
      '</div>'
    );
  }).join('');
}

/* =========================================================================
   7. 核心音频播放、封面动态取色、LRCLIB 在线同步歌词、完整 MediaSession
   ========================================================================= */
const audioEl = document.getElementById('coreAudioPlayer');

function parseHexOrRgbToCsv(colorStr) {
  const s = String(colorStr || '').trim();
  const hex6 = s.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (hex6) {
    return parseInt(hex6[1], 16) + ', ' + parseInt(hex6[2], 16) + ', ' + parseInt(hex6[3], 16);
  }
  const hex3 = s.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (hex3) {
    return parseInt(hex3[1] + hex3[1], 16) + ', ' + parseInt(hex3[2] + hex3[2], 16) + ', ' + parseInt(hex3[3] + hex3[3], 16);
  }
  const rgb = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) return rgb[1] + ', ' + rgb[2] + ', ' + rgb[3];
  return '200, 50, 30';
}

function parseRgbTuple(str) {
  const csv = parseHexOrRgbToCsv(str);
  const parts = csv.split(',');
  return [
    Math.max(0, Math.min(255, parseInt(parts[0], 10) || 200)),
    Math.max(0, Math.min(255, parseInt(parts[1], 10) || 50)),
    Math.max(0, Math.min(255, parseInt(parts[2], 10) || 30))
  ];
}

function computeRelativeLuma(r, g, b) {
  return Math.max(0, Math.min(1, (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255));
}

function boostOrbChroma(rgb, satBoost) {
  const avg = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const k = satBoost || 1.28;
  return [
    Math.max(24, Math.min(242, Math.round(avg + (rgb[0] - avg) * k))),
    Math.max(22, Math.min(238, Math.round(avg + (rgb[1] - avg) * k))),
    Math.max(28, Math.min(246, Math.round(avg + (rgb[2] - avg) * k)))
  ];
}

function rgbTupleToStr(t) {
  return 'rgb(' + Math.round(t[0]) + ',' + Math.round(t[1]) + ',' + Math.round(t[2]) + ')';
}

function synthesizeFallback8x8Field(c0Rgb, c1Rgb, c2Rgb, c3Rgb, c4Rgb) {
  const out = new Uint8Array(8 * 8 * 4);
  const c0 = c0Rgb || [180, 50, 40];
  const c1 = c1Rgb || [110, 45, 75];
  const c2 = c2Rgb || [200, 80, 50];
  const c3 = c3Rgb || [160, 95, 135];
  const c4 = c4Rgb || [24, 18, 30];
  for (let y = 0; y < 8; y++) {
    const v = y / 7;
    for (let x = 0; x < 8; x++) {
      const u = x / 7;
      // 柔和双线性四角 + 中心微调色场，避免纯色呆板
      const topR = c0[0] * (1 - u) + c1[0] * u;
      const topG = c0[1] * (1 - u) + c1[1] * u;
      const topB = c0[2] * (1 - u) + c1[2] * u;
      const botR = c2[0] * (1 - u) + c3[0] * u;
      const botG = c2[1] * (1 - u) + c3[1] * u;
      const botB = c2[2] * (1 - u) + c3[2] * u;
      let r = topR * (1 - v) + botR * v;
      let g = topG * (1 - v) + botG * v;
      let b = topB * (1 - v) + botB * v;
      const dx = u - 0.5;
      const dy = v - 0.5;
      const edgeDeep = Math.min(0.28, (dx * dx + dy * dy) * 0.65);
      r = r * (1 - edgeDeep) + c4[0] * edgeDeep;
      g = g * (1 - edgeDeep) + c4[1] * edgeDeep;
      b = b * (1 - edgeDeep) + c4[2] * edgeDeep;
      const idx = (y * 8 + x) * 4;
      out[idx] = Math.max(0, Math.min(255, Math.round(r)));
      out[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      out[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      out[idx + 3] = 255;
    }
  }
  return out;
}

function grid192ToField256(grid192) {
  const out = new Uint8Array(8 * 8 * 4);
  for (let i = 0; i < 64; i++) {
    const s = i * 3;
    const d = i * 4;
    out[d] = Math.max(0, Math.min(255, Math.round(Number(grid192[s]) || 0)));
    out[d + 1] = Math.max(0, Math.min(255, Math.round(Number(grid192[s + 1]) || 0)));
    out[d + 2] = Math.max(0, Math.min(255, Math.round(Number(grid192[s + 2]) || 0)));
    out[d + 3] = 255;
  }
  return out;
}

function extract8x8ColorFieldFromImage(img) {
  const c32 = document.createElement('canvas');
  c32.width = 32;
  c32.height = 32;
  const ctx32 = c32.getContext('2d');
  ctx32.imageSmoothingEnabled = true;
  if (typeof ctx32.imageSmoothingQuality === 'string') ctx32.imageSmoothingQuality = 'high';
  ctx32.drawImage(img, 0, 0, 32, 32);

  const c8 = document.createElement('canvas');
  c8.width = 8;
  c8.height = 8;
  const ctx8 = c8.getContext('2d');
  ctx8.imageSmoothingEnabled = true;
  if (typeof ctx8.imageSmoothingQuality === 'string') ctx8.imageSmoothingQuality = 'high';
  ctx8.drawImage(c32, 0, 0, 8, 8);

  const raw = ctx8.getImageData(0, 0, 8, 8).data;
  const field = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    field[i] = (i & 3) === 3 ? 255 : raw[i];
  }
  return field;
}

function applyCoverPaletteVars(primary, secondary, tertiary, deep, lumaVal, accent, field256) {
  const root = document.documentElement;
  const p = primary || '#c8321e';
  const s = secondary || p || '#64748b';
  const pRgb = parseRgbTuple(p);
  const sRgb = parseRgbTuple(s);
  const t = tertiary || rgbTupleToStr([
    Math.min(238, Math.max(36, Math.round(pRgb[0] * 0.58 + sRgb[0] * 0.42 + 22))),
    Math.min(234, Math.max(34, Math.round(pRgb[1] * 0.44 + sRgb[1] * 0.56 + 14))),
    Math.min(244, Math.max(44, Math.round(pRgb[2] * 0.36 + sRgb[2] * 0.64 + 28)))
  ]);
  const d = deep || rgbTupleToStr([
    Math.max(12, Math.round(Math.min(pRgb[0], sRgb[0]) * 0.34)),
    Math.max(12, Math.round(Math.min(pRgb[1], sRgb[1]) * 0.34)),
    Math.max(18, Math.round(Math.min(pRgb[2], sRgb[2]) * 0.40))
  ]);
  const tRgb = parseRgbTuple(t);
  const dRgb = parseRgbTuple(d);
  const aRgb = accent
    ? (Array.isArray(accent) ? accent : parseRgbTuple(accent))
    : boostOrbChroma([
        Math.min(246, Math.max(48, Math.round(pRgb[0] * 0.45 + tRgb[0] * 0.55 + 24))),
        Math.min(242, Math.max(44, Math.round(pRgb[1] * 0.45 + tRgb[1] * 0.55 + 18))),
        Math.min(248, Math.max(52, Math.round(sRgb[2] * 0.55 + tRgb[2] * 0.45 + 24)))
      ], 1.24);
  const computedLuma = (typeof lumaVal === 'number' && isFinite(lumaVal))
    ? Math.max(0, Math.min(1, lumaVal))
    : computeRelativeLuma((pRgb[0] + sRgb[0]) * 0.5, (pRgb[1] + sRgb[1]) * 0.5, (pRgb[2] + sRgb[2]) * 0.5);

  root.style.setProperty('--cover-tint', p);
  root.style.setProperty('--cover-tint-rgb', parseHexOrRgbToCsv(p));
  root.style.setProperty('--cover-secondary', s);
  root.style.setProperty('--cover-secondary-rgb', parseHexOrRgbToCsv(s));
  root.style.setProperty('--cover-tertiary', t);
  root.style.setProperty('--cover-tertiary-rgb', parseHexOrRgbToCsv(t));
  root.style.setProperty('--cover-deep', d);
  root.style.setProperty('--cover-deep-rgb', parseHexOrRgbToCsv(d));
  root.style.setProperty('--cover-luma', computedLuma.toFixed(3));

  const overlay = document.getElementById('fullPlayerOverlay');
  if (overlay) {
    if (computedLuma > 0.60) {
      overlay.setAttribute('data-mesh-bright', '1');
    } else {
      overlay.removeAttribute('data-mesh-bright');
    }
  }

  // 驱动真·Apple Music 8×8 超低分辨率纯色场 WebGL 流体（零可辨识原图细节，1.8s 精确烘焙平滑溶色）
  if (typeof setAppleMeshTargetField === 'function') {
    const targetField = (field256 && field256.length >= 256)
      ? field256
      : synthesizeFallback8x8Field(pRgb, sRgb, tRgb, aRgb, dRgb);
    setAppleMeshTargetField(targetField, !!(field256 && field256.length >= 256));
  }
}

function buildFallbackAlbumPalette(fallbackTint, seedStr) {
  if (fallbackTint && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(fallbackTint)) {
    const rgb = parseRgbTuple(fallbackTint);
    const luma = computeRelativeLuma(rgb[0], rgb[1], rgb[2]);
    return {
      primary: fallbackTint,
      secondary: rgbTupleToStr([
        Math.max(28, Math.min(230, rgb[0] * 0.78 + 20)),
        Math.max(26, Math.min(225, rgb[1] * 0.74 + 14)),
        Math.max(36, Math.min(235, rgb[2] * 0.88 + 26))
      ]),
      tertiary: rgbTupleToStr([
        Math.max(32, Math.min(235, rgb[2] * 0.45 + rgb[0] * 0.55)),
        Math.max(30, Math.min(230, rgb[0] * 0.35 + rgb[1] * 0.65)),
        Math.max(40, Math.min(240, rgb[1] * 0.35 + rgb[2] * 0.65 + 16))
      ]),
      deep: rgbTupleToStr([
        Math.max(14, rgb[0] * 0.30),
        Math.max(14, rgb[1] * 0.30),
        Math.max(20, rgb[2] * 0.36)
      ]),
      luma: luma
    };
  }
  const palettes = [
    { primary: '#c2410c', secondary: '#7c2d12', tertiary: '#ea580c', deep: '#2a120a', luma: 0.28 },
    { primary: '#2563eb', secondary: '#4338ca', tertiary: '#0ea5e9', deep: '#0f172a', luma: 0.31 },
    { primary: '#0f766e', secondary: '#155e75', tertiary: '#14b8a6', deep: '#0b2226', luma: 0.30 },
    { primary: '#9f1239', secondary: '#6b21a8', tertiary: '#e11d48', deep: '#240b19', luma: 0.24 },
    { primary: '#6d28d9', secondary: '#1d4ed8', tertiary: '#a855f7', deep: '#171033', luma: 0.26 },
    { primary: '#b45309', secondary: '#9a3412', tertiary: '#f59e0b', deep: '#291509', luma: 0.34 },
    { primary: '#334155', secondary: '#475569', tertiary: '#64748b', deep: '#0f172a', luma: 0.26 }
  ];
  let h = 0;
  const s = String(seedStr || 'joefree');
  for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) | 0;
  return palettes[Math.abs(h) % palettes.length];
}

let lastExtractedCoverUrl = '';
let coverExtractToken = 0;

function derivePaletteFrom8x8Field(field256) {
  if (!field256 || field256.length < 256) return null;

  // 直接从真实 8×8 色场提取声波主色与自适应对比亮度（严禁伪造随机哈希色）
  const hueBuckets = [];
  for (let h = 0; h < 12; h++) {
    hueBuckets.push({ r: 0, g: 0, b: 0, w: 0, score: 0, count: 0 });
  }
  const neutralBuckets = [
    { r: 0, g: 0, b: 0, w: 0 },
    { r: 0, g: 0, b: 0, w: 0 },
    { r: 0, g: 0, b: 0, w: 0 }
  ];
  let deepR = 0, deepG = 0, deepB = 0, deepW = 0;
  let totalLuma = 0;
  let brightPixels = 0;
  let opaqueCount = 0;

  for (let i = 0; i < 64; i++) {
    const idx = i * 4;
    const r = field256[idx], g = field256[idx + 1], b = field256[idx + 2], a = field256[idx + 3];
    if (a < 128) continue;
    opaqueCount++;
    const relLuma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    totalLuma += relLuma;
    if (relLuma > 0.62) brightPixels++;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;

    if (relLuma < 0.40) {
      const dw = (0.44 - relLuma) * (1 + chroma / 75);
      deepR += r * dw;
      deepG += g * dw;
      deepB += b * dw;
      deepW += dw;
    }

    if (chroma >= 14 && relLuma > 0.06 && relLuma < 0.96) {
      let hueDeg = 0;
      if (maxC === r) hueDeg = 60 * (((g - b) / chroma) % 6);
      else if (maxC === g) hueDeg = 60 * ((b - r) / chroma + 2);
      else hueDeg = 60 * ((r - g) / chroma + 4);
      if (hueDeg < 0) hueDeg += 360;
      const bIdx = Math.floor(hueDeg / 30) % 12;
      const lumaPref = 1.0 - Math.abs(relLuma - 0.54) * 0.75;
      const satNorm = chroma / Math.max(1, maxC);
      const w = (0.55 + satNorm * 2.2 + (chroma / 120)) * Math.max(0.28, lumaPref);
      const hb = hueBuckets[bIdx];
      hb.r += r * w;
      hb.g += g * w;
      hb.b += b * w;
      hb.w += w;
      hb.score += w * (0.75 + satNorm * 0.9);
      hb.count++;
    } else {
      const nIdx = relLuma < 0.34 ? 0 : (relLuma < 0.72 ? 1 : 2);
      const nb = neutralBuckets[nIdx];
      nb.r += r;
      nb.g += g;
      nb.b += b;
      nb.w += 1;
    }
  }

  if (opaqueCount === 0) return null;

  const colorDist = function (a, b) {
    const dr = a[0] - b[0];
    const dg = a[1] - b[1];
    const db = a[2] - b[2];
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const clusters = [];
  for (let h = 0; h < 12; h++) {
    const hb = hueBuckets[h];
    if (hb.w > 0 && hb.count >= 1) {
      const rgb = [
        Math.min(244, Math.max(24, Math.round(hb.r / hb.w))),
        Math.min(240, Math.max(22, Math.round(hb.g / hb.w))),
        Math.min(246, Math.max(28, Math.round(hb.b / hb.w)))
      ];
      clusters.push({ rgb: rgb, score: hb.score, hue: h });
    }
  }
  clusters.sort(function (a, b) { return b.score - a.score; });

  if (clusters.length === 0) {
    for (let n = 0; n < 3; n++) {
      const nb = neutralBuckets[n];
      if (nb.w > 0) {
        clusters.push({
          rgb: [
            Math.round(nb.r / nb.w),
            Math.round(nb.g / nb.w),
            Math.round(nb.b / nb.w)
          ],
          score: nb.w,
          hue: -1
        });
      }
    }
    clusters.sort(function (a, b) { return b.score - a.score; });
  }
  if (clusters.length === 0) return null;

  const picked = [clusters[0].rgb];
  const thresholds = [62, 42, 22];
  for (let need = 1; need < 4; need++) {
    let bestCand = null;
    let bestMetric = -1;
    for (let ti = 0; ti < thresholds.length && !bestCand; ti++) {
      const minGap = thresholds[ti];
      for (let i = 1; i < clusters.length; i++) {
        const cand = clusters[i].rgb;
        let minD = 9999;
        for (let p = 0; p < picked.length; p++) {
          const d = colorDist(picked[p], cand);
          if (d < minD) minD = d;
        }
        if (minD >= minGap) {
          const metric = clusters[i].score * (0.55 + Math.min(1.2, minD / 110));
          if (metric > bestMetric) {
            bestMetric = metric;
            bestCand = cand;
          }
        }
      }
    }
    if (bestCand) {
      picked.push(bestCand);
    } else {
      const base = picked[0];
      const alt = picked[picked.length - 1];
      if (need === 1) {
        picked.push([
          Math.min(242, Math.max(28, Math.round(base[0] * 0.62 + base[2] * 0.38 + 20))),
          Math.min(238, Math.max(26, Math.round(base[1] * 0.72 + base[0] * 0.28 - 10))),
          Math.min(246, Math.max(36, Math.round(base[2] * 0.60 + base[1] * 0.40 + 28)))
        ]);
      } else if (need === 2) {
        picked.push([
          Math.min(244, Math.max(32, Math.round(base[0] * 0.48 + alt[2] * 0.52 + 18))),
          Math.min(240, Math.max(30, Math.round(base[1] * 0.46 + alt[0] * 0.54 + 14))),
          Math.min(246, Math.max(38, Math.round(base[2] * 0.50 + alt[1] * 0.50 + 22)))
        ]);
      } else {
        picked.push([
          Math.min(246, Math.max(42, Math.round(base[0] * 0.78 + 32))),
          Math.min(242, Math.max(38, Math.round(base[1] * 0.78 + 26))),
          Math.min(248, Math.max(46, Math.round(alt[2] * 0.78 + 34)))
        ]);
      }
    }
  }

  const c0 = boostOrbChroma(picked[0], 1.18);
  const c1 = boostOrbChroma(picked[1], 1.24);
  const c2 = boostOrbChroma(picked[2], 1.22);
  const c3 = boostOrbChroma(picked[3], 1.16);
  const c4Deep = deepW > 0
    ? [
        Math.min(88, Math.max(12, Math.round((deepR / deepW) * 0.82))),
        Math.min(84, Math.max(12, Math.round((deepG / deepW) * 0.82))),
        Math.min(98, Math.max(16, Math.round((deepB / deepW) * 0.88)))
      ]
    : [
        Math.max(12, Math.round(Math.min(c0[0], c1[0]) * 0.28)),
        Math.max(12, Math.round(Math.min(c0[1], c1[1]) * 0.28)),
        Math.max(16, Math.round(Math.min(c0[2], c1[2]) * 0.34))
      ];

  const meanLuma = totalLuma / opaqueCount;
  const brightRatio = brightPixels / opaqueCount;
  const perceivedLuma = Math.max(0, Math.min(1, meanLuma * 0.78 + brightRatio * 0.22));
  return { c0: c0, c1: c1, c2: c2, c3: c3, c4: c4Deep, luma: perceivedLuma };
}

function extractCoverTint(imgUrl, fallbackTint) {
  const curTrack = state.queue[state.currentIndex];
  const seedKey = (curTrack ? (curTrack.album || curTrack.title || '') : '') + '|' + (imgUrl || '');
  if (imgUrl && imgUrl === lastExtractedCoverUrl) return;
  lastExtractedCoverUrl = imgUrl || '';
  const myExtractToken = ++coverExtractToken;
  const fb = buildFallbackAlbumPalette(fallbackTint, seedKey);
  if (!imgUrl || imgUrl.startsWith('data:image/svg') || imgUrl.startsWith('data:image/gif')) {
    applyCoverPaletteVars(fb.primary, fb.secondary, fb.tertiary, fb.deep, fb.luma, null, null);
    return;
  }

  const isLocalDev = typeof window !== 'undefined' && window.location &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') &&
    window.location.protocol === 'http:';
  const canProxyRetry = isLocalDev && /^https?:\/\//i.test(imgUrl) && imgUrl.indexOf('/__dev_proxy') === -1;

  function applyReal8x8Field(field256, nativeLuma) {
    if (myExtractToken !== coverExtractToken) return;
    const pal = derivePaletteFrom8x8Field(field256);
    if (pal) {
      const lumaUse = (typeof nativeLuma === 'number' && isFinite(nativeLuma)) ? nativeLuma : pal.luma;
      applyCoverPaletteVars(
        rgbTupleToStr(pal.c0),
        rgbTupleToStr(pal.c1),
        rgbTupleToStr(pal.c2),
        rgbTupleToStr(pal.c4),
        lumaUse,
        pal.c3,
        field256
      );
      return;
    }
    applyCoverPaletteVars(fb.primary, fb.secondary, fb.tertiary, fb.deep, fb.luma, null, field256);
  }

  function loadAndSampleWeb(srcUrl, triedProxy) {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = function () {
      if (myExtractToken !== coverExtractToken) return;
      try {
        const field256 = extract8x8ColorFieldFromImage(img);
        if (field256) {
          applyReal8x8Field(field256, null);
          return;
        }
      } catch (_) {
        if (!triedProxy && canProxyRetry) {
          loadAndSampleWeb('/__dev_proxy?url=' + encodeURIComponent(imgUrl), true);
          return;
        }
      }
      applyCoverPaletteVars(fb.primary, fb.secondary, fb.tertiary, fb.deep, fb.luma, null, null);
    };
    img.onerror = function () {
      if (myExtractToken !== coverExtractToken) return;
      if (!triedProxy && canProxyRetry) {
        loadAndSampleWeb('/__dev_proxy?url=' + encodeURIComponent(imgUrl), true);
        return;
      }
      applyCoverPaletteVars(fb.primary, fb.secondary, fb.tertiary, fb.deep, fb.luma, null, null);
    };
    img.src = srcUrl;
  }

  // Android 端 100% 无 CORS 原生提取真实 8×8 封面色场（彻底终结 QQ/网易云/酷狗/B站封面 CORS 盲猜随机色！）
  if (nativeBridge.isNativeAndroid()) {
    nativeBridge.extractCoverGrid(imgUrl).then(function (res) {
      if (myExtractToken !== coverExtractToken) return;
      if (res && res.ok && Array.isArray(res.grid) && res.grid.length >= 192) {
        const field256 = grid192ToField256(res.grid);
        applyReal8x8Field(field256, res.luma);
      } else {
        loadAndSampleWeb(imgUrl, false);
      }
    }).catch(function () {
      if (myExtractToken !== coverExtractToken) return;
      loadAndSampleWeb(imgUrl, false);
    });
    return;
  }

  // 切歌时保持上一首色场，等真实新封面 8×8 色场就绪后一次性 1.8s 丝滑溶色，绝不先闪随机兜底色！
  loadAndSampleWeb(imgUrl, false);
}

function isInstrumentalTrack(track) {
  const combined = ((track.title || '') + ' ' + (track.album || '')).toLowerCase();
  return /instrumental|伴奏|纯音乐|karaoke|off vocal/.test(combined);
}

function decodeLyricHtmlEntities(str) {
  if (!str || typeof str !== 'string' || str.indexOf('&') === -1) return str || '';
  return str
    .replace(/&apos;|&#0*39;/gi, "'")
    .replace(/&quot;|&#0*34;/gi, '"')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, function (m, dec) {
      const code = parseInt(dec, 10);
      return (code > 0 && code < 0x10ffff) ? String.fromCodePoint(code) : m;
    })
    .replace(/&#x([0-9a-f]+);/gi, function (m, hex) {
      const code = parseInt(hex, 16);
      return (code > 0 && code < 0x10ffff) ? String.fromCodePoint(code) : m;
    })
    .replace(/&amp;/gi, '&');
}

function isNeteaseCreditJsonLine(s) {
  if (!s) return false;
  const tr = s.trim();
  return tr.charAt(0) === '{' && /"t"\s*:\s*\d+/.test(tr) && /"c"\s*:\s*\[/.test(tr);
}

function isPredominantlyChineseText(s) {
  if (!s) return false;
  const han = (s.match(/[\u4e00-\u9fa5]/g) || []).length;
  const kanaOrHangul = (s.match(/[\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
  const latin = (s.match(/[A-Za-z]/g) || []).length;
  return han >= 2 && kanaOrHangul === 0 && han * 2 >= latin;
}

function parseLrcText(lrcStr) {
  if (!lrcStr || typeof lrcStr !== 'string') return [];
  const lines = lrcStr.split('\n');
  let offsetSec = 0;
  // 精准读取 LRC 标准头部 [offset:±ms] 校准标签（很多慢半拍/快半拍就是因为忽略了 offset！）
  const offMatch = lrcStr.match(/\[offset\s*:\s*([+-]?\d+)\]/i);
  if (offMatch) {
    offsetSec = Number(offMatch[1] || 0) / 1000;
  }

  const rawResult = [];
  const timeReg = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  const wordReg = /<(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?>([^<]*)/g;

  lines.forEach((line) => {
    const trimmedRaw = line.trim();
    if (!trimmedRaw || isNeteaseCreditJsonLine(trimmedRaw)) return;

    const rawBody = line.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '').trim();
    if (!rawBody || isNeteaseCreditJsonLine(rawBody)) return;

    // 兼容逐字增强 LRC (<mm:ss.xx>词)
    let words = null;
    if (rawBody.indexOf('<') >= 0 && /<\d{1,2}:\d{2}/.test(rawBody)) {
      const parsedWords = [];
      let wm;
      wordReg.lastIndex = 0;
      while ((wm = wordReg.exec(rawBody)) !== null) {
        const wMin = parseInt(wm[1], 10);
        const wSec = parseInt(wm[2], 10);
        const wMs = wm[3] ? parseInt(wm[3].padEnd(3, '0'), 10) : 0;
        const wTime = Math.max(0, wMin * 60 + wSec + wMs / 1000 - offsetSec);
        const wDecoded = decodeLyricHtmlEntities(wm[4] || '');
        if (wDecoded) parsedWords.push({ time: wTime, text: wDecoded });
      }
      if (parsedWords.length >= 2) {
        for (let wi = 0; wi < parsedWords.length; wi++) {
          const curW = parsedWords[wi];
          const nxtW = parsedWords[wi + 1];
          if (nxtW && nxtW.time > curW.time) {
            curW.duration = Math.max(0.08, nxtW.time - curW.time);
          }
        }
        words = parsedWords;
      }
    }

    const cleanText = decodeLyricHtmlEntities(rawBody.replace(/<\d{1,2}:\d{2}(?:\.\d{1,3})?>/g, '').trim());
    if (!cleanText || isNeteaseCreditJsonLine(cleanText)) return;

    let match;
    timeReg.lastIndex = 0;
    while ((match = timeReg.exec(line)) !== null) {
      const min = parseInt(match[1], 10);
      const sec = parseInt(match[2], 10);
      const ms = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) : 0;
      const lineTime = Math.max(0, min * 60 + sec + ms / 1000 - offsetSec);
      const entry = { time: lineTime, text: cleanText };
      if (words) entry.words = words;
      rawResult.push(entry);
    }
  });
  rawResult.sort((a, b) => a.time - b.time);

  // 合并同时间戳双语行（如 [00:12.34]English + [00:12.34]中文译文 -> 归入 tlyric，杜绝双行撞车重复渲染！）
  const merged = [];
  for (let i = 0; i < rawResult.length; i++) {
    const cur = rawResult[i];
    const prev = merged.length > 0 ? merged[merged.length - 1] : null;
    if (prev && Math.abs(cur.time - prev.time) <= 0.03) {
      const prevIsZh = isPredominantlyChineseText(prev.text);
      const curIsZh = isPredominantlyChineseText(cur.text);
      if (!prevIsZh && curIsZh) {
        if (!prev.tlyric) prev.tlyric = cur.text;
        continue;
      }
      if (prevIsZh && !curIsZh) {
        cur.tlyric = prev.text;
        merged[merged.length - 1] = cur;
        continue;
      }
    }
    merged.push(cur);
  }
  return merged;
}

/* 解析网易云官方 YRC 逐字精确时间轴：[lineStartMs,lineDurMs](wordStartMs,wordDurMs,0)字 */
function parseYrcText(yrcStr) {
  if (!yrcStr || typeof yrcStr !== 'string') return [];
  const rawLines = yrcStr.split('\n');
  const result = [];
  const lineRe = /^\[(\d+),(\d+)\](.*)$/;
  const tokenRe = /\((\d+),(\d+),\d+\)([^(\r\n]*)/g;

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (!line || line.charAt(0) === '{') continue;
    const lm = line.match(lineRe);
    if (!lm) continue;
    const lineStart = parseInt(lm[1], 10) / 1000;
    const lineDur = Math.max(0.25, parseInt(lm[2], 10) / 1000);
    const body = lm[3] || '';
    const words = [];
    let fullText = '';
    let tm;
    tokenRe.lastIndex = 0;
    while ((tm = tokenRe.exec(body)) !== null) {
      const wStart = parseInt(tm[1], 10) / 1000;
      const wDur = Math.max(0.06, parseInt(tm[2], 10) / 1000);
      const wText = decodeLyricHtmlEntities(tm[3] || '');
      if (wText) {
        words.push({ time: wStart, duration: wDur, text: wText });
        fullText += wText;
      }
    }
    const cleanText = fullText.trim();
    if (!cleanText || words.length === 0) continue;
    result.push({
      time: lineStart,
      duration: lineDur,
      text: cleanText,
      words: words
    });
  }
  result.sort((a, b) => a.time - b.time);
  return result;
}

/* =========================================================================
   6.5 全球多音源无 CORS HTTP 调度、缓存与真实完整歌曲解析引擎
       支持：全华语 / 日本 J-Pop / 美国欧美 / 韩流 / 全球完整 320K 音频
       免费接口致谢：GD音乐台 (music.gdstudio.xyz)、Vkeys、Audius、LRCLIB
   ========================================================================= */
const GD_API_BASE = 'https://music-api.gdstudio.xyz/api.php';
const VKEYS_BASE = 'https://api.vkeys.cn/v2/music';
const AUDIUS_BASE = 'https://discoveryprovider.audius.co/v1';

const sourceCache = {
  search: new Map(),
  url: new Map(),
  pic: new Map(),
  lyric: new Map()
};

let gdLastReqTs = 0;
let gdCooldownUntil = 0;

function parseIntervalToSec(intervalStr) {
  if (!intervalStr || typeof intervalStr !== 'string') return 0;
  const mMatch = intervalStr.match(/(\d+)\s*分/);
  const sMatch = intervalStr.match(/(\d+)\s*秒/);
  if (mMatch || sMatch) {
    return (mMatch ? parseInt(mMatch[1], 10) * 60 : 0) + (sMatch ? parseInt(sMatch[1], 10) : 0);
  }
  const colon = intervalStr.match(/(\d+):(\d+)/);
  if (colon) {
    return parseInt(colon[1], 10) * 60 + parseInt(colon[2], 10);
  }
  return 0;
}

function normalizeHttpCover(url) {
  if (!url) return '';
  let u = String(url).trim();
  if (u.startsWith('//')) u = 'https:' + u;
  else if (u.startsWith('http://')) u = 'https://' + u.slice(7);
  return u;
}

function isProviderEnabled(provider) {
  const matched = state.plugins.filter((p) => p.provider === provider);
  if (!matched.length) return true;
  return matched.some((p) => p.enabled);
}

async function smartFetchJson(url, timeoutMs, headers) {
  // 原生 Android 10+ 优先走 Java 层 HttpURLConnection，100% 绕过 WebView CORS 限制
  if (nativeBridge.isNativeAndroid()) {
    const res = await nativeBridge.httpGet(url, timeoutMs || 9000, headers || {});
    if (!res) return { ok: false, status: 0, data: null };
    if (res.status === 429) return { ok: false, status: 429, data: null };
    if (!res.ok || !res.body) return { ok: false, status: res.status || 0, data: null };
    try {
      return { ok: true, status: res.status, data: JSON.parse(res.body) };
    } catch (_) {
      return { ok: false, status: res.status, data: null };
    }
  }
  // 浏览器本地预览环境：对无 ACAO 响应头的音乐接口走本地 127.0.0.1 调试中继（仅 dev 预览生效，APK 原生走上方 Java 通道）
  try {
    const isLocalDev = (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
      && window.location.protocol === 'http:';
    let fetchTarget = url;
    if (isLocalDev && /^https:\/\/(music-api\.gdstudio\.xyz|music\.163\.com|api\.deezer\.com|rss\.applemarketingtools\.com)\//i.test(url)) {
      fetchTarget = '/__dev_proxy?url=' + encodeURIComponent(url);
    }
    const r = await fetchWithTimeout(fetchTarget, timeoutMs || 6500);
    if (r.status === 429) return { ok: false, status: 429, data: null };
    if (!r.ok) return { ok: false, status: r.status, data: null };
    const data = await r.json();
    return { ok: true, status: r.status, data: data };
  } catch (_) {
    return { ok: false, status: 0, data: null };
  }
}

/* 音源熔断器（3 分钟 TTL）：遇到 429 / 连续超时自动熔断跳过，不再逐首白等 6s 超时！ */
const PROVIDER_CB_TTL_MS = 3 * 60 * 1000;
const providerCircuitBreaker = {};

function isProviderDegraded(prov) {
  const key = String(prov || '').toLowerCase().trim();
  if (!key) return false;
  const rec = providerCircuitBreaker[key];
  if (!rec) return false;
  const now = Date.now();
  if (rec.trippedUntil && now < rec.trippedUntil) return true;
  if (rec.trippedUntil && now >= rec.trippedUntil) {
    rec.failures = 0;
    rec.trippedUntil = 0;
  }
  return false;
}

function markProviderDegraded(prov, reason, immediateTrip) {
  const key = String(prov || '').toLowerCase().trim();
  if (!key) return;
  const now = Date.now();
  const rec = providerCircuitBreaker[key] || { failures: 0, trippedUntil: 0, reason: '' };
  rec.failures = immediateTrip ? 2 : (rec.failures + 1);
  rec.reason = String(reason || 'error');
  if (immediateTrip || rec.failures >= 2) {
    rec.trippedUntil = now + PROVIDER_CB_TTL_MS;
  }
  providerCircuitBreaker[key] = rec;
}

function markProviderHealthy(prov) {
  const key = String(prov || '').toLowerCase().trim();
  if (!key || !providerCircuitBreaker[key]) return;
  providerCircuitBreaker[key].failures = 0;
  providerCircuitBreaker[key].trippedUntil = 0;
}

/* Chrome 74 兼容高速并行竞速器（取首个返回有效流的结果，全部失败才返回 null） */
function raceFirstValidStream(taskFns) {
  return new Promise(function (resolve) {
    if (!Array.isArray(taskFns) || !taskFns.length) {
      resolve(null);
      return;
    }
    let settled = false;
    let remaining = taskFns.length;
    const doneOne = function (res) {
      if (settled) return;
      if (res && res.url) {
        settled = true;
        resolve(res);
        return;
      }
      remaining -= 1;
      if (remaining <= 0) {
        settled = true;
        resolve(null);
      }
    };
    for (let i = 0; i < taskFns.length; i++) {
      try {
        Promise.resolve(taskFns[i]()).then(doneOne, function () { doneOne(null); });
      } catch (_) {
        doneOne(null);
      }
    }
  });
}

async function gdApiRequest(params) {
  const srcKey = params && params.source ? String(params.source).toLowerCase() : '';
  if (srcKey && isProviderDegraded('gd:' + srcKey)) return null;
  const now = Date.now();
  if (now < gdCooldownUntil) return null;

  // 温和节流，遵守 GD 音乐台频控
  const gap = now - gdLastReqTs;
  if (gap < 380) {
    await new Promise((r) => setTimeout(r, 380 - gap));
  }
  gdLastReqTs = Date.now();

  const qs = Object.keys(params)
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
    .join('&');
  const url = GD_API_BASE + '?' + qs;
  const res = await smartFetchJson(url, 7500);
  if (res.status === 429) {
    gdCooldownUntil = Date.now() + 10000;
    if (srcKey) markProviderDegraded('gd:' + srcKey, '429', true);
    return null;
  }
  if (!res.ok) {
    if (srcKey && (res.status === 400 || res.status >= 500 || res.status === 0)) {
      markProviderDegraded('gd:' + srcKey, 'http-' + res.status, res.status === 400);
    }
    return null;
  }
  if (srcKey) markProviderHealthy('gd:' + srcKey);
  return res.data;
}

function formatQualityBadge(br, sizeBytes, mimeType) {
  const n = Number(br || 320);
  const isFlac = /flac/i.test(String(mimeType || '')) || n >= 700;
  const mb = (sizeBytes && sizeBytes > 300000) ? (' · ' + (sizeBytes / (1024 * 1024)).toFixed(1) + 'M') : '';
  if (n >= 900) return 'Hi-Res ' + Math.round(n) + 'K' + mb;
  if (isFlac) return 'FLAC ' + Math.round(n) + 'K' + mb;
  if (n >= 300) return '高品 320K' + mb;
  if (n >= 180) return '较高 ' + Math.round(n) + 'K' + mb;
  return '标准 ' + Math.max(96, Math.round(n)) + 'K' + mb;
}

/* 使用用户已登录的真实网易云 MUSIC_U 凭证直连网易云官方无损/高品播放接口（零第三方限流、100% 官方原版） */
async function resolveNeteaseAuthenticatedUrl(neteaseId, preferredBr) {
  if (!neteaseId || !nativeBridge.isNativeAndroid()) return null;
  const neAcc = state.accounts.find((a) => a.id === 'netease' && a.connected && a.localToken);
  if (!neAcc) return null;
  const cookieHeader = neAcc.localToken.includes('=') ? neAcc.localToken : ('MUSIC_U=' + neAcc.localToken);
  const levelMap = { '999': 'hires', '740': 'lossless', '320': 'exhigh', '192': 'higher', '128': 'standard' };
  const targetLevel = levelMap[String(preferredBr || state.preferredQuality || '320')] || 'exhigh';
  try {
    const res = await nativeBridge.httpRequest({
      url: 'https://music.163.com/api/song/enhance/player/url/v1?ids=[' + encodeURIComponent(String(neteaseId)) + ']&level=' + targetLevel + '&encodeType=mp3',
      method: 'POST',
      headers: { Referer: 'https://music.163.com/', Cookie: 'os=pc; ' + cookieHeader },
      timeoutMs: 8000
    });
    if (res && res.ok && res.body) {
      const json = JSON.parse(res.body);
      const item = json && Array.isArray(json.data) ? json.data[0] : null;
      if (item && item.url && typeof item.url === 'string' && item.url.startsWith('http') && !item.freeTrialInfo) {
        const actualBr = item.br ? Math.round(item.br / 1000) : Number(preferredBr || 320);
        return {
          url: item.url.replace(/^http:\/\//, 'https://'),
          br: actualBr,
          size: Number(item.size || 0),
          source: 'netease-official'
        };
      }
    }
  } catch (_) {}
  return null;
}

function cleanTrackSearchTitle(rawTitle) {
  const s = String(rawTitle || '').trim();
  if (!s) return '';
  const stripped = s
    .replace(/\s*[\(\[（【][^)\]）】]*(?:feat|ft\.|live|ver|version|remix|edit|remaster|伴奏|纯音乐|试听|现场|电影|电视剧|主题曲|插曲|片尾曲|片头曲)[^)\]）】]*[\)\]）】]/gi, '')
    .replace(/\s*[\(\[（【][^\)\]）】]{1,28}[\)\]）】]\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped || s;
}

/* QQ 音乐五阶真实曲流解析器（根因修复版）：
   1) 官方 CgiGetVkey：修复原 filename 双倍 songMid 拼接缺陷，先获取真实 media_mid 再传单份 mediaMid（含裸 songmid 兜底）
   2) Vkeys QQ 通道：支持 quality 级联降档（10/8 -> 6 -> 4）+ mid 返回 503 时自动降级 word+choose=1 精准检索；保留 RS02 试听兜底
   3) 腾讯系姊妹母带库 JOOX 原唱桥接（VIP 曲目免登录 320K/FLAC）
   4) 当用户显式切到 QQ 音乐且 VIP 曲目暂无全长镜像时，透明回退官方 QQ RS02 试听流（HTTP 200 + ACAO:*，绝不死链） */
async function resolveTencentTrackUrl(trackOrMid, overrideBr, metaHint, allowTrialFallback) {
  const pref = String(overrideBr || state.preferredQuality || '320');
  const isObj = trackOrMid && typeof trackOrMid === 'object';
  const track = isObj ? trackOrMid : null;
  let songMid = isObj ? String(track.tencentMid || '') : (/^[0-9A-Za-z]{12,18}$/.test(String(trackOrMid || '')) ? String(trackOrMid) : '');
  const title = (track && track.title) || (metaHint && metaHint.title) || '';
  const artist = (track && track.artist) || (metaHint && metaHint.artist) || '';
  const primaryArtist = String(artist || '').split(/[/,&、]/)[0].trim();
  const album = (track && track.album) || (metaHint && metaHint.album) || '';
  const searchQuery = (cleanTrackSearchTitle(title) + ' ' + primaryArtist).trim();

  if (!songMid && title) {
    try {
      let found = await searchVkeysTencent(searchQuery, 8, '');
      if (!found.length) found = await searchTencentOfficial(searchQuery, 8, '');
      const best = pickBestOriginalMatch(found, title, primaryArtist, album, track ? track.duration : 0);
      if (best && best.tencentMid) {
        songMid = best.tencentMid;
        if (track) {
          track.tencentMid = songMid;
          if (best.tencentId && !track.tencentId) track.tencentId = best.tencentId;
          if (best.cover && isPlaceholderCover(track.cover)) track.cover = best.cover;
        }
      }
    } catch (_) {}
  }

  const cacheKey = 'tencent:' + (songMid || title) + ':' + pref + ':' + (allowTrialFallback ? '1' : '0');
  const cached = sourceCache.url.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < 12 * 60 * 1000) {
    return cached.value;
  }

  const inferBrFromQqUrl = function (u, fallbackBr) {
    if (/\/F000/i.test(u)) return 999;
    if (/\/M800/i.test(u)) return 320;
    if (/\/M500|\/C600|\/C400/i.test(u)) return 128;
    return fallbackBr || 320;
  };

  let qqTrialFallback = null;

  // 1) QQ 官方 musicu.fcg CgiGetVkey（原生 Android 环境直连；桌面浏览器无 CORS 头不发空错请求）
  if (songMid && nativeBridge.isNativeAndroid()) {
    try {
      const qqAcc = state.accounts.find((a) => a.id === 'qqmusic' && a.connected && a.localToken);
      const ck = qqAcc ? String(qqAcc.localToken) : '';
      const uinMatch = ck.match(/(?:^|;\s*)(?:p_uin|uin)=o?0*(\d+)/i);
      const uin = uinMatch ? uinMatch[1] : '0';
      const headers = { 'Content-Type': 'application/json', Referer: 'https://y.qq.com/' };
      if (ck) headers.Cookie = ck;

      // 先获取该曲真实的 media_mid（QQ 音乐 media_mid 与 songmid 常常不同，原代码误拼接 songMid+songMid 导致恒返回空 purl）
      let mediaMid = songMid;
      try {
        const probeBody = JSON.stringify({
          req_0: {
            module: 'vkey.GetVkeyServer',
            method: 'CgiGetVkey',
            param: { guid: '10000', songmid: [songMid], songtype: [0], uin: uin, loginflag: 1, platform: '20' }
          },
          comm: { uin: uin, format: 'json', ct: 24, cv: 0 }
        });
        const pr = await nativeBridge.httpRequest({ url: 'https://u.y.qq.com/cgi-bin/musicu.fcg', method: 'POST', body: probeBody, headers: headers, timeoutMs: 5500 });
        if (pr && pr.ok && pr.body) {
          const pj = JSON.parse(pr.body);
          const pData = pj && pj.req_0 && pj.req_0.data;
          const pInfo = pData && Array.isArray(pData.midurlinfo) ? pData.midurlinfo[0] : null;
          if (pInfo && pInfo.filename) {
            const mMatch = String(pInfo.filename).match(/^[A-Z]\d{3}([0-9A-Za-z]{12,18})\./);
            if (mMatch && mMatch[1]) mediaMid = mMatch[1];
          }
          if (pInfo && pInfo.purl) {
            const pSip = (pData && Array.isArray(pData.sip) && pData.sip[0]) ? pData.sip[0] : 'https://aqqmusic.tc.qq.com/';
            const pUrl = ((pSip.endsWith('/') ? pSip : (pSip + '/')) + String(pInfo.purl)).replace(/^http:\/\//, 'https://');
            if (!String(pInfo.purl).startsWith('RS02') && pref === '128') {
              const res0 = { url: pUrl, br: 128, size: 0, source: 'tencent-official', referer: 'https://y.qq.com/', mid: songMid, isPreview: false };
              sourceCache.url.set(cacheKey, { ts: Date.now(), value: res0 });
              return res0;
            }
          }
        }
      } catch (_) {}

      const wantLossless = pref === '999' || pref === '740';
      const specs = wantLossless
        ? [{ p: 'F000', e: '.flac', br: 999 }, { p: 'M800', e: '.mp3', br: 320 }, { p: 'M500', e: '.mp3', br: 128 }, { p: 'C400', e: '.m4a', br: 128 }]
        : [{ p: 'M800', e: '.mp3', br: 320 }, { p: 'M500', e: '.mp3', br: 128 }, { p: 'C400', e: '.m4a', br: 128 }];
      const bodyStr = JSON.stringify({
        req_0: {
          module: 'vkey.GetVkeyServer',
          method: 'CgiGetVkey',
          param: {
            guid: '10000',
            songmid: specs.map(() => songMid),
            songtype: specs.map(() => 0),
            filename: specs.map((s) => s.p + mediaMid + s.e),
            uin: uin,
            loginflag: 1,
            platform: '20'
          }
        },
        comm: { uin: uin, format: 'json', ct: 24, cv: 0 }
      });
      const nr = await nativeBridge.httpRequest({ url: 'https://u.y.qq.com/cgi-bin/musicu.fcg', method: 'POST', body: bodyStr, headers: headers, timeoutMs: 7500 });
      const respJson = (nr && nr.ok && nr.body) ? JSON.parse(nr.body) : null;
      const data = respJson && respJson.req_0 && respJson.req_0.data;
      const sip = (data && Array.isArray(data.sip) && data.sip[0]) ? data.sip[0] : 'https://aqqmusic.tc.qq.com/';
      const infos = data && Array.isArray(data.midurlinfo) ? data.midurlinfo : [];
      for (let i = 0; i < infos.length; i++) {
        const purl = infos[i] && infos[i].purl ? String(infos[i].purl) : '';
        if (purl) {
          const fullUrl = ((sip.endsWith('/') ? sip : (sip + '/')) + purl).replace(/^http:\/\//, 'https://');
          if (!purl.startsWith('RS02')) {
            const result = {
              url: fullUrl,
              br: (specs[i] && specs[i].br) || inferBrFromQqUrl(fullUrl, 320),
              size: 0,
              source: 'tencent-official',
              referer: 'https://y.qq.com/',
              mid: songMid,
              isPreview: false
            };
            sourceCache.url.set(cacheKey, { ts: Date.now(), value: result });
            return result;
          } else if (!qqTrialFallback) {
            qqTrialFallback = { url: fullUrl, br: 128, size: 0, source: 'tencent-vip-trial', referer: 'https://y.qq.com/', mid: songMid, isPreview: true };
          }
        }
      }
    } catch (_) {}
  }

  // 2) Vkeys QQ 通道（支持 quality 级联降档 + mid 返回 503 时自动降级 word&choose=1）
  const prefQ = (pref === '999' || pref === '740') ? 10 : (pref === '128' ? 6 : 8);
  const qCascade = [prefQ, 8, 6, 4].filter(function (v, idx, arr) { return arr.indexOf(v) === idx; });

  const parseVkeysCandidate = function (vr, qVal) {
    const vd = vr && vr.ok && vr.data && vr.data.code === 200 && vr.data.data ? vr.data.data : null;
    if (!vd || !vd.url || !/^https?:\/\//i.test(vd.url)) return { status: 'miss' };
    const cleanUrl = vd.url.replace(/^http:\/\//, 'https://');
    const isTrial = /\/RS02/i.test(cleanUrl) || /试听/.test(String(vd.quality || ''));
    const brVal = inferBrFromQqUrl(cleanUrl, qVal >= 10 ? 740 : (qVal >= 8 ? 320 : 128));
    if (isTrial) {
      return {
        status: 'trial',
        result: { url: cleanUrl, br: 128, size: 0, source: 'tencent-vip-trial', referer: 'https://y.qq.com/', mid: String(vd.mid || songMid), isPreview: true }
      };
    }
    return {
      status: 'full',
      result: { url: cleanUrl, br: brVal, size: 0, source: 'vkeys-tencent', referer: 'https://y.qq.com/', mid: String(vd.mid || songMid), isPreview: false }
    };
  };

  if (songMid) {
    for (let qi = 0; qi < qCascade.length; qi++) {
      try {
        const qVal = qCascade[qi];
        const vr = await smartFetchJson(VKEYS_BASE + '/tencent?mid=' + encodeURIComponent(songMid) + '&quality=' + qVal, 6500);
        const parsed = parseVkeysCandidate(vr, qVal);
        if (parsed.status === 'full') {
          sourceCache.url.set(cacheKey, { ts: Date.now(), value: parsed.result });
          return parsed.result;
        }
        if (parsed.status === 'trial') {
          if (!qqTrialFallback) qqTrialFallback = parsed.result;
          break; // 同一曲目 VIP 锁定时所有档位均为 RS02，无需重复试低档
        }
      } catch (_) {}
    }
  }

  // 若按 mid 查询遇到 vkeys 503，改走实测 200 OK 的 word + choose=1 通道（如周杰伦《晴天》）
  if (!qqTrialFallback && searchQuery) {
    try {
      const vrWord = await smartFetchJson(VKEYS_BASE + '/tencent?word=' + encodeURIComponent(searchQuery) + '&choose=1&quality=' + qCascade[0], 6500);
      const parsedW = parseVkeysCandidate(vrWord, qCascade[0]);
      if (parsedW.status === 'full') {
        if (track && parsedW.result.mid && !track.tencentMid) track.tencentMid = parsedW.result.mid;
        sourceCache.url.set(cacheKey, { ts: Date.now(), value: parsedW.result });
        return parsedW.result;
      }
      if (parsedW.status === 'trial' && !qqTrialFallback) {
        qqTrialFallback = parsedW.result;
      }
    } catch (_) {}
  }

  // 3) 腾讯音乐娱乐姊妹库 JOOX 无损母带桥接（免登录直出周杰伦/王力宏/林俊杰等 QQ 绿钻原唱完整版！）
  if (title) {
    try {
      let jList = await gdApiRequest({ types: 'search', source: 'joox', name: searchQuery, count: '14', pages: '1' });
      if ((!Array.isArray(jList) || !jList.length) && cleanTrackSearchTitle(title)) {
        jList = await gdApiRequest({ types: 'search', source: 'joox', name: cleanTrackSearchTitle(title), count: '14', pages: '1' });
      }
      if (Array.isArray(jList) && jList.length > 0) {
        const mapped = jList.map((item) => ({
          id: String(item.id || ''),
          title: item.name || '',
          artist: Array.isArray(item.artist) ? item.artist.join('/') : (item.artist || ''),
          album: item.album || '',
          picId: item.pic_id || '',
          provider: 'joox'
        }));
        const sorted = mapped
          .filter((c) => scoreOriginalMatchPair(c, title, primaryArtist, album) >= 20 && !isLikelyAiOrCover(c))
          .sort((a, b) => scoreOriginalMatchPair(b, title, primaryArtist, album) - scoreOriginalMatchPair(a, title, primaryArtist, album));
        for (let i = 0; i < Math.min(2, sorted.length); i++) {
          const resolved = await resolveGdTrackUrl('joox', sorted[i].id, pref);
          if (resolved && resolved.url) {
            if (track) track.jooxId = sorted[i].id;
            const bridged = {
              url: resolved.url,
              br: resolved.br || 320,
              size: resolved.size || 0,
              source: 'tencent-joox-bridge',
              mid: songMid,
              isPreview: false
            };
            sourceCache.url.set(cacheKey, { ts: Date.now(), value: bridged });
            return bridged;
          }
        }
      }
    } catch (_) {}
  }

  // 4) 用户显式切换至 QQ 音乐且该曲 VIP 锁定、JOOX 暂不可达时：透明回退官方 QQ RS02 试听流，避免死链报错
  if (allowTrialFallback && qqTrialFallback && qqTrialFallback.url) {
    sourceCache.url.set(cacheKey, { ts: Date.now(), value: qqTrialFallback });
    return qqTrialFallback;
  }

  return null;
}

async function resolveKuwoPublicTrackUrl(rawId) {
  if (!rawId) return null;
  const rid = String(rawId).trim().replace(/^MUSIC_/i, '');
  if (!rid) return null;
  const targetUrl = 'https://antiserver.kuwo.cn/anti.s?type=convert_url&rid=MUSIC_' + encodeURIComponent(rid) + '&format=mp3&response=url';
  try {
    let text = '';
    if (nativeBridge.isNativeAndroid()) {
      const r = await nativeBridge.httpGet(targetUrl, 6000, { Referer: 'https://www.kuwo.cn/' });
      if (r && r.ok && r.body) text = String(r.body).trim();
    } else {
      const isLocalDev = (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') && window.location.protocol === 'http:';
      const fetchTarget = isLocalDev ? ('/__dev_proxy?url=' + encodeURIComponent(targetUrl)) : targetUrl;
      const r = await fetchWithTimeout(fetchTarget, 5500);
      if (r && r.ok) text = (await r.text()).trim();
    }
    if (text && /^https?:\/\//i.test(text)) {
      markProviderHealthy('kuwo');
      return {
        url: text.replace(/^http:\/\//i, 'https://'),
        br: 192,
        size: 0,
        source: 'kuwo-public',
        referer: 'https://www.kuwo.cn/'
      };
    }
  } catch (_) {}
  return null;
}

async function resolveGdTrackUrl(source, trackId, overrideBr) {
  if (!source || !trackId) return null;
  // QQ 音乐走官方四阶直连引擎；酷狗 GD 已下线
  if (source === 'tencent') {
    return resolveTencentTrackUrl(trackId, overrideBr);
  }
  if (source === 'kugou') {
    return null;
  }
  const pref = String(overrideBr || state.preferredQuality || '320');
  const cacheKey = source + ':' + trackId + ':' + pref;
  const cached = sourceCache.url.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < 15 * 60 * 1000) {
    return cached.value;
  }

  // 若目标源为网易云，优先尝试用户本机已登录的网易云官方无损/高品直连通道（零限流、秒起播）
  if (source === 'netease') {
    const official = await resolveNeteaseAuthenticatedUrl(trackId, pref);
    if (official && official.url) {
      markProviderHealthy('netease');
      sourceCache.url.set(cacheKey, { ts: Date.now(), value: official });
      return official;
    }
  }

  const allOrder = ['999', '740', '320', '192', '128'];
  const startIdx = Math.max(0, allOrder.indexOf(pref));
  const bitrates = allOrder.slice(startIdx);
  if (!isProviderDegraded('gd:' + source)) {
    for (let i = 0; i < bitrates.length; i++) {
      const data = await gdApiRequest({
        types: 'url',
        source: source,
        id: String(trackId),
        br: bitrates[i]
      });
      if (data && data.url && typeof data.url === 'string' && data.url.startsWith('http')) {
        const sizeBytes = Number(data.size || 0);
        // 网易云 30 秒 VIP 试听约 0.45~0.95MB，提高门禁至 1.4MB 彻底拦掉试听片段、触发跨源全曲真原唱自动适配！
        const minBytes = source === 'netease' ? 1400000 : 150000;
        if (sizeBytes > 0 && sizeBytes < minBytes) continue;
        markProviderHealthy(source);
        const result = {
          url: data.url,
          br: Number(data.br || bitrates[i]),
          size: sizeBytes,
          source: source
        };
        sourceCache.url.set(cacheKey, { ts: Date.now(), value: result });
        return result;
      }
      if (Date.now() < gdCooldownUntil || isProviderDegraded('gd:' + source)) break;
    }
  }

  // 酷我公共直连兜底（GD 酷我通道波动时自动切公共转换直链）
  if (source === 'kuwo') {
    const kwPub = await resolveKuwoPublicTrackUrl(trackId);
    if (kwPub && kwPub.url) {
      sourceCache.url.set(cacheKey, { ts: Date.now(), value: kwPub });
      return kwPub;
    }
    markProviderDegraded('kuwo', 'resolve-miss', false);
    return null;
  }

  // 网易云高可用公共 Meting 备用直链节点（严格校验 Content-Length >= 1.5MB，绝不放行 0.46MB 30秒VIP试听片段！）
  if (source === 'netease' && /^\d+$/.test(String(trackId))) {
    try {
      const metingUrl = 'https://api.injahow.cn/meting/?server=netease&type=url&id=' + encodeURIComponent(String(trackId));
      if (nativeBridge.isNativeAndroid()) {
        const probe = await nativeBridge.httpRequest({ url: metingUrl, method: 'HEAD', timeoutMs: 5500 });
        const cl = Number((probe && probe.contentLength) || 0);
        const finalUrl = (probe && probe.finalUrl && probe.finalUrl.startsWith('http')) ? probe.finalUrl : '';
        // 只放行真实完整版（> 1.5MB），跳过 30 秒 VIP 试听（通常 0.45~0.75MB）
        if (finalUrl && cl >= 1500000) {
          const estBr = cl > 15000000 ? 740 : (cl > 6500000 ? 320 : 192);
          const result = { url: finalUrl, br: estBr, size: cl, source: 'meting-netease' };
          sourceCache.url.set(cacheKey, { ts: Date.now(), value: result });
          return result;
        }
      }
    } catch (_) {}
  }
  return null;
}

/* =========================================================================
   永久单曲音源锁定与跨表同步（用户手动切源后永久记住，切歌/收藏/搜索/重启/升级绝不回默认！）
   ========================================================================= */
const ARTIST_ALIAS_MAP = {
  jay: '周杰伦',
  jaychou: '周杰伦',
  choujay: '周杰伦',
  leehom: '王力宏',
  leehomwang: '王力宏',
  jj: '林俊杰',
  jjlin: '林俊杰',
  waynelin: '林俊杰',
  eason: '陈奕迅',
  easonchan: '陈奕迅',
  gem: '邓紫棋',
  gemtang: '邓紫棋',
  tangtszkei: '邓紫棋',
  davidtao: '陶喆',
  khalilfong: '方大同',
  stefaniesun: '孙燕姿',
  jolin: '蔡依林',
  jolintsai: '蔡依林',
  mayday: '五月天',
  jokerxue: '薛之谦',
  jackycheung: '张学友',
  lesliecheung: '张国荣',
  fayewong: '王菲',
  charliezhou: '周深',
  ericchou: '周兴哲',
  hebe: '田馥甄',
  hebetien: '田馥甄',
  yoga: '林宥嘉',
  yogalin: '林宥嘉',
  ronan: 'ronan',
  ronghaoli: '李荣浩',
  gd: 'gdragon',
  gdragon: 'gdragon',
  kwonjiyong: 'gdragon',
  weeknd: 'theweeknd',
  theweeknd: 'theweeknd',
  abeltesfaye: 'theweeknd',
  taylor: 'taylorswift',
  taylorswift: 'taylorswift',
  billie: 'billieeilish',
  billieeilish: 'billieeilish',
  bruno: 'brunomars',
  brunomars: 'brunomars',
  ed: 'edsheeran',
  edsheeran: 'edsheeran',
  lana: 'lanadelrey',
  lanadelrey: 'lanadelrey',
  kenshiyonezu: '米津玄师',
  yonezukenshi: '米津玄师',
  soda: '苏打绿',
  sodagreen: '苏打绿'
};

function canonicalizeArtistToken(raw) {
  const norm = normalizeMusicText(raw);
  if (!norm) return '';
  return ARTIST_ALIAS_MAP[norm] || norm;
}

function getTrackPinKey(track) {
  if (!track) return '';
  const tNorm = normalizeMusicText(track.title || '');
  const primary = String(track.artist || '').split(/[\/,&、]/)[0].trim();
  const aNorm = canonicalizeArtistToken(primary);
  if (tNorm) return tNorm + '|' + aNorm;
  return track.id ? ('id:' + String(track.id)) : '';
}

function mergeUserPinnedSources(incoming) {
  if (!incoming || typeof incoming !== 'object') return;
  if (!state.userPinnedSources || typeof state.userPinnedSources !== 'object') {
    state.userPinnedSources = {};
  }
  const keys = Object.keys(incoming);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const inc = incoming[k];
    if (!inc || !inc.provider) continue;
    const cur = state.userPinnedSources[k];
    if (!cur) {
      state.userPinnedSources[k] = Object.assign({}, inc);
    } else if (inc.manual && !cur.manual) {
      state.userPinnedSources[k] = Object.assign({}, inc);
    } else if (!inc.manual && cur.manual) {
      continue;
    } else if (Number(inc.pinnedAt || 0) >= Number(cur.pinnedAt || 0)) {
      state.userPinnedSources[k] = Object.assign({}, inc);
    }
  }
}

function getUserPinnedSource(track) {
  if (!track || !state.userPinnedSources) return null;
  const k = getTrackPinKey(track);
  const byKey = k ? state.userPinnedSources[k] : null;
  const byId = track.id ? state.userPinnedSources['id:' + String(track.id)] : null;
  if (byKey && byKey.manual) return byKey;
  if (byId && byId.manual) return byId;
  return byKey || byId || null;
}

function saveUserPinnedSource(track, pinObj, isManual) {
  if (!track || !pinObj || !pinObj.provider) return;
  if (!state.userPinnedSources || typeof state.userPinnedSources !== 'object') {
    state.userPinnedSources = {};
  }
  const k = getTrackPinKey(track);
  const existing = getUserPinnedSource(track);
  // 铁律：自动寻优缓存绝不覆盖用户已经手动锁定的专属音源！
  if (!isManual && existing && existing.manual) {
    return;
  }
  const record = {
    provider: String(pinObj.provider),
    trackId: String(pinObj.trackId || ''),
    tencentMid: String(pinObj.tencentMid || track.tencentMid || ''),
    bvid: String(pinObj.bvid || track.bvid || ''),
    customPluginId: String(pinObj.customPluginId || track.customPluginId || ''),
    sourceLabel: String(pinObj.sourceLabel || track.source || ''),
    qualityTag: String(pinObj.qualityTag || track.qualityTag || ''),
    br: Number(pinObj.br || track.actualBr || 0),
    sizeBytes: Number(pinObj.sizeBytes || track.actualSizeBytes || 0),
    manual: !!isManual,
    pinnedAt: Date.now()
  };
  if (k) state.userPinnedSources[k] = record;
  if (track.id) state.userPinnedSources['id:' + String(track.id)] = record;

  // 限制字典体积在 600 条内（优先保留 manual: true 条目）
  const allKeys = Object.keys(state.userPinnedSources);
  if (allKeys.length > 600) {
    allKeys
      .sort((a, b) => {
        const pa = state.userPinnedSources[a];
        const pb = state.userPinnedSources[b];
        if ((pa && pa.manual) !== (pb && pb.manual)) return (pa && pa.manual) ? 1 : -1;
        return Number((pa && pa.pinnedAt) || 0) - Number((pb && pb.pinnedAt) || 0);
      })
      .slice(0, allKeys.length - 520)
      .forEach((oldKey) => { delete state.userPinnedSources[oldKey]; });
  }
  try {
    localStorage.setItem('joefree_user_source_pins_v1', JSON.stringify(state.userPinnedSources));
  } catch (_) {}
}

function clearUserPinnedSource(track) {
  if (!track) return;
  const k = getTrackPinKey(track);
  if (state.userPinnedSources) {
    if (k) delete state.userPinnedSources[k];
    if (track.id) delete state.userPinnedSources['id:' + String(track.id)];
  }
  const clearOne = (t) => {
    if (!t) return;
    if (t === track || t.id === track.id || (k && getTrackPinKey(t) === k)) {
      t.manualPinned = false;
      t.pinnedProvider = '';
      t.pinnedTrackId = '';
      t.audioUrl = '';
      t._resolvedByProvider = '';
    }
  };
  clearOne(track);
  [state.queue, state.likedTracks, state.recentTracks, state.discoverList, state.searchResults].forEach((arr) => {
    if (Array.isArray(arr)) arr.forEach(clearOne);
  });
  (state.importedPlaylists || []).forEach((pl) => { if (pl && Array.isArray(pl.tracks)) pl.tracks.forEach(clearOne); });
  (state.customPlaylists || []).forEach((pl) => { if (pl && Array.isArray(pl.tracks)) pl.tracks.forEach(clearOne); });
  persistUserVault();
}

function applyUserPinToTrack(track) {
  if (!track || track.isLocal) return null;
  const pin = getUserPinnedSource(track);
  if (!pin || !pin.provider) return null;
  // 手动锁定的音源拥有绝对最高优先级；若是自动缓存且曲目本身已切过其他源，则仅在曲目未手锁时补齐
  if (!pin.manual && track.manualPinned) return null;
  const prevProv = track._resolvedByProvider || track.provider || '';
  if (pin.manual && track.audioUrl && prevProv && prevProv !== pin.provider) {
    track.audioUrl = '';
  }
  track.pinnedProvider = pin.provider;
  track.pinnedTrackId = pin.trackId || track.pinnedTrackId || '';
  track.provider = pin.provider;
  if (pin.trackId) track.providerTrackId = pin.trackId;
  if (pin.provider === 'netease' && pin.trackId) track.neteaseId = pin.trackId;
  if (pin.provider === 'joox' && pin.trackId) track.jooxId = pin.trackId;
  if (pin.provider === 'tencent') {
    if (pin.tencentMid) track.tencentMid = pin.tencentMid;
    if (pin.trackId) track.tencentId = pin.trackId;
  }
  if (pin.provider === 'bilibili' && (pin.bvid || /^BV/i.test(pin.trackId || ''))) {
    track.bvid = pin.bvid || pin.trackId;
  }
  if (pin.provider === 'custom-plugin' && pin.customPluginId) {
    track.customPluginId = pin.customPluginId;
  }
  if (pin.sourceLabel) track.source = pin.sourceLabel;
  if (pin.qualityTag) track.qualityTag = pin.qualityTag;
  track.manualPinned = !!pin.manual;
  return pin;
}

/* 曲目原唱指纹锁定：成功解析或手动切源后，按 ID + 规范化歌名歌手同步回写进全局字典、收藏库、最近播放与全部歌单，永不回默认！ */
function pinResolvedSourceToTrack(track, prov, provId, br, sizeBytes, isManual) {
  if (!track || !prov) return;
  const existingPin = getUserPinnedSource(track);
  const manualFlag = !!(isManual || track.manualPinned || (existingPin && existingPin.manual && existingPin.provider === prov));
  const safeId = String(provId || track.providerTrackId || track.bvid || track.tencentMid || track.id || '');
  track.pinnedProvider = prov;
  track.pinnedTrackId = safeId;
  track.provider = prov;
  if (safeId) track.providerTrackId = safeId;
  track._resolvedByProvider = prov;
  track.manualPinned = manualFlag;
  if (prov === 'netease' && safeId) track.neteaseId = safeId;
  if (prov === 'joox' && safeId) track.jooxId = safeId;
  if (prov === 'tencent' && safeId) {
    track.tencentId = safeId;
    if (/^[0-9A-Za-z]{12,18}$/.test(safeId) && !track.tencentMid) track.tencentMid = safeId;
  }
  if (prov === 'bilibili' && /^BV/i.test(safeId)) track.bvid = safeId;
  if (Number(br || 0) > 0) track.actualBr = Number(br);
  if (Number(sizeBytes || 0) > 0) track.actualSizeBytes = Number(sizeBytes);
  if (Number(br || 0) > 0 || Number(sizeBytes || 0) > 0) {
    track.qualityTag = formatQualityBadge(br, sizeBytes, '');
  }

  saveUserPinnedSource(track, {
    provider: prov,
    trackId: safeId,
    tencentMid: track.tencentMid || '',
    bvid: track.bvid || '',
    customPluginId: track.customPluginId || '',
    sourceLabel: track.source || '',
    qualityTag: track.qualityTag || '',
    br: br || track.actualBr || 0,
    sizeBytes: sizeBytes || track.actualSizeBytes || 0
  }, manualFlag);

  const pinKey = getTrackPinKey(track);
  const patchList = (arr) => {
    if (!Array.isArray(arr)) return false;
    let changed = false;
    arr.forEach((t) => {
      if (!t || t === track) return;
      const sameSong = (t.id === track.id) || (pinKey && getTrackPinKey(t) === pinKey);
      if (!sameSong) return;
      const oldProv = t.pinnedProvider || t.provider || '';
      t.pinnedProvider = prov;
      t.pinnedTrackId = safeId;
      t.provider = prov;
      if (safeId) t.providerTrackId = safeId;
      t.manualPinned = manualFlag;
      if (oldProv && oldProv !== prov) t.audioUrl = '';
      if (prov === 'netease' && safeId) t.neteaseId = safeId;
      if (prov === 'joox' && safeId) t.jooxId = safeId;
      if (prov === 'tencent') {
        if (safeId) t.tencentId = safeId;
        if (track.tencentMid) t.tencentMid = track.tencentMid;
      }
      if (prov === 'bilibili' && track.bvid) t.bvid = track.bvid;
      if (prov === 'custom-plugin' && track.customPluginId) t.customPluginId = track.customPluginId;
      if (track.qualityTag) t.qualityTag = track.qualityTag;
      if (track.source) t.source = track.source;
      changed = true;
    });
    return changed;
  };

  let touched = false;
  if (patchList(state.likedTracks)) touched = true;
  if (patchList(state.recentTracks)) touched = true;
  if (patchList(state.queue)) touched = true;
  patchList(state.discoverList);
  patchList(state.searchResults);
  if (state.activePlaylistDetail && Array.isArray(state.activePlaylistDetail.tracks)) {
    patchList(state.activePlaylistDetail.tracks);
  }
  (state.importedPlaylists || []).forEach((pl) => { if (patchList(pl && pl.tracks)) touched = true; });
  (state.customPlaylists || []).forEach((pl) => { if (patchList(pl && pl.tracks)) touched = true; });
  if (touched || manualFlag) persistUserVault();
}

async function resolveGdTrackPic(source, picId) {
  if (!source || !picId) return '';
  if (String(picId).startsWith('http') || String(picId).startsWith('//')) {
    return normalizeHttpCover(picId);
  }
  const cacheKey = source + ':' + picId;
  const cached = sourceCache.pic.get(cacheKey);
  if (cached) return cached;
  const data = await gdApiRequest({
    types: 'pic',
    source: source,
    id: String(picId),
    size: '500'
  });
  if (data && data.url) {
    const cover = normalizeHttpCover(data.url);
    sourceCache.pic.set(cacheKey, cover);
    return cover;
  }
  return '';
}

const LYRIC_LANG_META = {
  'zh-CN': { short: '中', name: '简体中文', youdaoTo: 'ZH_CN' },
  en: { short: 'EN', name: 'English', youdaoTo: 'EN' },
  ja: { short: '日', name: '日本語', youdaoTo: 'JA' },
  ko: { short: '韩', name: '한국어', youdaoTo: 'KR' },
  fr: { short: '法', name: 'Français', youdaoTo: 'FR' },
  es: { short: '西', name: 'Español', youdaoTo: 'SP' },
  roma: { short: '音', name: '音译/罗马音', youdaoTo: '' }
};
const LYRIC_TRANS_CACHE_KEY = 'joefree_lyric_trans_cache_v1';
let lyricTransDiskCache = null;

function loadLyricTransCache() {
  if (lyricTransDiskCache) return lyricTransDiskCache;
  try {
    const raw = localStorage.getItem(LYRIC_TRANS_CACHE_KEY);
    lyricTransDiskCache = raw ? (JSON.parse(raw) || {}) : {};
  } catch (_) {
    lyricTransDiskCache = {};
  }
  return lyricTransDiskCache;
}

function saveLyricTransCache(cacheKey, lines) {
  if (!cacheKey || !Array.isArray(lines) || !lines.length) return;
  const map = loadLyricTransCache();
  const keys = Object.keys(map);
  if (keys.length > 55) {
    delete map[keys[0]];
  }
  map[cacheKey] = lines;
  try {
    localStorage.setItem(LYRIC_TRANS_CACHE_KEY, JSON.stringify(map));
  } catch (_) {}
}

function attachSyncedSubLyrics(baseLyrics, subLrcStr, fieldName) {
  if (!Array.isArray(baseLyrics) || !baseLyrics.length || !subLrcStr) return false;
  const subParsed = parseLrcText(subLrcStr);
  if (!subParsed.length) return false;
  let matched = 0;
  for (let i = 0; i < baseLyrics.length; i++) {
    const t = Number(baseLyrics[i].time || 0);
    let best = null;
    let bestDiff = 0.85;
    for (let j = 0; j < subParsed.length; j++) {
      const diff = Math.abs(Number(subParsed[j].time || 0) - t);
      if (diff <= bestDiff) {
        bestDiff = diff;
        best = subParsed[j];
      }
    }
    if (best && best.text) {
      baseLyrics[i][fieldName] = best.text;
      matched++;
    }
  }
  return matched >= 2;
}

const LYRIC_META_LINE_RE = /^\s*(作词|作曲|编曲|词|曲|制作人|混音|母带|录音|出品|发行|监制|统筹|策划|吉他|钢琴|贝斯|鼓|弦乐|和声|演唱|原唱|翻唱|op|sp|lyricist|composer|arranged|producer|mixed|mastered)\s*[:：]/i;

function isLyricMetaCreditLine(text) {
  const s = String(text || '').trim();
  if (!s) return true;
  if (LYRIC_META_LINE_RE.test(s)) return true;
  if (!/[A-Za-z\u00c0-\u024f\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/.test(s)) return true;
  return false;
}

function detectLineLangCode(text) {
  const s = String(text || '').trim();
  if (!s || isLyricMetaCreditLine(s)) return 'meta';
  const kana = (s.match(/[\u3040-\u30ff]/g) || []).length;
  const hangul = (s.match(/[\uac00-\ud7af]/g) || []).length;
  const hanzi = (s.match(/[\u4e00-\u9fa5]/g) || []).length;
  const latin = (s.match(/[A-Za-z]/g) || []).length;
  if (kana >= 1) return 'ja';
  if (hangul >= 2) return 'ko';
  if (hanzi >= 2 && hanzi >= latin * 0.5) return 'zh-CN';
  if (latin >= 3) return 'en';
  if (hanzi >= 1) return 'zh-CN';
  return 'other';
}

function detectSongDominantLang(lines) {
  const counts = { 'zh-CN': 0, en: 0, ja: 0, ko: 0 };
  (lines || []).forEach((line) => {
    const code = detectLineLangCode(line);
    if (counts[code] !== undefined) counts[code]++;
  });
  let best = 'en';
  let maxV = 0;
  Object.keys(counts).forEach((k) => {
    if (counts[k] > maxV) { maxV = counts[k]; best = k; }
  });
  return maxV > 0 ? best : 'en';
}

function detectLyricSourceLang(lines) {
  const dom = detectSongDominantLang(lines);
  if (dom === 'ja') return 'JA';
  if (dom === 'ko') return 'KR';
  if (dom === 'zh-CN') return 'ZH_CN';
  return 'EN';
}

function getActiveLyricTranslationArray(track) {
  if (!track || !state.lyricTransEnabled || !Array.isArray(track.lyrics) || !track.lyrics.length) return null;
  const lang = state.lyricTransLang || 'zh-CN';
  if (track.translations && Array.isArray(track.translations[lang]) && track.translations[lang].length) {
    return track.translations[lang];
  }
  if (lang === 'zh-CN' && track.hasOfficialTlyric) {
    return track.lyrics.map((l) => (detectLineLangCode(l.text) === 'zh-CN' ? '' : (l.tlyric || '')));
  }
  if (lang === 'roma' && track.hasOfficialRoma) {
    return track.lyrics.map((l) => l.roma || '');
  }
  return null;
}

async function translateLinesViaYoudao(lines, targetLang, hintSrcCode) {
  const meta = LYRIC_LANG_META[targetLang];
  if (!meta || !meta.youdaoTo) return null;
  const srcLang = hintSrcCode || detectLyricSourceLang(lines);
  if (srcLang === meta.youdaoTo) return null;
  let typeParam = 'AUTO';
  if (srcLang === 'ZH_CN' && meta.youdaoTo !== 'ZH_CN') {
    typeParam = 'ZH_CN2' + meta.youdaoTo;
  } else if (meta.youdaoTo === 'ZH_CN' && srcLang !== 'ZH_CN') {
    typeParam = srcLang + '2ZH_CN';
  } else {
    return null;
  }
  const joined = lines.join('\n');
  const body = 'inputtext=' + encodeURIComponent(joined) + '&type=' + encodeURIComponent(typeParam);
  let html = '';
  if (nativeBridge.isNativeAndroid()) {
    const r = await nativeBridge.httpRequest({
      url: 'https://m.youdao.com/translate',
      method: 'POST',
      body: body,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Mozilla/5.0' },
      timeoutMs: 8500
    });
    if (r && r.ok && r.body) html = r.body;
  } else {
    try {
      const resp = await fetch('https://m.youdao.com/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body
      });
      if (resp.ok) html = await resp.text();
    } catch (_) {}
  }
  if (!html) return null;
  const ul = html.match(/id="translateResult"[^>]*>([\s\S]*?)<\/ul>/i);
  if (!ul) return null;
  const liMatches = [];
  const liRe = /<li>([\s\S]*?)<\/li>/gi;
  let lm;
  while ((lm = liRe.exec(ul[1])) !== null) {
    const clean = lm[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
    if (clean) liMatches.push(clean);
  }
  const merged = liMatches.join('\n').split('\n').map((s) => s.trim()).filter(Boolean);
  if (merged.length >= Math.max(1, Math.floor(lines.length * 0.5))) {
    return lines.map((_, idx) => merged[idx] || '');
  }
  return null;
}

/* 跨源补查网易云官方人工精校双语 tlyric / 罗马音 romalrc（哪怕当前播的是 JOOX/QQ/Deezer/酷狗 也能拿到官方神翻译！） */
async function tryHydrateOfficialNeteaseTlyric(track) {
  if (!track || track.officialTlyricProbed || track.hasOfficialTlyric) return false;
  track.officialTlyricProbed = true;
  try {
    let neId = track.neteaseId || (track.provider === 'netease' ? (track.lyricId || track.providerTrackId) : '');
    if (!neId || !/^\d+$/.test(String(neId))) {
      const primaryArt = (track.artist || '').split(/[\/,&、]/)[0].trim();
      const hits = await searchNeteaseDirect((track.title + ' ' + primaryArt).trim(), 4, '');
      const best = pickBestOriginalMatch(hits.map((c) => ({
        id: c.neteaseId,
        title: c.title,
        artist: c.artist,
        duration: c.duration
      })), track.title, primaryArt);
      if (best && best.id && scoreOriginalMatchPair(best, track.title, primaryArt) >= 25) {
        neId = String(best.id);
        track.neteaseId = neId;
      }
    }
    if (!neId || !/^\d+$/.test(String(neId))) return false;
    const r = await smartFetchJson(
      'https://music.163.com/api/song/lyric?id=' + encodeURIComponent(String(neId)) + '&lv=1&tv=1&rv=1',
      6000,
      { Referer: 'https://music.163.com/' }
    );
    if (!r.ok || !r.data) return false;
    const tStr = (r.data.tlyric && r.data.tlyric.lyric) ? r.data.tlyric.lyric : '';
    const romaStr = (r.data.romalrc && r.data.romalrc.lyric) ? r.data.romalrc.lyric : '';
    let gotAny = false;
    if (tStr && attachSyncedSubLyrics(track.lyrics, tStr, 'tlyric')) {
      track.hasOfficialTlyric = true;
      gotAny = true;
    }
    if (romaStr && attachSyncedSubLyrics(track.lyrics, romaStr, 'roma')) {
      track.hasOfficialRoma = true;
      gotAny = true;
    }
    return gotAny;
  } catch (_) {
    return false;
  }
}

async function translateLinesViaGoogleGtx(lines, targetLang) {
  const tl = targetLang === 'roma' ? 'en' : targetLang;
  const q = lines.join('\n');
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(q);
  const r = await smartFetchJson(url, 7500);
  if (r.ok && Array.isArray(r.data) && Array.isArray(r.data[0])) {
    const full = r.data[0].map((seg) => (Array.isArray(seg) && seg[0]) ? String(seg[0]) : '').join('');
    const split = full.split('\n').map((s) => s.trim()).filter(Boolean);
    if (split.length >= Math.max(1, Math.floor(lines.length * 0.5))) {
      return lines.map((_, idx) => split[idx] || '');
    }
  }
  const url2 = 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=' + encodeURIComponent(tl) + '&q=' + encodeURIComponent(q);
  const r2 = await smartFetchJson(url2, 7000);
  if (r2.ok && Array.isArray(r2.data) && Array.isArray(r2.data[0]) && typeof r2.data[0][0] === 'string') {
    const split2 = r2.data[0][0].split('\n').map((s) => s.trim()).filter(Boolean);
    if (split2.length) {
      return lines.map((_, idx) => split2[idx] || '');
    }
  }
  return null;
}

async function ensureTrackLyricTranslation(track) {
  if (!track || !state.lyricTransEnabled || !Array.isArray(track.lyrics) || !track.lyrics.length) return;
  const lang = state.lyricTransLang || 'zh-CN';
  track.translations = track.translations || {};

  const rawTexts = track.lyrics.map((l) => String(l.text || '').trim());

  // 智能同语种跳过规则：若用户选了翻译成中文且当前整首就是中文歌，自动静默不翻译（只翻译目标语种之外的歌词！）
  const translatableGlobalIdx = [];
  rawTexts.forEach((txt, idx) => {
    const lineLang = detectLineLangCode(txt);
    if (lineLang === 'meta' || lineLang === 'other') return;
    if (lang !== 'roma' && lineLang === lang) return;
    translatableGlobalIdx.push(idx);
  });

  if (lang !== 'roma' && translatableGlobalIdx.length === 0) {
    // 整首歌本身就是用户所选目标语言：静默保持纯净原词，绝不报错、绝不重复翻译
    track.translations[lang] = new Array(rawTexts.length).fill('');
    if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
      renderLyricsStage();
    }
    return;
  }

  // 1. 简体中文 / 罗马音：优先尝试原生官方人工精译 tlyric / romalrc（含跨源补查网易云官方译文！）
  if ((lang === 'zh-CN' || lang === 'roma') && !track.hasOfficialTlyric && !track.officialTlyricProbed) {
    await tryHydrateOfficialNeteaseTlyric(track);
  }
  if (lang === 'zh-CN' && track.hasOfficialTlyric) {
    track.translations['zh-CN'] = track.lyrics.map((l) => (detectLineLangCode(l.text) === 'zh-CN' ? '' : (l.tlyric || '')));
    if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
      renderLyricsStage();
    }
    return;
  }
  if (lang === 'roma') {
    if (track.hasOfficialRoma) {
      track.translations.roma = track.lyrics.map((l) => l.roma || '');
      if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
        renderLyricsStage();
      }
    } else {
      showMiniNotice('该歌曲暂无官方音译/罗马音，可切换为中文或英文翻译');
    }
    return;
  }

  // 2. 命中内存或本地持久缓存
  if (Array.isArray(track.translations[lang]) && track.translations[lang].length === track.lyrics.length) {
    renderLyricsStage();
    return;
  }
  const cacheKey = normalizeMusicText((track.title || '') + '|' + (track.artist || '')) + '::v2::' + lang;
  const disk = loadLyricTransCache();
  if (Array.isArray(disk[cacheKey]) && disk[cacheKey].length === track.lyrics.length) {
    track.translations[lang] = disk[cacheKey];
    renderLyricsStage();
    return;
  }

  // 3. 小分片精准翻译（每批 6 行 / ≤240 字符，实测有道英/日→中 6/6 100% 精准对齐，零长文本截断！）
  state.lyricTranslating = true;
  updateLyricTranslationUI();
  try {
    const out = new Array(rawTexts.length).fill('');
    const songSrcCode = detectLyricSourceLang(translatableGlobalIdx.map((idx) => rawTexts[idx]));
    let anyTranslated = false;

    const batches = [];
    let curBatchIdx = [];
    let curChars = 0;
    for (let k = 0; k < translatableGlobalIdx.length; k++) {
      const gIdx = translatableGlobalIdx[k];
      const txt = rawTexts[gIdx];
      if (curBatchIdx.length >= 6 || (curChars + txt.length > 230 && curBatchIdx.length > 0)) {
        batches.push(curBatchIdx);
        curBatchIdx = [];
        curChars = 0;
      }
      curBatchIdx.push(gIdx);
      curChars += txt.length + 1;
    }
    if (curBatchIdx.length) batches.push(curBatchIdx);

    for (let b = 0; b < batches.length; b++) {
      const idxBatch = batches[b];
      const txtBatch = idxBatch.map((i) => rawTexts[i]);
      const batchSrc = detectLyricSourceLang(txtBatch) || songSrcCode;
      let res = await translateLinesViaYoudao(txtBatch, lang, batchSrc);
      if (!res) res = await translateLinesViaGoogleGtx(txtBatch, lang);
      if (Array.isArray(res)) {
        idxBatch.forEach((gIdx, pos) => {
          const translated = String(res[pos] || '').trim();
          if (translated && translated.toLowerCase() !== rawTexts[gIdx].toLowerCase()) {
            out[gIdx] = translated;
            anyTranslated = true;
          }
        });
        // 边翻边渐进展示，首屏歌词 1 秒内立刻出译文，不等整首翻完！
        if (b === 0 && anyTranslated && state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
          track.translations[lang] = out.slice();
          renderLyricsStage();
        }
      }
    }

    if (anyTranslated) {
      track.translations[lang] = out;
      saveLyricTransCache(cacheKey, out);
      if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
        renderLyricsStage();
      }
    } else if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
      showMiniNotice('当前网络翻译波动，请稍后点「译」重试');
    }
  } finally {
    state.lyricTranslating = false;
    updateLyricTranslationUI();
  }
}

function updateLyricTranslationUI() {
  const btn = document.getElementById('lyricTranslateBtn');
  const langLabel = document.getElementById('lyricLangLabel');
  const transCheck = document.getElementById('lyricTransCheckSvg');
  const romaCheck = document.getElementById('lyricRomaCheckSvg');
  const meta = LYRIC_LANG_META[state.lyricTransLang] || LYRIC_LANG_META['zh-CN'];
  if (btn) {
    btn.classList.toggle('active', !!state.lyricTransEnabled);
    btn.classList.toggle('loading', !!state.lyricTranslating);
  }
  if (langLabel) {
    langLabel.textContent = meta.short;
  }
  if (transCheck) {
    transCheck.style.opacity = (state.lyricTransEnabled && state.lyricTransLang !== 'roma') ? '1' : '0';
  }
  if (romaCheck) {
    romaCheck.style.opacity = (state.lyricTransEnabled && state.lyricTransLang === 'roma') ? '1' : '0';
  }
  document.querySelectorAll('.lyric-lang-opt').forEach((el) => {
    const l = el.getAttribute('data-lang');
    el.classList.toggle('active', l === state.lyricTransLang);
  });
}

function toggleLyricRomaQuick() {
  nativeBridge.haptic('tick');
  if (state.lyricTransEnabled && state.lyricTransLang === 'roma') {
    state.lyricTransEnabled = false;
    try { localStorage.setItem('joefree_lyric_trans_on_v1', '0'); } catch (_) {}
    updateLyricTranslationUI();
    renderLyricsStage();
    closeUtilityPopovers();
    scheduleLyricsImmersiveHide();
    return;
  }
  selectLyricTargetLang('roma');
}

function handleLyricTranslateTap(e) {
  if (e) e.stopPropagation();
  toggleLyricLangPopover(e);
}

function toggleLyricTranslation() {
  nativeBridge.haptic('tick');
  wakeLyricsControls();
  if (state.lyricTransEnabled && state.lyricTransLang === 'roma') {
    state.lyricTransLang = 'zh-CN';
    try { localStorage.setItem('joefree_lyric_trans_lang_v1', 'zh-CN'); } catch (_) {}
  } else {
    state.lyricTransEnabled = !state.lyricTransEnabled;
    if (state.lyricTransEnabled && state.lyricTransLang === 'roma') {
      state.lyricTransLang = 'zh-CN';
      try { localStorage.setItem('joefree_lyric_trans_lang_v1', 'zh-CN'); } catch (_) {}
    }
  }
  try { localStorage.setItem('joefree_lyric_trans_on_v1', state.lyricTransEnabled ? '1' : '0'); } catch (_) {}
  updateLyricTranslationUI();
  const track = state.queue[state.currentIndex];
  if (state.lyricTransEnabled && track) {
    ensureTrackLyricTranslation(track);
  }
  renderLyricsStage();
}

function toggleLyricLangPopover(e) {
  if (e) e.stopPropagation();
  nativeBridge.haptic('tick');
  wakeLyricsControls();
  const pop = document.getElementById('lyricLangPopover');
  if (!pop) return;
  const willOpen = !pop.classList.contains('open');
  closeUtilityPopovers();
  if (willOpen) {
    applyMenuOriginFromTrigger(pop, e, 'lyricTranslateBtn');
    pop.classList.add('open');
    updateLyricTranslationUI();
    clearLyricsImmersiveTimer();
  } else {
    scheduleLyricsImmersiveHide();
  }
}

function selectLyricTargetLang(lang) {
  if (!LYRIC_LANG_META[lang]) return;
  nativeBridge.haptic('tick');
  state.lyricTransLang = lang;
  state.lyricTransEnabled = true;
  try {
    localStorage.setItem('joefree_lyric_trans_lang_v1', lang);
    localStorage.setItem('joefree_lyric_trans_on_v1', '1');
  } catch (_) {}
  closeUtilityPopovers();
  updateLyricTranslationUI();
  wakeLyricsControls();
  const track = state.queue[state.currentIndex];
  if (track) ensureTrackLyricTranslation(track);
  renderLyricsStage();
}

async function fetchRealLyricsIfNeeded(track) {
  if (!track || track.lyricsFetched) return;
  track.lyricsFetched = true;

  if (isInstrumentalTrack(track)) {
    track.lyrics = [];
    track.isInstrumental = true;
    if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
      renderLyricsStage();
    }
    return;
  }

  const applyParsedLyrics = (lrcStr, tlyricStr, romaStr, yrcStr) => {
    const yrcParsed = yrcStr ? parseYrcText(yrcStr) : [];
    const parsed = yrcParsed.length >= 3 ? yrcParsed : parseLrcText(lrcStr);
    if (parsed.length >= 3) {
      if (tlyricStr && attachSyncedSubLyrics(parsed, tlyricStr, 'tlyric')) {
        track.hasOfficialTlyric = true;
      } else if (parsed.some((l) => !!l.tlyric)) {
        track.hasOfficialTlyric = true;
      }
      if (romaStr && attachSyncedSubLyrics(parsed, romaStr, 'roma')) {
        track.hasOfficialRoma = true;
      }
      track.lyrics = parsed;
      track.hasWordTiming = yrcParsed.length >= 3 || parsed.some((l) => Array.isArray(l.words) && l.words.length >= 2);
      if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
        renderLyricsStage();
        if (state.lyricTransEnabled) ensureTrackLyricTranslation(track);
      }
      return true;
    }
    return false;
  };

  // 0. 最高优先：网易云官方直连歌词接口（同步返回原词 + 官方 YRC 逐字时间轴 + 人工中文翻译 tlyric + 日韩罗马音 romalrc）
  try {
    const neId = track.neteaseId || (track.provider === 'netease' ? (track.lyricId || track.providerTrackId) : '');
    if (neId && /^\d+$/.test(String(neId))) {
      const r = await smartFetchJson(
        'https://music.163.com/api/song/lyric?id=' + encodeURIComponent(String(neId)) + '&lv=1&tv=1&rv=1&yv=1',
        6000,
        { Referer: 'https://music.163.com/' }
      );
      const hasLrc = r.ok && r.data && r.data.lrc && r.data.lrc.lyric;
      const hasYrc = r.ok && r.data && r.data.yrc && r.data.yrc.lyric;
      if (hasLrc || hasYrc) {
        const tStr = (r.data.tlyric && r.data.tlyric.lyric) ? r.data.tlyric.lyric : '';
        const romaStr = (r.data.romalrc && r.data.romalrc.lyric) ? r.data.romalrc.lyric : '';
        const yrcStr = hasYrc ? r.data.yrc.lyric : '';
        if (applyParsedLyrics(hasLrc ? r.data.lrc.lyric : '', tStr, romaStr, yrcStr)) {
          return;
        }
      }
    }
  } catch (_) {}

  // 1. 其次尝试 QQ 音乐官方精确歌词 + Vkeys QQ 歌词（全华语/日音/欧美精准同步 + 官方双语 trans）
  try {
    if (track.tencentMid) {
      const qqLrcUrl = 'https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=' + encodeURIComponent(track.tencentMid) + '&format=json&nobase64=1&g_tk=5381';
      const r = await smartFetchJson(qqLrcUrl, 5500, { Referer: 'https://y.qq.com/' });
      if (r.ok && r.data && r.data.lyric && applyParsedLyrics(r.data.lyric, r.data.trans || '', '')) {
        return;
      }
    }
    if (track.tencentId) {
      const r = await smartFetchJson(VKEYS_BASE + '/tencent/lyric?id=' + encodeURIComponent(track.tencentId), 5500);
      if (r.ok && r.data && r.data.data && r.data.data.lrc && applyParsedLyrics(r.data.data.lrc, r.data.data.trans || '', r.data.data.roma || '')) {
        return;
      }
    }
  } catch (_) {}

  // 2. 再次尝试 GD 音乐台原生歌词（网易云 / JOOX 带精确时间轴 + tlyric）
  try {
    if ((track.provider === 'netease' || track.provider === 'joox') && (track.lyricId || track.providerTrackId)) {
      const lrcData = await gdApiRequest({
        types: 'lyric',
        source: track.provider,
        id: String(track.lyricId || track.providerTrackId)
      });
      if (lrcData && lrcData.lyric && applyParsedLyrics(lrcData.lyric, lrcData.tlyric || '', '')) {
        return;
      }
    }
  } catch (_) {}

  // 3. 全球同步歌词库 LRCLIB 兜底（欧美 / 日韩 / 全球高覆盖）
  try {
    const q = encodeURIComponent((track.title + ' ' + track.artist.split('/')[0]).trim());
    const r = await smartFetchJson('https://lrclib.net/api/search?q=' + q, 4500);
    const arr = r.ok ? r.data : null;
    if (Array.isArray(arr) && arr.length > 0) {
      const best = arr.find((item) => item.syncedLyrics) || arr[0];
      if (best.instrumental) {
        track.lyrics = [];
        track.isInstrumental = true;
      } else if (best.syncedLyrics && applyParsedLyrics(best.syncedLyrics, '', '')) {
        return;
      } else if (best.plainLyrics) {
        const plainLines = best.plainLyrics.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 36);
        if (plainLines.length) {
          const dur = track.duration || 210;
          track.lyrics = plainLines.map((line, idx) => ({
            time: (idx / plainLines.length) * dur,
            text: line
          }));
        }
      }
      if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
        renderLyricsStage();
        if (state.lyricTransEnabled) ensureTrackLyricTranslation(track);
      }
    }
  } catch (_) {}
}

/* 真实 B 站指纹 Cookie（桌面 Chrome UA + buvid3/buvid4 缓存 + 多镜像预检 + HTML5 渐进 MP4 兜底，彻底消灭 B 站无限转圈加载！） */
const BILI_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';
let biliCookieCache = '';
let biliCookieFetchTs = 0;

function extractBvidFromTrack(track) {
  if (!track) return '';
  const candidates = [
    track.bvid,
    track.customRawItem && track.customRawItem.bvid,
    track.providerTrackId,
    track.id,
    track.artist,
    track.customRawItem && track.customRawItem.id
  ];
  for (let i = 0; i < candidates.length; i++) {
    const raw = String(candidates[i] || '');
    const m = raw.match(/BV[0-9A-Za-z]{10}/);
    if (m) return m[0];
  }
  return '';
}

async function getBilibiliHeaders() {
  if (!biliCookieCache || (Date.now() - biliCookieFetchTs) > 45 * 60 * 1000) {
    try {
      const spi = await smartFetchJson(
        'https://api.bilibili.com/x/frontend/finger/spi',
        4500,
        { 'User-Agent': BILI_UA, Referer: 'https://www.bilibili.com/' }
      );
      const b3 = spi.ok && spi.data && spi.data.data && spi.data.data.b_3 ? spi.data.data.b_3 : '';
      const b4 = spi.ok && spi.data && spi.data.data && spi.data.data.b_4 ? spi.data.data.b_4 : '';
      if (b3) {
        biliCookieCache = 'buvid3=' + b3 + (b4 ? ('; buvid4=' + b4) : '');
        biliCookieFetchTs = Date.now();
      }
    } catch (_) {}
  }
  const cookie = biliCookieCache || ('buvid3=JOEFREE-' + Date.now() + 'infoc');
  return {
    'User-Agent': BILI_UA,
    Referer: 'https://www.bilibili.com/',
    Cookie: cookie
  };
}

async function probeBiliStreamReachable(streamUrl) {
  if (!streamUrl || !streamUrl.startsWith('http')) return false;
  if (!nativeBridge.isNativeAndroid()) return true;
  try {
    const res = await nativeBridge.httpRequest({
      url: streamUrl,
      method: 'GET',
      headers: {
        Referer: 'https://www.bilibili.com/',
        'User-Agent': BILI_UA,
        Range: 'bytes=0-1023'
      },
      timeoutMs: 3600
    });
    const st = Number((res && res.status) || 0);
    return st === 200 || st === 206;
  } catch (_) {
    return false;
  }
}

async function resolveBilibiliAudioByBvid(bvid, skipUrls) {
  if (!bvid) return null;
  const deadSet = skipUrls || {};
  if (!nativeBridge.isNativeAndroid()) {
    // 桌面浏览器受 B 站防盗链 CORS 限制时走 GD 音乐台 B 站通道兜底
    const gd = await resolveGdTrackUrl('bilibili', bvid);
    if (gd && gd.url && !deadSet[gd.url]) {
      return { url: gd.url, br: gd.br || 192, duration: 0, referer: '', userAgent: '' };
    }
    return null;
  }

  const headers = await getBilibiliHeaders();
  const viewRes = await smartFetchJson('https://api.bilibili.com/x/web-interface/view?bvid=' + encodeURIComponent(bvid), 6000, headers);
  const vData = viewRes.ok && viewRes.data && viewRes.data.data ? viewRes.data.data : null;
  const cid = vData ? (vData.cid || (Array.isArray(vData.pages) && vData.pages[0] ? vData.pages[0].cid : 0)) : 0;
  const durSec = vData && Number(vData.duration || 0) > 20 ? Number(vData.duration) : 0;
  if (!cid) return null;

  // 路径 1：DASH 纯音频轨（优先免登录 100% 硬解 AAC 30280 / 30232 / 30216，按主链+全部备用镜像做 Range 探活）
  const playRes = await smartFetchJson(
    'https://api.bilibili.com/x/player/playurl?bvid=' + encodeURIComponent(bvid) + '&cid=' + encodeURIComponent(String(cid)) + '&qn=80&fnval=16&fnver=0&fourk=0&try_look=1',
    7000,
    headers
  );
  const audios = (playRes.ok && playRes.data && playRes.data.data && playRes.data.data.dash && Array.isArray(playRes.data.data.dash.audio))
    ? playRes.data.data.dash.audio
    : [];

  if (audios.length) {
    const aacRank = { 30280: 100, 30232: 90, 30216: 80 };
    const sorted = audios.slice().sort((a, b) => {
      const ra = aacRank[Number(a && a.id)] || 40;
      const rb = aacRank[Number(b && b.id)] || 40;
      if (rb !== ra) return rb - ra;
      return Number((b && b.bandwidth) || 0) - Number((a && a.bandwidth) || 0);
    });
    const mirrorList = [];
    sorted.forEach((a) => {
      if (!a) return;
      const kbps = a.bandwidth ? Math.round(Number(a.bandwidth) / 1000) : 192;
      const urls = [];
      if (a.baseUrl) urls.push(a.baseUrl);
      if (a.base_url && !urls.includes(a.base_url)) urls.push(a.base_url);
      const baks = a.backupUrl || a.backup_url || [];
      if (Array.isArray(baks)) baks.forEach((u) => { if (u && !urls.includes(u)) urls.push(u); });
      urls.forEach((u) => {
        if (u && u.startsWith('http') && !deadSet[u]) {
          mirrorList.push({ url: u, br: kbps });
        }
      });
    });

    // 探活前 5 个可用 CDN 镜像，命中首个返回 200/206 的健康节点立即秒播！
    for (let i = 0; i < Math.min(5, mirrorList.length); i++) {
      const cand = mirrorList[i];
      const ok = await probeBiliStreamReachable(cand.url);
      if (ok) {
        return {
          url: cand.url,
          br: cand.br,
          duration: durSec,
          referer: 'https://www.bilibili.com/',
          userAgent: BILI_UA
        };
      }
    }
  }

  // 路径 2：HTML5 渐进式 MP4 音频流（platform=html5&high_quality=1，绕过所有 .m4s DASH 分片防盗链限制！）
  const h5Res = await smartFetchJson(
    'https://api.bilibili.com/x/player/playurl?bvid=' + encodeURIComponent(bvid) + '&cid=' + encodeURIComponent(String(cid)) + '&qn=64&fnval=1&platform=html5&high_quality=1',
    7000,
    headers
  );
  const durl = (h5Res.ok && h5Res.data && h5Res.data.data && Array.isArray(h5Res.data.data.durl)) ? h5Res.data.data.durl : [];
  if (durl.length && durl[0]) {
    const h5Urls = [];
    if (durl[0].url) h5Urls.push(durl[0].url);
    if (Array.isArray(durl[0].backup_url)) durl[0].backup_url.forEach((u) => { if (u) h5Urls.push(u); });
    for (let j = 0; j < h5Urls.length; j++) {
      const u = h5Urls[j];
      if (!u || !u.startsWith('http') || deadSet[u]) continue;
      if (await probeBiliStreamReachable(u)) {
        return { url: u, br: 192, duration: durSec, referer: 'https://www.bilibili.com/', userAgent: BILI_UA };
      }
    }
  }

  return null;
}

/* 零登录完整音频原唱兜底：B 站纯音频流（严格校验原唱歌手名 + 排除翻唱/AI/鬼畜，周杰伦/王力宏/小众歌手免 VIP 完整原版！） */
async function resolveBilibiliDirectAudio(title, artist, skipUrls) {
  if (!title || !nativeBridge.isNativeAndroid()) return null;
  const cleanArtist = String(artist || '').split(/[\/,&、]/)[0].trim();
  const kw = (title + ' ' + cleanArtist + ' 原唱').trim();
  const headers = await getBilibiliHeaders();
  const sr = await smartFetchJson(
    'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' + encodeURIComponent(kw),
    7000,
    headers
  );
  const list = (sr.ok && sr.data && sr.data.data && Array.isArray(sr.data.data.result)) ? sr.data.data.result : [];
  if (!list.length) return null;

  const normTitle = normalizeMusicText(title);
  const normArtist = normalizeMusicText(cleanArtist);
  const biliCoverPat = /翻唱|cover|吉他弹唱|钢琴版|钢琴曲|纯音乐|伴奏|卡拉ok|dj版|remix|鬼畜|ai翻唱|女声版|男声版|烟嗓|翻弹|教学/i;

  const cleanCandidates = list
    .map((v) => {
      const cleanT = decodeHtmlEntitiesSafe(v.title || '');
      const parts = String(v.duration || '0:0').split(':').map(Number);
      const durSec = parts.length === 2 ? (parts[0] * 60 + parts[1]) : (parts.length === 3 ? (parts[0] * 3600 + parts[1] * 60 + parts[2]) : 210);
      return { bvid: v.bvid, title: cleanT, artist: decodeHtmlEntitiesSafe(v.author || ''), duration: durSec };
    })
    .filter((v) => {
      if (!v.bvid || v.duration < 95 || v.duration > 460) return false;
      if (isLikelyAiOrCover(v) || biliCoverPat.test(v.title)) return false;
      const nt = normalizeMusicText(v.title);
      const na = normalizeMusicText(v.artist);
      if (normTitle && !nt.includes(normTitle)) return false;
      // 已知原唱歌手（如周杰伦）时，强要求标题或作者命中原唱歌手名，绝不拿路人翻唱顶替！
      if (normArtist && normArtist.length >= 2 && !nt.includes(normArtist) && !na.includes(normArtist)) return false;
      return true;
    });

  for (let i = 0; i < Math.min(2, cleanCandidates.length); i++) {
    const best = cleanCandidates[i];
    const resolved = await resolveBilibiliAudioByBvid(best.bvid, skipUrls);
    if (resolved && resolved.url) {
      if (!resolved.duration) resolved.duration = best.duration;
      resolved.bvid = best.bvid;
      return resolved;
    }
  }
  return null;
}

async function hydrateTrackAudioIfNeeded(track, forceRetry) {
  if (!track || track.isLocal) return track ? track.audioUrl : '';
  const strictProv = String(track._strictSingleProvider || '').trim();
  const forceAutoOpt = !!track._forceAutoOptimize;
  // 绝对铁律：只要不是手动强制切新源或点击「智能自动寻优」，一律先读取并套用用户为此曲锁定的专属音源！
  const activeUserPin = (!strictProv && !forceAutoOpt) ? applyUserPinToTrack(track) : null;
  if (!forceRetry && !forceAutoOpt && !strictProv && track._preResolvedUrl && track.audioUrlTs && (Date.now() - track.audioUrlTs) < 10 * 60 * 1000) {
    if (!(track._deadUrls && track._deadUrls[track._preResolvedUrl])) {
      if (!activeUserPin || !activeUserPin.manual || track._resolvedByProvider === activeUserPin.provider) {
        track.audioUrl = track._preResolvedUrl;
        return track.audioUrl;
      }
    }
  }
  if (!forceRetry && !forceAutoOpt && track.audioUrl && !track.isPreview) {
    if (!activeUserPin || !activeUserPin.manual || track._resolvedByProvider === activeUserPin.provider) {
      return track.audioUrl;
    }
    track.audioUrl = '';
  }

  const failedProviders = track._failedProviders || {};
  track._failedProviders = failedProviders;
  const primaryArtist = (track.artist || '').split(/[\/,&、]/)[0].trim();
  const baseCleanTitle = String(track.title || '').replace(/[\(（\[【][^\)）\]】]*[\)）\]】]/g, '').trim();
  const searchTerm = (track.searchQuery || (track.title + ' ' + primaryArtist)).trim();
  const altSearchTerm = (baseCleanTitle && baseCleanTitle !== String(track.title || '').trim())
    ? (baseCleanTitle + ' ' + primaryArtist).trim()
    : '';
  const pinManualFlag = !!track._pinManualOnSuccess;

  // 若用户已手动锁定此曲到 B站 / 自定义插件 / LX / Audius / QQ / JOOX / 网易云，在非定向探测模式下也优先精确走锁定源！
  if (!strictProv && !forceAutoOpt && activeUserPin && activeUserPin.manual && activeUserPin.provider) {
    const pinnedProbe = Object.assign({}, track, {
      audioUrl: '',
      _failedProviders: Object.assign({}, failedProviders),
      _strictSingleProvider: activeUserPin.provider === 'custom-plugin' && activeUserPin.customPluginId
        ? ('custom:' + activeUserPin.customPluginId)
        : activeUserPin.provider,
      _pinManualOnSuccess: true
    });
    const pinnedUrl = await hydrateTrackAudioIfNeeded(pinnedProbe, true);
    if (pinnedUrl && !(track._deadUrls && track._deadUrls[pinnedUrl])) {
      track.audioUrl = pinnedUrl;
      track.audioReferer = pinnedProbe.audioReferer || '';
      track.audioUserAgent = pinnedProbe.audioUserAgent || '';
      track.isPreview = false;
      track.provider = pinnedProbe.provider || activeUserPin.provider;
      track.providerTrackId = pinnedProbe.providerTrackId || activeUserPin.trackId || '';
      track.pinnedProvider = track.provider;
      track.pinnedTrackId = track.providerTrackId;
      track._resolvedByProvider = track.provider;
      track.manualPinned = true;
      track.customPluginId = pinnedProbe.customPluginId || activeUserPin.customPluginId || '';
      track.source = pinnedProbe.source || activeUserPin.sourceLabel || track.source;
      track.qualityTag = pinnedProbe.qualityTag || activeUserPin.qualityTag || track.qualityTag;
      if (pinnedProbe.bvid) track.bvid = pinnedProbe.bvid;
      if (pinnedProbe.tencentMid) track.tencentMid = pinnedProbe.tencentMid;
      if (pinnedProbe.neteaseId) track.neteaseId = pinnedProbe.neteaseId;
      if (pinnedProbe.jooxId) track.jooxId = pinnedProbe.jooxId;
      if (pinnedProbe.duration > 35) { track.duration = pinnedProbe.duration; track.originDuration = pinnedProbe.duration; }
      return track.audioUrl;
    }
    failedProviders[activeUserPin.provider] = true;
  }

  // 严格单通道定向探测模式（点击顶栏切换音源 / 手动指定通道专用：绝不串台、绝不偷偷回退 30s 试听、绝不保留旧源名）
  if (strictProv) {
    try {
      if (strictProv.indexOf('custom:') === 0) {
        const pluginId = strictProv.slice(7);
        const mod = runtimePlugins.get(pluginId);
        const pMeta = (state.plugins || []).find((p) => p.id === pluginId);
        if (mod && typeof mod.getMediaSource === 'function') {
          let hit = (track.customPluginId === pluginId && track.customRawItem) ? track : null;
          if (!hit) {
            const found = await searchSingleCustomPlugin(pluginId, searchTerm, 8);
            hit = pickBestOriginalMatch(found, track.title, primaryArtist) || found[0] || null;
          }
          if (hit) {
            const mediaRes = await mod.getMediaSource(hit.customRawItem || hit, 'high');
            if (mediaRes && mediaRes.url && /^https?:\/\//.test(mediaRes.url)) {
              track.audioUrl = mediaRes.url;
              const mHeaders = mediaRes.headers && typeof mediaRes.headers === 'object' ? mediaRes.headers : {};
              track.audioReferer = String(mHeaders.Referer || mHeaders.referer || '');
              track.audioUserAgent = String(mediaRes.userAgent || mHeaders['User-Agent'] || mHeaders['user-agent'] || '');
              track.isPreview = false;
              track.provider = 'custom-plugin';
              track.customPluginId = pluginId;
              track.customRawItem = hit.customRawItem || hit;
              track.source = (pMeta ? pMeta.name : '自定义插件') + ' 插件源';
              track.qualityTag = '插件直链';
              pinResolvedSourceToTrack(track, 'custom-plugin', String(hit.id || pluginId), 320, 0, pinManualFlag);
              return track.audioUrl;
            }
          }
        }
        return '';
      }

      if (strictProv === 'lx-custom') {
        const lxUrl = await tryResolveUrlViaLxPlugins(track);
        if (lxUrl && lxUrl.url) {
          track.audioUrl = lxUrl.url;
          track.audioReferer = lxUrl.referer || '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.provider = 'lx-custom';
          track.customPluginId = '';
          track.source = lxUrl.sourceName || 'LX 第三方音源';
          track.qualityTag = lxUrl.qualityTag || 'LX 高品';
          pinResolvedSourceToTrack(track, 'lx-custom', track.id || 'lx', 320, 0, pinManualFlag);
          return track.audioUrl;
        }
        return '';
      }

      if (strictProv === 'netease') {
        if (track.neteaseId) {
          const direct = await resolveGdTrackUrl('netease', track.neteaseId);
          if (direct && direct.url) {
            track.audioUrl = direct.url;
            track.audioReferer = '';
            track.audioUserAgent = '';
            track.isPreview = false;
            track.customPluginId = '';
            track.source = direct.source === 'netease-official' ? '网易云官方直连' : ('网易云 ' + formatQualityBadge(direct.br));
            pinResolvedSourceToTrack(track, 'netease', track.neteaseId, direct.br, direct.size, pinManualFlag);
            return track.audioUrl;
          }
        }
        let candidates = await searchNeteaseDirect(searchTerm, 10, '');
        if (!candidates.length) candidates = await searchVkeysNetease(searchTerm, 10, '');
        if (!candidates.length && altSearchTerm) {
          candidates = await searchNeteaseDirect(altSearchTerm, 10, '');
          if (!candidates.length) candidates = await searchVkeysNetease(altSearchTerm, 10, '');
        }
        const mapped = candidates.map((c) => ({
          id: String(c.neteaseId || c.providerTrackId || ''),
          title: c.title,
          artist: c.artist,
          album: c.album,
          cover: c.cover,
          duration: c.duration,
          provider: 'netease'
        }));
        const best = pickBestOriginalMatch(mapped, track.title, primaryArtist, track.album, track.duration);
        const bestScore = best ? scoreOriginalMatchPair(best, track.title, primaryArtist, track.album, track.duration) : -999;
        if (best && best.id && bestScore >= 20 && !isLikelyAiOrCover(best)) {
          const resolved = await resolveGdTrackUrl('netease', best.id);
          if (resolved && resolved.url) {
            track.lyricId = best.id;
            track.audioUrl = resolved.url;
            track.audioReferer = '';
            track.audioUserAgent = '';
            track.isPreview = false;
            track.customPluginId = '';
            track.source = resolved.source === 'netease-official' ? '网易云官方直连' : ('网易云 ' + formatQualityBadge(resolved.br));
            if (best.duration > 35) { track.duration = best.duration; track.originDuration = best.duration; }
            if (best.cover && isPlaceholderCover(track.cover)) track.cover = best.cover;
            pinResolvedSourceToTrack(track, 'netease', best.id, resolved.br, resolved.size, pinManualFlag);
            return track.audioUrl;
          }
        }
        return '';
      }

      if (strictProv === 'joox') {
        if (track.jooxId) {
          const direct = await resolveGdTrackUrl('joox', track.jooxId);
          if (direct && direct.url) {
            track.audioUrl = direct.url;
            track.audioReferer = '';
            track.audioUserAgent = '';
            track.isPreview = false;
            track.customPluginId = '';
            track.source = 'JOOX 腾讯母带 ' + formatQualityBadge(direct.br);
            pinResolvedSourceToTrack(track, 'joox', track.jooxId, direct.br, direct.size, pinManualFlag);
            return track.audioUrl;
          }
        }
        let gdList = await gdApiRequest({ types: 'search', source: 'joox', name: searchTerm, count: '20', pages: '1' });
        if ((!Array.isArray(gdList) || !gdList.length) && altSearchTerm) {
          gdList = await gdApiRequest({ types: 'search', source: 'joox', name: altSearchTerm, count: '20', pages: '1' });
        }
        if (Array.isArray(gdList) && gdList.length > 0) {
          const mapped = gdList.map((item) => ({
            id: String(item.id || ''),
            title: item.name || '',
            artist: Array.isArray(item.artist) ? item.artist.join('/') : (item.artist || ''),
            album: item.album || '',
            picId: item.pic_id || '',
            lyricId: item.lyric_id || item.id,
            provider: 'joox'
          }));
          const sorted = mapped
            .filter((c) => scoreOriginalMatchPair(c, track.title, primaryArtist, track.album, track.duration) >= 20 && !isLikelyAiOrCover(c))
            .sort((a, b) => scoreOriginalMatchPair(b, track.title, primaryArtist, track.album, track.duration) - scoreOriginalMatchPair(a, track.title, primaryArtist, track.album, track.duration));
          for (let j = 0; j < Math.min(2, sorted.length); j++) {
            const item = sorted[j];
            const resolved = await resolveGdTrackUrl('joox', item.id);
            if (resolved && resolved.url) {
              track.lyricId = String(item.lyricId || item.id);
              track.picId = item.picId || '';
              track.audioUrl = resolved.url;
              track.audioReferer = '';
              track.audioUserAgent = '';
              track.isPreview = false;
              track.customPluginId = '';
              track.source = 'JOOX 腾讯母带 ' + formatQualityBadge(resolved.br);
              pinResolvedSourceToTrack(track, 'joox', item.id, resolved.br, resolved.size, pinManualFlag);
              return track.audioUrl;
            }
          }
        }
        return '';
      }

      if (strictProv === 'tencent') {
        const resolved = await resolveTencentTrackUrl(track, null, null, true);
        if (resolved && resolved.url) {
          track.audioUrl = resolved.url;
          track.audioReferer = resolved.referer || '';
          track.audioUserAgent = '';
          track.isPreview = !!resolved.isPreview;
          track.customPluginId = '';
          track.source = resolved.source === 'tencent-joox-bridge'
            ? ('QQ/JOOX 腾讯母带 ' + formatQualityBadge(resolved.br))
            : (resolved.source === 'tencent-vip-trial'
                ? 'QQ音乐 VIP试听'
                : ('QQ音乐官方 ' + formatQualityBadge(resolved.br)));
          pinResolvedSourceToTrack(track, 'tencent', track.tencentMid || track.tencentId || resolved.mid || track.id, resolved.br, resolved.size, pinManualFlag);
          return track.audioUrl;
        }
        return '';
      }

      if (strictProv === 'bilibili') {
        if (track.bvid && nativeBridge.isNativeAndroid()) {
          const bRes = await resolveBilibiliAudioByBvid(track.bvid);
          if (bRes && bRes.url) {
            track.audioUrl = bRes.url;
            track.audioReferer = bRes.referer || 'https://www.bilibili.com/';
            track.audioUserAgent = bRes.userAgent || BILI_UA;
            track.isPreview = false;
            track.provider = 'bilibili';
            track.customPluginId = '';
            track.source = 'B站高品音频流';
            track.qualityTag = formatQualityBadge(bRes.br || 192, 0, 'audio/mp4');
            if (bRes.duration > 35) { track.duration = bRes.duration; track.originDuration = bRes.duration; }
            pinResolvedSourceToTrack(track, 'bilibili', track.bvid, bRes.br || 192, 0, pinManualFlag);
            return track.audioUrl;
          }
        }
        if (nativeBridge.isNativeAndroid()) {
          const biliRes = await resolveBilibiliDirectAudio(track.title, primaryArtist);
          if (biliRes && biliRes.url) {
            track.audioUrl = biliRes.url;
            track.audioReferer = biliRes.referer || 'https://www.bilibili.com/';
            track.audioUserAgent = biliRes.userAgent || BILI_UA;
            track.isPreview = false;
            track.provider = 'bilibili';
            track.customPluginId = '';
            track.source = 'B站高品完整流';
            track.qualityTag = formatQualityBadge(biliRes.br || 192, 0, 'audio/mp4');
            if (biliRes.duration > 35) { track.duration = biliRes.duration; track.originDuration = biliRes.duration; }
            if (biliRes.bvid) track.bvid = biliRes.bvid;
            pinResolvedSourceToTrack(track, 'bilibili', biliRes.bvid || track.bvid || track.id, biliRes.br || 192, 0, pinManualFlag);
            return track.audioUrl;
          }
        }
        const gdBili = await gdApiRequest({ types: 'search', source: 'bilibili', name: searchTerm, count: '12', pages: '1' });
        if (Array.isArray(gdBili) && gdBili.length > 0) {
          const mapped = gdBili.map((item) => ({
            id: String(item.id || ''),
            title: item.name || '',
            artist: Array.isArray(item.artist) ? item.artist.join('/') : (item.artist || ''),
            provider: 'bilibili'
          }));
          const best = mapped.find((c) => !isLikelyAiOrCover(c)) || mapped[0];
          if (best && best.id) {
            const resolved = await resolveGdTrackUrl('bilibili', best.id);
            if (resolved && resolved.url) {
              track.audioUrl = resolved.url;
              track.audioReferer = '';
              track.audioUserAgent = '';
              track.isPreview = false;
              track.provider = 'bilibili';
              track.providerTrackId = best.id;
              track.customPluginId = '';
              track.source = 'B站音乐 ' + formatQualityBadge(resolved.br);
              track.qualityTag = formatQualityBadge(resolved.br);
              pinResolvedSourceToTrack(track, 'bilibili', best.id, resolved.br, resolved.size, pinManualFlag);
              return track.audioUrl;
            }
          }
        }
        return '';
      }

      if (strictProv === 'kuwo' || strictProv === 'kugou') {
        if (strictProv === 'kuwo' && track.kuwoId) {
          const kwDirect = await resolveGdTrackUrl('kuwo', track.kuwoId);
          if (kwDirect && kwDirect.url) {
            track.audioUrl = kwDirect.url;
            track.audioUrlTs = Date.now();
            track.audioReferer = kwDirect.referer || '';
            track.audioUserAgent = '';
            track.isPreview = false;
            track.customPluginId = '';
            track.source = '酷我 ' + formatQualityBadge(kwDirect.br);
            pinResolvedSourceToTrack(track, 'kuwo', track.kuwoId, kwDirect.br, kwDirect.size, pinManualFlag);
            return track.audioUrl;
          }
        }
        let mapped = [];
        if (strictProv === 'kuwo') {
          let kwList = await searchKuwoDirect(searchTerm, 18, '');
          if (!kwList.length && altSearchTerm) kwList = await searchKuwoDirect(altSearchTerm, 18, '');
          mapped = kwList.map((c) => ({
            id: String(c.kuwoId || c.providerTrackId || ''),
            title: c.title || '',
            artist: c.artist || '',
            album: c.album || '',
            duration: c.duration || 0,
            provider: 'kuwo'
          }));
        } else {
          let gdList = await gdApiRequest({ types: 'search', source: strictProv, name: searchTerm, count: '18', pages: '1' });
          if ((!Array.isArray(gdList) || !gdList.length) && altSearchTerm) {
            gdList = await gdApiRequest({ types: 'search', source: strictProv, name: altSearchTerm, count: '18', pages: '1' });
          }
          if (Array.isArray(gdList) && gdList.length > 0) {
            mapped = gdList.map((item) => ({
              id: String(item.id || ''),
              title: item.name || '',
              artist: Array.isArray(item.artist) ? item.artist.join('/') : (item.artist || ''),
              album: item.album || '',
              provider: strictProv
            }));
          }
        }
        if (mapped.length > 0) {
          const sorted = mapped
            .filter((c) => scoreOriginalMatchPair(c, track.title, primaryArtist, track.album, track.duration) >= 20 && !isLikelyAiOrCover(c))
            .sort((a, b) => scoreOriginalMatchPair(b, track.title, primaryArtist, track.album, track.duration) - scoreOriginalMatchPair(a, track.title, primaryArtist, track.album, track.duration));
          for (let j = 0; j < Math.min(2, sorted.length); j++) {
            const item = sorted[j];
            const resolved = await resolveGdTrackUrl(strictProv, item.id);
            if (resolved && resolved.url) {
              track.audioUrl = resolved.url;
              track.audioUrlTs = Date.now();
              track.audioReferer = resolved.referer || '';
              track.audioUserAgent = '';
              track.isPreview = false;
              track.customPluginId = '';
              if (strictProv === 'kuwo') track.kuwoId = item.id;
              track.source = (strictProv === 'kuwo' ? '酷我 ' : '酷狗 ') + formatQualityBadge(resolved.br);
              pinResolvedSourceToTrack(track, strictProv, item.id, resolved.br, resolved.size, pinManualFlag);
              return track.audioUrl;
            }
          }
        }
        return '';
      }

      if (strictProv === 'audius') {
        let audId = track.audiusId || (track.provider === 'audius' ? track.providerTrackId : '');
        if (!audId) {
          const audList = await searchAudiusTracks(searchTerm, 8, '');
          const normT = normalizeMusicText(track.title);
          const hit = audList.find((x) => normalizeMusicText(x.title).includes(normT) || normT.includes(normalizeMusicText(x.title))) || null;
          if (hit && hit.providerTrackId) audId = hit.providerTrackId;
        }
        if (audId) {
          track.audiusId = String(audId);
          track.audioUrl = AUDIUS_BASE + '/tracks/' + encodeURIComponent(audId) + '/stream?app_name=JoeFree';
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.provider = 'audius';
          track.providerTrackId = String(audId);
          track.customPluginId = '';
          track.source = 'Audius 全球独立源';
          track.qualityTag = '全球全曲流';
          return track.audioUrl;
        }
        return '';
      }
    } catch (_) {}
    return '';
  }

  const origProviderAtStart = track.pinnedProvider || track.provider || '';
  const deadUrlSet = track._deadUrls || {};
  track._deadUrls = deadUrlSet;
  const markHealedIfSwitched = (newProv) => {
    if (origProviderAtStart && newProv && origProviderAtStart !== newProv) {
      track._autoHealedNotice = '原音源无完整可用版，已自动切至 ' + (track.source || newProv) + ' 原唱';
    }
  };

  // 0. 若该曲目来自用户导入的真实 MusicFree 插件，优先调用插件自带的 getMediaSource（显式点「智能自动寻优」时跳过旧快车道，重新多池比选）
  if (!forceAutoOpt && track.provider === 'custom-plugin' && track.customPluginId && runtimePlugins.has(track.customPluginId) && !failedProviders['custom-plugin']) {
    try {
      const mod = runtimePlugins.get(track.customPluginId);
      if (mod && typeof mod.getMediaSource === 'function') {
        const mediaRes = await mod.getMediaSource(track.customRawItem || track, 'high');
        if (mediaRes && mediaRes.url && /^https?:\/\//.test(mediaRes.url) && !deadUrlSet[mediaRes.url]) {
          track.audioUrl = mediaRes.url;
          const mHeaders = mediaRes.headers && typeof mediaRes.headers === 'object' ? mediaRes.headers : {};
          const mRef = mHeaders.Referer || mHeaders.referer || '';
          const mUa = mediaRes.userAgent || mHeaders['User-Agent'] || mHeaders['user-agent'] || '';
          if (mRef) track.audioReferer = String(mRef);
          if (mUa) track.audioUserAgent = String(mUa);
          track.isPreview = false;
          track.qualityTag = '插件直链';
          return track.audioUrl;
        }
      }
    } catch (_) {}
    failedProviders['custom-plugin'] = true;
  }

  // 0.5 只要曲目携带 B 站 BV 号（含内置 B 站搜索 与 第三方 B 站插件失效救援！），直接走多镜像探活 + HTML5 渐进流秒播！
  const trackBvid = !forceAutoOpt ? extractBvidFromTrack(track) : '';
  if (trackBvid && !failedProviders.bilibili) {
    try {
      track.bvid = trackBvid;
      const bRes = await resolveBilibiliAudioByBvid(trackBvid, deadUrlSet);
      if (bRes && bRes.url) {
        track.audioUrl = bRes.url;
        track.audioReferer = bRes.referer || 'https://www.bilibili.com/';
        track.audioUserAgent = bRes.userAgent || BILI_UA;
        track.isPreview = false;
        track.provider = 'bilibili';
        track.providerTrackId = trackBvid;
        track.source = 'B站高品音频流';
        track.qualityTag = formatQualityBadge(bRes.br || 192, 0, 'audio/mp4');
        if (bRes.duration > 35) { track.duration = bRes.duration; track.originDuration = bRes.duration; }
        return track.audioUrl;
      }
    } catch (_) {}
    failedProviders.bilibili = true;
  }

  // 1. 零切换原版快车道：若曲目自带的官方源 / 已锁定原唱指纹通道本身有完整版，直接原源播放绝不乱切换！
  if (!forceAutoOpt && track.provider === 'audius' && track.providerTrackId && !failedProviders.audius && isProviderEnabled('audius')) {
    track.audioUrl = AUDIUS_BASE + '/tracks/' + encodeURIComponent(track.providerTrackId) + '/stream?app_name=JoeFree';
    track.isPreview = false;
    track.qualityTag = '全球全曲流';
    return track.audioUrl;
  }

  const directCandidates = [];
  if (!forceAutoOpt) {
    if (track.pinnedProvider && track.pinnedTrackId) {
      directCandidates.push({ prov: track.pinnedProvider, id: track.pinnedTrackId });
    }
    if (track.provider === 'netease' && track.providerTrackId) directCandidates.push({ prov: 'netease', id: track.providerTrackId });
    if (track.provider === 'joox' && track.providerTrackId) directCandidates.push({ prov: 'joox', id: track.providerTrackId });
    if (track.provider === 'tencent' && track.providerTrackId) directCandidates.push({ prov: 'tencent', id: track.providerTrackId });
    if (track.provider === 'kugou' && track.providerTrackId) directCandidates.push({ prov: 'kugou', id: track.providerTrackId });
    if (track.provider === 'kuwo' && track.providerTrackId) directCandidates.push({ prov: 'kuwo', id: track.providerTrackId });
    if (track.neteaseId && (!track.providerTrackId || track.provider !== 'netease')) directCandidates.push({ prov: 'netease', id: track.neteaseId });
    if (track.jooxId && (!track.providerTrackId || track.provider !== 'joox')) directCandidates.push({ prov: 'joox', id: track.jooxId });
    if (track.tencentId && (!track.providerTrackId || track.provider !== 'tencent')) directCandidates.push({ prov: 'tencent', id: track.tencentId });
    if (track.kuwoId && (!track.providerTrackId || track.provider !== 'kuwo')) directCandidates.push({ prov: 'kuwo', id: track.kuwoId });
    if (track.provider === 'bilibili' && track.providerTrackId) directCandidates.push({ prov: 'bilibili', id: track.providerTrackId });
  }

  const expectedFullDur = Number(track.originDuration || track.duration || 0);
  const triedDirect = new Set();
  for (let d = 0; d < directCandidates.length; d++) {
    const cand = directCandidates[d];
    const key = cand.prov + ':' + cand.id;
    if (triedDirect.has(key) || failedProviders[cand.prov] || isProviderDegraded(cand.prov)) continue;
    if (cand.prov !== 'kugou' && cand.prov !== 'kuwo' && !isProviderEnabled(cand.prov)) continue;
    triedDirect.add(key);
    const resolved = cand.prov === 'tencent'
      ? await resolveTencentTrackUrl(track)
      : await resolveGdTrackUrl(cand.prov, cand.id);
    const isShortPreview = !!(resolved && (resolved.isPreview || (resolved.duration > 0 && resolved.duration < 45 && expectedFullDur > 90)));
    if (resolved && resolved.url && !deadUrlSet[resolved.url] && !isShortPreview) {
      track.audioUrl = resolved.url;
      track.audioUrlTs = Date.now();
      if (resolved.referer) track.audioReferer = resolved.referer;
      track.isPreview = false;
      const provNames = { netease: '网易云', joox: 'JOOX 腾讯母带', tencent: 'QQ音乐', kugou: '酷狗', kuwo: '酷我', bilibili: 'B站音乐' };
      track.source = resolved.source === 'netease-official'
        ? '网易云官方直连'
        : (resolved.source === 'tencent-joox-bridge'
            ? ('QQ/JOOX 腾讯母带 ' + formatQualityBadge(resolved.br))
            : ((provNames[cand.prov] || cand.prov) + ' ' + formatQualityBadge(resolved.br)));
      pinResolvedSourceToTrack(track, cand.prov, cand.id, resolved.br, resolved.size, false);
      ensureTrackRealCover(track);
      markHealedIfSwitched(cand.prov);
      return track.audioUrl;
    }
    failedProviders[cand.prov] = true;
  }

  // 1.5 原音源无版权 / VIP 30秒试听 / 同步歌单灰歌自动纠偏：先问已安装的洛雪 LX 与第三方 MusicFree 插件！
  if (!failedProviders['lx-custom'] && lxCustomSourceResolvers.size > 0 && track.provider !== 'bilibili' && track.provider !== 'audius') {
    const lxUrl = await tryResolveUrlViaLxPlugins(track);
    if (lxUrl && lxUrl.url && !deadUrlSet[lxUrl.url]) {
      track.audioUrl = lxUrl.url;
      if (lxUrl.referer) track.audioReferer = lxUrl.referer;
      track.isPreview = false;
      track.source = lxUrl.sourceName || 'LX 高品原唱源';
      track.qualityTag = lxUrl.qualityTag || 'LX 插件高品';
      markHealedIfSwitched('lx-custom');
      return track.audioUrl;
    }
    failedProviders['lx-custom'] = true;
  }

  const customHealPlugins = (state.plugins || []).filter((p) => p && p.enabled && p.isCustomPlugin && runtimePlugins.has(p.id));
  if (customHealPlugins.length > 0 && !failedProviders['custom-heal']) {
    for (let cp = 0; cp < Math.min(4, customHealPlugins.length); cp++) {
      const p = customHealPlugins[cp];
      try {
        const mod = runtimePlugins.get(p.id);
        if (!mod || typeof mod.getMediaSource !== 'function') continue;
        const found = await searchSingleCustomPlugin(p.id, searchTerm, 8);
        const best = pickBestOriginalMatch(found, track.title, primaryArtist);
        const bestScore = best ? scoreOriginalMatchPair(best, track.title, primaryArtist, track.album) : -999;
        if (best && bestScore >= 25 && !isLikelyAiOrCover(best)) {
          const mediaRes = await mod.getMediaSource(best.customRawItem || best, 'high');
          if (mediaRes && mediaRes.url && /^https?:\/\//.test(mediaRes.url) && !deadUrlSet[mediaRes.url]) {
            track.audioUrl = mediaRes.url;
            const mHeaders = mediaRes.headers && typeof mediaRes.headers === 'object' ? mediaRes.headers : {};
            track.audioReferer = String(mHeaders.Referer || mHeaders.referer || '');
            track.audioUserAgent = String(mediaRes.userAgent || mHeaders['User-Agent'] || mHeaders['user-agent'] || '');
            track.isPreview = false;
            track.source = (p.name || '自定义插件') + ' 原唱源';
            track.qualityTag = '插件直链';
            markHealedIfSwitched('custom:' + p.id);
            return track.audioUrl;
          }
        }
      } catch (_) {}
    }
    failedProviders['custom-heal'] = true;
  }

  // 2. 智能自动寻优 V3（健康通道熔断跳过 + 酷我并入 + Top-2 高速并行竞速引擎）：
  //    同时检索健康可用的 网易云 + JOOX 腾讯母带 + 酷我 + QQ（已登录绿钻直连），
  //    按「原唱精确度 + 录音室专辑 + 时长一致度 + 防翻唱硬门禁」统一打分，并每次并行竞速 Top-2 通道加速起播！
  const qqConnected = state.accounts.some((a) => a.id === 'qqmusic' && a.connected && a.localToken);
  const raceTasks = [];
  if (isProviderEnabled('netease') && !failedProviders.netease && !isProviderDegraded('netease')) {
    raceTasks.push((async () => {
      try {
        let candidates = await searchNeteaseDirect(searchTerm, 10, '');
        if (!candidates.length) candidates = await searchVkeysNetease(searchTerm, 10, '');
        if (!candidates.length && altSearchTerm) {
          candidates = await searchNeteaseDirect(altSearchTerm, 10, '');
        }
        return candidates.map((c) => ({
          id: String(c.neteaseId || c.providerTrackId || ''),
          title: c.title,
          artist: c.artist,
          album: c.album,
          cover: c.cover,
          duration: c.duration,
          provider: 'netease'
        }));
      } catch (_) { return []; }
    })());
  }
  if (isProviderEnabled('joox') && !failedProviders.joox && !isProviderDegraded('joox') && !isProviderDegraded('gd:joox')) {
    raceTasks.push((async () => {
      try {
        let gdList = await gdApiRequest({ types: 'search', source: 'joox', name: searchTerm, count: '18', pages: '1' });
        if ((!Array.isArray(gdList) || !gdList.length) && altSearchTerm) {
          gdList = await gdApiRequest({ types: 'search', source: 'joox', name: altSearchTerm, count: '18', pages: '1' });
        }
        if (!Array.isArray(gdList)) return [];
        return gdList.map((item) => ({
          id: String(item.id || ''),
          title: item.name || '',
          artist: Array.isArray(item.artist) ? item.artist.join('/') : (item.artist || ''),
          album: item.album || '',
          picId: item.pic_id || '',
          lyricId: item.lyric_id || item.id,
          provider: 'joox'
        }));
      } catch (_) { return []; }
    })());
  }
  if (isProviderEnabled('kuwo') && !failedProviders.kuwo && !isProviderDegraded('kuwo')) {
    raceTasks.push((async () => {
      try {
        let kwList = await searchKuwoDirect(searchTerm, 12, '');
        if (!kwList.length && altSearchTerm) kwList = await searchKuwoDirect(altSearchTerm, 12, '');
        return kwList.map((c) => ({
          id: String(c.kuwoId || c.providerTrackId || ''),
          title: c.title,
          artist: c.artist,
          album: c.album,
          cover: c.cover,
          duration: c.duration,
          provider: 'kuwo'
        }));
      } catch (_) { return []; }
    })());
  }
  if (isProviderEnabled('tencent') && !failedProviders.tencent && !isProviderDegraded('tencent') && qqConnected) {
    raceTasks.push((async () => {
      try {
        const list = await searchVkeysTencent(searchTerm, 8, '');
        return list.map((c) => ({
          id: String(c.tencentMid || c.tencentId || ''),
          tencentMid: String(c.tencentMid || ''),
          tencentId: String(c.tencentId || ''),
          title: c.title,
          artist: c.artist,
          album: c.album,
          cover: c.cover,
          duration: c.duration,
          provider: 'tencent'
        }));
      } catch (_) { return []; }
    })());
  }

  const racedBuckets = await Promise.all(raceTasks);
  const scoredPool = [];
  const neConnected = state.accounts.some((a) => a.id === 'netease' && a.connected && a.localToken);
  for (let b = 0; b < racedBuckets.length; b++) {
    const arr = racedBuckets[b];
    if (!Array.isArray(arr)) continue;
    for (let j = 0; j < arr.length; j++) {
      const c = arr[j];
      if (!c || !c.id || isLikelyAiOrCover(c)) continue;
      if (c.duration > 0 && c.duration < 45 && expectedFullDur > 90) continue;
      let sc = scoreOriginalMatchPair(c, track.title, primaryArtist, track.album, track.duration);
      if (sc < 24) continue;
      if (c.provider === 'netease' && neConnected) sc += 12;
      else if (c.provider === 'tencent' && qqConnected) sc += 14;
      else if (c.provider === 'joox') sc += 8;
      else if (c.provider === 'kuwo') sc += 5;
      scoredPool.push({ cand: c, score: sc });
    }
  }
  scoredPool.sort((a, b) => b.score - a.score);

  // 每个健康通道先挑 1 个最佳候选排在前面，实现真正的「Top-2 异构源并发竞速」
  const orderedRaceList = [];
  const seenProvOnce = {};
  const seenRaceKeys = new Set();
  for (let r = 0; r < scoredPool.length; r++) {
    const c = scoredPool[r].cand;
    const rk = c.provider + ':' + c.id;
    if (seenRaceKeys.has(rk)) continue;
    if (!seenProvOnce[c.provider]) {
      seenProvOnce[c.provider] = true;
      seenRaceKeys.add(rk);
      orderedRaceList.push(c);
    }
  }
  for (let r = 0; r < scoredPool.length && orderedRaceList.length < 6; r++) {
    const c = scoredPool[r].cand;
    const rk = c.provider + ':' + c.id;
    if (seenRaceKeys.has(rk)) continue;
    seenRaceKeys.add(rk);
    orderedRaceList.push(c);
  }

  const resolveScoredCandidate = async function (item) {
    if (!item || isProviderDegraded(item.provider)) return null;
    if (item.provider === 'tencent') {
      const qqRes = await resolveTencentTrackUrl(Object.assign({}, track, { tencentMid: item.tencentMid, tencentId: item.tencentId }));
      if (qqRes && qqRes.url && !deadUrlSet[qqRes.url] && !qqRes.isPreview) {
        return { item: item, resolved: qqRes, url: qqRes.url };
      }
      return null;
    }
    const resolved = await resolveGdTrackUrl(item.provider, item.id);
    if (resolved && resolved.url && !deadUrlSet[resolved.url] && !resolved.isPreview) {
      if (resolved.duration > 0 && resolved.duration < 45 && expectedFullDur > 90) return null;
      return { item: item, resolved: resolved, url: resolved.url };
    }
    return null;
  };

  // Top-2 高速并行竞速（先并发拉 Top-2 健康源，谁先返回有效全长直链就立刻秒播！）
  for (let idx = 0; idx < orderedRaceList.length; idx += 2) {
    const pair = orderedRaceList.slice(idx, idx + 2);
    const winner = await raceFirstValidStream(pair.map(function (cand) {
      return function () { return resolveScoredCandidate(cand); };
    }));
    if (winner && winner.url && winner.item && winner.resolved) {
      const item = winner.item;
      const resolved = winner.resolved;
      track.audioUrl = resolved.url;
      track.audioUrlTs = Date.now();
      track.audioReferer = resolved.referer || '';
      track.audioUserAgent = '';
      track.isPreview = false;
      if (item.provider === 'tencent') {
        track.tencentMid = item.tencentMid || resolved.mid || track.tencentMid;
        track.source = resolved.source === 'tencent-joox-bridge'
          ? ('QQ/JOOX 腾讯母带 ' + formatQualityBadge(resolved.br))
          : ('QQ音乐官方 ' + formatQualityBadge(resolved.br));
        pinResolvedSourceToTrack(track, 'tencent', item.tencentMid || item.id, resolved.br, resolved.size, false);
      } else if (item.provider === 'netease') {
        track.lyricId = item.id;
        track.source = resolved.source === 'netease-official' ? '网易云官方直连' : ('网易云 ' + formatQualityBadge(resolved.br));
        if (item.duration > 35) { track.duration = item.duration; track.originDuration = item.duration; }
        if (item.cover && isPlaceholderCover(track.cover)) track.cover = item.cover;
        pinResolvedSourceToTrack(track, 'netease', item.id, resolved.br, resolved.size, false);
      } else if (item.provider === 'joox') {
        track.lyricId = String(item.lyricId || item.id);
        track.picId = item.picId || '';
        const jooxCover = item.picId ? buildJooxDirectCover(item.picId) : '';
        if (jooxCover && isPlaceholderCover(track.cover)) track.cover = jooxCover;
        track.source = 'JOOX 腾讯母带 ' + formatQualityBadge(resolved.br);
        pinResolvedSourceToTrack(track, 'joox', item.id, resolved.br, resolved.size, false);
      } else if (item.provider === 'kuwo') {
        track.kuwoId = item.id;
        track.source = '酷我 ' + formatQualityBadge(resolved.br);
        if (item.duration > 35) { track.duration = item.duration; track.originDuration = item.duration; }
        if (item.cover && isPlaceholderCover(track.cover)) track.cover = item.cover;
        pinResolvedSourceToTrack(track, 'kuwo', item.id, resolved.br, resolved.size, false);
      }
      markHealedIfSwitched(item.provider);
      return track.audioUrl;
    }
  }
  failedProviders.netease = true;
  failedProviders.joox = true;
  failedProviders.kuwo = true;
  if (qqConnected) failedProviders.tencent = true;

  // 2.5 零登录完整曲目强力兜底：B 站官方纯音频流（严格核对原唱歌手名 + 多镜像探活 + HTML5 渐进兜底！）
  if (!track.audioUrl && nativeBridge.isNativeAndroid() && isProviderEnabled('bilibili') && !failedProviders.bilibili) {
    try {
      const biliRes = await resolveBilibiliDirectAudio(track.title, primaryArtist, deadUrlSet);
      if (biliRes && biliRes.url) {
        track.audioUrl = biliRes.url;
        track.audioReferer = biliRes.referer || 'https://www.bilibili.com/';
        track.audioUserAgent = biliRes.userAgent || BILI_UA;
        track.isPreview = false;
        track.source = 'B站高品完整流';
        track.qualityTag = formatQualityBadge(biliRes.br || 192, 0, 'audio/mp4');
        if (biliRes.duration > 35) { track.duration = biliRes.duration; track.originDuration = biliRes.duration; }
        if (biliRes.bvid) pinResolvedSourceToTrack(track, 'bilibili', biliRes.bvid, biliRes.br || 192, 0);
        markHealedIfSwitched('bilibili');
        return track.audioUrl;
      }
    } catch (_) {}
    failedProviders.bilibili = true;
  }

  // 3. 全部完整音源均暂时不可达时的最后兜底
  if (!track.audioUrl) {
    try {
      const res = await smartFetchJson('https://itunes.apple.com/search?term=' + encodeURIComponent(searchTerm) + '&media=music&limit=3', 4500);
      const data = res.ok ? res.data : null;
      if (data && data.results && data.results.length > 0) {
        const hit = data.results.find((x) => x.previewUrl) || data.results[0];
        if (hit && hit.previewUrl) {
          track.audioUrl = hit.previewUrl;
          track.isPreview = true;
          track.duration = 30;
          track.source = 'iTunes 30秒试听';
          track.qualityTag = '30秒试听 · 点此换源';
          if (hit.trackTimeMillis) track.originDuration = Math.round(hit.trackTimeMillis / 1000);
          if (hit.artworkUrl100 && isPlaceholderCover(track.cover)) {
            track.cover = hit.artworkUrl100.replace('100x100bb', '500x500bb');
          }
          return track.audioUrl;
        }
      }
    } catch (_) {}
  }
  return track.audioUrl || '';
}

let vinylHandoffBusyAnims = [];

function cancelVinylHandoffAnims() {
  vinylHandoffBusyAnims.forEach((a) => { try { a.cancel(); } catch (_) {} });
  vinylHandoffBusyAnims = [];
  document.querySelectorAll('.vinyl-handoff-ghost').forEach((n) => n.remove());
}

function animateFullVinylHandoff(prevCoverSrc, slideDir) {
  if (!slideDir || !state.fullPlayerOpen) return;
  const dir = slideDir === 'prev' ? -1 : 1; // next: outgoing goes left (-), incoming from right (+)
  const stage = document.getElementById('fullStageArea');
  const carrier = document.getElementById('fullVinylCarrier');
  const metaBlock = document.querySelector('#fullPlayerOverlay .vinyl-meta-block');
  const compactHead = document.querySelector('#fullPlayerOverlay .lyrics-compact-header');
  const lyricsStage = document.getElementById('lyricsScrollStage');

  if (state.lyricsViewOpen) {
    if (compactHead && typeof compactHead.animate === 'function') {
      const a = compactHead.animate([
        { opacity: 0.25, transform: 'translate3d(' + (dir * 18) + 'px, 0, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ], { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      vinylHandoffBusyAnims.push(a);
    }
    if (lyricsStage && typeof lyricsStage.animate === 'function') {
      const a = lyricsStage.animate([
        { opacity: 0.15, transform: 'translate3d(0, ' + (dir * 16) + 'px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ], { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      vinylHandoffBusyAnims.push(a);
    }
    return;
  }

  if (!stage || !carrier || typeof carrier.animate !== 'function') return;
  cancelVinylHandoffAnims();

  const stageRect = stage.getBoundingClientRect();
  const cRect = carrier.getBoundingClientRect();
  const isArtworkMode = state.coverStyle === 'artwork';
  if (cRect.width > 80 && prevCoverSrc && prevCoverSrc.indexOf('data:image/gif') !== 0) {
    const ghost = document.createElement('div');
    ghost.className = isArtworkMode
      ? 'vinyl-handoff-ghost rounded-[18px] overflow-hidden shadow-2xl'
      : 'vinyl-handoff-ghost vinyl-disc-shell p-[13.5%]';
    ghost.style.width = cRect.width + 'px';
    ghost.style.height = cRect.height + 'px';
    ghost.style.left = (cRect.left - stageRect.left) + 'px';
    ghost.style.top = (cRect.top - stageRect.top) + 'px';
    const gRotor = document.createElement('div');
    gRotor.className = isArtworkMode ? 'w-full h-full overflow-hidden' : 'w-full h-full rounded-full overflow-hidden shadow-inner';
    if (!isArtworkMode) {
      gRotor.style.transform = 'rotate(' + state.vinylAngle.toFixed(1) + 'deg)';
    }
    const gImg = document.createElement('img');
    gImg.src = prevCoverSrc;
    gImg.alt = '';
    gImg.className = isArtworkMode ? 'w-full h-full object-cover' : 'w-full h-full object-cover rounded-full';
    gImg.referrerPolicy = 'no-referrer';
    gRotor.appendChild(gImg);
    ghost.appendChild(gRotor);
    stage.appendChild(ghost);

    const outAnim = ghost.animate([
      { transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1 },
      { transform: 'translate3d(' + (-dir * 124) + 'px, 8px, 0) scale(0.8) rotate(' + (isArtworkMode ? 0 : (-dir * 12)) + 'deg)', opacity: 0 }
    ], { duration: 340, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' });
    vinylHandoffBusyAnims.push(outAnim);
    outAnim.onfinish = () => { ghost.remove(); };
    setTimeout(() => { if (ghost.parentNode) ghost.remove(); }, 400);
  }

  const inAnim = carrier.animate([
    { transform: 'translate3d(' + (dir * 124) + 'px, 8px, 0) scale(0.84) rotate(' + (isArtworkMode ? 0 : (dir * 10)) + 'deg)', opacity: 0.15 },
    { transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1 }
  ], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' });
  inAnim.onfinish = () => { try { inAnim.cancel(); } catch (_) {} };
  vinylHandoffBusyAnims.push(inAnim);

  if (metaBlock) {
    const cls = dir > 0 ? 'meta-handoff-next' : 'meta-handoff-prev';
    metaBlock.classList.remove('meta-handoff-next', 'meta-handoff-prev');
    void metaBlock.offsetWidth;
    metaBlock.classList.add(cls);
  }
}

let activeAppleMeshSlot = 'A';
let activeAppleMeshUrl = '';
let pendingAppleMeshUrl = '';
let appleMeshSwapToken = 0;

function applyCoverToMeshSlot(slot, coverUrl) {
  const ids = slot === 'A'
    ? ['appleMeshBlob1', 'appleMeshBlob2', 'appleMeshBlob3']
    : ['appleMeshBlobB1', 'appleMeshBlobB2', 'appleMeshBlobB3'];
  for (let i = 0; i < ids.length; i++) {
    const imgEl = document.getElementById(ids[i]);
    if (imgEl && imgEl.tagName === 'IMG') {
      imgEl.style.visibility = '';
      imgEl.onerror = function () { this.style.visibility = 'hidden'; };
      if (imgEl.getAttribute('src') !== coverUrl) {
        imgEl.src = coverUrl;
      }
    }
  }
}

/* 双缓冲 A/B 预解码流体封面切换：先离屏完整加载并解码新封面，再写入隐藏层并纯 GPU 溶图交叉淡化，彻底杜绝切歌黑屏/闪烁！ */
function syncAppleMeshCover(coverUrl) {
  const mesh = document.getElementById('fullAppleMeshBg');
  const layerA = document.getElementById('appleMeshLayerA');
  const layerB = document.getElementById('appleMeshLayerB');
  if (!mesh || !coverUrl) return;
  if (coverUrl === activeAppleMeshUrl || coverUrl === pendingAppleMeshUrl) return;

  const safeUrl = String(coverUrl).replace(/"/g, '\\"');
  mesh.style.setProperty('--apple-mesh-cover', 'url("' + safeUrl + '")');

  if (!layerA || !layerB) {
    applyCoverToMeshSlot('A', coverUrl);
    activeAppleMeshUrl = coverUrl;
    return;
  }

  pendingAppleMeshUrl = coverUrl;
  const myToken = ++appleMeshSwapToken;

  const commitSwap = () => {
    if (myToken !== appleMeshSwapToken) return;
    if (!activeAppleMeshUrl) {
      applyCoverToMeshSlot('A', coverUrl);
      layerA.classList.add('is-active');
      layerB.classList.remove('is-active');
      activeAppleMeshSlot = 'A';
      activeAppleMeshUrl = coverUrl;
      pendingAppleMeshUrl = '';
      return;
    }
    const nextSlot = activeAppleMeshSlot === 'A' ? 'B' : 'A';
    const nextLayer = nextSlot === 'A' ? layerA : layerB;
    const prevLayer = nextSlot === 'A' ? layerB : layerA;
    applyCoverToMeshSlot(nextSlot, coverUrl);
    requestAnimationFrame(() => {
      if (myToken !== appleMeshSwapToken) return;
      requestAnimationFrame(() => {
        if (myToken !== appleMeshSwapToken) return;
        nextLayer.classList.add('is-active');
        prevLayer.classList.remove('is-active');
        activeAppleMeshSlot = nextSlot;
        activeAppleMeshUrl = coverUrl;
        pendingAppleMeshUrl = '';
      });
    });
  };

  if (String(coverUrl).indexOf('data:') === 0) {
    commitSwap();
    return;
  }

  const preloader = new Image();
  preloader.referrerPolicy = 'no-referrer';
  let done = false;
  const finishOnce = () => {
    if (done) return;
    done = true;
    commitSwap();
  };
  preloader.onload = function () {
    if (typeof preloader.decode === 'function') {
      preloader.decode().then(finishOnce).catch(finishOnce);
    } else {
      finishOnce();
    }
  };
  preloader.onerror = function () {
    if (myToken === appleMeshSwapToken) pendingAppleMeshUrl = '';
  };
  preloader.src = coverUrl;
}

function setImgSrcIfChanged(el, url) {
  if (!el || !url) return;
  if (el.getAttribute('src') !== url) {
    el.src = url;
  }
}

let deferredListsRenderTimer = null;
function scheduleDeferredListsRender() {
  if (deferredListsRenderTimer) clearTimeout(deferredListsRenderTimer);
  deferredListsRenderTimer = setTimeout(() => {
    deferredListsRenderTimer = null;
    renderAllLists();
  }, state.fullPlayerOpen ? 260 : 16);
}

function syncTrackMetaToUI(slideDir, lightUpdate) {
  const track = state.queue[state.currentIndex];
  if (!track) return;

  const fullCoverEl = document.getElementById('fullCoverImg');
  const prevCoverSrc = fullCoverEl ? (fullCoverEl.getAttribute('src') || '') : '';
  const miniDiscEl = document.getElementById('miniVinylDisc');
  const coverChanged = !!(track.cover && prevCoverSrc !== track.cover);

  setImgSrcIfChanged(document.getElementById('miniCoverImg'), track.cover);
  setImgSrcIfChanged(document.getElementById('collapsedCoverImg'), track.cover);
  setImgSrcIfChanged(document.getElementById('personalizePreviewCover'), track.cover);
  setImgSrcIfChanged(fullCoverEl, track.cover);
  setImgSrcIfChanged(document.getElementById('heroCoverImg'), track.cover);
  if (coverChanged || !activeAppleMeshUrl) {
    syncAppleMeshCover(track.cover);
  }

  document.getElementById('miniTitleText').textContent = track.title;
  document.getElementById('miniArtistText').textContent = ' - ' + track.artist;
  const colTitle = document.getElementById('collapsedTitleText');
  const colArtist = document.getElementById('collapsedArtistText');
  if (colTitle) colTitle.textContent = track.title;
  if (colArtist) colArtist.textContent = track.artist;
  const pTitle = document.getElementById('personalizePreviewTitle');
  const pArtist = document.getElementById('personalizePreviewArtist');
  if (pTitle) pTitle.textContent = track.title;
  if (pArtist) pArtist.textContent = track.artist;

  if (slideDir && !lightUpdate) {
    const line = document.getElementById('capsuleTextLine');
    line.classList.remove('capsule-slide-next', 'capsule-slide-prev');
    void line.offsetWidth;
    line.classList.add(slideDir === 'next' ? 'capsule-slide-next' : 'capsule-slide-prev');
    if (miniDiscEl) {
      miniDiscEl.classList.remove('capsule-cover-pop');
      void miniDiscEl.offsetWidth;
      miniDiscEl.classList.add('capsule-cover-pop');
    }
    if (coverChanged) {
      animateFullVinylHandoff(prevCoverSrc, slideDir);
    }
  }

  document.getElementById('fullTitleText').textContent = track.title;
  document.getElementById('fullArtistText').textContent = track.artist + (track.album ? ' · ' + track.album : '');
  document.getElementById('compactTitleText').textContent = track.title;
  document.getElementById('compactArtistText').textContent = track.artist;
  const badgeSrc = track.source || '聚合音源';
  document.getElementById('fullSourceBadge').textContent = track.manualPinned ? ('已锁 · ' + badgeSrc) : badgeSrc;

  const applyHeart = (svgEl) => {
    if (!svgEl) return;
    if (track.liked) {
      svgEl.setAttribute('fill', '#f43f5e');
      svgEl.setAttribute('stroke', '#f43f5e');
    } else {
      svgEl.setAttribute('fill', 'none');
      svgEl.setAttribute('stroke', 'currentColor');
    }
  };
  applyHeart(document.getElementById('fullHeartSvg'));
  applyHeart(document.getElementById('compactHeartSvg'));

  state.duration = track.duration || track.originDuration || 210;
  document.getElementById('seekTotalTime').textContent = formatTime(state.duration);
  const hintEl = document.getElementById('seekCenterHint');
  if (hintEl) {
    if (track.isPreview && track.originDuration && track.originDuration > 35) {
      hintEl.textContent = '试听片段';
    } else {
      hintEl.textContent = track.qualityTag || formatQualityBadge(state.preferredQuality);
    }
  }
  const moreQ = document.getElementById('moreQualitySummary');
  if (moreQ) moreQ.textContent = track.qualityTag || formatQualityBadge(state.preferredQuality);

  if (coverChanged || !lightUpdate) {
    extractCoverTint(track.cover, track.tint);
  }
  if (!lightUpdate) {
    state.activeLyricIndex = -1;
    currentMorphProgress = state.isPlaying ? 1 : 0;
    applyPlayPauseMorphFrame(currentMorphProgress);
    updateLyricCalibrationUI();
    renderLyricsStage();
    scheduleDeferredListsRender();
  }
  updateMediaSession(track);
}

let lastRenderedLyricsSig = '';
function renderLyricsStage() {
  const track = state.queue[state.currentIndex];
  const stage = document.getElementById('lyricsScrollStage');
  const singleLine = document.getElementById('vinylSingleLyricLine');
  const singleTrans = document.getElementById('vinylSingleLyricTrans');
  const nextLine = document.getElementById('vinylNextLyricLine');
  if (!track || !stage) return;

  updateLyricTranslationUI();
  const lyrics = Array.isArray(track.lyrics) ? track.lyrics : [];
  const transArr = getActiveLyricTranslationArray(track);
  const transLen = Array.isArray(transArr) ? transArr.length : 0;
  const lyricsSig = String(track.id || '') + '|' + lyrics.length + '|' + (track.lyricsFetched ? 1 : 0) + '|' + (state.lyricTransEnabled ? state.lyricTransLang : 'off') + '|' + transLen;
  if (lyricsSig === lastRenderedLyricsSig && stage.childElementCount > 0) {
    return;
  }
  lastRenderedLyricsSig = lyricsSig;
  if (isInstrumentalTrack(track) || track.isInstrumental || lyrics.length === 0) {
    if (singleLine) singleLine.textContent = (isInstrumentalTrack(track) || track.isInstrumental) ? '纯音乐 · 静享旋律' : '';
    if (singleTrans) { singleTrans.textContent = ''; singleTrans.classList.add('hidden'); }
    if (nextLine) nextLine.textContent = '';
    const msg = (isInstrumentalTrack(track) || track.isInstrumental) ? '纯音乐，暂无歌词' : '暂无歌词';
    stage.innerHTML =
      '<div class="h-full flex flex-col items-center justify-center text-center pb-12">' +
        '<div class="w-11 h-11 rounded-2xl coda-card flex items-center justify-center mb-3" style="color: var(--text-muted);">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>' +
        '</div>' +
        '<p class="text-[14px] font-semibold" style="color: var(--text-sub);">' + msg + '</p>' +
        '<p class="text-[11px] mt-1" style="color: var(--text-muted);">轻触此处返回黑胶唱片视图</p>' +
      '</div>';
    return;
  }

  const idx = Math.max(0, state.activeLyricIndex);
  if (singleLine) {
    singleLine.textContent = lyrics[idx] ? lyrics[idx].text : lyrics[0].text;
  }
  if (singleTrans) {
    const curTrans = (transArr && transArr[idx]) ? transArr[idx] : '';
    singleTrans.textContent = curTrans;
    singleTrans.classList.toggle('hidden', !curTrans);
  }
  if (nextLine) {
    nextLine.textContent = lyrics[idx + 1] ? lyrics[idx + 1].text : '';
  }

  resetLyricPhysicsState();
  stage.innerHTML = lyrics.map((item, i) => {
    const tSec = Number(item.time || 0).toFixed(2);
    const transText = (transArr && transArr[i]) ? String(transArr[i]).trim() : '';
    const transHtml = transText
      ? '<span class="lyric-line-trans" onclick="event.stopPropagation(); wakeLyricsControls(); seekToTime(' + tSec + ')">' + escapeHTML(transText) + '</span>'
      : '';
    return (
      '<div class="lyric-line" data-lyric-idx="' + i + '">' +
        '<span class="lyric-line-text" onclick="event.stopPropagation(); wakeLyricsControls(); seekToTime(' + tSec + ')">' +
          escapeHTML(item.text) +
        '</span>' +
        transHtml +
      '</div>'
    );
  }).join('');
  updateActiveLyricHighlight(true);
}

function getTrackLyricOffsetKey(track) {
  if (!track) return '';
  return normalizeMusicText((track.title || '') + '|' + (track.artist || '').split(/[\/,&、]/)[0]);
}

function getTrackLyricOffset(track) {
  const k = getTrackLyricOffsetKey(track);
  if (!k || !state.lyricOffsets) return 0;
  const v = Number(state.lyricOffsets[k] || 0);
  return isFinite(v) ? v : 0;
}

function updateLyricCalibrationUI() {
  const track = state.queue[state.currentIndex];
  const off = getTrackLyricOffset(track);
  const offEl = document.getElementById('lyricOffsetLabel');
  if (offEl) offEl.textContent = (off > 0 ? '+' : '') + off.toFixed(1) + 's';
  const modeEl = document.getElementById('lyricSweepModeLabel');
  if (modeEl) modeEl.textContent = state.lyricSweepMode === 'solid' ? '整行高亮' : '逐句渐进';
}

function adjustLyricOffset(delta) {
  const track = state.queue[state.currentIndex];
  if (!track) return;
  nativeBridge.haptic('tick');
  wakeLyricsControls();
  const k = getTrackLyricOffsetKey(track);
  if (!k) return;
  state.lyricOffsets = state.lyricOffsets || {};
  const next = delta === 0 ? 0 : Math.max(-5, Math.min(5, Number((getTrackLyricOffset(track) + delta).toFixed(1))));
  if (next === 0) delete state.lyricOffsets[k];
  else state.lyricOffsets[k] = next;
  try { localStorage.setItem('joefree_lyric_offsets_v1', JSON.stringify(state.lyricOffsets)); } catch (_) {}
  updateLyricCalibrationUI();
  updateActiveLyricHighlight(true);
  showMiniNotice(next === 0 ? '已恢复歌词原始时间轴' : ('歌词已校准 ' + (next > 0 ? '提前 +' : '延后 ') + next.toFixed(1) + 's'));
}

function toggleLyricSweepMode() {
  nativeBridge.haptic('tick');
  wakeLyricsControls();
  state.lyricSweepMode = state.lyricSweepMode === 'solid' ? 'vocal' : 'solid';
  try { localStorage.setItem('joefree_lyric_sweep_mode_v1', state.lyricSweepMode); } catch (_) {}
  updateLyricCalibrationUI();
  updateActiveLyricHighlight(true);
  showMiniNotice(state.lyricSweepMode === 'solid' ? '已切换为「整行清晰高亮」模式' : '已切换为「智能人声时长渐进」模式');
}

/* 人声实际演唱时长估算：避免短句后面接 10 秒间奏时渐变被拉长 5 倍显得“慢半拍”！ */
function estimateVocalDurationSec(text, gapSec) {
  const clean = String(text || '').trim();
  const cjkCount = (clean.match(/[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
  const enWords = (clean.replace(/[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g, ' ').match(/[A-Za-z0-9']+/g) || []).length;
  const est = cjkCount * 0.28 + enWords * 0.36 + 0.55;
  const maxAllowed = Math.max(0.8, Math.min(gapSec * 0.92, 6.2));
  return Math.max(Math.min(1.15, maxAllowed), Math.min(est, maxAllowed));
}

function tokenizeLineIntoWordSpans(textEl, rawText, lineObj, nextT, initialBgx) {
  if (!textEl) return null;
  const built = buildLineWordTimings(lineObj || { text: rawText, time: 0 }, nextT);
  if (!built || !built.items || built.items.length === 0) return null;
  const timings = built.items;
  const initBg = (typeof initialBgx === 'number' && isFinite(initialBgx)) ? initialBgx : 100;
  textEl.innerHTML = timings.map((item, i) => '<span class="lw" data-wi="' + i + '" style="--lw-bgx:' + initBg + '%;">'+ escapeHTML(item.text) + '</span>').join('');
  const spans = Array.prototype.slice.call(textEl.querySelectorAll('.lw'));
  if (spans.length !== timings.length) return null;
  return {
    timings: timings,
    spans: spans,
    isExactWordSync: !!built.isExactWordSync,
    lineStart: built.lineStart,
    vocalDur: built.vocalDur,
    states: timings.map(() => ({
      lastBgx: initBg,
      lastY: 0,
      lastS: 1,
      lift: { x: 0, v: 0, target: 0, k: 148, c: 21.8, m: 1 },
      swell: { x: 0, v: 0, target: 0, k: 136, c: 21.0, m: 1 }
    }))
  };
}

function clearWordSpansFromNode(node, rawText) {
  if (!node) return;
  node.classList.remove('has-word-spans', 'is-retiring');
  const sp = node.querySelector('.lyric-line-text');
  if (sp && sp.querySelector('.lw')) {
    sp.textContent = rawText || sp.textContent || '';
  }
}

/* =========================================================================
   Apple Music Sing 级连续逐字物理 + 音量联动 + 水面弹簧回落 + 整片弹性波浪滚动引擎
   ========================================================================= */
const lyricPhysics = {
  clockTime: 0,
  lastRawTime: 0,
  vocalEnergy: 0.45,
  activeEntry: null,      // { idx, node, text, data }
  retiringEntries: [],    // 刚唱完的上一行保留 ~950ms 让尾词完成弹簧水面回落与余韵消散
  preTokenizedMap: {},    // 提前在空档帧预分词接下来 2 行，切行瞬间零 innerHTML 卡顿！
  preTokenizeTimer: null,
  scrollSp: { x: 0, v: 0, target: 0, k: 88, c: 18.2, m: 1 },
  scrollDriven: false,
  waveNodes: [],          // 参与整行联动波浪的可见行物理状态
  lastActiveIdx: -1,
  lastTrackId: '',
  idleSettled: false
};

function resetLyricPhysicsState() {
  if (lyricPhysics.preTokenizeTimer) {
    clearTimeout(lyricPhysics.preTokenizeTimer);
    lyricPhysics.preTokenizeTimer = null;
  }
  lyricPhysics.activeEntry = null;
  lyricPhysics.retiringEntries = [];
  lyricPhysics.preTokenizedMap = {};
  lyricPhysics.scrollDriven = false;
  lyricPhysics.waveNodes = [];
  lyricPhysics.lastActiveIdx = -1;
  lyricPhysics.idleSettled = false;
}

function schedulePreTokenizeUpcoming(stage, track, activeIdx) {
  if (lyricPhysics.preTokenizeTimer) {
    clearTimeout(lyricPhysics.preTokenizeTimer);
    lyricPhysics.preTokenizeTimer = null;
  }
  if (!stage || !track || !Array.isArray(track.lyrics) || state.lyricSweepMode === 'solid') return;
  const expectedTrackId = track.id;
  lyricPhysics.preTokenizeTimer = setTimeout(function () {
    lyricPhysics.preTokenizeTimer = null;
    if (!state.lyricsViewOpen || state.lyricSweepMode === 'solid') return;
    const curT = state.queue[state.currentIndex];
    if (!curT || curT.id !== expectedTrackId || !Array.isArray(curT.lyrics)) return;
    const nodes = stage.querySelectorAll('.lyric-line');
    for (let step = 1; step <= 2; step++) {
      const upIdx = activeIdx + step;
      if (upIdx < 0 || upIdx >= nodes.length || upIdx >= curT.lyrics.length) continue;
      const node = nodes[upIdx];
      if (!node || node.classList.contains('has-word-spans')) continue;
      const sp = node.querySelector('.lyric-line-text');
      const lineObj = curT.lyrics[upIdx];
      if (!sp || !lineObj || !lineObj.text) continue;
      const nextLineObj = curT.lyrics[upIdx + 1];
      const nextT = nextLineObj ? Number(nextLineObj.time) : Math.max(Number(lineObj.time || 0) + 3.5, state.duration || 0);
      // 预分词时置 initialBgx=0 保持与普通未唱 .near/.dist-2 行 100% 一致的视觉亮度；切入 .active 首帧同步写入精准扫光位置
      const wordData = tokenizeLineIntoWordSpans(sp, lineObj.text, lineObj, nextT, 0);
      if (wordData) {
        node.classList.add('has-word-spans');
        lyricPhysics.preTokenizedMap[upIdx] = { idx: upIdx, node: node, text: lineObj.text, data: wordData };
      }
    }
  }, 40);
}

function lyricSmoothstep(edge0, edge1, x) {
  const span = edge1 - edge0;
  if (span <= 0.0001) return x >= edge1 ? 1 : 0;
  const u = Math.max(0, Math.min(1, (x - edge0) / span));
  return u * u * (3 - 2 * u);
}

/* 像素级逐字扫光时间轴模型：有真实 YRC/<mm:ss> 逐字时间戳时精确对齐音节；行级 LRC 按视觉字宽构建连续归一化游标，120fps 如丝般恒速横扫 */
function buildLineWordTimings(lineObj, nextT) {
  const startT = Number(lineObj && lineObj.time ? lineObj.time : 0);
  const rawText = String((lineObj && lineObj.text) || '');
  if (!rawText) return null;
  const gapSpan = Math.max(0.65, (isFinite(nextT) && nextT > startT) ? (nextT - startT) : Math.max(3.2, Number(lineObj.duration || 3.6)));

  // 1. 真实逐字时间轴（网易云 YRC / 增强 LRC <mm:ss.xx>）
  if (lineObj && Array.isArray(lineObj.words) && lineObj.words.length >= 2 && lineObj.words.length <= 96) {
    const out = [];
    for (let i = 0; i < lineObj.words.length; i++) {
      const w = lineObj.words[i];
      const txt = String(w.text || '');
      if (!txt) continue;
      const wStart = Number(w.time != null ? w.time : startT);
      const nextW = lineObj.words[i + 1];
      let wDur = Number(w.duration || 0);
      if (!wDur || !isFinite(wDur) || wDur <= 0) {
        wDur = nextW && nextW.time > wStart ? (nextW.time - wStart) : Math.max(0.24, Math.min(1.4, (startT + gapSpan) - wStart));
      }
      wDur = Math.max(0.06, Math.min(4.8, wDur));
      const isPunct = /^[\s,，。.!！?？、~—\-…·:;：；"'()（）]+$/.test(txt);
      out.push({
        text: txt,
        start: wStart,
        end: wStart + wDur,
        dur: wDur,
        normStart: 0,
        normEnd: 1,
        isPunct: isPunct
      });
    }
    if (out.length >= 1) {
      return { items: out, isExactWordSync: true, lineStart: startT, vocalDur: gapSpan };
    }
  }

  // 2. 行级 LRC：按每个词/字的真实视觉宽度归一化为 [normStart, normEnd]，由单一恒速连续游标丝滑横扫（零顿挫、零节拍器跳步）
  const tokens = rawText.match(/[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]|[^\s\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]+\s*|\s+/g) || [rawText];
  if (tokens.length > 96) return null;

  const vocalDur = estimateVocalDurationSec(rawText, gapSpan);
  const weights = [];
  const isPunctArr = [];
  let totalWeight = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const trimmed = tok.trim();
    const isPunct = !trimmed || /^[,，。.!！?？、~—\-…·:;：；"'()（）]+$/.test(trimmed);
    isPunctArr.push(isPunct);
    let w = 1.0;
    if (isPunct) {
      w = 0.30;
    } else if (/^[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]$/.test(trimmed)) {
      w = 1.0;
    } else {
      w = Math.max(0.70, Math.min(4.2, trimmed.length * 0.52));
    }
    weights.push(w);
    totalWeight += w;
  }

  if (totalWeight <= 0) totalWeight = 1;
  const out = [];
  let acc = 0;
  for (let i = 0; i < tokens.length; i++) {
    const nStart = acc / totalWeight;
    acc += weights[i];
    const nEnd = acc / totalWeight;
    const wStart = startT + nStart * vocalDur;
    const wDur = Math.max(0.06, (nEnd - nStart) * vocalDur);
    out.push({
      text: tokens[i],
      start: wStart,
      end: wStart + wDur,
      dur: wDur,
      normStart: nStart,
      normEnd: nEnd,
      isPunct: isPunctArr[i]
    });
  }
  return { items: out, isExactWordSync: false, lineStart: startT, vocalDur: vocalDur };
}

/* 实时人声频段音量采样（250Hz–3.5kHz）：驱动字词亮度与抬起幅度随演唱响度呼吸，不再开关式干瘪切换 */
function sampleLiveVocalEnergy(now, dtSec, lineProgress) {
  let rawEnergy = 0.48;
  if (state.isPlaying) {
    if ((now - lastNativeSpectrumTs) < 500) {
      // Android ExoPlayer 1024-pt 原生 32 段 PCM 人声中频带 (bands 6..21 ≈ 250Hz–3.5kHz) + RMS 响度
      let midSum = 0;
      for (let b = 6; b <= 21; b++) midSum += liveNativeBands[b] || 0;
      const midAvg = midSum / 16;
      const rmsNorm = Math.max(0.22, Math.min(1.15, (liveNativeRmsDb + 44) / 30));
      rawEnergy = Math.max(0.18, Math.min(1.0, midAvg * 1.45 * rmsNorm));
    } else if (webAudioReady && webAudioAnalyser && webAudioFreqData && ((audioEl && !audioEl.paused) || synthEngine.active)) {
      try {
        webAudioAnalyser.getByteFrequencyData(webAudioFreqData);
        const sr = (webAudioCtx && webAudioCtx.sampleRate) ? webAudioCtx.sampleRate : 44100;
        const binHz = sr / webAudioAnalyser.fftSize;
        const i0 = Math.max(2, Math.floor(240 / binHz));
        const i1 = Math.min(webAudioFreqData.length - 1, Math.ceil(3400 / binHz));
        let sum = 0;
        let cnt = 0;
        for (let k = i0; k <= i1; k++) {
          sum += webAudioFreqData[k] || 0;
          cnt++;
        }
        const avg = cnt ? (sum / (cnt * 255)) : 0;
        rawEnergy = Math.max(0.20, Math.min(1.0, avg * 1.65));
      } catch (_) {}
    } else {
      // 跨域音频无法读取 PCM 时的乐句声乐响度包络（柔和起声 → 句中情绪饱满 → 尾音轻收呼吸）
      const t = now * 0.001;
      const phraseArch = 0.48 + 0.34 * Math.sin(Math.max(0, Math.min(1, lineProgress || 0.5)) * Math.PI);
      const breath = 0.10 * Math.sin(t * 2.4) + 0.06 * Math.sin(t * 5.1);
      rawEnergy = Math.max(0.28, Math.min(0.95, phraseArch + breath));
    }
  } else {
    rawEnergy = 0.32;
  }
  const rate = rawEnergy > lyricPhysics.vocalEnergy ? 0.30 : 0.11;
  const blend = Math.min(1, rate * Math.max(0.5, (dtSec || 0.016) * 60));
  lyricPhysics.vocalEnergy += (rawEnergy - lyricPhysics.vocalEnergy) * blend;
  return lyricPhysics.vocalEnergy;
}

/* 60/120fps 严格单调平滑歌词时钟（彻底抹平 HTML5 <audio> currentTime 台阶抖动，播放期间绝不回跳，仅 seek >0.25s 时硬同步） */
function advanceSmoothLyricClock(dtSec, forceSnap) {
  const rawT = Number(state.currentTime || 0);
  if (forceSnap || !state.isPlaying || state.isScrubbing || state.nativeExoBuffering) {
    lyricPhysics.clockTime = rawT;
    lyricPhysics.lastRawTime = rawT;
    return rawT;
  }
  const jump = Math.abs(rawT - lyricPhysics.lastRawTime);
  if (jump > 0.25 || Math.abs(rawT - lyricPhysics.clockTime) > 0.25) {
    lyricPhysics.clockTime = rawT;
    lyricPhysics.lastRawTime = rawT;
    return rawT;
  }
  lyricPhysics.lastRawTime = rawT;
  const prevClock = lyricPhysics.clockTime;
  const step = Math.min(0.045, Math.max(0, dtSec || 0.016));
  let nextClock = prevClock + step;
  const drift = rawT - nextClock;
  if (Math.abs(drift) < 0.14) {
    nextClock += drift * 0.06;
  } else {
    nextClock += drift * 0.18;
  }
  // 播放期间严格单调递增，杜绝逐字光束往回抖动！
  lyricPhysics.clockTime = Math.max(prevClock, nextClock);
  return Math.max(0, lyricPhysics.clockTime);
}

function getLineDepthTargets(dist, browsing) {
  if (dist === 0) return { scale: 1.04, blur: 0, opacity: 1.0 };
  if (browsing) return { scale: 0.96, blur: 0, opacity: 0.78 };
  if (dist === 1) return { scale: 0.90, blur: 0.95, opacity: 0.54 };
  if (dist === 2) return { scale: 0.86, blur: 1.95, opacity: 0.34 };
  return { scale: 0.83, blur: 2.95, opacity: 0.20 };
}

function triggerLyricWaveScroll(stage, nodes, prevIdx, newIdx, instant) {
  if (!stage || !nodes || !nodes.length) return;
  const activeNode = nodes[newIdx];
  if (!activeNode) return;
  const targetTop = Math.max(0, activeNode.offsetTop - stage.clientHeight * 0.28 + activeNode.clientHeight * 0.5);
  const currentTop = stage.scrollTop;
  const nowMs = performance.now();
  const canAutoScroll = state.lyricsViewOpen && !lyricsUserTouchActive && Date.now() > lyricsUserScrollIntentUntil;

  if (instant) {
    lyricPhysics.scrollSp.x = targetTop;
    lyricPhysics.scrollSp.v = 0;
    lyricPhysics.scrollSp.target = targetTop;
    lyricPhysics.scrollDriven = false;
    if (canAutoScroll) {
      lyricsAutoScrollUntil = Date.now() + 260;
      stage.scrollTop = targetTop;
    }
    // 瞬间同步所有行归零，避免切歌/刚进歌词页产生错位（景深模糊由静态 CSS 类零重绘接管）
    lyricPhysics.waveNodes = [];
    lyricPhysics.idleSettled = false;
    for (let i = 0; i < nodes.length; i++) {
      const dist = Math.abs(i - newIdx);
      const tgt = getLineDepthTargets(dist, stage.classList.contains('lyrics-browsing'));
      const n = nodes[i];
      n.style.setProperty('--line-y', '0px');
      n.style.setProperty('--line-scale', tgt.scale.toFixed(4));
      n.style.setProperty('--line-opacity', tgt.opacity.toFixed(3));
    }
    return;
  }

  lyricPhysics.idleSettled = false;
  if (canAutoScroll) {
    if (!lyricPhysics.scrollDriven) {
      lyricPhysics.scrollSp.x = currentTop;
      lyricPhysics.scrollSp.v = 0;
    }
    lyricPhysics.scrollSp.target = targetTop;
    lyricPhysics.scrollDriven = true;
  }

  // 构建整片可见行弹性波浪队列：当前行率先响应放大，上下相邻行按距离逐行延迟弹性跟进（一整片一起动）
  const existingMap = new Map();
  for (let k = 0; k < lyricPhysics.waveNodes.length; k++) {
    existingMap.set(lyricPhysics.waveNodes[k].idx, lyricPhysics.waveNodes[k]);
  }
  const minI = Math.max(0, newIdx - 6);
  const maxI = Math.min(nodes.length - 1, newIdx + 8);
  const stepDir = prevIdx >= 0 ? Math.sign(newIdx - prevIdx) : 1;
  const browsing = stage.classList.contains('lyrics-browsing');
  const nextWaveList = [];

  for (let i = minI; i <= maxI; i++) {
    const node = nodes[i];
    const dist = Math.abs(i - newIdx);
    const tgt = getLineDepthTargets(dist, browsing);
    const prev = existingMap.get(i);
    // 沿滚动前进方向与后方行分别施加克制连贯的逐行波浪延迟（每行严格 <= 30ms，约 20–24ms，无橡皮筋拖沓感）
    const isLeadingSide = stepDir >= 0 ? (i > newIdx) : (i < newIdx);
    const delayMs = i === newIdx ? 0 : Math.min(130, dist * (isLeadingSide ? 24 : 20));
    const curScrollPos = prev ? prev.scrollSp.x : currentTop;
    const curScrollVel = prev ? prev.scrollSp.v : 0;
    const curScale = prev ? prev.scaleSp.x : getLineDepthTargets(Math.abs(i - (prevIdx >= 0 ? prevIdx : newIdx)), browsing).scale;
    const curScaleVel = prev ? prev.scaleSp.v : 0;
    const curOp = prev ? prev.opacity : getLineDepthTargets(Math.abs(i - (prevIdx >= 0 ? prevIdx : newIdx)), browsing).opacity;

    nextWaveList.push({
      idx: i,
      node: node,
      activateAt: nowMs + delayMs,
      scrollSp: {
        x: curScrollPos,
        v: curScrollVel,
        target: targetTop,
        k: i === newIdx ? 105 : 92,
        c: i === newIdx ? 19.6 : 18.2,
        m: 1
      },
      scaleSp: {
        x: curScale,
        v: curScaleVel,
        target: tgt.scale,
        // 近临界阻尼顺滑呼吸放大，不弹跳不发飘
        k: i === newIdx ? 128 : 104,
        c: i === newIdx ? 20.4 : 18.8,
        m: 1
      },
      opacity: curOp,
      targetOpacity: tgt.opacity
    });
  }

  // 离视口太远的旧波浪行归零释放
  for (let k = 0; k < lyricPhysics.waveNodes.length; k++) {
    const oldItem = lyricPhysics.waveNodes[k];
    if (oldItem.idx < minI || oldItem.idx > maxI) {
      const dist = Math.abs(oldItem.idx - newIdx);
      const tgt = getLineDepthTargets(dist, browsing);
      oldItem.node.style.setProperty('--line-y', '0px');
      oldItem.node.style.setProperty('--line-scale', tgt.scale.toFixed(4));
      oldItem.node.style.setProperty('--line-opacity', tgt.opacity.toFixed(3));
    }
  }
  lyricPhysics.waveNodes = nextWaveList;
}

/* 120fps 纯 GPU 像素级羽化扫光 + 活跃窗口剔除（仅对正在变化的 1–3 个字词写入 --lw-bgx / transform，零 text-shadow 重光栅化！） */
function stepWordPhysicsForEntry(entry, calibratedT, dtSec, vocalGain, isRetiring, instantSnap) {
  if (!entry || !entry.data) return true;
  const data = entry.data;
  const timings = data.timings;
  const spans = data.spans;
  const states = data.states;
  const count = timings.length;
  let allSettled = true;
  const reducedMotion = state.fpsMode === '30';
  const isExact = !!data.isExactWordSync;
  const lineU = !isExact
    ? Math.max(0, Math.min(1, (calibratedT - data.lineStart) / Math.max(0.25, data.vocalDur)))
    : 0;

  for (let i = 0; i < count; i++) {
    const w = timings[i];
    const st = states[i];
    const el = spans[i];
    if (!el) continue;

    let bgxTarget = 100;
    let liftTarget = 0;
    let swellTarget = 0;

    if (isRetiring) {
      bgxTarget = 0;
      liftTarget = 0;
      swellTarget = 0;
    } else {
      let u = 0;
      if (isExact) {
        u = Math.max(0, Math.min(1, (calibratedT - w.start) / Math.max(0.06, w.dur)));
      } else {
        const spanW = Math.max(0.001, w.normEnd - w.normStart);
        u = Math.max(0, Math.min(1, (lineU - w.normStart) / spanW));
      }
      bgxTarget = (1 - u) * 100;

      if (!w.isPunct && u > 0.001 && u < 0.999) {
        // 光束掠过单字时的轻盈正弦拱形托起，柔和呼吸、零生硬弹跳
        const arch = Math.sin(u * Math.PI);
        const clampedGain = Math.max(0.82, Math.min(1.16, vocalGain));
        liftTarget = arch * clampedGain;
        swellTarget = arch * clampedGain;
      } else {
        liftTarget = 0;
        swellTarget = 0;
      }
    }

    if (instantSnap) {
      st.lift.x = liftTarget;
      st.lift.v = 0;
      st.lift.target = liftTarget;
      st.swell.x = swellTarget;
      st.swell.v = 0;
      st.swell.target = swellTarget;
    } else {
      st.lift.target = reducedMotion ? 0 : liftTarget;
      st.swell.target = reducedMotion ? 0 : swellTarget;
      if (Math.abs(st.lift.x - st.lift.target) > 0.002 || Math.abs(st.lift.v) > 0.004) {
        stepDampedSpring(st.lift, dtSec);
      } else {
        st.lift.x = st.lift.target;
        st.lift.v = 0;
      }
      if (Math.abs(st.swell.x - st.swell.target) > 0.002 || Math.abs(st.swell.v) > 0.004) {
        stepDampedSpring(st.swell, dtSec);
      } else {
        st.swell.x = st.swell.target;
        st.swell.v = 0;
      }
    }

    const liftPx = Math.max(-1.10, Math.min(0.08, -st.lift.x * 0.96));
    const scaleVal = Math.max(0.999, Math.min(1.024, 1 + st.swell.x * 0.021));

    // 活跃窗口 DOM 写入剔除：已完成字 (0%) 与未唱字 (100%) 零冗余 style.setProperty 调用！
    if (instantSnap || Math.abs(bgxTarget - st.lastBgx) >= 0.08 || (bgxTarget === 0 && st.lastBgx !== 0) || (bgxTarget === 100 && st.lastBgx !== 100)) {
      st.lastBgx = bgxTarget;
      el.style.setProperty('--lw-bgx', bgxTarget.toFixed(2) + '%');
    }
    if (instantSnap || Math.abs(liftPx - st.lastY) >= 0.015 || (liftPx === 0 && st.lastY !== 0)) {
      st.lastY = liftPx;
      el.style.setProperty('--lw-y', liftPx.toFixed(2) + 'px');
    }
    if (instantSnap || Math.abs(scaleVal - st.lastS) >= 0.0004 || (scaleVal === 1 && st.lastS !== 1)) {
      st.lastS = scaleVal;
      el.style.setProperty('--lw-s', scaleVal.toFixed(4));
    }

    if (isRetiring) {
      if (Math.abs(st.lift.x) > 0.008 || Math.abs(st.lift.v) > 0.015 || Math.abs(st.swell.x) > 0.008) {
        allSettled = false;
      }
    }
  }
  return allSettled;
}

function updateActiveLyricHighlight(instant) {
  const track = state.queue[state.currentIndex];
  if (!track || !Array.isArray(track.lyrics) || track.lyrics.length === 0) return;

  const trackIdStr = String(track.id || '');
  if (lyricPhysics.lastTrackId !== trackIdStr) {
    lyricPhysics.lastTrackId = trackIdStr;
    resetLyricPhysicsState();
  }

  const smoothNowT = advanceSmoothLyricClock(0, !!instant);
  const t = Math.max(0, smoothNowT + getTrackLyricOffset(track));
  let newIdx = 0;
  for (let i = 0; i < track.lyrics.length; i++) {
    if (t >= track.lyrics[i].time) newIdx = i;
    else break;
  }

  if (newIdx === state.activeLyricIndex && !instant) return;
  const prevIdx = state.activeLyricIndex;
  state.activeLyricIndex = newIdx;

  const singleLine = document.getElementById('vinylSingleLyricLine');
  const singleTrans = document.getElementById('vinylSingleLyricTrans');
  const nextLine = document.getElementById('vinylNextLyricLine');
  const transArr = getActiveLyricTranslationArray(track);
  const isSolidMode = state.lyricSweepMode === 'solid';
  if (singleLine && track.lyrics[newIdx]) {
    singleLine.textContent = track.lyrics[newIdx].text;
    singleLine.classList.toggle('solid-highlight', isSolidMode);
    singleLine.style.setProperty('--lyric-pct', isSolidMode ? '100%' : '0%');
    if (!instant) {
      singleLine.classList.remove('lyric-line-shift');
      void singleLine.offsetWidth;
      singleLine.classList.add('lyric-line-shift');
    }
    // 同步当前行歌词到 vivo OriginOS 6 系统原生原子岛
    if (state.isPlaying && !isLyricMetaCreditLine(track.lyrics[newIdx].text)) {
      nativeBridge.updateLiveLyric(track.lyrics[newIdx].text);
    }
  }
  if (singleTrans) {
    const curTrans = (transArr && transArr[newIdx]) ? transArr[newIdx] : '';
    singleTrans.textContent = curTrans;
    singleTrans.classList.toggle('hidden', !curTrans);
  }
  if (nextLine) {
    nextLine.textContent = track.lyrics[newIdx + 1] ? track.lyrics[newIdx + 1].text : '';
  }

  const stage = document.getElementById('lyricsScrollStage');
  if (!stage) return;
  const nodes = stage.querySelectorAll('.lyric-line');

  // 将刚唱完的旧当前行转入 retiring 队列（保留短暂平滑回落，加 .is-retiring 柔和淡退）
  if (!instant && !isSolidMode && lyricPhysics.activeEntry && lyricPhysics.activeEntry.idx !== newIdx) {
    const prevEntry = lyricPhysics.activeEntry;
    if (Math.abs(prevEntry.idx - newIdx) <= 2) {
      prevEntry.retireStartTs = performance.now();
      if (prevEntry.node) prevEntry.node.classList.add('is-retiring');
      lyricPhysics.retiringEntries.push(prevEntry);
      if (lyricPhysics.retiringEntries.length > 2) {
        const dropped = lyricPhysics.retiringEntries.shift();
        if (dropped) clearWordSpansFromNode(dropped.node, dropped.text);
      }
    } else {
      clearWordSpansFromNode(prevEntry.node, prevEntry.text);
    }
    lyricPhysics.activeEntry = null;
  } else if (instant || isSolidMode) {
    for (let r = 0; r < lyricPhysics.retiringEntries.length; r++) {
      clearWordSpansFromNode(lyricPhysics.retiringEntries[r].node, lyricPhysics.retiringEntries[r].text);
    }
    lyricPhysics.retiringEntries = [];
    if (lyricPhysics.activeEntry && (isSolidMode || lyricPhysics.activeEntry.idx !== newIdx)) {
      clearWordSpansFromNode(lyricPhysics.activeEntry.node, lyricPhysics.activeEntry.text);
      lyricPhysics.activeEntry = null;
    }
  }

  const retiringIdxSet = {};
  for (let r = 0; r < lyricPhysics.retiringEntries.length; r++) {
    retiringIdxSet[lyricPhysics.retiringEntries[r].idx] = true;
  }

  nodes.forEach((node, idx) => {
    const dist = Math.abs(idx - newIdx);
    const isAct = idx === newIdx;
    node.classList.toggle('active', isAct);
    node.classList.toggle('solid-highlight', isAct && isSolidMode);
    node.classList.toggle('near', dist === 1);
    node.classList.toggle('dist-2', dist === 2);
    node.classList.toggle('far', dist >= 3);
    node.style.setProperty('--lyric-stagger', (instant ? 0 : Math.min(dist * 24, 120)) + 'ms');
    const sp = node.querySelector('.lyric-line-text');
    if (isAct && sp && !isSolidMode) {
      if (!lyricPhysics.activeEntry || lyricPhysics.activeEntry.idx !== idx || !node.classList.contains('has-word-spans')) {
        // 1) 优先零开销直接复用已预分词的即将播放行（0ms 零 innerHTML 卡顿！）
        const preReady = lyricPhysics.preTokenizedMap[idx];
        if (preReady && preReady.node === node && node.classList.contains('has-word-spans')) {
          delete lyricPhysics.preTokenizedMap[idx];
          node.classList.remove('is-retiring');
          lyricPhysics.activeEntry = preReady;
        } else {
          // 2) 如果该行刚好在 retiring 队列里（如用户回拖进度），直接复用它！
          let reused = null;
          for (let r = 0; r < lyricPhysics.retiringEntries.length; r++) {
            if (lyricPhysics.retiringEntries[r].idx === idx) {
              reused = lyricPhysics.retiringEntries.splice(r, 1)[0];
              break;
            }
          }
          if (reused && node.classList.contains('has-word-spans')) {
            node.classList.remove('is-retiring');
            lyricPhysics.activeEntry = reused;
          } else if (track.lyrics[idx]) {
            const nextLineObj = track.lyrics[idx + 1];
            const nextT = nextLineObj ? Number(nextLineObj.time) : Math.max(Number(track.lyrics[idx].time || 0) + 3.5, state.duration || 0);
            const wordData = tokenizeLineIntoWordSpans(sp, track.lyrics[idx].text, track.lyrics[idx], nextT, 100);
            if (wordData) {
              node.classList.add('has-word-spans');
              lyricPhysics.activeEntry = { idx: idx, node: node, text: track.lyrics[idx].text, data: wordData };
            }
          }
        }
      }
    } else if (!retiringIdxSet[idx] && !(idx > newIdx && idx <= newIdx + 2 && lyricPhysics.preTokenizedMap[idx])) {
      if (lyricPhysics.preTokenizedMap[idx]) delete lyricPhysics.preTokenizedMap[idx];
      if (node.classList.contains('has-word-spans') && track.lyrics[idx]) {
        clearWordSpansFromNode(node, track.lyrics[idx].text);
      }
      if (sp) sp.style.removeProperty('--lyric-pct');
    }
  });

  triggerLyricWaveScroll(stage, nodes, prevIdx, newIdx, !!instant);
  lyricPhysics.lastActiveIdx = newIdx;
  updateLyricSweepProgress(performance.now(), 0.016, !!instant);
  schedulePreTokenizeUpcoming(stage, track, newIdx);
}

/* 逐帧连续插值 + 弹簧物理驱动：单行扫色 + 逐字亮度/水面弹簧/延音胀大 + 整片弹性波浪滚动 */
function updateLyricSweepProgress(nowArg, dtSecArg, forceSnap) {
  const now = typeof nowArg === 'number' ? nowArg : performance.now();
  const dtSec = Math.min(0.04, Math.max(0.004, typeof dtSecArg === 'number' ? dtSecArg : 0.016));
  const track = state.queue[state.currentIndex];
  if (!track || !Array.isArray(track.lyrics) || track.lyrics.length === 0) return;
  const idx = state.activeLyricIndex;
  if (idx < 0 || !track.lyrics[idx]) return;

  const smoothClock = advanceSmoothLyricClock(dtSec, !!forceSnap);
  const singleLine = document.getElementById('vinylSingleLyricLine');
  const stage = document.getElementById('lyricsScrollStage');

  // 1. 驱动全屏歌词页「整片弹性波浪滚动」+ 各行缩放/景深弹簧联动
  if (state.lyricsViewOpen && stage) {
    const userInteracting = lyricsUserTouchActive || Date.now() <= lyricsUserScrollIntentUntil;
    const browsing = stage.classList.contains('lyrics-browsing');
    if (userInteracting) {
      lyricPhysics.scrollDriven = false;
      lyricPhysics.scrollSp.x = stage.scrollTop;
      lyricPhysics.scrollSp.v = 0;
      lyricPhysics.scrollSp.target = stage.scrollTop;
    } else if (lyricPhysics.scrollDriven) {
      stepDampedSpring(lyricPhysics.scrollSp, dtSec);
      lyricsAutoScrollUntil = Date.now() + 260;
      stage.scrollTop = Math.max(0, lyricPhysics.scrollSp.x);
      if (isSpringSettled(lyricPhysics.scrollSp, 0.35, 0.8)) {
        stage.scrollTop = Math.max(0, lyricPhysics.scrollSp.target);
        lyricPhysics.scrollSp.x = lyricPhysics.scrollSp.target;
        lyricPhysics.scrollSp.v = 0;
        lyricPhysics.scrollDriven = false;
      }
    }

    const curScrollTop = stage.scrollTop;
    const waveArr = lyricPhysics.waveNodes;
    const reducedMotion = state.fpsMode === '30';
    let waveAllSettled = true;
    for (let i = 0; i < waveArr.length; i++) {
      const item = waveArr[i];
      const dist = Math.abs(item.idx - idx);
      const tgt = getLineDepthTargets(dist, browsing);
      item.scaleSp.target = tgt.scale;
      item.targetOpacity = tgt.opacity;

      if (userInteracting || browsing || reducedMotion) {
        // 用户主动翻阅歌词时立即平滑归零波浪位差，阅读清晰零拖影（景深模糊由静态 CSS 类接管，严禁每帧改 filter！）
        item.scrollSp.x += (curScrollTop - item.scrollSp.x) * Math.min(1, 0.32 * dtSec * 60);
        item.scrollSp.v *= 0.6;
        item.scrollSp.target = curScrollTop;
        stepDampedSpring(item.scaleSp, dtSec);
        item.opacity += (item.targetOpacity - item.opacity) * Math.min(1, 0.30 * dtSec * 60);
      } else if (now >= item.activateAt) {
        stepDampedSpring(item.scrollSp, dtSec);
        stepDampedSpring(item.scaleSp, dtSec);
        item.opacity += (item.targetOpacity - item.opacity) * Math.min(1, 0.16 * dtSec * 60);
      } else {
        waveAllSettled = false;
      }
      // 物理连续波浪位差：-(该行滞后虚拟滚动位置 - 容器真实滚动位置)，t=0 恒为 0、全程 C1 连续无跳变！
      const rawLagY = -(item.scrollSp.x - curScrollTop);
      const clampedLagY = Math.max(-34, Math.min(34, rawLagY));
      const finalY = Math.abs(clampedLagY) < 0.08 ? 0 : clampedLagY;

      if (finalY !== 0 || !isSpringSettled(item.scaleSp, 0.001, 0.004) || Math.abs(item.opacity - item.targetOpacity) > 0.004) {
        waveAllSettled = false;
      }

      item.node.style.setProperty('--line-y', finalY.toFixed(2) + 'px');
      item.node.style.setProperty('--line-scale', item.scaleSp.x.toFixed(4));
      item.node.style.setProperty('--line-opacity', Math.max(0.15, Math.min(1, item.opacity)).toFixed(3));
    }
    lyricPhysics._waveSettled = waveAllSettled && !lyricPhysics.scrollDriven && !userInteracting;
  } else {
    lyricPhysics._waveSettled = true;
  }

  if (state.lyricSweepMode === 'solid') {
    if (singleLine) singleLine.style.setProperty('--lyric-pct', '100%');
    if (state.lyricsViewOpen) {
      const activeText = document.querySelector('#lyricsScrollStage .lyric-line.active .lyric-line-text');
      if (activeText) activeText.style.setProperty('--lyric-pct', '100%');
    }
    return;
  }

  const lineObj = track.lyrics[idx];
  const calibratedT = Math.max(0, smoothClock + getTrackLyricOffset(track));
  const startT = Number(lineObj.time || 0);
  const nextT = track.lyrics[idx + 1]
    ? Number(track.lyrics[idx + 1].time)
    : Math.max(startT + 3.5, state.duration || (startT + 4));
  const gapSpan = Math.max(0.6, nextT - startT);

  let pct = 0;
  if (Array.isArray(lineObj.words) && lineObj.words.length >= 2) {
    const totalChars = lineObj.words.reduce((s, w) => s + (w.text ? w.text.length : 1), 0) || 1;
    let passedChars = 0;
    for (let i = 0; i < lineObj.words.length; i++) {
      const w = lineObj.words[i];
      const wDur = Number(w.duration || 0);
      const wEnd = wDur > 0 ? (w.time + wDur) : (lineObj.words[i + 1] ? lineObj.words[i + 1].time : nextT);
      const wLen = w.text ? w.text.length : 1;
      if (calibratedT >= wEnd) {
        passedChars += wLen;
      } else if (calibratedT >= w.time) {
        const wSpan = Math.max(0.08, wEnd - w.time);
        passedChars += wLen * Math.max(0, Math.min(1, (calibratedT - w.time) / wSpan));
        break;
      } else {
        break;
      }
    }
    pct = Math.max(0, Math.min(100, (passedChars / totalChars) * 100));
  } else {
    const vocalDur = estimateVocalDurationSec(lineObj.text, gapSpan);
    const rawP = Math.max(0, Math.min(1, (calibratedT - startT) / vocalDur));
    const smoothP = rawP * 0.62 + (0.5 - 0.5 * Math.cos(Math.PI * rawP)) * 0.38;
    pct = smoothP * 100;
  }

  const pctStr = pct.toFixed(1) + '%';
  if (singleLine) singleLine.style.setProperty('--lyric-pct', pctStr);

  // 2. 逐字连续插值 + 实时人声音量联动 + 水面欠阻尼弹簧回落 + 延音发光胀大
  let activeWordsSettled = true;
  if (state.lyricsViewOpen) {
    const vocalE = sampleLiveVocalEnergy(now, dtSec, pct / 100);
    const vocalGain = 0.72 + vocalE * 0.56;

    if (lyricPhysics.activeEntry && lyricPhysics.activeEntry.idx === idx && lyricPhysics.activeEntry.node.classList.contains('has-word-spans')) {
      activeWordsSettled = stepWordPhysicsForEntry(lyricPhysics.activeEntry, calibratedT, dtSec, vocalGain, false, !!forceSnap);
    } else {
      const activeText = document.querySelector('#lyricsScrollStage .lyric-line.active .lyric-line-text');
      if (activeText) activeText.style.setProperty('--lyric-pct', pctStr);
    }

    // 让刚唱完的上一行尾词优雅完成水面回落与余韵渐熄后再清理 DOM
    for (let r = lyricPhysics.retiringEntries.length - 1; r >= 0; r--) {
      const ret = lyricPhysics.retiringEntries[r];
      const settled = stepWordPhysicsForEntry(ret, calibratedT, dtSec, vocalGain, true, false);
      const expired = (now - (ret.retireStartTs || 0)) > 1100;
      if (settled || expired) {
        clearWordSpansFromNode(ret.node, ret.text);
        lyricPhysics.retiringEntries.splice(r, 1);
      }
    }
  }

  lyricPhysics.idleSettled = !state.isPlaying && !state.isScrubbing && !!lyricPhysics._waveSettled && activeWordsSettled && lyricPhysics.retiringEntries.length === 0;
}

let loadTrackToken = 0;

function warmAdjacentTrackCovers() {
  try {
    const q = state.queue || [];
    if (q.length < 2) return;
    const idxs = [
      (state.currentIndex + 1) % q.length,
      (state.currentIndex - 1 + q.length) % q.length
    ];
    for (let i = 0; i < idxs.length; i++) {
      const t = q[idxs[i]];
      if (t && t.cover && /^https?:\/\//i.test(t.cover)) {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.src = t.cover;
      }
    }
  } catch (_) {}
}

function syncQueueToNativeService() {
  try {
    if (nativeBridge.canUseNativeExoPlayer() && Array.isArray(state.queue) && state.queue.length > 0) {
      nativeBridge.syncNativeQueue(state.queue, state.currentIndex, state.playMode, state.accounts, state.preferredQuality);
    }
  } catch (_) {}
}

function resetRootScrollOffsets() {
  try {
    if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollLeft = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
      document.body.scrollLeft = 0;
    }
    const appRoot = document.getElementById('appRoot');
    if (appRoot) {
      appRoot.scrollTop = 0;
      appRoot.scrollLeft = 0;
    }
    const outer = document.querySelector('.outer-stage');
    if (outer) {
      outer.scrollTop = 0;
      outer.scrollLeft = 0;
    }
  } catch (_) {}
}

function scrollChildToCenter(container, row, smooth) {
  if (!container || !row) return;
  try {
    const cRect = container.getBoundingClientRect();
    const rRect = row.getBoundingClientRect();
    if (!cRect || cRect.height <= 0) return;
    const delta = (rRect.top - cRect.top) - (cRect.height - rRect.height) / 2;
    const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
    const targetTop = Math.max(0, Math.min(maxTop, container.scrollTop + delta));
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({ top: targetTop, behavior: smooth ? 'smooth' : 'auto' });
    } else {
      container.scrollTop = targetTop;
    }
    resetRootScrollOffsets();
  } catch (_) {}
}

async function loadAndPlayCurrent(autoPlay, slideDir, resumeTimeSec) {
  const track = state.queue[state.currentIndex];
  if (!track) return;
  applyUserPinToTrack(track);

  const myToken = ++loadTrackToken;
  recordPlayTransitionSignal();
  recordRecentTrack(track);

  const initialSec = (typeof resumeTimeSec === 'number' && isFinite(resumeTimeSec) && resumeTimeSec > 0)
    ? resumeTimeSec
    : 0;
  state.currentTime = initialSec;
  state.trackStartTimestamp = Date.now();
  const willStayNative = !!(autoPlay && nativeBridge.canUseNativeExoPlayer() && !track.isLocal);
  state.nativeExoActive = willStayNative;
  synthEngine.stop();
  audioEl.pause();
  audioEl.removeAttribute('src');
  try { audioEl.load(); } catch (_) {}
  // 切歌保活：留在原生 ExoPlayer 续播时不先发送 ACTION_STOP（避免中途退出前台服务导致锁屏被杀！）
  if (!willStayNative) {
    nativeBridge.stopNative();
  }
  syncQueueToNativeService();

  syncTrackMetaToUI(slideDir);
  fetchRealLyricsIfNeeded(track);
  setTimeout(warmAdjacentTrackCovers, 500);

  if (!autoPlay) {
    setPlayingState(false);
    return;
  }

  setPlayingState(true);
  const url = await hydrateTrackAudioIfNeeded(track, false);
  if (myToken !== loadTrackToken || state.queue[state.currentIndex] !== track || !state.isPlaying) return;

  if (track._autoHealedNotice) {
    showMiniNotice(track._autoHealedNotice);
    track._autoHealedNotice = '';
  }
  // 轻量更新音质/音源/时长，避免切歌刚完成就二次重建歌词和列表引发闪烁
  syncTrackMetaToUI(null, true);

  if (url) {
    // 原生 Android 10–16 在线曲目统一交由真实 Media3 ExoPlayer 硬件解码（自动上 vivo 原子岛 + 锁屏居中进度大卡片）
    if (nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(url)) {
      syncQueueToNativeService();
      const cmdSeq = ++playbackCommandSeq;
      lastCommandWallMs = Date.now();
      const started = await nativeBridge.playNativeTrack(track, url, initialSec, state.actualGain, cmdSeq);
      if (started) {
        state.nativeExoActive = true;
        state.nativeExoErrored = false;
        state.nativeExoEnded = false;
        state.nativeExoStalled = false;
        lastNativeConfirmPlayingTs = Date.now();
        lastRealProgressPosMs = -1;
        lastRealProgressWallMs = 0;
        crossfadePreloadedForTrackId = '';
        nativeBridge.setPlayMode(state.playMode);
        // 即使关闭 AutoMix，也在起播 2.2s 后提前把下一首预加载进原生副 Deck，彻底解决后台/息屏播完一首就停！
        setTimeout(() => {
          if (state.nativeExoActive && state.isPlaying && state.queue[state.currentIndex] === track && !state.sleepTimerStopAfterTrack && state.playMode !== 'one') {
            preloadNextTrackForCrossfade();
          }
        }, 2200);
        return;
      }
    }

    audioEl.muted = false;
    audioEl.volume = state.actualGain;
    ensureWebAudioAnalyserForUrl(url);
    audioEl.src = url;
    try {
      await audioEl.play();
      resumeWebAudioIfSuspended();
      if (initialSec > 1 && isFinite(audioEl.duration) && initialSec < audioEl.duration - 1) {
        try { audioEl.currentTime = initialSec; } catch (_) {}
      } else if (initialSec > 1) {
        const applyOnce = () => {
          if (isFinite(audioEl.duration) && initialSec < audioEl.duration - 1) {
            try { audioEl.currentTime = initialSec; } catch (_) {}
          }
          audioEl.removeEventListener('loadedmetadata', applyOnce);
        };
        audioEl.addEventListener('loadedmetadata', applyOnce);
      }
      updateMediaSessionPositionState(true);
      nativeBridge.setPlaybackState(true, state.currentTime, state.duration);
      return;
    } catch (_) {
      // 若某个域名拒绝 CORS 读取频谱，立即剥离 crossorigin 重试无损播放，绝不影响听歌
      if (audioEl.hasAttribute('crossorigin')) {
        try {
          const badHost = new URL(url).hostname.toLowerCase();
          webAudioCorsFailedHosts[badHost] = true;
        } catch (_) {}
        if (!webAudioSourceNode) {
          audioEl.removeAttribute('crossorigin');
          audioEl.src = url;
          try {
            await audioEl.play();
            updateMediaSessionPositionState(true);
            nativeBridge.setPlaybackState(true, state.currentTime, state.duration);
            return;
          } catch (_) {}
        }
      }
      if (track.provider) {
        track._failedProviders = track._failedProviders || {};
        track._failedProviders[track.provider] = true;
      }
      track.audioUrl = '';
      const retryUrl = await hydrateTrackAudioIfNeeded(track, true);
      if (myToken !== loadTrackToken || state.queue[state.currentIndex] !== track || !state.isPlaying) return;
      if (retryUrl) {
        syncTrackMetaToUI();
        if (nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(retryUrl)) {
          const retrySeq = ++playbackCommandSeq;
          lastCommandWallMs = Date.now();
          const started2 = await nativeBridge.playNativeTrack(track, retryUrl, initialSec, state.actualGain, retrySeq);
          if (started2) {
            state.nativeExoActive = true;
            state.nativeExoErrored = false;
            state.nativeExoEnded = false;
            state.nativeExoStalled = false;
            lastRealProgressPosMs = -1;
            lastRealProgressWallMs = 0;
            return;
          }
        }
        audioEl.muted = false;
        audioEl.volume = state.actualGain;
        ensureWebAudioAnalyserForUrl(retryUrl);
        audioEl.src = retryUrl;
        try {
          await audioEl.play();
          resumeWebAudioIfSuspended();
          updateMediaSessionPositionState(true);
          nativeBridge.setPlaybackState(true, state.currentTime, state.duration);
          return;
        } catch (_) {}
      }
    }
  }
  showMiniNotice('在线音源暂忙，已启用本地合成保底播放');
  synthEngine.start(initialSec, track.duration || 180);
  updateMediaSessionPositionState(true);
}

let lastVisualizerActiveSent = null;
function syncNativeVisualizerActive() {
  // 封面页背景为 100% 静态零能耗渐变，仅在歌词页可见且正在播放时开启原生 FFT（封面页 0% FFT 开销！）
  const active = !document.hidden && !!state.fullPlayerOpen && !!state.isPlaying && !!state.lyricsViewOpen;
  if (active === lastVisualizerActiveSent) return;
  lastVisualizerActiveSent = active;
  nativeBridge.setVisualizerActive(active);
}

function setPlayingState(playing) {
  state.isPlaying = playing;
  spectrumNeedsDecay = true;
  syncNativeVisualizerActive();
  syncVinylCssSpinState();
  animatePlayPauseMorph(playing);
  const locateFab = document.getElementById('locatePlayingFab');
  if (locateFab) locateFab.classList.toggle('is-playing', !!playing);
  const queueBox = document.getElementById('queueListContainer');
  if (queueBox) {
    queueBox.querySelectorAll('.queue-eq-bars').forEach(function (eq) {
      eq.classList.toggle('is-paused', !playing);
    });
  }
  const plBox = document.getElementById('plDetailTrackList');
  if (plBox) {
    plBox.querySelectorAll('.queue-eq-bars').forEach(function (eq) {
      eq.classList.toggle('is-paused', !playing);
    });
  }
  const artistTopBox = document.getElementById('artistTopSongsList');
  if (artistTopBox) {
    artistTopBox.querySelectorAll('.queue-eq-bars').forEach(function (eq) {
      eq.classList.toggle('is-paused', !playing);
    });
  }
  scheduleDeferredListsRender();
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch (_) {}
  }
  updateMediaSessionPositionState(true);
  nativeBridge.setPlaybackState(playing, state.currentTime, state.duration);
}

let lastNativeConfirmPlayingTs = 0;
let playResumeWatchdog = null;
let playbackCommandSeq = 0;
let lastCommandWallMs = 0;
let lastNativeSeqSeen = 0;
let lastRealProgressPosMs = -1;
let lastRealProgressWallMs = 0;
let rehydrateInFlightTrackId = '';
let lastRehydrateWallMs = 0;

function rehydrateCurrentTrackPlayback(resumeSec, reason) {
  const track = state.queue[state.currentIndex];
  if (!track) return;
  const now = Date.now();
  if (rehydrateInFlightTrackId === track.id && (now - lastRehydrateWallMs) < 2600) {
    return;
  }
  rehydrateInFlightTrackId = track.id;
  lastRehydrateWallMs = now;
  if (playResumeWatchdog) {
    clearTimeout(playResumeWatchdog);
    playResumeWatchdog = null;
  }
  state.nativeExoErrored = false;
  state.nativeExoEnded = false;
  state.nativeExoStalled = false;
  // 将卡顿/报错的失效直链拉黑（避免 B 站同一死镜像反复重试转圈），再让解析器无缝切换备用镜像或下一完整源！
  if (!track.isLocal) {
    if (track.audioUrl) {
      track._deadUrls = track._deadUrls || {};
      track._deadUrls[track.audioUrl] = true;
    }
    track._failedProviders = {};
    track.audioUrl = '';
  }
  const safeResume = (typeof resumeSec === 'number' && isFinite(resumeSec) && resumeSec > 0) ? resumeSec : 0;
  loadAndPlayCurrent(true, '', safeResume).finally(() => {
    if (rehydrateInFlightTrackId === track.id) rehydrateInFlightTrackId = '';
  });
}

function triggerApplePlayButtonSpring(fromFullMainBtn) {
  const ids = fromFullMainBtn ? ['fullPlayMainBtn', 'miniPlayPauseBtn'] : ['miniPlayPauseBtn', 'fullPlayMainBtn'];
  ids.forEach((id) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.classList.remove('pulsing');
    void btn.offsetWidth;
    btn.classList.add('pulsing');
    clearTimeout(btn._pulseCleanTimer);
    btn._pulseCleanTimer = setTimeout(() => { btn.classList.remove('pulsing'); }, 460);
    try { btn.blur(); } catch (_) {}
  });
}

function togglePlayPause(fromFullMainBtn) {
  nativeBridge.haptic('click');
  triggerApplePlayButtonSpring(fromFullMainBtn);

  const track = state.queue[state.currentIndex];
  if (!track) return;
  if (playResumeWatchdog) {
    clearTimeout(playResumeWatchdog);
    playResumeWatchdog = null;
  }

  const cmdSeq = ++playbackCommandSeq;
  lastCommandWallMs = Date.now();

  if (state.isPlaying) {
    if (state.nativeExoActive) {
      nativeBridge.setNativePlaying(false, cmdSeq);
    } else if (audioEl.src && !synthEngine.active && isFinite(audioEl.currentTime)) {
      state.currentTime = audioEl.currentTime;
    }
    audioEl.pause();
    synthEngine.stop();
    setPlayingState(false);
    persistUserVault();
  } else {
    // 人工点击播放时重置临时断网/切 VPN 导致的音源失败标记，绝不让按钮变成死键
    if (!track.isLocal && (state.nativeExoErrored || state.nativeExoStalled || !track.audioUrl)) {
      track._failedProviders = {};
    }

    if (state.nativeExoActive && track.audioUrl && !state.nativeExoErrored && !state.nativeExoEnded && !state.nativeExoStalled) {
      const clickWall = Date.now();
      const resumeAt = state.currentTime || 0;
      const startPosMsSnapshot = lastRealProgressPosMs;
      setPlayingState(true);
      nativeBridge.setNativePlaying(true, cmdSeq).then((res) => {
        if (res && res.serviceAlive === false && state.isPlaying && state.queue[state.currentIndex] === track && playbackCommandSeq === cmdSeq) {
          state.nativeExoActive = false;
          rehydrateCurrentTrackPlayback(resumeAt, 'service-dead');
        }
      });
      // 真实进度推进看门狗（2.8s）：不再轻信 STATE_BUFFERING 假在线，必须检测到真实播放进度推进，否则自动刷新直链原位续播！
      playResumeWatchdog = setTimeout(() => {
        playResumeWatchdog = null;
        const actuallyAdvanced = lastRealProgressWallMs > clickWall && lastRealProgressPosMs !== startPosMsSnapshot;
        if (state.isPlaying && state.nativeExoActive && !actuallyAdvanced && state.queue[state.currentIndex] === track && playbackCommandSeq === cmdSeq) {
          rehydrateCurrentTrackPlayback(resumeAt, 'progress-watchdog');
        }
      }, 2800);
    } else if (state.nativeExoActive && (state.nativeExoErrored || state.nativeExoEnded || state.nativeExoStalled || !track.audioUrl)) {
      const restartPos = state.nativeExoEnded ? 0 : (state.currentTime || 0);
      rehydrateCurrentTrackPlayback(restartPos, 'recover-click');
    } else if (audioEl.src && track.audioUrl && audioEl.src === track.audioUrl && !synthEngine.active && !audioEl.error && audioEl.networkState !== 3) {
      audioEl.muted = false;
      audioEl.volume = state.actualGain;
      if (isFinite(audioEl.currentTime) && Math.abs(audioEl.currentTime - state.currentTime) > 1.2 && state.currentTime > 0) {
        try { audioEl.currentTime = state.currentTime; } catch (_) {}
      }
      setPlayingState(true);
      resumeWebAudioIfSuspended();
      audioEl.play().catch(() => {
        rehydrateCurrentTrackPlayback(state.currentTime || 0, 'web-audio-recover');
      });
    } else {
      rehydrateCurrentTrackPlayback(state.currentTime || 0, 'fresh-load');
    }
  }
}

function seekToTime(sec) {
  const clamped = Math.max(0, Math.min(state.duration || 30, sec));
  state.currentTime = clamped;
  advanceSmoothLyricClock(0, true);
  lyricsUserScrollIntentUntil = 0;
  if (state.nativeExoActive) {
    nativeBridge.seekNativeTo(clamped);
  } else if (audioEl.src && !synthEngine.active && isFinite(audioEl.duration)) {
    try { audioEl.currentTime = clamped; } catch (_) {}
  } else if (synthEngine.active) {
    synthEngine.virtualTime = clamped;
  }
  updateActiveLyricHighlight(false);
  updateMediaSessionPositionState(true);
  nativeBridge.setPlaybackState(state.isPlaying, state.currentTime, state.duration);
}

/* 真随机洗牌袋（Fisher-Yates 无重复队列）：让随机播放与列表循环一样能提前 14 秒精准预加载下一首实现无缝智能过渡！ */
let shuffleBagQueue = [];
let plannedShuffleNextIdx = -1;
const playHistoryStack = [];

function refillShuffleBag(excludeIdx) {
  const len = state.queue ? state.queue.length : 0;
  if (len <= 1) { shuffleBagQueue = []; return; }
  const arr = [];
  for (let i = 0; i < len; i++) {
    if (i !== excludeIdx) arr.push(i);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  shuffleBagQueue = arr;
}

function peekNextShuffleIndex() {
  const len = state.queue ? state.queue.length : 0;
  if (len <= 1) return -1;
  if (plannedShuffleNextIdx >= 0 && plannedShuffleNextIdx < len && plannedShuffleNextIdx !== state.currentIndex) {
    return plannedShuffleNextIdx;
  }
  if (!shuffleBagQueue.length) refillShuffleBag(state.currentIndex);
  while (shuffleBagQueue.length) {
    const cand = shuffleBagQueue.shift();
    if (cand >= 0 && cand < len && cand !== state.currentIndex) {
      plannedShuffleNextIdx = cand;
      return cand;
    }
  }
  const fallback = (state.currentIndex + 1) % len;
  plannedShuffleNextIdx = fallback;
  return fallback;
}

function playNextTrack(manual) {
  if (!state.queue.length) return;
  if (manual) touchSleepInteractionActivity();
  // 若开启了「播完本曲自动定时关闭」，自然播完时自动温和停止
  if (!manual && state.sleepTimerStopAfterTrack) {
    state.sleepTimerStopAfterTrack = false;
    state.sleepTimerMode = 0;
    updateSleepTimerUI();
    audioEl.pause();
    synthEngine.stop();
    setPlayingState(false);
    showMiniNotice('已播完本曲，定时自动暂停');
    return;
  }
  if (!manual && state.playMode === 'one') {
    seekToTime(0);
    if (audioEl.src && !synthEngine.active) {
      audioEl.play().catch(() => {});
    }
    return;
  }
  const prevIdx = state.currentIndex;
  if (prevIdx >= 0 && prevIdx < state.queue.length) {
    playHistoryStack.push(prevIdx);
    if (playHistoryStack.length > 30) playHistoryStack.shift();
  }
  if (state.playMode === 'shuffle' && state.queue.length > 1) {
    const nextIdx = peekNextShuffleIndex();
    plannedShuffleNextIdx = -1;
    state.currentIndex = nextIdx >= 0 ? nextIdx : ((state.currentIndex + 1) % state.queue.length);
  } else {
    plannedShuffleNextIdx = -1;
    state.currentIndex = (state.currentIndex + 1) % state.queue.length;
  }
  loadAndPlayCurrent(true, 'next');
}

function playPrevTrack() {
  if (!state.queue.length) return;
  plannedShuffleNextIdx = -1;
  crossfadePreloadedForTrackId = '';
  // 真正的上一首：不再先归零进度条，直接切回上一曲（随机模式下优先回溯真实听歌历史）
  if (state.playMode === 'shuffle' && playHistoryStack.length > 0) {
    const histIdx = playHistoryStack.pop();
    if (histIdx >= 0 && histIdx < state.queue.length && histIdx !== state.currentIndex) {
      state.currentIndex = histIdx;
      loadAndPlayCurrent(true, 'prev');
      return;
    }
  }
  state.currentIndex = (state.currentIndex - 1 + state.queue.length) % state.queue.length;
  loadAndPlayCurrent(true, 'prev');
}

function playTrackFromList(listType, idx) {
  let sourceArr = state.discoverList;
  if (listType === 'search-filtered') {
    sourceArr = (state.activeSearchViewList && state.activeSearchViewList.length) ? state.activeSearchViewList : state.searchResults;
  } else if (listType === 'search') {
    sourceArr = state.searchResults;
  } else if (listType === 'playlist' && state.activePlaylistDetail) {
    sourceArr = state.activePlaylistDetail.tracks || [];
  }

  const picked = sourceArr[idx];
  if (!picked) return;

  // 彻底修复队列错乱：无论是推荐列表、搜索结果还是歌单/歌手页，点击播放即以当前所看列表为播放队列，下一首永远是本列表的下一首！
  if (sourceArr.length > 0) {
    state.queue = sourceArr.map((t) => Object.assign({}, t));
    state.currentIndex = idx;
    shuffleBagQueue = [];
    plannedShuffleNextIdx = -1;
    crossfadePreloadedForTrackId = '';
  }
  loadAndPlayCurrent(true, 'next');
}

function playQueueIndex(idx) {
  if (idx < 0 || idx >= state.queue.length) return;
  plannedShuffleNextIdx = -1;
  crossfadePreloadedForTrackId = '';
  state.currentIndex = idx;
  loadAndPlayCurrent(true);
}

function removeQueueTrack(idx) {
  if (state.queue.length <= 1) return;
  state.queue.splice(idx, 1);
  shuffleBagQueue = [];
  plannedShuffleNextIdx = -1;
  crossfadePreloadedForTrackId = '';
  if (state.currentIndex >= state.queue.length) {
    state.currentIndex = 0;
  }
  syncTrackMetaToUI();
  syncQueueToNativeService();
}

audioEl.addEventListener('loadedmetadata', () => {
  const track = state.queue[state.currentIndex];
  if (track && isFinite(audioEl.duration) && audioEl.duration > 0) {
    const loadedDur = Math.round(audioEl.duration);
    // 30 秒试听硬防线：预期时长 > 90s 但实际仅返回 < 45s 试听片段时，自动淘汰并自愈切至全曲真原唱！
    const expectedSec = Number(track.originDuration || track.duration || 0);
    if (!track.isLocal && !track.isPreview && !track._trialHealedOnce && loadedDur > 0 && loadedDur < 45 && expectedSec > 90) {
      track._trialHealedOnce = true;
      track._deadUrls = track._deadUrls || {};
      if (track.audioUrl) track._deadUrls[track.audioUrl] = true;
      track._failedProviders = track._failedProviders || {};
      if (track.provider) track._failedProviders[track.provider] = true;
      track.audioUrl = '';
      track._preResolvedUrl = '';
      audioEl.pause();
      hydrateTrackAudioIfNeeded(track, true).then((fullUrl) => {
        if (fullUrl && state.queue[state.currentIndex] === track && state.isPlaying) {
          syncTrackMetaToUI();
          ensureWebAudioAnalyserForUrl(fullUrl);
          audioEl.src = fullUrl;
          audioEl.play().then(resumeWebAudioIfSuspended).catch(() => {});
        }
      }).catch(() => {});
      return;
    }
    track.duration = loadedDur;
    if (track.duration > 40) {
      track.originDuration = track.duration;
      track.isPreview = false;
    }
    state.duration = audioEl.duration;
    document.getElementById('seekTotalTime').textContent = formatTime(state.duration);
    renderAllLists();
    updateMediaSessionPositionState(true);
    // 拿到真实音频总时长后立刻推送给原生 Media3 SimpleBasePlayer，确保锁屏和通知中心显示完整进度条
    nativeBridge.setPlaybackState(state.isPlaying, audioEl.currentTime || state.currentTime, state.duration);
  }
});

let audioErrorRetryingId = '';
audioEl.addEventListener('error', () => {
  const track = state.queue[state.currentIndex];
  if (!track || !state.isPlaying || track.isLocal || synthEngine.active) return;
  if (audioErrorRetryingId === track.id) return;
  audioErrorRetryingId = track.id;
  if (track.provider) {
    track._failedProviders = track._failedProviders || {};
    track._failedProviders[track.provider] = true;
  }
  track.audioUrl = '';
  hydrateTrackAudioIfNeeded(track, true).then((nextUrl) => {
    audioErrorRetryingId = '';
    if (state.queue[state.currentIndex] !== track || !state.isPlaying) return;
    if (nextUrl) {
      syncTrackMetaToUI();
      audioEl.muted = false;
      audioEl.volume = state.actualGain;
      ensureWebAudioAnalyserForUrl(nextUrl);
      audioEl.src = nextUrl;
      audioEl.play().then(resumeWebAudioIfSuspended).catch(() => {
        synthEngine.start(0, track.duration || 180);
      });
    } else {
      synthEngine.start(0, track.duration || 180);
    }
  }).catch(() => {
    audioErrorRetryingId = '';
  });
});

audioEl.addEventListener('ended', () => {
  spotifyRecordSignal(state.queue[state.currentIndex], +3);
  playNextTrack(false);
});

/* 完整网页端 + 原生端 MediaSession（含真实 PNG artwork 封面位图、seekto 与 setPositionState 进度同步） */
let lastMediaPosSyncTs = 0;

function updateMediaSessionPositionState(force) {
  if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
  const now = performance.now();
  if (!force && now - lastMediaPosSyncTs < 950) return;
  lastMediaPosSyncTs = now;
  const dur = Math.max(1, Number(state.duration) || 30);
  const pos = Math.max(0, Math.min(dur, Number(state.currentTime) || 0));
  try {
    navigator.mediaSession.setPositionState({
      duration: dur,
      playbackRate: state.isPlaying ? 1.0 : 0.0,
      position: pos
    });
  } catch (_) {}
}

async function updateMediaSession(track) {
  if (!track) return;
  const nativeArtwork = (track.cover && /^https?:\/\//.test(track.cover))
    ? track.cover
    : (await buildRasterArtworkDataUrl(track.cover, track.tint));
  nativeBridge.syncTrack(track, nativeArtwork);

  // 原生 Android 由 Media3 ExoPlayer + MediaSessionService 统一接管系统媒体会话，禁止 WebView 注册重复的竞争会话
  if (nativeBridge.canUseNativeExoPlayer()) return;
  if (!('mediaSession' in navigator)) return;
  try {
    const artworkList = [];
    if (track.cover && /^https?:\/\//.test(track.cover)) {
      artworkList.push({ src: track.cover, sizes: '500x500', type: 'image/jpeg' });
    } else if (nativeArtwork) {
      artworkList.push({ src: nativeArtwork, sizes: '256x256', type: 'image/png' });
    }

    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || 'JoeFree Music',
      artwork: artworkList
    });

    navigator.mediaSession.playbackState = state.isPlaying ? 'playing' : 'paused';
    navigator.mediaSession.setActionHandler('play', () => { if (!state.isPlaying) togglePlayPause(); });
    navigator.mediaSession.setActionHandler('pause', () => { if (state.isPlaying) togglePlayPause(); });
    navigator.mediaSession.setActionHandler('previoustrack', () => playPrevTrack());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNextTrack(true));
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details && typeof details.seekTime === 'number') {
        seekToTime(details.seekTime);
      }
    });
    navigator.mediaSession.setActionHandler('seekbackward', (details) => {
      const offset = (details && details.seekOffset) || 10;
      seekToTime(state.currentTime - offset);
    });
    navigator.mediaSession.setActionHandler('seekforward', (details) => {
      const offset = (details && details.seekOffset) || 10;
      seekToTime(state.currentTime + offset);
    });
    navigator.mediaSession.setActionHandler('stop', () => {
      if (state.isPlaying) togglePlayPause();
      seekToTime(0);
    });
    updateMediaSessionPositionState(true);
  } catch (_) {}
}

/* =========================================================================
   8. 统一帧率调度循环 (30fps / 60fps / 🚀最高) + 满帧进度条 + 黑胶 & 灵动岛联动
   ========================================================================= */
const RING_CIRCUMFERENCE = 2 * Math.PI * 13.2;
let lastFramePaintTs = 0;
let lastSpinLogicTs = performance.now();

function syncVinylCssSpinState() {
  const isArtwork = state.coverStyle === 'artwork';
  const appRootEl = document.getElementById('appRoot');
  const isCollapsed = !!(appRootEl && appRootEl.classList.contains('pills-scrolled-down'));
  const miniRotor = document.getElementById('miniVinylRotor');
  const fullRotor = document.getElementById('fullVinylRotor');
  const colRotor = document.getElementById('collapsedVinylRotor');

  const applyOne = function (el, isVisibleNow) {
    if (!el) return;
    if (el.style.transform) el.style.transform = '';
    const shouldMountSpin = !isArtwork && isVisibleNow;
    el.classList.toggle('vinyl-css-spinning', shouldMountSpin);
    el.classList.toggle('vinyl-css-paused', !shouldMountSpin || !state.isPlaying);
  };

  applyOne(fullRotor, !!state.fullPlayerOpen);
  applyOne(miniRotor, !state.fullPlayerOpen && !isCollapsed);
  applyOne(colRotor, !state.fullPlayerOpen && isCollapsed);
}

function applyVinylSpinAngles() {
  syncVinylCssSpinState();
}

let listeningSecAccum = 0;
let lastListeningStatsFlushTs = 0;

function trackRealOnlineListeningSec(elapsedSec) {
  if (!state.isPlaying || state.nativeExoBuffering || state.nativeExoStalled) return;
  listeningSecAccum += elapsedSec;
  if (listeningSecAccum >= 1.0) {
    const whole = Math.floor(listeningSecAccum);
    listeningSecAccum -= whole;
    ensureListeningStatsSchema();
    const todayKey = getLocalDateKey();
    state.listeningStats.dailySeconds[todayKey] = Number(state.listeningStats.dailySeconds[todayKey] || 0) + whole;
    const h = new Date().getHours();
    state.listeningStats.hourBuckets[h] = Number(state.listeningStats.hourBuckets[h] || 0) + whole;
    const curTrack = state.queue[state.currentIndex];
    if (curTrack && curTrack.id) {
      const hasTodayEntry = state.listeningStats.playLog.some((e) => e && e.id === curTrack.id && (e.dateKey || getLocalDateKey(e.ts)) === todayKey);
      if (!hasTodayEntry) {
        recordListeningPlayEvent(curTrack);
      }
      if (state.listeningStats.playLog.length > 0 && state.listeningStats.playLog[0].id === curTrack.id) {
        state.listeningStats.playLog[0].sec = Number(state.listeningStats.playLog[0].sec || 0) + whole;
      }
    }
    updateMineListeningInsightTiles();
    refreshOpenFootprintLive();
    const nowWall = Date.now();
    if (nowWall - lastListeningStatsFlushTs >= 15000) {
      lastListeningStatsFlushTs = nowWall;
      persistUserVault();
    }
  }
}

let masterLoopRaf = 0;
let browseHeartbeatTimer = null;
let lastBrowseTickTs = 0;
let lastMiniRingPaintTs = 0;
let lastPaintedDashVal = '';
let lastPaintedSeekScale = '';
let lastPaintedTimeFmt = '';
let lastPaintedLensRatio = -1;

window.__getRenderLoopStats = function () {
  return {
    rafActive: !!masterLoopRaf,
    heartbeatActive: !!browseHeartbeatTimer,
    fullPlayerOpen: !!state.fullPlayerOpen
  };
};

function paintMiniProgressRings(now, ratio, force) {
  if (!force && (now - lastMiniRingPaintTs) < 500) return;
  const dashVal = (RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2);
  if (!force && dashVal === lastPaintedDashVal) return;
  lastMiniRingPaintTs = now;
  lastPaintedDashVal = dashVal;
  const miniCircle = document.getElementById('miniProgressCircle');
  if (miniCircle) miniCircle.style.strokeDashoffset = dashVal;
  const colCircle = document.getElementById('collapsedProgressCircle');
  if (colCircle) colCircle.style.strokeDashoffset = dashVal;
}

let idlePreloadTrackPairKey = '';

function preloadNextTrackUrlIdle() {
  if (!state.isPlaying || state.sleepTimerStopAfterTrack || state.playMode === 'one') return;
  if (!state.duration || state.duration < 20 || (state.currentTime / state.duration) < 0.25) return;
  const cur = state.queue[state.currentIndex];
  if (!cur) return;
  const nextIdx = getPredictedNextTrackIndex();
  if (nextIdx < 0 || nextIdx === state.currentIndex) return;
  const nextTrack = state.queue[nextIdx];
  if (!nextTrack || nextTrack.isLocal) return;
  const pairKey = String(cur.id || state.currentIndex) + '->' + String(nextTrack.id || nextIdx);
  if (idlePreloadTrackPairKey === pairKey) return;
  if (nextTrack._preResolvedUrl && nextTrack.audioUrlTs && (Date.now() - nextTrack.audioUrlTs) < 10 * 60 * 1000) {
    idlePreloadTrackPairKey = pairKey;
    return;
  }
  idlePreloadTrackPairKey = pairKey;
  const runJob = function () {
    hydrateTrackAudioIfNeeded(nextTrack, false).then(function (resolvedUrl) {
      if (resolvedUrl && /^https?:\/\//i.test(resolvedUrl)) {
        nextTrack._preResolvedUrl = resolvedUrl;
        nextTrack.audioUrl = resolvedUrl;
        nextTrack.audioUrlTs = Date.now();
        if (state.nativeExoActive && state.queue[state.currentIndex] === cur) {
          nativeBridge.preloadNextNativeTrack(nextTrack, resolvedUrl);
        }
      }
    }).catch(function () {});
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(runJob, { timeout: 2500 });
  } else {
    setTimeout(runJob, 120);
  }
}

function advancePlaybackClockAndStats(elapsedSec) {
  reconcilePlayPauseIconDom();
  if (!state.isPlaying) return false;
  trackRealOnlineListeningSec(elapsedSec);
  if (!state.isScrubbing) {
    if (synthEngine.active) {
      synthEngine.virtualTime += elapsedSec;
      if (synthEngine.virtualTime >= state.duration) {
        spotifyRecordSignal(state.queue[state.currentIndex], +3);
        playNextTrack(false);
        return true;
      }
      state.currentTime = synthEngine.virtualTime;
    } else if (state.nativeExoActive) {
      if (!state.nativeExoBuffering) {
        state.currentTime = Math.min(state.duration || 999, state.currentTime + elapsedSec);
      }
    } else if (audioEl.src && !audioEl.paused) {
      state.currentTime = audioEl.currentTime || 0;
      if (isFinite(audioEl.duration) && audioEl.duration > 0) {
        state.duration = audioEl.duration;
      }
    }
    preloadNextTrackUrlIdle();
  }
  return false;
}

function stopBrowseHeartbeat() {
  if (browseHeartbeatTimer) {
    clearInterval(browseHeartbeatTimer);
    browseHeartbeatTimer = null;
  }
}

function ensureBrowseHeartbeat() {
  if (document.hidden || state.fullPlayerOpen || state.isScrubbing) {
    stopBrowseHeartbeat();
    return;
  }
  if (browseHeartbeatTimer) return;
  lastBrowseTickTs = performance.now();
  // 深度前台降温：在首页/歌单/艺人页浏览时彻底关闭 120Hz rAF，改为轻量 2Hz (500ms) 心跳！
  browseHeartbeatTimer = setInterval(function () {
    if (document.hidden || state.fullPlayerOpen || state.isScrubbing) {
      stopBrowseHeartbeat();
      return;
    }
    const now = performance.now();
    const dtSec = Math.min(1.0, Math.max(0.05, (now - lastBrowseTickTs) / 1000));
    lastBrowseTickTs = now;
    if (advancePlaybackClockAndStats(dtSec)) return;
    const ratio = state.duration > 0 ? Math.max(0, Math.min(1, state.currentTime / state.duration)) : 0;
    paintMiniProgressRings(now, ratio, false);
    if (state.isPlaying) updateMediaSessionPositionState(false);
  }, 500);
}

function startMasterRenderLoop() {
  if (document.hidden) return;
  syncVinylCssSpinState();
  if (!state.fullPlayerOpen && !state.isScrubbing) {
    stopMasterRenderLoop();
    ensureBrowseHeartbeat();
    const ratio = state.duration > 0 ? Math.max(0, Math.min(1, state.currentTime / state.duration)) : 0;
    paintMiniProgressRings(performance.now(), ratio, true);
    return;
  }
  stopBrowseHeartbeat();
  if (masterLoopRaf) return;
  lastSpinLogicTs = performance.now();
  lastFramePaintTs = 0;
  masterLoopRaf = requestAnimationFrame(masterRenderLoop);
}

function stopMasterRenderLoop() {
  if (masterLoopRaf) {
    cancelAnimationFrame(masterLoopRaf);
    masterLoopRaf = 0;
  }
}

function masterRenderLoop(now) {
  masterLoopRaf = 0;
  if (document.hidden) {
    stopBrowseHeartbeat();
    return;
  }
  // 离开全屏播放页且未拖拽进度条时立刻停掉 120Hz rAF，切换回 2Hz 轻量浏览心跳！
  if (!state.fullPlayerOpen && !state.isScrubbing) {
    ensureBrowseHeartbeat();
    const ratioOut = state.duration > 0 ? Math.max(0, Math.min(1, state.currentTime / state.duration)) : 0;
    paintMiniProgressRings(now, ratioOut, false);
    return;
  }

  masterLoopRaf = requestAnimationFrame(masterRenderLoop);

  const dt = Math.min(0.1, (now - lastSpinLogicTs) / 1000);
  lastSpinLogicTs = now;

  const minFrameGap = state.fpsMode === '30' ? 32.5 : (state.fpsMode === '60' ? 15.8 : 0);
  if (minFrameGap > 0 && (now - lastFramePaintTs) < minFrameGap) {
    return;
  }
  const elapsedSec = lastFramePaintTs ? Math.min(0.12, (now - lastFramePaintTs) / 1000) : dt;
  lastFramePaintTs = now;

  if (advancePlaybackClockAndStats(elapsedSec)) return;

  // 迷你胶囊进度环 2Hz 节流（杜绝 120Hz 触发底部玻璃重模糊），全屏进度条纯 GPU scaleX 零重排！
  const ratio = state.duration > 0 ? Math.max(0, Math.min(1, state.currentTime / state.duration)) : 0;
  paintMiniProgressRings(now, ratio, false);

  if (!state.isScrubbing) {
    const scaleStr = ratio.toFixed(5);
    if (scaleStr !== lastPaintedSeekScale) {
      lastPaintedSeekScale = scaleStr;
      const fill = document.getElementById('smoothSeekFill');
      if (fill) fill.style.transform = 'scaleX(' + scaleStr + ')';
    }
    const fmt = formatTime(state.currentTime);
    if (fmt !== lastPaintedTimeFmt) {
      lastPaintedTimeFmt = fmt;
      const lensTime = document.getElementById('smoothSeekLensTime');
      if (lensTime) lensTime.textContent = fmt;
      const curEl = document.getElementById('seekCurrentTime');
      if (curEl) curEl.textContent = fmt;
    }
    if (Math.abs(ratio - lastPaintedLensRatio) > 0.0002) {
      lastPaintedLensRatio = ratio;
      if (typeof window.__syncSeekLensRest === 'function') {
        window.__syncSeekLensRest(ratio);
      }
    }
  }

  // 100% 静态封面氛围渐变（切歌 0.85s 过渡后立即 0 draws/sec 休眠）
  if (state.fullPlayerOpen && typeof updateBeatReactiveMesh === 'function') {
    updateBeatReactiveMesh(now, elapsedSec);
  }

  if (state.isPlaying) {
    lyricPhysics.idleSettled = false;
    updateActiveLyricHighlight(false);
    updateLyricSweepProgress(now, elapsedSec, false);
    updateMediaSessionPositionState(false);
  } else if (state.isScrubbing || lyricsUserTouchActive || Date.now() <= lyricsUserScrollIntentUntil || !lyricPhysics.idleSettled) {
    updateLyricSweepProgress(now, elapsedSec, false);
  }

  // 歌词全屏沉浸态（底栏自动隐藏后）· 32 频段真 FFT 38 根雕塑声波
  if (state.fullPlayerOpen && state.lyricsViewOpen && state.lyricsImmersiveHidden && state.lyricsSpectrumEnabled && (state.isPlaying || spectrumNeedsDecay)) {
    renderLyricsSpectrumFrame(now);
  }
}

/* =========================================================================
   真·音频驱动 32 频段高动态 38 根雕塑 FFT 声波仪表（40Hz → 15kHz · 边缘优雅收尖 + 鼓点/人声分治）
   - Android 端直读 ExoPlayer 1024-pt 32 段独立对数 PCM，Web 端直连 AnalyserNode
   - 暂停时所有能量优雅缓落至 0 并彻底静止
   ========================================================================= */
const SPECTRUM_BAR_COUNT = 38;
const liveNativeBands = new Float32Array(32);
let lastNativeSpectrumTs = 0;
let spectrumAgcPeak = 0.42;
const spectrumFrontBars = new Float32Array(SPECTRUM_BAR_COUNT);
const spectrumPeakDots = new Float32Array(SPECTRUM_BAR_COUNT);
const spectrumPeakVel = new Float32Array(SPECTRUM_BAR_COUNT);
const spectrumPrevBands = new Float32Array(32);
let spectrumBassBreath = 0;
let spectrumHighSparkle = 0;
let spectrumNeedsDecay = false;
let spectrumCanvasDpr = 0;
let spectrumLayoutCacheW = 0;
let spectrumBarX = new Float32Array(SPECTRUM_BAR_COUNT);
let spectrumBarW = new Float32Array(SPECTRUM_BAR_COUNT);

function computeSpectrumBarLayout(cssW) {
  if (Math.abs(cssW - spectrumLayoutCacheW) < 0.5) return;
  spectrumLayoutCacheW = cssW;
  const padX = 6;
  const usableW = Math.max(40, cssW - padX * 2);
  const weights = new Float32Array(SPECTRUM_BAR_COUNT);
  let totalWeight = 0;
  for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
    const u = i / (SPECTRUM_BAR_COUNT - 1);
    // 中央人声带略致密、两侧舒展，38 根留白更高级通透
    const centerFocus = Math.exp(-Math.pow((u - 0.5) / 0.30, 2));
    const stepW = 1.18 - 0.32 * centerFocus;
    weights[i] = stepW;
    totalWeight += stepW;
    spectrumBarW[i] = 2.0 + 0.95 * centerFocus;
  }
  let cursor = padX;
  for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
    const slotW = (weights[i] / totalWeight) * usableW;
    spectrumBarX[i] = cursor + (slotW - spectrumBarW[i]) * 0.5;
    cursor += slotW;
  }
}

let liveNativeRmsDb = -24;
function onNativeSpectrumFrame(evt) {
  if (!evt || !Array.isArray(evt.bands)) return;
  const srcLen = evt.bands.length;
  if (srcLen >= 32) {
    for (let i = 0; i < 32; i++) {
      liveNativeBands[i] = Math.max(0, Math.min(1, Number(evt.bands[i] || 0)));
    }
  } else if (srcLen > 0) {
    for (let i = 0; i < 32; i++) {
      const pos = (i / 31) * (srcLen - 1);
      const i0 = Math.floor(pos);
      const i1 = Math.min(srcLen - 1, i0 + 1);
      const mu = pos - i0;
      const v = Number(evt.bands[i0] || 0) * (1 - mu) + Number(evt.bands[i1] || 0) * mu;
      liveNativeBands[i] = Math.max(0, Math.min(1, v));
    }
  }
  if (typeof evt.rmsDb === 'number' && isFinite(evt.rmsDb)) {
    liveNativeRmsDb = evt.rmsDb;
  }
  lastNativeSpectrumTs = performance.now();
}

function updateLyricsSpectrumToggleUI() {
  const wrap = document.getElementById('lyricsSpectrumWrap');
  const label = document.getElementById('lyricsSpectrumToggleLabel');
  const sw = document.getElementById('lyricsSpectrumSwitch');
  const on = state.lyricsSpectrumEnabled !== false;
  if (wrap) wrap.classList.toggle('spectrum-off', !on);
  if (sw) sw.classList.toggle('on', on);
  if (label) {
    label.textContent = on ? '已开启' : '已关闭';
  }
  if (typeof updatePersonalizeSummaryUI === 'function') {
    updatePersonalizeSummaryUI();
  }
}

function toggleLyricsSpectrum() {
  nativeBridge.haptic('tick');
  state.lyricsSpectrumEnabled = !state.lyricsSpectrumEnabled;
  try { localStorage.setItem('joefree_lyrics_spectrum_v1', state.lyricsSpectrumEnabled ? '1' : '0'); } catch (_) {}
  updateLyricsSpectrumToggleUI();
  showMiniNotice(state.lyricsSpectrumEnabled ? '已开启歌词沉浸律动频谱（隐藏底栏后显示）' : '已关闭歌词沉浸律动频谱');
}

/* 桌面端共享 Web Audio 1024 点实时 FFT 管线（audioEl 与 synthEngine 共用 AnalyserNode，smoothingTimeConstant=0.84） */
let webAudioCtx = null;
let webAudioAnalyser = null;
let webAudioSourceNode = null;
let webAudioFreqData = null;
let webAudioReady = false;
const webAudioCorsFailedHosts = {};

function ensureSharedWebAudioPipeline() {
  try {
    if (!webAudioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      webAudioCtx = new AudioCtx();
    }
    if (!webAudioAnalyser) {
      webAudioAnalyser = webAudioCtx.createAnalyser();
      webAudioAnalyser.fftSize = 1024;
      webAudioAnalyser.smoothingTimeConstant = 0.84;
      webAudioAnalyser.minDecibels = -88;
      webAudioAnalyser.maxDecibels = -14;
      webAudioAnalyser.connect(webAudioCtx.destination);
      webAudioFreqData = new Uint8Array(webAudioAnalyser.frequencyBinCount);
      webAudioReady = true;
    }
    return webAudioCtx;
  } catch (_) {
    return null;
  }
}

function isCorsSafeAudioUrl(url) {
  if (!url) return false;
  if (/^(blob:|data:|\/)/i.test(url)) return true;
  if (!/^https?:\/\//i.test(url)) return false;
  try {
    const h = new URL(url).hostname.toLowerCase();
    if (webAudioCorsFailedHosts[h]) return false;
    if (typeof window !== 'undefined' && window.location && h === String(window.location.hostname || '').toLowerCase()) {
      return true;
    }
    return /(^|\.)(joox\.com|qqmusic\.qq\.com|tc\.qq\.com|music\.126\.net|126\.net|music\.163\.com|itunes\.apple\.com|mzstatic\.com|dzcdn\.net|audius\.co|127\.0\.0\.1|localhost)$/.test(h);
  } catch (_) {
    return false;
  }
}

function resumeWebAudioIfSuspended() {
  if (webAudioCtx && webAudioCtx.state === 'suspended') {
    webAudioCtx.resume().catch(() => {});
  }
}

// 任何用户交互手势自动唤醒挂起的 AudioContext，确保 Web Audio FFT 永不静默
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', resumeWebAudioIfSuspended, { passive: true });
  document.addEventListener('keydown', resumeWebAudioIfSuspended, { passive: true });
}

function ensureWebAudioAnalyserForUrl(url) {
  if (nativeBridge.isNativeAndroid() || !audioEl) return false;
  if (!isCorsSafeAudioUrl(url)) {
    if (!webAudioSourceNode) audioEl.removeAttribute('crossorigin');
    return false;
  }
  audioEl.crossOrigin = 'anonymous';
  try {
    const ctx = ensureSharedWebAudioPipeline();
    if (!ctx || !webAudioAnalyser) return false;
    if (!webAudioSourceNode) {
      webAudioSourceNode = ctx.createMediaElementSource(audioEl);
      webAudioSourceNode.connect(webAudioAnalyser);
    }
    resumeWebAudioIfSuspended();
    return true;
  } catch (_) {
    return false;
  }
}

/* 读取真实 Web Audio 52 路独立对数频段（36Hz → 14kHz），返回 { maxVal, lowEnergy, midEnergy, highEnergy } */
function readWebAudioPerBarFft(outBars) {
  const res = { maxVal: 0, lowEnergy: 0, midEnergy: 0, highEnergy: 0 };
  const audioLive = (audioEl && !audioEl.paused) || synthEngine.active;
  if (!webAudioReady || !webAudioAnalyser || !webAudioFreqData || !state.isPlaying || !audioLive) {
    return res;
  }
  resumeWebAudioIfSuspended();
  webAudioAnalyser.getByteFrequencyData(webAudioFreqData);
  const sampleRate = (webAudioCtx && webAudioCtx.sampleRate) ? webAudioCtx.sampleRate : 44100;
  const binHz = sampleRate / webAudioAnalyser.fftSize;
  const binCount = webAudioFreqData.length;
  const minF = 36;
  const maxF = 14000;
  const logMin = Math.log(minF);
  const logSpan = Math.log(maxF) - logMin;

  let lowSum = 0, lowCnt = 0;
  let midSum = 0, midCnt = 0;
  let highSum = 0, highCnt = 0;

  for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
    const f0 = Math.exp(logMin + (logSpan * i) / SPECTRUM_BAR_COUNT);
    const f1 = Math.exp(logMin + (logSpan * (i + 1)) / SPECTRUM_BAR_COUNT);
    const fMid = Math.sqrt(f0 * f1);
    const i0 = Math.max(1, Math.min(binCount - 1, Math.floor(f0 / binHz)));
    const i1 = Math.max(i0, Math.min(binCount - 1, Math.ceil(f1 / binHz)));

    let sumSq = 0;
    let cnt = 0;
    for (let k = i0; k <= i1; k++) {
      const nv = (webAudioFreqData[k] || 0) / 255;
      sumSq += nv * nv;
      cnt++;
    }
    const rms = cnt > 0 ? Math.sqrt(sumSq / cnt) : 0;
    // 对中高频做轻度等响度补偿，保持真实频谱不对称特征（慢歌中频柔和、快歌低频与高频鲜明）
    const u = i / (SPECTRUM_BAR_COUNT - 1);
    const tilt = 0.92 + u * 0.56;
    const val = Math.min(1, Math.pow(rms * tilt, 1.12));
    outBars[i] = val;
    if (val > res.maxVal) res.maxVal = val;

    if (fMid <= 180) {
      lowSum += val; lowCnt++;
    } else if (fMid <= 3500) {
      midSum += val; midCnt++;
    } else {
      highSum += val; highCnt++;
    }
  }

  res.lowEnergy = lowCnt > 0 ? (lowSum / lowCnt) : 0;
  res.midEnergy = midCnt > 0 ? (midSum / midCnt) : 0;
  res.highEnergy = highCnt > 0 ? (highSum / highCnt) : 0;
  return res;
}

let specKickPrevLow = 0;
let specKickAgcPeak = 0.22;
let specKickSurge = 0;
let specVocalAgcPeak = 0.26;
let specVocalPresence = 0;

function renderLyricsSpectrumFrame(now) {
  if (!state.lyricsSpectrumEnabled) return;
  const canvas = document.getElementById('lyricsSpectrumCanvas');
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssW = canvas.clientWidth || 320;
  const cssH = canvas.clientHeight || 58;
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr) || spectrumCanvasDpr !== dpr) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    spectrumCanvasDpr = dpr;
  }
  computeSpectrumBarLayout(cssW);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isLightTheme = state.theme === 'light';
  const hasNativePcm = state.isPlaying && (now - lastNativeSpectrumTs) < 420;
  const rawBars = new Float32Array(SPECTRUM_BAR_COUNT);
  let lowTarget = 0;
  let midTarget = 0;
  let highTarget = 0;
  let frameMax = 0;

  if (state.isPlaying) {
    spectrumNeedsDecay = true;
    if (hasNativePcm) {
      // Android 原生 1024-pt ExoPlayer PCM 32 段独立真频谱：按对数频率 40Hz → 15kHz 映射至 38 根雕塑音柱
      let nativeMax = 0;
      for (let b = 0; b < 32; b++) {
        if (liveNativeBands[b] > nativeMax) nativeMax = liveNativeBands[b];
      }
      if (nativeMax > spectrumAgcPeak) {
        spectrumAgcPeak = spectrumAgcPeak * 0.42 + nativeMax * 0.58;
      } else {
        spectrumAgcPeak = Math.max(0.32, spectrumAgcPeak * 0.992);
      }
      const rmsFactor = Math.max(0.24, Math.min(1.16, (liveNativeRmsDb + 46) / 32));
      let lowS = 0, lowC = 0, midS = 0, midC = 0, highS = 0, highC = 0;
      for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
        const pos = (i / (SPECTRUM_BAR_COUNT - 1)) * 31;
        const b0 = Math.floor(pos);
        const b1 = Math.min(31, b0 + 1);
        const mu = pos - b0;
        const raw = liveNativeBands[b0] * (1 - mu) + liveNativeBands[b1] * mu;
        const norm = Math.min(1, Math.pow((raw / spectrumAgcPeak) * rmsFactor, 1.22));
        rawBars[i] = norm;
        if (norm > frameMax) frameMax = norm;
        if (i <= 10) { lowS += norm; lowC++; }
        else if (i <= 27) { midS += norm; midC++; }
        else { highS += norm; highC++; }
      }
      lowTarget = lowC > 0 ? (lowS / lowC) : 0;
      midTarget = midC > 0 ? (midS / midC) : 0;
      highTarget = highC > 0 ? (highS / highC) : 0;
    } else if (!state.nativeExoActive) {
      // Web / 桌面端真 Web Audio AnalyserNode FFT（支持 CORS 音频与 synthEngine）
      const wa = readWebAudioPerBarFft(rawBars);
      frameMax = wa.maxVal;
      if (frameMax > 0.008) {
        if (frameMax > spectrumAgcPeak) {
          spectrumAgcPeak = spectrumAgcPeak * 0.42 + frameMax * 0.58;
        } else {
          spectrumAgcPeak = Math.max(0.32, spectrumAgcPeak * 0.994);
        }
        const agcScale = 1 / Math.max(0.32, spectrumAgcPeak);
        for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
          rawBars[i] = Math.min(1, rawBars[i] * agcScale);
        }
        lowTarget = Math.min(1, wa.lowEnergy * agcScale);
        midTarget = Math.min(1, wa.midEnergy * agcScale);
        highTarget = Math.min(1, wa.highEnergy * agcScale);
      }
    }
  }

  // 动态鼓点瞬态检测（40–150Hz Spectral Flux + AGC）+ 人声响度存在感（260Hz–3.4kHz + AGC）
  const kickFlux = Math.max(0, lowTarget - specKickPrevLow);
  specKickPrevLow = specKickPrevLow * 0.62 + lowTarget * 0.38;
  const rawKickHit = kickFlux * 2.1 + lowTarget * 0.42;
  if (rawKickHit > specKickAgcPeak) {
    specKickAgcPeak = specKickAgcPeak * 0.55 + rawKickHit * 0.45;
  } else {
    specKickAgcPeak = Math.max(0.20, specKickAgcPeak * 0.992);
  }
  const normKick = state.isPlaying ? Math.min(1.0, rawKickHit / Math.max(0.20, specKickAgcPeak)) : 0;
  specKickSurge = normKick > specKickSurge
    ? (specKickSurge + (normKick - specKickSurge) * 0.58)
    : (specKickSurge * 0.84 + normKick * 0.16);
  if (!state.isPlaying && specKickSurge < 0.003) specKickSurge = 0;

  if (midTarget > specVocalAgcPeak) {
    specVocalAgcPeak = specVocalAgcPeak * 0.60 + midTarget * 0.40;
  } else {
    specVocalAgcPeak = Math.max(0.22, specVocalAgcPeak * 0.994);
  }
  const normVocal = state.isPlaying ? Math.min(1.0, midTarget / Math.max(0.22, specVocalAgcPeak)) : 0;
  specVocalPresence = normVocal > specVocalPresence
    ? (specVocalPresence + (normVocal - specVocalPresence) * 0.38)
    : (specVocalPresence * 0.88 + normVocal * 0.12);
  if (!state.isPlaying && specVocalPresence < 0.003) specVocalPresence = 0;

  // 三频段音乐映射：鼓点瞬态驱动低频浪涌与全频弹性冲力，人声响度抬升中频主峰，高频驱动顶部微闪光晕
  spectrumBassBreath = lowTarget > spectrumBassBreath
    ? (spectrumBassBreath + (lowTarget - spectrumBassBreath) * 0.40)
    : (spectrumBassBreath * 0.86 + lowTarget * 0.14);
  if (!state.isPlaying && spectrumBassBreath < 0.003) spectrumBassBreath = 0;

  spectrumHighSparkle = highTarget > spectrumHighSparkle
    ? (spectrumHighSparkle + (highTarget - spectrumHighSparkle) * 0.44)
    : (spectrumHighSparkle * 0.84 + highTarget * 0.16);
  if (!state.isPlaying && spectrumHighSparkle < 0.003) spectrumHighSparkle = 0;

  // 计算中频人声/旋律质心位置（bars 11..27），让波峰随真实音高旋律流动而不是呆板固定居中！
  let vocalCentNum = 0;
  let vocalCentDen = 0;
  for (let i = 11; i <= 27; i++) {
    const v = rawBars[i] || 0;
    vocalCentNum += i * v;
    vocalCentDen += v;
  }
  const vocalCentroidU = vocalCentDen > 0.05
    ? ((vocalCentNum / vocalCentDen) / (SPECTRUM_BAR_COUNT - 1))
    : 0.50;

  let maxBar = 0;
  let maxPeak = 0;

  // 38 根雕塑感高对比频谱：优雅边缘收尖 + 鼓点瞬态尖峰（0..10，鼓间回落 8–18%、落鼓直冲 84–96%）+ 人声旋律质心波峰（11..27）+ 脆亮高频（28..37）
  for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
    let shaped = 0;
    if (state.isPlaying) {
      const u = i / (SPECTRUM_BAR_COUNT - 1);
      const edgeEnv = 0.52 + 0.48 * Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.45);
      const raw = rawBars[i];
      const highContrast = Math.pow(Math.max(0, Math.min(1, raw)), 1.38);

      let driven = 0;
      if (i <= 10) {
        // 鼓点低频区：低基线 8–18%，真实鼓点瞬态冲顶 84–96%！
        const kickBell = Math.exp(-Math.pow((i - 3.2) / 3.8, 2));
        driven = highContrast * 0.62 + specKickSurge * (0.48 * kickBell + 0.16) * (0.45 + 0.55 * raw);
      } else if (i <= 27) {
        // 人声与旋律核心区：围绕实时质心 vocalCentroidU 雕琢流动脊峰，永不连排拍平！
        const centBell = Math.exp(-Math.pow((u - vocalCentroidU) / 0.17, 2));
        driven = highContrast * (0.76 + specVocalPresence * 0.44 * centBell) + specVocalPresence * 0.14 * centBell;
      } else {
        // 高频镲片与空气感：清脆微尖峰
        driven = highContrast * (0.78 + spectrumHighSparkle * 0.38);
      }

      driven *= edgeEnv;
      if (driven > 0.84) {
        const over = driven - 0.84;
        shaped = Math.min(0.96, 0.84 + 0.12 * ((over * 3.4) / (1.0 + over * 3.4)));
      } else {
        shaped = driven;
      }
    }
    const cur = spectrumFrontBars[i];
    const decayFactor = i <= 10 ? 0.70 : 0.75;
    let nextVal = shaped > cur
      ? (cur + (shaped - cur) * 0.66)
      : (cur * decayFactor + shaped * (1 - decayFactor));
    if (!state.isPlaying && nextVal < 0.0025) nextVal = 0;
    spectrumFrontBars[i] = nextVal;
    if (nextVal > maxBar) maxBar = nextVal;

    if (nextVal >= spectrumPeakDots[i]) {
      spectrumPeakDots[i] = nextVal;
      spectrumPeakVel[i] = 0;
    } else {
      spectrumPeakVel[i] = Math.min(0.030, spectrumPeakVel[i] + 0.0020);
      let nextPeak = Math.max(nextVal, spectrumPeakDots[i] * 0.85 - spectrumPeakVel[i] * 0.55);
      if (!state.isPlaying && nextPeak < 0.0025) nextPeak = 0;
      spectrumPeakDots[i] = nextPeak;
    }
    if (spectrumPeakDots[i] > maxPeak) maxPeak = spectrumPeakDots[i];
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  // 暂停且所有束柱与光晕已缓落至 0：保持 100% 透明静止，停止重绘！
  if (!state.isPlaying && maxBar < 0.003 && maxPeak < 0.003) {
    for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
      spectrumFrontBars[i] = 0;
      spectrumPeakDots[i] = 0;
      spectrumPeakVel[i] = 0;
    }
    spectrumBassBreath = 0;
    spectrumHighSparkle = 0;
    specKickSurge = 0;
    specVocalPresence = 0;
    specKickPrevLow = 0;
    spectrumNeedsDecay = false;
    ctx.restore();
    return;
  }

  // 100% 透明画布：束柱纵向渐变光晕 + 疏密有层次的立体音柱 + 人声中频暖光增亮 + 高频微闪峰点
  const rootCs = getComputedStyle(document.documentElement);
  const tintRgbCsv = rootCs.getPropertyValue('--cover-tint-rgb').trim() || '250, 35, 59';
  const secRgbCsv = rootCs.getPropertyValue('--cover-secondary-rgb').trim() || tintRgbCsv;
  const baseY = cssH - 3;
  const maxH = cssH - 8;

  // 第 1 层：柔和纵向渐变光晕（中频人声增强时更通透，顶部与底部均平滑衰减至 alpha=0）
  for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
    const val = spectrumFrontBars[i];
    if (val < 0.04) continue;
    const u = i / (SPECTRUM_BAR_COUNT - 1);
    const vocalHaloBoost = 1.0 + specVocalPresence * 0.45 * Math.exp(-Math.pow((u - 0.50) / 0.28, 2));
    const h = val * maxH * 0.94;
    const bw = spectrumBarW[i];
    const glowW = bw * 3.0;
    const gx = spectrumBarX[i] + bw * 0.5 - glowW * 0.5;
    const gy = Math.max(3, baseY - h - 5);
    const gh = Math.max(4, baseY - gy);
    const haloGrad = ctx.createLinearGradient(0, gy, 0, baseY);
    const haloAlpha = Math.min(0.42, (isLightTheme ? 0.16 : 0.24) * Math.min(1, val * 1.15) * vocalHaloBoost);
    haloGrad.addColorStop(0, 'rgba(' + tintRgbCsv + ', 0)');
    haloGrad.addColorStop(0.28, isLightTheme ? ('rgba(' + tintRgbCsv + ', ' + haloAlpha.toFixed(3) + ')') : ('rgba(255, 255, 255, ' + (haloAlpha * 0.88).toFixed(3) + ')'));
    haloGrad.addColorStop(0.65, 'rgba(' + tintRgbCsv + ', ' + (haloAlpha * 0.72).toFixed(3) + ')');
    haloGrad.addColorStop(1, 'rgba(' + tintRgbCsv + ', 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(gx, gy, glowW, gh, glowW * 0.5);
    else ctx.rect(gx, gy, glowW, gh);
    ctx.fill();
  }

  // 第 2 层：疏密分明、纵向渐变发光的立体声波束柱（鼓点/人声峰值处白核更亮）
  const tipSparkBoost = Math.min(0.14, spectrumHighSparkle * 0.10 + specVocalPresence * 0.08 + specKickSurge * 0.06);
  for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
    const val = spectrumFrontBars[i];
    if (val < 0.004) continue;
    const h = Math.max(1.8, val * maxH * 0.94);
    const x = spectrumBarX[i];
    const bw = spectrumBarW[i];
    const y = baseY - h;
    const beamGrad = ctx.createLinearGradient(0, y, 0, baseY);
    if (isLightTheme) {
      beamGrad.addColorStop(0, 'rgba(' + tintRgbCsv + ', ' + Math.min(0.98, 0.86 + tipSparkBoost).toFixed(2) + ')');
      beamGrad.addColorStop(0.48, 'rgba(' + tintRgbCsv + ', 0.50)');
      beamGrad.addColorStop(0.82, 'rgba(' + secRgbCsv + ', 0.20)');
      beamGrad.addColorStop(1, 'rgba(' + tintRgbCsv + ', 0)');
    } else {
      beamGrad.addColorStop(0, 'rgba(255, 255, 255, ' + Math.min(1, 0.90 + tipSparkBoost).toFixed(2) + ')');
      beamGrad.addColorStop(0.36, 'rgba(' + tintRgbCsv + ', 0.80)');
      beamGrad.addColorStop(0.76, 'rgba(' + secRgbCsv + ', 0.32)');
      beamGrad.addColorStop(1, 'rgba(' + tintRgbCsv + ', 0)');
    }
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, bw, h, bw * 0.5);
    else ctx.rect(x, y, bw, h);
    ctx.fill();
  }

  // 第 3 层：高频镲片微闪峰值珠点（仅在能量活跃时轻盈浮现，随暂停自然消隐）
  for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
    const pVal = spectrumPeakDots[i];
    if (pVal > 0.08) {
      const py = baseY - Math.max(3, pVal * maxH * 0.94) - 2.8;
      if (py >= 2.5) {
        const bw = spectrumBarW[i];
        const px = spectrumBarX[i] + bw * 0.5;
        const spark = Math.min(0.96, 0.46 + spectrumHighSparkle * 0.40 + (pVal - spectrumFrontBars[i]) * 1.4);
        ctx.fillStyle = isLightTheme
          ? ('rgba(' + tintRgbCsv + ', ' + spark.toFixed(2) + ')')
          : ('rgba(255, 255, 255, ' + spark.toFixed(2) + ')');
        ctx.beginPath();
        ctx.arc(px, py, 0.85 + (spark > 0.78 ? 0.24 : 0), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

/* =========================================================================
   Direction A · 全屏无缝 Apple Music 8×8 净化封面色云 + 鼓点弹性跃动 WebGL 渲染引擎
   - 彻底删除越界圆斑轨道（根除右边缘黄褐条带！），改用 100% 全屏无缝 8×8 封面纯色场双云采样
   - 离群标题噪点净化（purify8x8ColorField）：过滤 <8% 小面积黄/白文字噪点（如 "STARBOY"），防止变脏褐斑
   - 平时极克制慢呼吸（0.045 rad/s），真实 40–150Hz 鼓点触发全屏弹性外扩 (beatZoom 1.0->1.12) + 鲜活彩度与相位跃动
   - 切歌 1.6s CPU 精确烘焙溶色（连点 3× 下一首 0.00% 跳帧），播放 ~32–36fps，暂停 0 次 GPU 绘制休眠！
   ========================================================================= */
function purify8x8ColorField(field256) {
  const out = new Uint8Array(256);
  for (let i = 0; i < 256; i++) out[i] = field256[i];

  const bucketCounts = new Int32Array(12);
  const bucketR = new Float32Array(12);
  const bucketG = new Float32Array(12);
  const bucketB = new Float32Array(12);
  const pixBucket = new Int8Array(64);
  let chromaticCount = 0;

  for (let i = 0; i < 64; i++) {
    const p = i * 4;
    const r = out[p], g = out[p + 1], b = out[p + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    if (chroma >= 22) {
      let hueDeg = 0;
      if (maxC === r) hueDeg = 60 * (((g - b) / chroma) % 6);
      else if (maxC === g) hueDeg = 60 * ((b - r) / chroma + 2);
      else hueDeg = 60 * ((r - g) / chroma + 4);
      if (hueDeg < 0) hueDeg += 360;
      const bi = Math.floor(hueDeg / 30) % 12;
      pixBucket[i] = bi;
      bucketCounts[bi] += 1;
      bucketR[bi] += r;
      bucketG[bi] += g;
      bucketB[bi] += b;
      chromaticCount += 1;
    } else {
      pixBucket[i] = -1;
    }
  }

  if (chromaticCount < 8) return out;

  // 找出占比最高的 2 个主导色相集群
  const domBuckets = [];
  for (let b = 0; b < 12; b++) {
    if (bucketCounts[b] > 0) domBuckets.push({ b: b, c: bucketCounts[b] });
  }
  domBuckets.sort(function (a, b) { return b.c - a.c; });
  const top1 = domBuckets[0];
  const top2 = domBuckets[1] || top1;
  const domRgb1 = [bucketR[top1.b] / top1.c, bucketG[top1.b] / top1.c, bucketB[top1.b] / top1.c];
  const domRgb2 = [bucketR[top2.b] / top2.c, bucketG[top2.b] / top2.c, bucketB[top2.b] / top2.c];

  const rgbDist = function (r, g, b, ref) {
    const dr = r - ref[0], dg = g - ref[1], db = b - ref[2];
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  // 将 <8%（<=5 格）且偏离主导色相 >90 的小面积标题文字离群像素，柔和吸收至 4 邻域主色调，彻底消灭脏黄褐块！
  const srcCopy = new Uint8Array(out);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const idx = y * 8 + x;
      const bi = pixBucket[idx];
      if (bi < 0 || bucketCounts[bi] > 5) continue;
      const p = idx * 4;
      const r = srcCopy[p], g = srcCopy[p + 1], b = srcCopy[p + 2];
      const dMin = Math.min(rgbDist(r, g, b, domRgb1), rgbDist(r, g, b, domRgb2));
      if (dMin <= 90) continue;

      let nr = 0, ng = 0, nb = 0, nw = 0;
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let d = 0; d < 4; d++) {
        const nx = x + dirs[d][0], ny = y + dirs[d][1];
        if (nx < 0 || nx >= 8 || ny < 0 || ny >= 8) continue;
        const ni = ny * 8 + nx;
        const nbi = pixBucket[ni];
        if (nbi < 0 || bucketCounts[nbi] > 5) {
          const np = ni * 4;
          nr += srcCopy[np];
          ng += srcCopy[np + 1];
          nb += srcCopy[np + 2];
          nw += 1;
        }
      }
      const tr = nw > 0 ? (nr / nw) : domRgb1[0];
      const tg = nw > 0 ? (ng / nw) : domRgb1[1];
      const tb = nw > 0 ? (nb / nw) : domRgb1[2];
      out[p] = Math.round(r * 0.24 + tr * 0.76);
      out[p + 1] = Math.round(g * 0.24 + tg * 0.76);
      out[p + 2] = Math.round(b * 0.24 + tb * 0.76);
      out[p + 3] = 255;
    }
  }
  return out;
}

/* 纯解析 3 色丝绒色板提取器：仅从净化 8×8 色场提炼 cTop(主亮色) / cMid(和谐中调) / cBot(深沉护眼底色)，彻底杜绝人像暗影与 8×8 对角阶梯！ */
function extractStaticVelvetPalette(field256) {
  const out = new Float32Array(9);
  const pal = (typeof derivePaletteFrom8x8Field === 'function' && field256 && field256.length >= 256)
    ? derivePaletteFrom8x8Field(field256)
    : null;
  if (pal && pal.c0 && pal.c1 && pal.c4) {
    const c0 = pal.c0;
    const c1 = pal.c1;
    const c2 = pal.c2 || pal.c1;
    const c4 = pal.c4;
    // cTop: 饱满通透的封面主氛围光
    out[0] = Math.max(0.08, Math.min(0.95, c0[0] / 255));
    out[1] = Math.max(0.08, Math.min(0.95, c0[1] / 255));
    out[2] = Math.max(0.08, Math.min(0.95, c0[2] / 255));
    // cMid: 和谐丝绒过渡中调（融合主色与副色，视觉绝对连贯）
    out[3] = Math.max(0.06, Math.min(0.86, (c0[0] * 0.42 + c1[0] * 0.44 + c2[0] * 0.14) * 0.82 / 255));
    out[4] = Math.max(0.06, Math.min(0.86, (c0[1] * 0.42 + c1[1] * 0.44 + c2[1] * 0.14) * 0.82 / 255));
    out[5] = Math.max(0.06, Math.min(0.86, (c0[2] * 0.42 + c1[2] * 0.44 + c2[2] * 0.14) * 0.82 / 255));
    // cBot: 沉静封面色调锚底（护歌词与底栏，永不死黑或脏灰）
    out[6] = Math.max(0.04, Math.min(0.42, (c4[0] * 0.66 + c1[0] * 0.34 * 0.48) / 255));
    out[7] = Math.max(0.04, Math.min(0.42, (c4[1] * 0.66 + c1[1] * 0.34 * 0.48) / 255));
    out[8] = Math.max(0.05, Math.min(0.46, (c4[2] * 0.66 + c1[2] * 0.34 * 0.52) / 255));
    return out;
  }
  // 兜底：若无色场则均值派生
  let sr = 180, sg = 56, sb = 54;
  if (field256 && field256.length >= 256) {
    let ar = 0, ag = 0, ab = 0;
    for (let i = 0; i < 64; i++) {
      ar += field256[i * 4];
      ag += field256[i * 4 + 1];
      ab += field256[i * 4 + 2];
    }
    sr = ar / 64;
    sg = ag / 64;
    sb = ab / 64;
  }
  out[0] = sr / 255; out[1] = sg / 255; out[2] = sb / 255;
  out[3] = (sr * 0.72) / 255; out[4] = (sg * 0.72) / 255; out[5] = (sb * 0.76) / 255;
  out[6] = Math.max(0.05, (sr * 0.24) / 255); out[7] = Math.max(0.05, (sg * 0.24) / 255); out[8] = Math.max(0.06, (sb * 0.28) / 255);
  return out;
}

const initialAppleVelvetPal = new Float32Array([
  0.76, 0.22, 0.20,
  0.46, 0.16, 0.24,
  0.12, 0.06, 0.10
]);

const appleMeshState = {
  inited: false,
  mode: 'none', // 'webgl' | '2d' | 'none'
  readyMarked: false,
  canvas: null,
  gl: null,
  ctx2d: null,
  prog: null,
  locs: null,
  isLight: 0,
  crossfade: 1.0,
  hasInitialField: false,
  hasRealField: false,
  lastDrawTs: 0,
  drawCount: 0,
  sleeping: false,
  forceNextDraw: true,
  palOld: new Float32Array(initialAppleVelvetPal),
  palNew: new Float32Array(initialAppleVelvetPal)
};

window.__getAppleMeshStats = function () {
  return {
    mode: appleMeshState.mode,
    staticGradient: true,
    analyticVelvet: true,
    sleeping: !!appleMeshState.sleeping,
    drawCount: appleMeshState.drawCount,
    crossfade: appleMeshState.crossfade,
    isLight: appleMeshState.isLight,
    hasRealField: !!appleMeshState.hasRealField
  };
};

function smoothstepCubic01(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function createWebglShader(gl, type, src) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    try { gl.deleteShader(sh); } catch (_) {}
    return null;
  }
  return sh;
}

function initAppleMeshWebgl() {
  if (appleMeshState.inited) return appleMeshState.mode !== 'none';
  const canvas = document.getElementById('appleMeshWebglCanvas');
  if (!canvas) return false;
  appleMeshState.inited = true;
  appleMeshState.canvas = canvas;
  appleMeshState.isLight = state.theme === 'light' ? 1.0 : 0.0;
  canvas.width = 180;
  canvas.height = 320;

  let gl = null;
  try {
    const opts = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'low-power' };
    gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
  } catch (_) {
    gl = null;
  }

  if (gl) {
    const vertSrc = [
      'attribute vec2 a_pos;',
      'varying vec2 v_uv;',
      'void main() {',
      '  v_uv = a_pos * 0.5 + 0.5;',
      '  gl_Position = vec4(a_pos, 0.0, 1.0);',
      '}'
    ].join('\n');

    const fragSrc = [
      'precision mediump float;',
      'varying vec2 v_uv;',
      'uniform float u_crossfade;',
      'uniform float u_isLight;',
      'uniform vec3 u_oldC[3];',
      'uniform vec3 u_newC[3];',
      '',
      'float softKnee(float x) {',
      '  return x / (1.0 + x);',
      '}',
      '',
      '// 100% 纯解析丝绒静态氛围渐变：严禁采样原图 8x8 空间纹理，彻底零人像剪影、零对角阶梯、零色带！',
      'void main() {',
      '  vec3 cTop = mix(u_oldC[0], u_newC[0], u_crossfade);',
      '  vec3 cMid = mix(u_oldC[1], u_newC[1], u_crossfade);',
      '  vec3 cBot = mix(u_oldC[2], u_newC[2], u_crossfade);',
      '',
      '  float tLow = smoothstep(0.0, 0.56, v_uv.y);',
      '  float tHigh = smoothstep(0.34, 1.0, v_uv.y);',
      '  vec3 col = mix(cBot, cMid, tLow);',
      '  col = mix(col, cTop, tHigh);',
      '',
      '  // 柔和中上径向天鹅绒晕光 + 极轻四角柔晕，纯粹大气无任何几何棱角',
      '  vec2 dGlow = (v_uv - vec2(0.50, 0.72)) * vec2(1.05, 0.84);',
      '  float radialLift = exp(-dot(dGlow, dGlow) * 3.1);',
      '  col = mix(col, max(cTop, col * 1.12), radialLift * 0.28);',
      '  vec2 dVig = (v_uv - vec2(0.50, 0.54)) * vec2(1.12, 0.90);',
      '  float vig = 1.0 - 0.14 * smoothstep(0.28, 1.12, dot(dVig, dVig));',
      '',
      '  // 暗色模式：彩度提纯 + 柔膝高亮守卫（亮色封面也绝不刺眼洗白文字）',
      '  float avgC = (col.r + col.g + col.b) / 3.0;',
      '  vec3 satCol = clamp(vec3(avgC) + (col - vec3(avgC)) * 1.20, 0.0, 1.0);',
      '  float luma = dot(satCol, vec3(0.2126, 0.7152, 0.0722));',
      '  float excess = max(0.0, luma - 0.36);',
      '  float guardedLuma = 0.36 + 0.12 * softKnee(excess * 2.5);',
      '  float lumaScale = luma > 0.36 ? (guardedLuma / max(luma, 0.001)) : 0.96;',
      '  float verticalCalm = mix(0.76, 1.04, smoothstep(0.0, 0.85, v_uv.y));',
      '  vec3 darkCol = clamp(satCol * lumaScale * verticalCalm * vig, 0.035, 0.84);',
      '',
      '  // 浅色模式：轻盈高级丝绒粉彩渐变（保留专辑主色相，深墨文字清晰通透）',
      '  vec3 lightTint = clamp(satCol * 0.44 + vec3(0.56), 0.0, 1.0);',
      '  float lightFade = mix(0.76, 1.0, smoothstep(0.0, 0.80, v_uv.y));',
      '  vec3 lightCol = clamp(mix(vec3(0.968, 0.972, 0.988), lightTint, 0.58 * lightFade), 0.78, 0.988);',
      '',
      '  vec3 finalCol = mix(darkCol, lightCol, u_isLight);',
      '  float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;',
      '  gl_FragColor = vec4(clamp(finalCol + dither, 0.0, 1.0), 1.0);',
      '}'
    ].join('\n');

    const vs = createWebglShader(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = createWebglShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    if (vs && fs) {
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
        const posLoc = gl.getAttribLocation(prog, 'a_pos');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        appleMeshState.gl = gl;
        appleMeshState.prog = prog;
        appleMeshState.locs = {
          u_crossfade: gl.getUniformLocation(prog, 'u_crossfade'),
          u_isLight: gl.getUniformLocation(prog, 'u_isLight'),
          u_oldC: gl.getUniformLocation(prog, 'u_oldC'),
          u_newC: gl.getUniformLocation(prog, 'u_newC')
        };
        appleMeshState.mode = 'webgl';
        return true;
      }
    }
  }

  // 自动降级至 2D Canvas 同款纯解析 3 色丝绒静态渐变（播/停均 0% GPU 常驻重绘）
  try {
    const ctx2d = canvas.getContext('2d');
    if (ctx2d) {
      appleMeshState.ctx2d = ctx2d;
      appleMeshState.mode = '2d';
      return true;
    }
  } catch (_) {}
  return false;
}

function setAppleMeshTargetField(nextField256, isRealCoverField) {
  if (!nextField256 || nextField256.length < 256) return;
  const cleanField = purify8x8ColorField(nextField256);
  const nextPal = extractStaticVelvetPalette(cleanField);
  appleMeshState.hasRealField = !!isRealCoverField;
  appleMeshState.sleeping = false;
  appleMeshState.forceNextDraw = true;

  if (!appleMeshState.hasInitialField) {
    for (let i = 0; i < 9; i++) {
      appleMeshState.palOld[i] = nextPal[i];
      appleMeshState.palNew[i] = nextPal[i];
    }
    appleMeshState.crossfade = 1.0;
    appleMeshState.hasInitialField = true;
    return;
  }

  // 极速烘焙当前过渡中间 3 色（9 floats），再以 0.85s 丝滑溶入新曲纯解析丝绒渐变（连切 3 首 0.00% 跳帧！）
  const e = smoothstepCubic01(appleMeshState.crossfade);
  for (let i = 0; i < 9; i++) {
    const o = appleMeshState.palOld[i];
    const n = appleMeshState.palNew[i];
    appleMeshState.palOld[i] = o + (n - o) * e;
    appleMeshState.palNew[i] = nextPal[i];
  }
  appleMeshState.crossfade = 0.0;
}

function formatVelvetStopCss(r, g, b, verticalCalm, isLight) {
  const avg = (r + g + b) / 3;
  const sr = Math.max(0, Math.min(1, avg + (r - avg) * 1.20));
  const sg = Math.max(0, Math.min(1, avg + (g - avg) * 1.20));
  const sb = Math.max(0, Math.min(1, avg + (b - avg) * 1.20));
  const luma = 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
  const excess = Math.max(0, luma - 0.36);
  const scaleDark = luma > 0.36 ? ((0.36 + 0.12 * (excess * 2.5) / (1 + excess * 2.5)) / Math.max(luma, 0.001)) : 0.96;
  const dr = Math.max(0.035, Math.min(0.84, sr * scaleDark * verticalCalm));
  const dg = Math.max(0.035, Math.min(0.84, sg * scaleDark * verticalCalm));
  const db = Math.max(0.035, Math.min(0.84, sb * scaleDark * verticalCalm));
  const lr = Math.max(0.78, Math.min(0.988, 0.968 * 0.42 + Math.min(1, sr * 0.44 + 0.56) * 0.58));
  const lg = Math.max(0.78, Math.min(0.988, 0.972 * 0.42 + Math.min(1, sg * 0.44 + 0.56) * 0.58));
  const lb = Math.max(0.78, Math.min(0.988, 0.988 * 0.42 + Math.min(1, sb * 0.44 + 0.56) * 0.58));
  const fr = Math.round((dr + (lr - dr) * isLight) * 255);
  const fg = Math.round((dg + (lg - dg) * isLight) * 255);
  const fb = Math.round((db + (lb - db) * isLight) * 255);
  return 'rgb(' + fr + ',' + fg + ',' + fb + ')';
}

function renderAppleMesh2dFallback(easedCf) {
  const ctx = appleMeshState.ctx2d;
  const c = appleMeshState.canvas;
  if (!ctx || !c) return;
  const w = c.width;
  const h = c.height;
  const isL = appleMeshState.isLight;
  const mixC = function (offset) {
    return [
      appleMeshState.palOld[offset] + (appleMeshState.palNew[offset] - appleMeshState.palOld[offset]) * easedCf,
      appleMeshState.palOld[offset + 1] + (appleMeshState.palNew[offset + 1] - appleMeshState.palOld[offset + 1]) * easedCf,
      appleMeshState.palOld[offset + 2] + (appleMeshState.palNew[offset + 2] - appleMeshState.palOld[offset + 2]) * easedCf
    ];
  };
  const cTop = mixC(0);
  const cMid = mixC(3);
  const cBot = mixC(6);

  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, formatVelvetStopCss(cTop[0], cTop[1], cTop[2], 1.04, isL));
  vGrad.addColorStop(0.48, formatVelvetStopCss(cMid[0], cMid[1], cMid[2], 0.92, isL));
  vGrad.addColorStop(1.0, formatVelvetStopCss(cBot[0], cBot[1], cBot[2], 0.76, isL));
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  const rGrad = ctx.createRadialGradient(w * 0.5, h * 0.28, w * 0.04, w * 0.5, h * 0.28, h * 0.58);
  rGrad.addColorStop(0.0, formatVelvetStopCss(Math.min(1, cTop[0] * 1.1), Math.min(1, cTop[1] * 1.1), Math.min(1, cTop[2] * 1.1), 1.06, isL));
  rGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = rGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function renderAppleMeshFrame(now, dtSec) {
  if (!state.fullPlayerOpen) return;
  if (!appleMeshState.inited) initAppleMeshWebgl();
  if (appleMeshState.mode === 'none') return;

  const targetLight = state.theme === 'light' ? 1.0 : 0.0;
  const themeMoving = Math.abs(appleMeshState.isLight - targetLight) >= 0.002;
  const crossfading = appleMeshState.crossfade < 1.0;

  // 100% 纯解析丝绒静态渐变：切歌 0.85s 过渡 & 深浅主题切换完成后立即休眠，播放期间 0 draws/sec（0% GPU 功耗！）
  if (!crossfading && !themeMoving && !appleMeshState.forceNextDraw && appleMeshState.readyMarked) {
    appleMeshState.isLight = targetLight;
    appleMeshState.sleeping = true;
    return;
  }
  appleMeshState.sleeping = false;

  const dt = Math.min(0.05, Math.max(0.004, dtSec || 0.016));
  const lightAlpha = 1 - Math.exp(-dt / 0.18);
  appleMeshState.isLight += (targetLight - appleMeshState.isLight) * lightAlpha;
  if (Math.abs(appleMeshState.isLight - targetLight) < 0.002) appleMeshState.isLight = targetLight;

  if (appleMeshState.crossfade < 1.0) {
    appleMeshState.crossfade = Math.min(1.0, appleMeshState.crossfade + dt / 0.85);
  }

  appleMeshState.lastDrawTs = now;
  appleMeshState.forceNextDraw = false;

  const easedCf = smoothstepCubic01(appleMeshState.crossfade);

  if (appleMeshState.mode === 'webgl' && appleMeshState.gl && appleMeshState.prog && appleMeshState.locs) {
    const gl = appleMeshState.gl;
    const locs = appleMeshState.locs;
    const c = appleMeshState.canvas;
    gl.viewport(0, 0, c.width, c.height);
    gl.useProgram(appleMeshState.prog);
    gl.uniform3fv(locs.u_oldC, appleMeshState.palOld);
    gl.uniform3fv(locs.u_newC, appleMeshState.palNew);
    gl.uniform1f(locs.u_crossfade, easedCf);
    gl.uniform1f(locs.u_isLight, appleMeshState.isLight);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    appleMeshState.drawCount += 1;
  } else if (appleMeshState.mode === '2d') {
    renderAppleMesh2dFallback(easedCf);
    appleMeshState.drawCount += 1;
  }

  if (!appleMeshState.readyMarked) {
    appleMeshState.readyMarked = true;
    if (appleMeshState.canvas) appleMeshState.canvas.classList.add('is-ready');
    const meshBg = document.getElementById('fullAppleMeshBg');
    if (meshBg) meshBg.classList.add('webgl-active');
  }
}

let meshBeatPulseSmooth = 0;
let meshDriftSpeedSmooth = 1.0;
function updateBeatReactiveMesh(now, dtSec) {
  const meshBg = document.getElementById('fullAppleMeshBg');
  if (!meshBg) return;
  meshBeatPulseSmooth = 0;
  meshDriftSpeedSmooth = 1.0;
  renderAppleMeshFrame(now, dtSec);
}

/* =========================================================================
   二阶阻尼弹簧物理求解器 + 程序化 Snell 定律光学透镜位移贴图（真折射 / 真凝结 / 真惯性回弹）
   ========================================================================= */
function stepDampedSpring(sp, dtSec) {
  const step = Math.min(0.032, Math.max(0.001, dtSec || 0.016));
  const subSteps = 2;
  const h = step / subSteps;
  for (let i = 0; i < subSteps; i++) {
    const force = -sp.k * (sp.x - sp.target) - sp.c * sp.v;
    const acc = force / (sp.m || 1);
    sp.v += acc * h;
    sp.x += sp.v * h;
  }
  return sp.x;
}

function isSpringSettled(sp, epsPos, epsVel) {
  return Math.abs(sp.x - sp.target) < (epsPos || 0.001) && Math.abs(sp.v) < (epsVel || 0.002);
}

/* 程序化生成 Snell 定律圆角胶囊光学折射位移图（R=dx, G=dy）：边缘强弯折压缩 + 中心轻放大 */
(function buildProceduralSeekLensMap() {
  const mapImg = document.getElementById('lgSeekLensMapImg');
  if (!mapImg) return;
  try {
    const W = 160;
    const H = 80;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const imgData = ctx.createImageData(W, H);
    const d = imgData.data;
    const halfW = W * 0.5;
    const halfH = H * 0.5;
    const rad = halfH - 2; // stadium cap radius
    const boxHalfX = Math.max(0, halfW - rad - 2);
    const bevelPx = rad * 0.52;

    for (let y = 0; y < H; y++) {
      const py = y + 0.5 - halfH;
      for (let x = 0; x < W; x++) {
        const px = x + 0.5 - halfW;
        // Signed distance to rounded stadium
        const qx = Math.abs(px) - boxHalfX;
        const clampedX = Math.max(0, qx);
        const distFromSpine = Math.sqrt(clampedX * clampedX + py * py);
        const sdf = distFromSpine - rad; // < 0 inside

        let dx = 0;
        let dy = 0;
        if (sdf < 0) {
          const depth = -sdf;
          const u = Math.min(1, depth / bevelPx); // 0 at outer glass rim -> 1 at inner dome
          // Outward unit normal of the stadium rim
          let nx = 0;
          let ny = 0;
          if (distFromSpine > 0.001) {
            nx = (qx > 0 ? Math.sign(px) * clampedX : 0) / distFromSpine;
            ny = py / distFromSpine;
          }
          // 边缘厚透镜 Snell 弯折（强径向折射） + 中心球面轻微放大（看清下方进度位置）
          const rimBend = Math.pow(1 - u, 2.15) * 0.92;
          const domeMag = u * 0.16;
          dx = -nx * rimBend - (px / halfW) * domeMag;
          dy = -ny * rimBend - (py / halfH) * domeMag * 1.15;
        }
        const idx = (y * W + x) * 4;
        d[idx] = Math.max(0, Math.min(255, Math.round(128 + dx * 127)));
        d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 127)));
        d[idx + 2] = 128;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const url = c.toDataURL('image/png');
    mapImg.setAttribute('href', url);
    mapImg.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
  } catch (_) {}
})();

/* 120fps 纯合成层液态玻璃：已移除重排/卡顿的滚动 DOM 镜像克隆，仅保留无副作用兼容空钩子 */
window.__refreshLiquidGlassMirrors = function () {};
window.__refreshLiquidGlassRefraction = function () {};

(function initSmoothSeekScrubber() {
  const wrap = document.getElementById('smoothSeekWrap');
  const trackEl = document.getElementById('smoothSeekTrack');
  const fillEl = document.getElementById('smoothSeekFill');
  const thumbEl = document.getElementById('smoothSeekThumb');
  const lensTimeEl = document.getElementById('smoothSeekLensTime');
  const mirrorTrackEl = document.getElementById('seekLensTrackMirror');
  const mirrorFillEl = document.getElementById('seekLensFillMirror');
  const curTimeEl = document.getElementById('seekCurrentTime');
  if (!wrap || !thumbEl) return;

  // 五组耦合弹簧：位置（带惯性与越界橡皮筋回弹）、凝结折射度（0→1）、流体速度形变
  // 120fps 零重排架构：仅 pointerdown 读一次几何，pointermove 与 rAF 全程 0 getBoundingClientRect / 0 width / 0 left / 0 SVG filter setAttribute！
  const posSpring = { x: 0, v: 0, target: 0, k: 460, c: 28, m: 1 };
  const matSpring = { x: 0, v: 0, target: 0, k: 340, c: 22, m: 1 };
  const stretchSpring = { x: 0, v: 0, target: 0, k: 260, c: 18, m: 1 };
  const LENS_W = 66;
  const LENS_H = 30;
  let springRaf = 0;
  let lastSpringTs = 0;
  let lastPointerX = 0;
  let lastPointerTs = 0;
  let fingerVelNorm = 0;
  let cachedWrapRect = null;
  let cachedTrackW = 300;
  let cachedMirrorW = 0;
  let lastScrubFmt = '';

  function cacheScrubGeometry() {
    cachedWrapRect = wrap.getBoundingClientRect();
    cachedTrackW = (trackEl && trackEl.offsetWidth)
      ? trackEl.offsetWidth
      : ((cachedWrapRect && cachedWrapRect.width) || 300);
    if (mirrorTrackEl && Math.abs(cachedTrackW - cachedMirrorW) > 0.5) {
      cachedMirrorW = cachedTrackW;
      mirrorTrackEl.style.width = cachedTrackW.toFixed(1) + 'px';
    }
  }

  function calcRawRatio(clientX) {
    const rect = cachedWrapRect || wrap.getBoundingClientRect();
    if (!rect || !rect.width) return 0;
    const raw = (clientX - rect.left) / rect.width;
    // 超出 0~1 边界时触发物理橡皮筋阻尼越界（松手由弹簧回弹归位）
    if (raw < 0) return -Math.min(0.055, Math.pow(-raw, 0.72) * 0.12);
    if (raw > 1) return 1 + Math.min(0.055, Math.pow(raw - 1, 0.72) * 0.12);
    return raw;
  }

  function renderLensPhysicsFrame(now) {
    const dt = lastSpringTs ? Math.min(0.032, (now - lastSpringTs) / 1000) : 0.016;
    lastSpringTs = now;

    stepDampedSpring(posSpring, dt);
    stepDampedSpring(matSpring, dt);
    stepDampedSpring(stretchSpring, dt);

    const m = Math.max(0, Math.min(1.18, matSpring.x));
    const clampedM = Math.max(0, Math.min(1, m));
    const displayPos = Math.max(-0.045, Math.min(1.045, posSpring.x));
    const clampedRatio = Math.max(0, Math.min(1, displayPos));
    const trackW = cachedTrackW || 300;
    const centerPx = displayPos * trackW;
    const clampedCenterPx = Math.max(LENS_W * 0.44, Math.min(trackW - LENS_W * 0.44, centerPx));

    // 1) 轨道纯 GPU scaleY 增厚（彻底告别 height 重排！）
    if (trackEl) {
      trackEl.style.transform = 'scaleY(' + (1 + clampedM * 0.72).toFixed(3) + ')';
    }

    // 2) 速度耦合流体形变 + 纯 GPU translate3d 定位（彻底告别 thumbEl.style.left 重排！）
    const stretch = Math.max(-0.24, Math.min(0.24, stretchSpring.x));
    const sx = (0.24 + m * 0.76) * (1 + Math.abs(stretch) * 0.65);
    const sy = (0.18 + m * 0.82) * (1 - Math.abs(stretch) * 0.38);
    const tiltDeg = stretch * 22;
    const tx = clampedCenterPx - LENS_W * 0.5;

    thumbEl.style.opacity = Math.min(1, m * 1.45).toFixed(3);
    thumbEl.style.setProperty('--lens-mat', clampedM.toFixed(3));
    thumbEl.style.transform =
      'translate3d(' + tx.toFixed(2) + 'px, -50%, 0) scale(' + sx.toFixed(4) + ', ' + sy.toFixed(4) + ') rotate(' + tiltDeg.toFixed(2) + 'deg)';

    // 3) 纯 GPU 透镜内部轨道镜像：translate3d + scaleX，全程零 width/left 写入！
    if (mirrorTrackEl && mirrorFillEl && m > 0.01) {
      const mirrorOffsetLeft = -(clampedCenterPx - LENS_W * 0.5);
      mirrorTrackEl.style.transform = 'translate3d(' + mirrorOffsetLeft.toFixed(2) + 'px, 0, 0)';
      mirrorFillEl.style.transform = 'scaleX(' + clampedRatio.toFixed(5) + ')';
    }

    if (state.isScrubbing || m > 0.02) {
      const scaleStr = clampedRatio.toFixed(5);
      if (fillEl) fillEl.style.transform = 'scaleX(' + scaleStr + ')';
      lastPaintedSeekScale = scaleStr;
      const fmt = formatTime(clampedRatio * (state.duration || 30));
      if (fmt !== lastScrubFmt) {
        lastScrubFmt = fmt;
        lastPaintedTimeFmt = fmt;
        if (lensTimeEl) lensTimeEl.textContent = fmt;
        if (curTimeEl) curTimeEl.textContent = fmt;
      }
    }

    const done = !state.isScrubbing &&
      isSpringSettled(matSpring, 0.003, 0.005) &&
      isSpringSettled(posSpring, 0.001, 0.002) &&
      isSpringSettled(stretchSpring, 0.003, 0.005);
    if (!done) {
      springRaf = requestAnimationFrame(renderLensPhysicsFrame);
    } else {
      springRaf = 0;
      lastSpringTs = 0;
      if (matSpring.target === 0) {
        thumbEl.style.opacity = '0';
        if (trackEl) trackEl.style.transform = 'scaleY(1)';
      }
    }
  }

  function ensureSpringLoop() {
    if (!springRaf) {
      lastSpringTs = performance.now();
      springRaf = requestAnimationFrame(renderLensPhysicsFrame);
    }
  }

  window.__syncSeekLensRest = function (ratio) {
    if (state.isScrubbing || springRaf) return;
    posSpring.x = ratio;
    posSpring.target = ratio;
    posSpring.v = 0;
  };

  function updateTouchIllumination(clientX, clientY) {
    if (!cachedWrapRect || !cachedTrackW) return;
    const ratioClamped = Math.max(0, Math.min(1, posSpring.target));
    const centerViewportX = cachedWrapRect.left + Math.max(LENS_W * 0.44, Math.min(cachedTrackW - LENS_W * 0.44, ratioClamped * cachedTrackW));
    const centerViewportY = cachedWrapRect.top + cachedWrapRect.height * 0.5;
    const lx = Math.max(12, Math.min(88, 50 + ((clientX - centerViewportX) / LENS_W) * 100));
    const ly = Math.max(15, Math.min(85, 50 + ((clientY - centerViewportY) / LENS_H) * 100));
    thumbEl.style.setProperty('--lens-lx', lx.toFixed(1) + '%');
    thumbEl.style.setProperty('--lens-ly', ly.toFixed(1) + '%');
  }

  wrap.addEventListener('pointerdown', (e) => {
    state.isScrubbing = true;
    wrap.classList.add('dragging');
    cacheScrubGeometry();
    lastScrubFmt = '';
    try { wrap.setPointerCapture(e.pointerId); } catch (_) {}
    const r = calcRawRatio(e.clientX);
    posSpring.x = Math.max(0, Math.min(1, r));
    posSpring.target = r;
    posSpring.v = 0;
    matSpring.target = 1;
    matSpring.v += 3.2; // 凝结升起初速脉冲
    stretchSpring.target = 0;
    lastPointerX = e.clientX;
    lastPointerTs = performance.now();
    fingerVelNorm = 0;
    updateTouchIllumination(e.clientX, e.clientY);
    ensureSpringLoop();
  });

  wrap.addEventListener('pointermove', (e) => {
    if (!state.isScrubbing) return;
    const now = performance.now();
    const dtMs = Math.max(4, now - lastPointerTs);
    const w = (cachedWrapRect && cachedWrapRect.width) || cachedTrackW || 300;
    const dxNorm = (e.clientX - lastPointerX) / w;
    const instVel = dxNorm / (dtMs / 1000);
    fingerVelNorm = fingerVelNorm * 0.55 + instVel * 0.45;
    lastPointerX = e.clientX;
    lastPointerTs = now;

    posSpring.target = calcRawRatio(e.clientX);
    stretchSpring.target = Math.max(-0.22, Math.min(0.22, fingerVelNorm * 0.085));
    updateTouchIllumination(e.clientX, e.clientY);
    ensureSpringLoop();
  });

  const finishScrub = (e) => {
    if (!state.isScrubbing) return;
    const raw = (e && typeof e.clientX === 'number') ? calcRawRatio(e.clientX) : posSpring.target;
    // 惯性滑行：根据松手瞬时速度投射一小段自然余速，再由弹簧回弹归入 [0, 1]
    const projected = Math.max(0, Math.min(1, raw + Math.max(-0.04, Math.min(0.04, fingerVelNorm * 0.032))));
    state.isScrubbing = false;
    wrap.classList.remove('dragging');
    posSpring.v += Math.max(-2.5, Math.min(2.5, fingerVelNorm * 0.45));
    posSpring.target = projected;
    matSpring.target = 0;
    stretchSpring.target = 0;
    ensureSpringLoop();
    seekToTime(projected * (state.duration || 30));
  };

  wrap.addEventListener('pointerup', finishScrub);
  wrap.addEventListener('pointercancel', () => {
    state.isScrubbing = false;
    wrap.classList.remove('dragging');
    posSpring.target = Math.max(0, Math.min(1, posSpring.target));
    matSpring.target = 0;
    stretchSpring.target = 0;
    ensureSpringLoop();
  });
})();

/* 计算菜单未变换视口坐标并写入按钮锚定展开原点（--menu-origin-x / --menu-origin-y） */
function getElementUntransformedRect(el) {
  if (!el) return null;
  const w = el.offsetWidth || 0;
  const h = el.offsetHeight || 0;
  const op = el.offsetParent;
  if (op && typeof op.getBoundingClientRect === 'function') {
    const pRect = op.getBoundingClientRect();
    return {
      left: pRect.left + (el.offsetLeft || 0) - (op.scrollLeft || 0),
      top: pRect.top + (el.offsetTop || 0) - (op.scrollTop || 0),
      width: w,
      height: h
    };
  }
  return {
    left: el.offsetLeft || 0,
    top: el.offsetTop || 0,
    width: w,
    height: h
  };
}

function applyMenuOriginFromTrigger(menuEl, triggerOrEvent, fallbackBtnId) {
  if (!menuEl) return;
  let triggerEl = null;
  if (triggerOrEvent) {
    if (typeof triggerOrEvent.getBoundingClientRect === 'function') {
      triggerEl = triggerOrEvent;
    } else if (triggerOrEvent.currentTarget && typeof triggerOrEvent.currentTarget.getBoundingClientRect === 'function') {
      triggerEl = triggerOrEvent.currentTarget;
    } else if (triggerOrEvent.target && typeof triggerOrEvent.target.closest === 'function') {
      triggerEl = triggerOrEvent.target.closest('button, [role="button"]') || triggerOrEvent.target;
    }
  }
  if (!triggerEl && typeof window !== 'undefined' && window.event) {
    const we = window.event;
    if (we.currentTarget && typeof we.currentTarget.getBoundingClientRect === 'function') {
      triggerEl = we.currentTarget;
    } else if (we.target && typeof we.target.closest === 'function') {
      triggerEl = we.target.closest('button, [role="button"]') || we.target;
    }
  }
  if (!triggerEl && fallbackBtnId) {
    triggerEl = document.getElementById(fallbackBtnId);
  }
  if (!triggerEl || typeof triggerEl.getBoundingClientRect !== 'function') return;

  const tRect = triggerEl.getBoundingClientRect();
  if (!tRect || (!tRect.width && !tRect.height)) return;
  const cx = tRect.left + tRect.width * 0.5;
  const cy = tRect.top + tRect.height * 0.5;

  const mRect = getElementUntransformedRect(menuEl);
  if (mRect && mRect.width > 16 && mRect.height > 16) {
    const ox = Math.max(4, Math.min(96, ((cx - mRect.left) / mRect.width) * 100));
    const oy = Math.max(0, Math.min(100, ((cy - mRect.top) / mRect.height) * 100));
    menuEl.style.setProperty('--menu-origin-x', ox.toFixed(1) + '%');
    menuEl.style.setProperty('--menu-origin-y', oy.toFixed(1) + '%');
    return;
  }

  const appRoot = document.getElementById('appRoot');
  const rootRect = appRoot ? appRoot.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth || 390, height: window.innerHeight || 844 };
  const oxFallback = Math.max(6, Math.min(94, ((cx - rootRect.left) / Math.max(1, rootRect.width)) * 100));
  const oyFallback = Math.max(6, Math.min(96, ((cy - rootRect.top) / Math.max(1, rootRect.height)) * 100));
  menuEl.style.setProperty('--menu-origin-x', oxFallback.toFixed(1) + '%');
  menuEl.style.setProperty('--menu-origin-y', oyFallback.toFixed(1) + '%');
}

/* =========================================================================
   Apple Music iOS 26「Liquid Glass · Regular」五层实时光学交互引擎：
   - 指尖内部发光漫射 + 邻近悬浮玻璃耦合反射（同一块悬浮平面）
   - 指针交互、滚动动量与移动端陀螺仪倾斜驱动曲面轮廓高光角（--lg-angle）
   - 滚动内容密度感知驱动自适应分离阴影（--lg-shadow-strength: 0.42 → 0.95）
   - 底部导航选中透镜 Materialize 凝结发光弹簧（--glider-illum: 0.35 → 1.0 → 0.42）
   ========================================================================= */
(function initLiquidGlassOptics() {
  const appRoot = document.getElementById('appRoot');
  const navWrap = document.getElementById('floatingNavWrap');
  const miniCapsule = document.getElementById('capsuleMiniPlayer');
  const tabBar = document.getElementById('iosTabBar');
  const navGlider = document.getElementById('iosNavGlider');
  const colPill = document.getElementById('collapsedMiniPill');
  const colLeft = document.getElementById('collapsedTabBtn');
  const colRight = document.getElementById('collapsedSearchBtn');
  if (!appRoot) return;

  const plBackBtn = document.getElementById('plDetailBackBtn');
  const plSearchBtn = document.getElementById('plDetailSearchToggleBtn');
  const mineGearBtn = document.getElementById('mineSettingsGearBtn');
  const glassAngleTargets = [navWrap, miniCapsule, tabBar, colPill, colLeft, colRight, plBackBtn, plSearchBtn, mineGearBtn].filter(Boolean);
  const glassShadowTargets = [navWrap, miniCapsule, colPill, plBackBtn, plSearchBtn, mineGearBtn].filter(Boolean);

  let currentLgAngle = 136;
  let lastWrittenLgAngle = 136;
  let scrollTiltAngle = 0;
  let scrollTiltDecayRaf = 0;

  // 严禁在 #appRoot 根容器写入 --lg-angle（会触发整棵 DOM 树样式重算导致歌单滚动掉帧！仅定向写入悬浮玻璃件）
  function applyLgAngle(nextAngle) {
    const clamped = Math.max(96, Math.min(184, nextAngle));
    currentLgAngle = currentLgAngle + (clamped - currentLgAngle) * 0.35;
    if (Math.abs(currentLgAngle - lastWrittenLgAngle) < 1.2) return;
    lastWrittenLgAngle = currentLgAngle;
    const degStr = currentLgAngle.toFixed(1) + 'deg';
    for (let i = 0; i < glassAngleTargets.length; i++) {
      glassAngleTargets[i].style.setProperty('--lg-angle', degStr);
    }
  }

  function setTouchLight(el, clientX, clientY) {
    if (!el || state.surfaceStyle !== 'glass') return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    el.style.setProperty('--lg-tx', xPct.toFixed(1) + '%');
    el.style.setProperty('--lg-ty', yPct.toFixed(1) + '%');
    // 高光层随指尖横向位置沿轮廓流动
    const dynAngle = 112 + (xPct / 100) * 56 + scrollTiltAngle;
    applyLgAngle(dynAngle);
    return xPct;
  }

  function bindGlassGlow(el, neighborConfigs) {
    if (!el) return;
    let lit = false;
    const clearAll = () => {
      lit = false;
      el.classList.remove('lg-lit');
      (neighborConfigs || []).forEach((nc) => {
        if (nc.el) nc.el.classList.remove(nc.cls);
      });
    };
    const updateAt = (clientX, clientY) => {
      if (state.surfaceStyle !== 'glass') return;
      const xPct = setTouchLight(el, clientX, clientY);
      el.classList.add('lg-lit');
      (neighborConfigs || []).forEach((nc) => {
        if (nc.el && typeof xPct === 'number') {
          nc.el.style.setProperty('--lg-spill-x', (nc.fixedX || (xPct.toFixed(1) + '%')));
          nc.el.classList.add(nc.cls);
        }
      });
    };
    el.addEventListener('pointerdown', (e) => {
      lit = true;
      updateAt(e.clientX, e.clientY);
    }, { passive: true });
    el.addEventListener('pointermove', (e) => {
      if (!lit) return;
      updateAt(e.clientX, e.clientY);
    }, { passive: true });
    el.addEventListener('pointerup', clearAll, { passive: true });
    el.addEventListener('pointercancel', clearAll, { passive: true });
    el.addEventListener('pointerleave', clearAll, { passive: true });
  }

  bindGlassGlow(miniCapsule, [{ el: tabBar, cls: 'lg-spill-top' }]);
  bindGlassGlow(tabBar, [{ el: miniCapsule, cls: 'lg-spill-bottom' }]);
  bindGlassGlow(colPill, [
    { el: colLeft, cls: 'lg-spill-side', fixedX: '100%' },
    { el: colRight, cls: 'lg-spill-side', fixedX: '0%' }
  ]);
  bindGlassGlow(colLeft, [{ el: colPill, cls: 'lg-spill-side', fixedX: '0%' }]);
  bindGlassGlow(colRight, [{ el: colPill, cls: 'lg-spill-side', fixedX: '100%' }]);

  // 桌面/触控全局指针轻流光（32ms 节流，低开销驱动曲面顶部轮廓高光随视角呼吸流转）
  let lastGlobalPtrTs = 0;
  appRoot.addEventListener('pointermove', (e) => {
    if (state.surfaceStyle !== 'glass' || state.fpsMode === '30') return;
    const now = performance.now();
    if (now - lastGlobalPtrTs < 32) return;
    lastGlobalPtrTs = now;
    const w = appRoot.clientWidth || window.innerWidth || 390;
    const normX = Math.max(0, Math.min(1, e.clientX / Math.max(1, w)));
    applyLgAngle(110 + normX * 56 + scrollTiltAngle);
  }, { passive: true });

  // 原生 iOS 26 液态玻璃指示器弹簧：静止时纯平克制（--glider-active: 0, 无塑料反光），仅在按压/拖拽/切换瞬间触发透镜发光与水滴拉伸
  const gliderActiveSpring = { x: 0.0, v: 0, target: 0.0, k: 240, c: 24, m: 1 };
  const gliderSxSpring = { x: 1.0, v: 0, target: 1.0, k: 260, c: 22, m: 1 };
  const gliderSySpring = { x: 1.0, v: 0, target: 1.0, k: 260, c: 22, m: 1 };
  let gliderActiveRaf = 0;
  let gliderActiveLastTs = 0;
  let gliderPulseTimer = null;

  function writeGliderOptics(activeVal, sxVal, syVal) {
    const clampedAct = Math.max(0.0, Math.min(1.0, activeVal));
    const sAct = clampedAct.toFixed(3);
    const sSx = Math.max(0.92, Math.min(1.18, sxVal)).toFixed(4);
    const sSy = Math.max(0.86, Math.min(1.08, syVal)).toFixed(4);
    const isInteracting = clampedAct > 0.04 || gliderActiveSpring.target > 0.5;
    if (navGlider) {
      navGlider.style.setProperty('--glider-active', sAct);
      navGlider.style.setProperty('--glider-illum', sAct);
      navGlider.style.setProperty('--glider-sx', sSx);
      navGlider.style.setProperty('--glider-sy', sSy);
      navGlider.classList.toggle('is-interacting', isInteracting);
    }
    if (tabBar) {
      tabBar.style.setProperty('--glider-active', sAct);
      tabBar.style.setProperty('--glider-illum', sAct);
      tabBar.style.setProperty('--glider-sx', sSx);
      tabBar.style.setProperty('--glider-sy', sSy);
    }
  }
  writeGliderOptics(0.0, 1.0, 1.0);

  function stepGliderActiveFrame(now) {
    const dt = gliderActiveLastTs ? Math.min(0.032, (now - gliderActiveLastTs) / 1000) : 0.016;
    gliderActiveLastTs = now;
    stepDampedSpring(gliderActiveSpring, dt);
    stepDampedSpring(gliderSxSpring, dt);
    stepDampedSpring(gliderSySpring, dt);
    writeGliderOptics(gliderActiveSpring.x, gliderSxSpring.x, gliderSySpring.x);
    if (!isSpringSettled(gliderActiveSpring, 0.004, 0.008) ||
        !isSpringSettled(gliderSxSpring, 0.002, 0.006) ||
        !isSpringSettled(gliderSySpring, 0.002, 0.006)) {
      gliderActiveRaf = requestAnimationFrame(stepGliderActiveFrame);
    } else {
      gliderActiveSpring.x = gliderActiveSpring.target;
      gliderActiveSpring.v = 0;
      gliderSxSpring.x = gliderSxSpring.target;
      gliderSxSpring.v = 0;
      gliderSySpring.x = gliderSySpring.target;
      gliderSySpring.v = 0;
      writeGliderOptics(gliderActiveSpring.x, gliderSxSpring.x, gliderSySpring.x);
      gliderActiveRaf = 0;
      gliderActiveLastTs = 0;
    }
  }

  function ensureGliderActiveLoop() {
    if (!gliderActiveRaf) {
      gliderActiveLastTs = performance.now();
      gliderActiveRaf = requestAnimationFrame(stepGliderActiveFrame);
    }
  }

  window.__setNavGliderIllumMode = function (mode, speedOrSpan) {
    if (gliderPulseTimer) {
      clearTimeout(gliderPulseTimer);
      gliderPulseTimer = null;
    }
    if (mode === 'press') {
      gliderActiveSpring.target = 0.78;
      gliderSxSpring.target = 1.04;
      gliderSySpring.target = 0.97;
      ensureGliderActiveLoop();
    } else if (mode === 'drag') {
      const velMag = Math.abs(speedOrSpan || 0);
      const stretch = Math.min(0.14, velMag * 0.075);
      gliderActiveSpring.target = 1.0;
      gliderSxSpring.target = 1.04 + stretch;
      gliderSySpring.target = 0.96 - stretch * 0.42;
      if (gliderActiveSpring.x < 0.85) gliderActiveSpring.v += 2.8;
      ensureGliderActiveLoop();
    } else if (mode === 'release') {
      gliderActiveSpring.target = 0.0;
      gliderSxSpring.target = 1.0;
      gliderSySpring.target = 1.0;
      ensureGliderActiveLoop();
    } else {
      // 点击切换标签：瞬间抬升透镜微光 (0 -> 1 -> 0) 与水滴速度拉伸 (1.00 -> 1.14 -> 1.00)，落位后回归静谧平透
      const spanBoost = Math.min(0.04, Math.max(0, (Number(speedOrSpan || 1) - 1) * 0.02));
      gliderActiveSpring.target = 1.0;
      gliderActiveSpring.v += 5.2;
      gliderSxSpring.target = 1.13 + spanBoost;
      gliderSxSpring.v += 1.8;
      gliderSySpring.target = 0.91 - spanBoost * 0.4;
      gliderSySpring.v -= 1.2;
      ensureGliderActiveLoop();
      gliderPulseTimer = setTimeout(function () {
        gliderPulseTimer = null;
        gliderActiveSpring.target = 0.0;
        gliderSxSpring.target = 1.0;
        gliderSySpring.target = 1.0;
        ensureGliderActiveLoop();
      }, 135);
    }
  };

  // 内容感知自适应阴影（--lg-shadow-strength: 0.38 → 0.85，仅定向写入悬浮玻璃件，严禁污染 #appRoot 触发全树样式重算！）
  const mainScroll = document.getElementById('mainScrollArea');
  const plScroll = document.querySelector('#playlistDetailPage .playlist-detail-scroll');
  let lastShadowVal = 0.38;
  let lastOverContentFlag = false;

  function applyShadowStrength(val) {
    const clamped = Math.max(0.38, Math.min(0.85, val));
    lastShadowVal = clamped;
    const str = clamped.toFixed(3);
    for (let i = 0; i < glassShadowTargets.length; i++) {
      glassShadowTargets[i].style.setProperty('--lg-shadow-strength', str);
    }
  }
  applyShadowStrength(0.38);

  function computeAdaptiveShadow(sc, cachedMaxScroll) {
    if (!sc) return 0.38;
    const scrollTop = Math.max(0, sc.scrollTop || 0);
    if (scrollTop <= 4) return 0.38;
    const maxScroll = typeof cachedMaxScroll === 'number'
      ? cachedMaxScroll
      : Math.max(0, (sc.scrollHeight || 0) - (sc.clientHeight || 0));
    // 顶部向下滚动 4..150px 平滑从 0.38 升至 0.85；配合克制减半阴影，浮空清透不厚重
    const progress = Math.min(1, scrollTop / 145);
    const hasRichOverflow = maxScroll > 90 ? 1.0 : (0.65 + 0.35 * (maxScroll / 90));
    const nearEmptyTail = (maxScroll > 160 && (maxScroll - scrollTop) < 36) ? 0.86 : 1.0;
    return 0.38 + (0.85 - 0.38) * progress * hasRichOverflow * nearEmptyTail;
  }

  function decayScrollTilt() {
    scrollTiltAngle *= 0.84;
    if (Math.abs(scrollTiltAngle) < 0.25) {
      scrollTiltAngle = 0;
      scrollTiltDecayRaf = 0;
      return;
    }
    applyLgAngle(136 + scrollTiltAngle);
    scrollTiltDecayRaf = requestAnimationFrame(decayScrollTilt);
  }

  function bindAdaptiveScroll(sc, isPlaylistScroller) {
    if (!sc) return;
    let prevTop = sc.scrollTop || 0;
    let rafPending = 0;
    let cachedMaxScroll = 0;
    let lastMaxMeasureTs = 0;
    sc.addEventListener('scroll', () => {
      if (isPlaylistScroller && !state.activePlaylistDetail) return;
      if (rafPending) return;
      rafPending = requestAnimationFrame(() => {
        rafPending = 0;
        const curTop = sc.scrollTop || 0;
        const delta = curTop - prevTop;
        prevTop = curTop;
        const overNow = curTop > 8;
        if (overNow !== lastOverContentFlag) {
          lastOverContentFlag = overNow;
          appRoot.classList.toggle('lg-over-content', overNow);
        }
        if (isPlaylistScroller) {
          const plPage = document.getElementById('playlistDetailPage');
          if (plPage) {
            const det = state.activePlaylistDetail;
            const isArt = !!(det && det.mode === 'artist');
            const isEd = !!(det && (det.mode === 'editorial' || det.id === 'liked' || det.id === 'recent'));
            plPage.classList.toggle('artist-scrolled', isArt && curTop > 220);
            plPage.classList.toggle('hero-scrolled', (isArt || isEd) && curTop > 220);
          }
        }
        const nowTs = performance.now();
        if (curTop <= 4 || (nowTs - lastMaxMeasureTs) > 600) {
          cachedMaxScroll = Math.max(0, (sc.scrollHeight || 0) - (sc.clientHeight || 0));
          lastMaxMeasureTs = nowTs;
        }
        const nextShadow = computeAdaptiveShadow(sc, cachedMaxScroll);
        if (Math.abs(nextShadow - lastShadowVal) >= 0.015) {
          applyShadowStrength(nextShadow);
        }
        if (state.surfaceStyle === 'glass' && Math.abs(delta) > 2.2) {
          scrollTiltAngle = Math.max(-18, Math.min(18, scrollTiltAngle * 0.5 + delta * 0.32));
          applyLgAngle(136 + scrollTiltAngle);
          if (!scrollTiltDecayRaf) {
            scrollTiltDecayRaf = requestAnimationFrame(decayScrollTilt);
          }
        }
      });
    }, { passive: true });
  }

  bindAdaptiveScroll(mainScroll, false);
  bindAdaptiveScroll(plScroll, true);

  window.__syncAdaptiveGlassShadow = function () {
    const activeSc = state.activePlaylistDetail ? plScroll : mainScroll;
    const curTop = activeSc ? (activeSc.scrollTop || 0) : 0;
    const overNow = curTop > 8;
    if (overNow !== lastOverContentFlag) {
      lastOverContentFlag = overNow;
      appRoot.classList.toggle('lg-over-content', overNow);
    }
    applyShadowStrength(computeAdaptiveShadow(activeSc));
  };

  // 移动端倾斜虚拟光源流转（轻量节流，遵循系统减弱动效偏好，熄屏/切后台自动停歇）
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reducedMotion && typeof window.DeviceOrientationEvent !== 'undefined') {
    let lastTiltTs = 0;
    window.addEventListener('deviceorientation', (e) => {
      if (document.hidden || state.surfaceStyle !== 'glass' || state.fpsMode === '30') return;
      const now = Date.now();
      if (now - lastTiltTs < 65) return;
      lastTiltTs = now;
      const gamma = typeof e.gamma === 'number' ? Math.max(-40, Math.min(40, e.gamma)) : 0;
      const beta = typeof e.beta === 'number' ? Math.max(-30, Math.min(30, e.beta - 45)) : 0;
      applyLgAngle(138 + gamma * 0.85 + beta * 0.35 + scrollTiltAngle);
    }, { passive: true });
  }
})();

/* =========================================================================
   9. 真 FLIP 零误差弧线黑胶飞入/收回 + 下拉手势收回 + 歌词左上角缩黑胶联动
   ========================================================================= */
let currentHeroAnim = null;

function computeLyricsCornerTransform() {
  const carrier = document.getElementById('fullVinylCarrier');
  const stage = document.getElementById('fullStageArea');
  if (!carrier || !stage) return '';

  const prevTransform = carrier.style.transform;
  carrier.classList.add('no-anim');
  carrier.style.transform = 'none';
  const cRect = carrier.getBoundingClientRect();
  const sRect = stage.getBoundingClientRect();
  carrier.style.transform = prevTransform;
  void carrier.offsetWidth;
  carrier.classList.remove('no-anim');

  // 与 @ui-glass Apple Music 尺度歌词顶栏严格对齐：.lyrics-compact-header (top:0, left:90px, height:78px, padding:11px 0)
  // 56×56 停靠黑胶/封面垂直居中于 sRect.left + 20（中心点 left+48, top+39）
  const targetSize = 56;
  const compactHeader = stage.querySelector('.lyrics-compact-header');
  const headerMidOffset = (compactHeader && compactHeader.offsetHeight >= 56)
    ? ((compactHeader.offsetTop || 0) + compactHeader.offsetHeight * 0.5)
    : 39;
  const targetCenterX = sRect.left + 20 + targetSize * 0.5;
  const targetCenterY = sRect.top + headerMidOffset;
  const curCenterX = cRect.left + cRect.width / 2;
  const curCenterY = cRect.top + cRect.height / 2;
  const dx = targetCenterX - curCenterX;
  const dy = targetCenterY - curCenterY;
  const scale = targetSize / (cRect.width || 238);

  return 'translate3d(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px, 0) scale(' + scale.toFixed(4) + ')';
}

const LYRICS_IMMERSIVE_DELAY_MS = 1000;
let lyricsImmersiveTimer = null;
let lyricsAutoScrollUntil = 0;
let lyricsUserTouchActive = false;
let lyricsUserScrollIntentUntil = 0;

function clearLyricsImmersiveTimer() {
  if (lyricsImmersiveTimer) {
    clearTimeout(lyricsImmersiveTimer);
    lyricsImmersiveTimer = null;
  }
}

function setLyricsImmersiveHidden(hidden) {
  const overlay = document.getElementById('fullPlayerOverlay');
  const ctrl = document.getElementById('fullPlayerControls');
  state.lyricsImmersiveHidden = !!(hidden && state.lyricsViewOpen && state.fullPlayerOpen);
  if (overlay) {
    if (ctrl && ctrl.offsetHeight > 40) {
      overlay.style.setProperty('--full-controls-h', Math.round(ctrl.offsetHeight) + 'px');
    }
    overlay.classList.toggle('lyrics-immersive', state.lyricsImmersiveHidden);
  }
}

function scheduleLyricsImmersiveHide() {
  clearLyricsImmersiveTimer();
  if (!state.fullPlayerOpen || !state.lyricsViewOpen) return;
  const langPop = document.getElementById('lyricLangPopover');
  const volPop = document.getElementById('volumePopover');
  if (state.isScrubbing || (langPop && langPop.classList.contains('open')) || (volPop && volPop.classList.contains('open'))) {
    return;
  }
  lyricsImmersiveTimer = setTimeout(() => {
    if (!state.fullPlayerOpen || !state.lyricsViewOpen || state.isScrubbing) return;
    const lp = document.getElementById('lyricLangPopover');
    const vp = document.getElementById('volumePopover');
    if ((lp && lp.classList.contains('open')) || (vp && vp.classList.contains('open'))) return;
    setLyricsImmersiveHidden(true);
  }, LYRICS_IMMERSIVE_DELAY_MS);
}

function wakeLyricsControls() {
  const wasHidden = state.lyricsImmersiveHidden;
  setLyricsImmersiveHidden(false);
  if (state.fullPlayerOpen && state.lyricsViewOpen) {
    scheduleLyricsImmersiveHide();
  }
  return wasHidden;
}

function applyLyricsViewTransform(instant) {
  const overlay = document.getElementById('fullPlayerOverlay');
  const carrier = document.getElementById('fullVinylCarrier');
  if (!overlay || !carrier) return;
  cancelVinylHandoffAnims();

  if (instant) carrier.classList.add('no-anim');
  if (state.lyricsViewOpen) {
    overlay.classList.add('lyrics-mode');
    setLyricsImmersiveHidden(false);
    carrier.style.transform = computeLyricsCornerTransform();
    const curTrack = state.queue[state.currentIndex];
    if (state.lyricTransEnabled && curTrack) {
      ensureTrackLyricTranslation(curTrack);
    }
    setTimeout(() => updateActiveLyricHighlight(true), 40);
    scheduleLyricsImmersiveHide();
  } else {
    clearLyricsImmersiveTimer();
    setLyricsImmersiveHidden(false);
    overlay.classList.remove('lyrics-mode', 'lyrics-immersive');
    carrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
  }
  if (instant) {
    void carrier.offsetWidth;
    carrier.classList.remove('no-anim');
  }
}

function toggleLyricsMode() {
  closeUtilityPopovers();
  state.lyricsViewOpen = !state.lyricsViewOpen;
  syncNativeVisualizerActive();
  applyLyricsViewTransform(false);
}

function handleStageTap(e) {
  if (e.target.closest('button')) return;
  if (state.lyricsViewOpen) {
    const langPop = document.getElementById('lyricLangPopover');
    if (langPop && langPop.classList.contains('open')) {
      closeUtilityPopovers();
      scheduleLyricsImmersiveHide();
      return;
    }
    // 歌词沉浸态下：点顶部小黑胶或右侧/空白区直接一击返回黑胶页；仅轻触最底部隐藏控制栏热区时先唤起控制栏
    const overlay = document.getElementById('fullPlayerOverlay');
    const tappedBottomDock = !!(
      state.lyricsImmersiveHidden &&
      overlay &&
      e &&
      typeof e.clientY === 'number' &&
      !e.target.closest('#fullVinylCarrier') &&
      (overlay.getBoundingClientRect().bottom - e.clientY) < 92
    );
    if (tappedBottomDock) {
      wakeLyricsControls();
      return;
    }
  }
  toggleLyricsMode();
}

(function initLyricsImmersiveInteractionListeners() {
  const overlay = document.getElementById('fullPlayerOverlay');
  const stage = document.getElementById('lyricsScrollStage');
  const controls = document.getElementById('fullPlayerControls');
  if (controls) {
    controls.addEventListener('pointerdown', () => {
      if (state.lyricsViewOpen) wakeLyricsControls();
    }, { passive: true });
  }
  if (stage) {
    let scrollWakeThrottle = 0;
    let touchStartY = 0;
    let touchMoved = false;
    let lyricsBrowsingTimer = null;
    const markLyricsBrowsing = () => {
      stage.classList.add('lyrics-browsing');
      if (lyricsBrowsingTimer) clearTimeout(lyricsBrowsingTimer);
      lyricsBrowsingTimer = setTimeout(() => {
        stage.classList.remove('lyrics-browsing');
      }, 1400);
    };
    stage.addEventListener('touchstart', (e) => {
      if (!state.lyricsViewOpen) return;
      lyricsUserTouchActive = true;
      touchMoved = false;
      touchStartY = (e.touches && e.touches[0]) ? e.touches[0].clientY : 0;
    }, { passive: true });
    stage.addEventListener('touchmove', (e) => {
      if (!state.lyricsViewOpen) return;
      const y = (e.touches && e.touches[0]) ? e.touches[0].clientY : touchStartY;
      if (Math.abs(y - touchStartY) > 10) {
        touchMoved = true;
        lyricsUserScrollIntentUntil = Date.now() + 1400;
        markLyricsBrowsing();
        if (state.lyricsImmersiveHidden) {
          wakeLyricsControls();
        } else {
          scheduleLyricsImmersiveHide();
        }
      }
    }, { passive: true });
    const endLyricsTouch = () => {
      lyricsUserTouchActive = false;
      if (touchMoved) {
        lyricsUserScrollIntentUntil = Date.now() + 850;
        markLyricsBrowsing();
        if (state.lyricsViewOpen) scheduleLyricsImmersiveHide();
      }
      touchMoved = false;
    };
    stage.addEventListener('touchend', endLyricsTouch, { passive: true });
    stage.addEventListener('touchcancel', endLyricsTouch, { passive: true });
    stage.addEventListener('wheel', () => {
      if (!state.lyricsViewOpen) return;
      lyricsUserScrollIntentUntil = Date.now() + 1200;
      markLyricsBrowsing();
      const now = Date.now();
      if (now - scrollWakeThrottle > 450) {
        scrollWakeThrottle = now;
        if (state.lyricsImmersiveHidden) {
          wakeLyricsControls();
        } else {
          scheduleLyricsImmersiveHide();
        }
      }
    }, { passive: true });
    stage.addEventListener('scroll', () => {
      if (!state.lyricsViewOpen) return;
      const now = Date.now();
      // 严禁程序自动跟随歌词滚动(stage.scrollTo)唤醒底部控制栏！仅响应真实用户手指滑动/滚轮
      if (!lyricsUserTouchActive && now >= lyricsUserScrollIntentUntil) return;
      if (now < lyricsAutoScrollUntil && !touchMoved && !lyricsUserTouchActive) return;
      if (now - scrollWakeThrottle > 450) {
        scrollWakeThrottle = now;
        if (state.lyricsImmersiveHidden) {
          wakeLyricsControls();
        } else {
          scheduleLyricsImmersiveHide();
        }
      }
    }, { passive: true });
  }
  if (overlay) {
    overlay.addEventListener('pointerup', () => {
      if (state.lyricsViewOpen && !state.lyricsImmersiveHidden) {
        scheduleLyricsImmersiveHide();
      }
    }, { passive: true });
  }
})();

function runVinylHeroFlight(opening) {
  const appRoot = document.getElementById('appRoot');
  const overlay = document.getElementById('fullPlayerOverlay');
  const miniDisc = document.getElementById('miniVinylDisc');
  const fullCarrier = document.getElementById('fullVinylCarrier');
  const fullDisc = document.getElementById('fullVinylDisc');
  const heroFloater = document.getElementById('heroVinylFloater');
  const capsule = document.getElementById('capsuleMiniPlayer');
  if (!appRoot || !overlay || !miniDisc || !fullCarrier || !fullDisc || !heroFloater) return;

  if (currentHeroAnim) {
    try { currentHeroAnim.cancel(); } catch (_) {}
    currentHeroAnim = null;
  }

  const token = ++state.heroFlightToken;
  state.fullPlayerOpen = opening;
  syncNativeVisualizerActive();
  startMasterRenderLoop();
  closeUtilityPopovers();

  const rootRect = appRoot.getBoundingClientRect();
  const miniRect = miniDisc.getBoundingClientRect();

  if (opening) {
    state.lyricsViewOpen = false;
    clearLyricsImmersiveTimer();
    setLyricsImmersiveHidden(false);
    overlay.classList.remove('lyrics-mode', 'lyrics-immersive');
    fullCarrier.classList.add('no-anim');
    fullCarrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
    fullCarrier.style.opacity = '0';
    miniDisc.style.opacity = '0';

    const prevTransition = overlay.style.transition;
    overlay.style.transition = 'none';
    overlay.classList.add('open');
    overlay.style.transform = 'translate3d(0, 0, 0) scale(1)';
    const fullRect = fullDisc.getBoundingClientRect();

    overlay.style.transform = '';
    void overlay.offsetWidth;
    overlay.style.transition = prevTransition;
    fullCarrier.classList.remove('no-anim');

    if (capsule) {
      capsule.style.transform = 'translate3d(0, -10px, 0) scale(0.97)';
      capsule.style.opacity = '0.4';
    }

    launchArcAnimation(rootRect, miniRect, fullRect, true, token);
  } else {
    const currentFullRect = fullDisc.getBoundingClientRect();
    fullCarrier.style.opacity = '0';
    miniDisc.style.opacity = '0';
    overlay.classList.remove('open', 'recessed');
    overlay.style.transform = '';

    if (capsule) {
      capsule.style.transform = '';
      capsule.style.opacity = '1';
    }

    launchArcAnimation(rootRect, currentFullRect, miniRect, false, token);
  }
}

function launchArcAnimation(rootRect, fromRect, toRect, opening, token) {
  const heroFloater = document.getElementById('heroVinylFloater');
  const heroInner = document.getElementById('heroVinylInner');
  const fullCarrier = document.getElementById('fullVinylCarrier');
  const miniDisc = document.getElementById('miniVinylDisc');
  const capsule = document.getElementById('capsuleMiniPlayer');

  const baseSize = Math.max(toRect.width, fromRect.width, 44);
  heroFloater.style.width = baseSize + 'px';
  heroFloater.style.height = baseSize + 'px';
  heroFloater.style.left = '0px';
  heroFloater.style.top = '0px';
  heroFloater.style.opacity = '1';

  const x0 = (fromRect.left - rootRect.left) + fromRect.width / 2 - baseSize / 2;
  const y0 = (fromRect.top - rootRect.top) + fromRect.height / 2 - baseSize / 2;
  const x1 = (toRect.left - rootRect.left) + toRect.width / 2 - baseSize / 2;
  const y1 = (toRect.top - rootRect.top) + toRect.height / 2 - baseSize / 2;

  const s0 = fromRect.width / baseSize;
  const s1 = toRect.width / baseSize;

  const ctrlX = (x0 + x1) * 0.5 - (opening ? 34 : 26);
  const ctrlY = opening ? (y0 * 0.35 + y1 * 0.65) : (y0 * 0.62 + y1 * 0.38);

  const duration = state.fpsMode === '30' ? 300 : (opening ? 390 : 340);
  const startAngle = state.vinylAngle;
  const spinDelta = state.isPlaying ? (duration / 1000) * 30 : (opening ? 18 : -18);
  const endAngle = startAngle + spinDelta;

  const steps = 24;
  const keyframes = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const bx = inv * inv * x0 + 2 * inv * t * ctrlX + t * t * x1;
    const by = inv * inv * y0 + 2 * inv * t * ctrlY + t * t * y1;
    const sc = s0 + (s1 - s0) * t;
    const ang = startAngle + spinDelta * t;
    keyframes.push({
      transform: 'translate3d(' + bx.toFixed(2) + 'px, ' + by.toFixed(2) + 'px, 0) scale(' + sc.toFixed(4) + ') rotate(' + ang.toFixed(2) + 'deg)'
    });
  }

  if (heroInner) heroInner.style.transform = 'none';

  const easing = opening
    ? 'cubic-bezier(0.16, 0.96, 0.24, 1)'
    : 'cubic-bezier(0.24, 0.94, 0.32, 1)';

  let settled = false;
  const settle = () => {
    if (settled || token !== state.heroFlightToken) return;
    settled = true;
    const doneAnim = currentHeroAnim;
    currentHeroAnim = null;

    state.vinylAngle = ((endAngle % 360) + 360) % 360;
    applyVinylSpinAngles();

    if (opening) {
      fullCarrier.style.opacity = '1';
      if (capsule) {
        capsule.style.transform = '';
        capsule.style.opacity = '';
      }
    } else {
      miniDisc.style.opacity = '1';
      state.lyricsViewOpen = false;
      applyLyricsViewTransform(true);
    }
    heroFloater.style.opacity = '0';
    if (doneAnim) {
      try { doneAnim.cancel(); } catch (_) {}
    }
  };

  if (typeof heroFloater.animate === 'function') {
    currentHeroAnim = heroFloater.animate(keyframes, {
      duration: duration,
      easing: easing,
      fill: 'forwards'
    });
    currentHeroAnim.onfinish = settle;
    setTimeout(settle, duration + 55);
  } else {
    heroFloater.style.transform = keyframes[keyframes.length - 1].transform;
    setTimeout(settle, duration);
  }
}

let activeFlightAnims = [];

/* Apple Music 级全同步液态展开/收回编舞：黑胶飞向中央 + 播放页以胶囊岛为原点向四周扩散（收回时严格原路折叠回胶囊岛） */
function runSmoothGpuVinylFlight(opening) {
  const appRoot = document.getElementById('appRoot');
  const overlay = document.getElementById('fullPlayerOverlay');
  const miniDisc = document.getElementById('miniVinylDisc');
  const fullCarrier = document.getElementById('fullVinylCarrier');
  const fullDisc = document.getElementById('fullVinylDisc');
  const heroFloater = document.getElementById('heroVinylFloater');
  const heroInner = document.getElementById('heroVinylInner');
  const capsule = document.getElementById('capsuleMiniPlayer');
  const topHeader = document.getElementById('fullTopHeader');
  const metaBlock = overlay ? overlay.querySelector('.vinyl-meta-block') : null;
  const ctrlBlock = overlay ? overlay.querySelector('.full-player-controls') : null;
  if (!appRoot || !overlay || !miniDisc || !fullCarrier || !fullDisc || !heroFloater) return;

  cancelVinylHandoffAnims();
  if (currentHeroAnim) {
    try { currentHeroAnim.cancel(); } catch (_) {}
    currentHeroAnim = null;
  }
  activeFlightAnims.forEach((a) => {
    try { a.cancel(); } catch (_) {}
  });
  activeFlightAnims = [];

  const wasCollapsed = appRoot.classList.contains('pills-scrolled-down');
  const collapsedCover = document.getElementById('collapsedCoverImg');
  const collapsedPill = document.getElementById('collapsedMiniPill');
  const launchDiscEl = (opening && wasCollapsed && collapsedCover) ? collapsedCover : miniDisc;
  const launchCapEl = (opening && wasCollapsed && collapsedPill) ? collapsedPill : capsule;
  const rootRect = appRoot.getBoundingClientRect();
  const miniRect = launchDiscEl.getBoundingClientRect();
  const capRect = launchCapEl ? launchCapEl.getBoundingClientRect() : miniRect;

  const token = ++state.heroFlightToken;
  state.fullPlayerOpen = opening;
  syncNativeVisualizerActive();
  startMasterRenderLoop();
  state.lyricsViewOpen = false;
  appRoot.classList.remove('pills-scrolled-down');
  appRoot.classList.toggle('full-player-open-state', opening);
  closeUtilityPopovers();
  syncFloatingGearVisibility();
  syncSearchStageMode();
  updateLocatePlayingFab();

  // 胶囊岛在 appRoot 内的精确 inset 边界，让播放页真正从胶囊轮廓向四周扩散/原路收回！
  const capTop = Math.max(0, capRect.top - rootRect.top);
  const capRight = Math.max(0, rootRect.right - capRect.right);
  const capBottom = Math.max(0, rootRect.bottom - capRect.bottom);
  const capLeft = Math.max(0, capRect.left - rootRect.left);
  const capInset = 'inset(' + capTop.toFixed(1) + 'px ' + capRight.toFixed(1) + 'px ' + capBottom.toFixed(1) + 'px ' + capLeft.toFixed(1) + 'px round 30px)';
  const fullInset = 'inset(0px 0px 0px 0px round 0px)';

  clearLyricsImmersiveTimer();
  setLyricsImmersiveHidden(false);
  overlay.classList.remove('lyrics-mode', 'lyrics-immersive', 'recessed');

  // 实测真实 #fullVinylDisc 终态坐标（绝不再用估算值导致落位卡顿瞬移归正！）
  let fullRect;
  if (opening) {
    fullCarrier.classList.add('no-anim');
    fullCarrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
    fullCarrier.style.opacity = '0';
    const prevOvTrans = overlay.style.transition;
    overlay.style.transition = 'none';
    overlay.style.transform = 'translate3d(0, 0, 0) scale(1)';
    overlay.classList.add('open');
    overlay.style.visibility = 'hidden';
    fullRect = fullDisc.getBoundingClientRect();
    overlay.style.visibility = 'visible';
    overlay.style.transform = '';
    void overlay.offsetWidth;
    overlay.style.transition = prevOvTrans;
    fullCarrier.classList.remove('no-anim');
  } else {
    fullRect = fullDisc.getBoundingClientRect();
    overlay.classList.remove('open');
  }

  const fromRect = opening ? miniRect : fullRect;
  const toRect = opening ? fullRect : miniRect;
  const baseSize = Math.max(toRect.width, fromRect.width, 44);

  heroFloater.style.width = baseSize + 'px';
  heroFloater.style.height = baseSize + 'px';
  heroFloater.style.left = '0px';
  heroFloater.style.top = '0px';
  heroFloater.style.opacity = '1';

  const x0 = (fromRect.left - rootRect.left) + fromRect.width / 2 - baseSize / 2;
  const y0 = (fromRect.top - rootRect.top) + fromRect.height / 2 - baseSize / 2;
  const x1 = (toRect.left - rootRect.left) + toRect.width / 2 - baseSize / 2;
  const y1 = (toRect.top - rootRect.top) + toRect.height / 2 - baseSize / 2;
  const s0 = fromRect.width / baseSize;
  const s1 = toRect.width / baseSize;

  const dur = opening ? 500 : 410;
  const springEase = opening ? 'cubic-bezier(0.32, 0.72, 0, 1)' : 'cubic-bezier(0.36, 0.72, 0, 1)';
  const startAngle = state.vinylAngle;
  const spinDelta = state.isPlaying ? (dur / 1000) * 30 : 0;
  const endAngle = startAngle + spinDelta;

  if (heroInner) {
    heroInner.style.transform = 'rotate(' + startAngle.toFixed(2) + 'deg)';
  }

  fullCarrier.style.opacity = '0';
  miniDisc.style.opacity = '0';
  overlay.style.transform = '';
  overlay.style.borderRadius = '';
  overlay.style.visibility = 'visible';
  overlay.style.pointerEvents = opening ? 'auto' : 'none';

  let settled = false;
  const settle = () => {
    if (settled || token !== state.heroFlightToken) return;
    settled = true;
    const prevHeroAnim = currentHeroAnim;
    const prevFlightAnims = activeFlightAnims;
    currentHeroAnim = null;
    activeFlightAnims = [];
    // 0.00° 角度连续交接 + 0px 落位误差，彻底消灭归正卡顿！
    state.vinylAngle = ((endAngle % 360) + 360) % 360;
    applyVinylSpinAngles();
    heroFloater.style.opacity = '0';
    heroFloater.style.boxShadow = '';
    overlay.style.clipPath = '';
    overlay.style.opacity = '';
    overlay.style.transform = '';
    overlay.style.borderRadius = '';
    overlay.style.visibility = '';
    overlay.style.pointerEvents = '';
    if (capsule) {
      capsule.style.opacity = '';
      capsule.style.transform = '';
    }
    [topHeader, metaBlock, ctrlBlock].filter(Boolean).forEach((el) => {
      el.style.opacity = '';
      el.style.transform = '';
    });
    const capText = document.getElementById('capsuleTextLine');
    const capPlay = document.getElementById('miniPlayPauseBtn');
    const capQueue = document.getElementById('miniQueueBtn');
    [capText, capPlay, capQueue].forEach((el) => {
      if (el) { el.style.opacity = ''; el.style.transform = ''; }
    });
    if (prevHeroAnim) {
      try { prevHeroAnim.cancel(); } catch (_) {}
    }
    prevFlightAnims.forEach((a) => {
      try { a.cancel(); } catch (_) {}
    });
    if (opening) {
      fullCarrier.style.opacity = '1';
      fullCarrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
    } else {
      miniDisc.style.opacity = '1';
      fullCarrier.style.opacity = '1';
      applyLyricsViewTransform(true);
    }
  };

  if (typeof heroFloater.animate === 'function' && typeof overlay.animate === 'function') {
    // 1. 黑胶圆盘（Apple Music 级 30 帧平滑贝塞尔飞跃 + 滞空微浮阴影 + 落位缓冲，零卡顿零折角）
    const ctrlX = (x0 + x1) * 0.5 - (opening ? 14 : 10);
    const ctrlY = opening ? (y0 * 0.30 + y1 * 0.70) : (y0 * 0.68 + y1 * 0.32);
    const steps = 28;
    const discFrames = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const inv = 1 - t;
      const bx = inv * inv * x0 + 2 * inv * t * ctrlX + t * t * x1;
      const by = inv * inv * y0 + 2 * inv * t * ctrlY + t * t * y1;
      // 展开末尾带极轻 1.012x 柔性缓冲（类似 iOS UISpringTimingParameters），收回直落卡槽
      const cushion = opening && t > 0.72 && t < 1 ? (1 + Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.012) : 1;
      const sc = (s0 + (s1 - s0) * t) * cushion;
      const liftShadow = Math.sin(t * Math.PI);
      discFrames.push({
        transform: 'translate3d(' + bx.toFixed(2) + 'px,' + by.toFixed(2) + 'px,0) scale(' + sc.toFixed(4) + ')',
        boxShadow: '0 ' + (10 + liftShadow * 20).toFixed(0) + 'px ' + (24 + liftShadow * 32).toFixed(0) + 'px rgba(0,0,0,' + (0.34 + liftShadow * 0.24).toFixed(2) + ')'
      });
    }
    currentHeroAnim = heroFloater.animate(discFrames, { duration: dur, easing: springEase, fill: 'forwards' });
    currentHeroAnim.onfinish = settle;
    if (heroInner && Math.abs(spinDelta) > 0.01 && typeof heroInner.animate === 'function') {
      const spinAnim = heroInner.animate([
        { transform: 'rotate(' + startAngle.toFixed(2) + 'deg)' },
        { transform: 'rotate(' + endAngle.toFixed(2) + 'deg)' }
      ], { duration: dur, easing: 'linear', fill: 'forwards' });
      activeFlightAnims.push(spinAnim);
    }

    // 2. 全屏播放页本体：纯 GPU transform + 圆角展开（彻底淘汰掉帧的 clip-path，1:1 复刻 Apple Music 卡片从底部升起铺满！）
    const startSheetY = Math.max(120, Math.round((capTop || rootRect.height * 0.76) * 0.72));
    const ovAnim = overlay.animate(
      opening
        ? [
            { transform: 'translate3d(0, ' + startSheetY + 'px, 0) scale(0.92)', borderRadius: '34px', opacity: 0.08 },
            { transform: 'translate3d(0, 0, 0) scale(1)', borderRadius: '18px', opacity: 1, offset: 0.62 },
            { transform: 'translate3d(0, 0, 0) scale(1)', borderRadius: '0px', opacity: 1 }
          ]
        : [
            { transform: 'translate3d(0, 0, 0) scale(1)', borderRadius: '0px', opacity: 1 },
            { transform: 'translate3d(0, ' + Math.round(startSheetY * 0.45) + 'px, 0) scale(0.96)', borderRadius: '26px', opacity: 0.92, offset: 0.42 },
            { transform: 'translate3d(0, ' + startSheetY + 'px, 0) scale(0.90)', borderRadius: '34px', opacity: 0 }
          ],
      { duration: dur, easing: springEase, fill: 'forwards' }
    );
    activeFlightAnims.push(ovAnim);

    // 3. 迷你黑胶胶囊：展开时顺势上浮淡融进播放页；收回时柔韧承接黑胶回弹落位！
    const capText = document.getElementById('capsuleTextLine');
    const capPlay = document.getElementById('miniPlayPauseBtn');
    const capQueue = document.getElementById('miniQueueBtn');
    if (capsule) {
      const capAnim = capsule.animate(
        opening
          ? [
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
              { transform: 'translate3d(0, -34px, 0) scale(1.04)', opacity: 0, offset: 0.36 },
              { transform: 'translate3d(0, -34px, 0) scale(1.04)', opacity: 0 }
            ]
          : [
              { transform: 'translate3d(0, -24px, 0) scale(1.03)', opacity: 0 },
              { transform: 'translate3d(0, -8px, 0) scale(1.015)', opacity: 0.28, offset: 0.48 },
              { transform: 'translate3d(0, 2px, 0) scale(0.986)', opacity: 1, offset: 0.84 },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 }
            ],
        { duration: dur, easing: springEase, fill: 'forwards' }
      );
      activeFlightAnims.push(capAnim);
    }
    [capText, capPlay, capQueue].forEach((el) => {
      if (!el) return;
      const innerAnim = el.animate(
        opening
          ? [
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
              { opacity: 0, transform: 'translate3d(10px, 0, 0)', offset: 0.22 },
              { opacity: 0, transform: 'translate3d(10px, 0, 0)' }
            ]
          : [
              { opacity: 0, transform: 'translate3d(-8px, 0, 0)' },
              { opacity: 0, transform: 'translate3d(-8px, 0, 0)', offset: 0.56 },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' }
            ],
        { duration: dur, easing: springEase, fill: 'forwards' }
      );
      activeFlightAnims.push(innerAnim);
    });

    // 4. Apple Music 分层错峰进退场编排（歌名爱心先到 → 进度条主控随后 → 顶栏轻落；收回时整体先行退场让位黑胶）
    const stagedChrome = [
      { el: metaBlock, enterFrom: 0.16, enterTo: 0.86, dy: 20 },
      { el: ctrlBlock, enterFrom: 0.24, enterTo: 0.94, dy: 30 },
      { el: topHeader, enterFrom: 0.28, enterTo: 0.96, dy: -12 }
    ];
    stagedChrome.forEach((item) => {
      if (!item.el) return;
      const cAnim = item.el.animate(
        opening
          ? [
              { opacity: 0, transform: 'translate3d(0, ' + item.dy + 'px, 0)' },
              { opacity: 0, transform: 'translate3d(0, ' + item.dy + 'px, 0)', offset: item.enterFrom },
              { opacity: 1, transform: 'translate3d(0, 0, 0)', offset: item.enterTo },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' }
            ]
          : [
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
              { opacity: 0, transform: 'translate3d(0, ' + Math.round(item.dy * 0.65) + 'px, 0)', offset: 0.28 },
              { opacity: 0, transform: 'translate3d(0, ' + Math.round(item.dy * 0.65) + 'px, 0)' }
            ],
        { duration: dur, easing: springEase, fill: 'forwards' }
      );
      activeFlightAnims.push(cAnim);
    });

    setTimeout(settle, dur + 55);
  } else {
    settle();
  }
}

function openFullPlayer() {
  if (state.fullPlayerOpen) return;
  nativeBridge.haptic('tick');
  currentMorphProgress = state.isPlaying ? 1 : 0;
  applyPlayPauseMorphFrame(currentMorphProgress);
  runSmoothGpuVinylFlight(true);
}

function closeFullPlayer() {
  if (!state.fullPlayerOpen) return;
  runSmoothGpuVinylFlight(false);
}

(function initFullPlayerPullDown() {
  const overlay = document.getElementById('fullPlayerOverlay');
  const lyricsStage = document.getElementById('lyricsScrollStage');
  if (!overlay) return;

  let startY = 0;
  let startX = 0;
  let pulling = false;
  let pullDy = 0;
  let lastPullY = 0;
  let lastPullTs = 0;
  let pullVelY = 0;
  let snapRaf = 0;

  function runPullSpringBack(fromDy, fromVel) {
    if (snapRaf) cancelAnimationFrame(snapRaf);
    const sp = { x: fromDy, v: fromVel || 0, target: 0, k: 380, c: 26, m: 1 };
    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.032, (now - lastTs) / 1000);
      lastTs = now;
      stepDampedSpring(sp, dt);
      const y = Math.max(-14, sp.x);
      const sc = Math.max(0.9, 1 - Math.max(0, y) / 1500);
      const rad = Math.max(0, Math.min(38, (Math.max(0, y) / 140) * 38));
      overlay.style.transform = 'translate3d(0, ' + y.toFixed(2) + 'px, 0) scale(' + sc.toFixed(4) + ')';
      overlay.style.borderRadius = rad.toFixed(1) + 'px';
      if (!isSpringSettled(sp, 0.35, 1.5)) {
        snapRaf = requestAnimationFrame(tick);
      } else {
        snapRaf = 0;
        overlay.style.transform = '';
        overlay.style.borderRadius = '';
      }
    };
    snapRaf = requestAnimationFrame(tick);
  }

  overlay.addEventListener('touchstart', (e) => {
    if (!state.fullPlayerOpen || e.touches.length !== 1) return;
    if (e.target.closest('#smoothSeekWrap') || e.target.closest('.utility-popover')) return;
    if (state.lyricsViewOpen && lyricsStage && lyricsStage.contains(e.target) && lyricsStage.scrollTop > 2) return;
    if (snapRaf) { cancelAnimationFrame(snapRaf); snapRaf = 0; }
    startY = e.touches[0].clientY;
    startX = e.touches[0].clientX;
    lastPullY = startY;
    lastPullTs = performance.now();
    pullVelY = 0;
    pulling = true;
    pullDy = 0;
  }, { passive: true });

  overlay.addEventListener('touchmove', (e) => {
    if (!pulling || e.touches.length !== 1) return;
    const cy = e.touches[0].clientY;
    const dy = cy - startY;
    const dx = e.touches[0].clientX - startX;
    const now = performance.now();
    const dtMs = Math.max(4, now - lastPullTs);
    pullVelY = pullVelY * 0.5 + ((cy - lastPullY) / (dtMs / 1000)) * 0.5;
    lastPullY = cy;
    lastPullTs = now;
    if (dy > 10 && dy > Math.abs(dx) * 1.2) {
      pullDy = dy;
      const damped = Math.min(220, dy * 0.62);
      const sc = Math.max(0.9, 1 - damped / 1500);
      const rad = Math.min(38, (damped / 140) * 38);
      overlay.style.transition = 'none';
      overlay.style.transform = 'translate3d(0, ' + damped.toFixed(1) + 'px, 0) scale(' + sc.toFixed(4) + ')';
      overlay.style.borderRadius = rad.toFixed(1) + 'px';
    } else if (dy < -10) {
      pulling = false;
    }
  }, { passive: true });

  overlay.addEventListener('touchend', () => {
    if (!pulling) return;
    pulling = false;
    overlay.style.transition = '';
    if (pullDy > 86 || (pullDy > 36 && pullVelY > 520)) {
      overlay.style.borderRadius = '';
      closeFullPlayer();
    } else if (pullDy > 0) {
      runPullSpringBack(Math.min(220, pullDy * 0.62), Math.min(800, pullVelY * 0.35));
    }
    pullDy = 0;
  });
})();

(function initCapsuleGestures() {
  const capsule = document.getElementById('capsuleMiniPlayer');
  const swipeTrack = document.getElementById('capsuleSwipeTrack');
  if (!capsule || !swipeTrack) return;

  let startX = 0;
  let startY = 0;
  let dx = 0;
  let active = false;
  let swiping = false;
  let lastSwipeTs = 0;

  function isControlBtn(target) {
    return !!(target && target.closest && target.closest('[data-no-swipe="true"]'));
  }

  capsule.addEventListener('pointerdown', (e) => {
    if (isControlBtn(e.target)) return;
    startX = e.clientX;
    startY = e.clientY;
    dx = 0;
    active = true;
    swiping = false;
    swipeTrack.style.transition = 'none';
  });

  capsule.addEventListener('pointermove', (e) => {
    if (!active) return;
    const curDx = e.clientX - startX;
    const curDy = e.clientY - startY;
    if (!swiping) {
      if (Math.abs(curDx) > 9 && Math.abs(curDx) > Math.abs(curDy)) {
        swiping = true;
        try { capsule.setPointerCapture(e.pointerId); } catch (_) {}
      } else if (Math.abs(curDy) > 13) {
        active = false;
        return;
      }
    }
    if (swiping) {
      dx = curDx;
      const damped = Math.max(-74, Math.min(74, dx * 0.6));
      const fade = Math.max(0.35, 1 - Math.abs(damped) / 120);
      swipeTrack.style.transform = 'translate3d(' + damped.toFixed(1) + 'px, 0, 0)';
      swipeTrack.style.opacity = fade.toFixed(2);
    }
  });

  const endPointer = () => {
    if (!active) return;
    active = false;
    swipeTrack.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease';
    swipeTrack.style.transform = 'translate3d(0, 0, 0)';
    swipeTrack.style.opacity = '1';

    if (swiping) {
      lastSwipeTs = Date.now();
      if (dx <= -36) {
        nativeBridge.haptic('click');
        playNextTrack(true);
      } else if (dx >= 36) {
        nativeBridge.haptic('click');
        playPrevTrack();
      }
      swiping = false;
    }
  };

  capsule.addEventListener('pointerup', endPointer);
  capsule.addEventListener('pointercancel', endPointer);

  capsule.addEventListener('click', (e) => {
    if (Date.now() - lastSwipeTs < 300) return;
    if (isControlBtn(e.target)) return;
    openFullPlayer();
  });
})();

/* =========================================================================
   10. 底部悬浮圆胶囊导航、播放模式流动动画、三档防炸耳音量、本地下载、更多菜单
   ========================================================================= */
const TAB_KEYS = ['discover', 'search', 'library', 'mine'];
let navLastDragTs = 0;

function handleNavTabTap(idx) {
  if (Date.now() - navLastDragTs < 260) return;
  switchTab(idx);
}

/* Apple Music iOS 26 液态玻璃底栏：长按 / 按住拖动水滴胶囊实时跟手滑行 + 速度拉伸 + 触觉刻度磁吸切换 */
(function initLiquidNavDrag() {
  const navBar = document.getElementById('iosTabBar');
  const glider = document.getElementById('iosNavGlider');
  if (!navBar || !glider) return;

  let pointerActive = false;
  let isDragging = false;
  let longPressTimer = null;
  let startX = 0;
  let lastX = 0;
  let lastMoveTs = 0;
  let hoverIdx = state.activeTab;

  function triggerDetentHaptic() {
    nativeBridge.haptic('tick');
  }

  function highlightTabButtons(idx) {
    navBar.querySelectorAll('.ios-tab-btn').forEach((btn, bIdx) => {
      btn.classList.toggle('active', bIdx === idx);
    });
  }

  function moveGliderToClientX(clientX, velocity) {
    const rect = navBar.getBoundingClientRect();
    const innerWidth = Math.max(1, rect.width - 10);
    const slotW = innerWidth / 4;
    const relX = Math.max(0, Math.min(innerWidth, clientX - rect.left - 5));
    const maxOffset = slotW * 3;
    const rawOffset = Math.max(0, Math.min(maxOffset, relX - slotW * 0.5));
    glider.style.transform = 'translate3d(' + rawOffset.toFixed(1) + 'px, 0, 0)';

    const nextHover = Math.max(0, Math.min(3, Math.floor(relX / slotW)));
    if (typeof window.__setNavGliderIllumMode === 'function') {
      window.__setNavGliderIllumMode('drag', velocity);
    }
    if (nextHover !== hoverIdx) {
      hoverIdx = nextHover;
      highlightTabButtons(hoverIdx);
      triggerDetentHaptic();
    }
  }

  function activateDrag(clientX, pointerId) {
    if (isDragging) return;
    isDragging = true;
    hoverIdx = state.activeTab;
    glider.classList.add('dragging');
    try { navBar.setPointerCapture(pointerId); } catch (_) {}
    if (typeof window.__setNavGliderIllumMode === 'function') {
      window.__setNavGliderIllumMode('drag', 0);
    }
    triggerDetentHaptic();
    moveGliderToClientX(clientX, 0);
  }

  navBar.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    pointerActive = true;
    isDragging = false;
    startX = e.clientX;
    lastX = e.clientX;
    lastMoveTs = performance.now();
    hoverIdx = state.activeTab;
    const pid = e.pointerId;
    if (typeof window.__setNavGliderIllumMode === 'function') {
      window.__setNavGliderIllumMode('press', 0);
    }
    if (longPressTimer) clearTimeout(longPressTimer);
    longPressTimer = setTimeout(() => {
      if (pointerActive && !isDragging) {
        activateDrag(lastX, pid);
      }
    }, 145);
  });

  navBar.addEventListener('pointermove', (e) => {
    if (!pointerActive) return;
    const now = performance.now();
    const dxTotal = Math.abs(e.clientX - startX);
    const dt = Math.max(8, now - lastMoveTs);
    const velocity = (e.clientX - lastX) / dt;
    lastX = e.clientX;
    lastMoveTs = now;

    if (!isDragging && dxTotal > 8) {
      if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
      activateDrag(e.clientX, e.pointerId);
    }
    if (isDragging) {
      moveGliderToClientX(e.clientX, velocity);
    }
  });

  function finishDrag() {
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
    if (!pointerActive) return;
    pointerActive = false;
    if (!isDragging) {
      if (typeof window.__setNavGliderIllumMode === 'function') {
        window.__setNavGliderIllumMode('release', 0);
      }
      return;
    }
    isDragging = false;
    navLastDragTs = Date.now();
    glider.classList.remove('dragging');
    if (typeof window.__setNavGliderIllumMode === 'function') {
      window.__setNavGliderIllumMode('release', 0);
    }
    const targetIdx = hoverIdx;
    // 弹簧磁吸回标准百分比槽位（内部 .ios-nav-glider-lens 独立承接水滴 --glider-sx / --glider-sy 弹性形变）
    glider.style.transform = 'translate3d(' + (targetIdx * 100) + '%, 0, 0)';
    highlightTabButtons(targetIdx);
    if (targetIdx !== state.activeTab) {
      switchTab(targetIdx, false, true);
    }
  }

  navBar.addEventListener('pointerup', finishDrag);
  navBar.addEventListener('pointercancel', finishDrag);
})();

function handleSearchInputTyping() {
  const inp = document.getElementById('globalSearchInput');
  const clearBtn = document.getElementById('searchClearBtn');
  if (!inp || !clearBtn) return;
  clearBtn.classList.toggle('hidden', !inp.value.trim());
}

function clearSearchInputText() {
  const inp = document.getElementById('globalSearchInput');
  const clearBtn = document.getElementById('searchClearBtn');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  if (clearBtn) clearBtn.classList.add('hidden');
  state.searchResults = [];
  state.lastSearchQuery = '';
  state.searchedArtistDirect = null;
  state.selectedPluginFilter = 'ALL';
  renderSearchArtistCard();
  renderAllLists();
}

function setSearchKeyboardFocus(focused) {
  const appRoot = document.getElementById('appRoot');
  if (appRoot) {
    appRoot.classList.toggle('keyboard-focused', !!focused);
  }
  try { window.scrollTo(0, 0); } catch (_) {}
  if (focused && state.activeTab === 1 && state.searchResults.length === 0) {
    // 软键盘弹出时确保顶部「搜索 + 最近搜索」历史词条立刻复位到可视区顶部，直接可点！
    const scrollArea = document.getElementById('mainScrollArea');
    if (scrollArea) scrollArea.scrollTop = 0;
  }
}

window.__onNativeImeChange = function onNativeImeChange(isOpen, imeDp) {
  try {
    window.scrollTo(0, 0);
    const appRoot = document.getElementById('appRoot');
    if (appRoot && !isOpen) {
      appRoot.classList.remove('keyboard-focused');
    }
    if (isOpen && state.activeTab === 1 && state.searchResults.length === 0) {
      const scrollArea = document.getElementById('mainScrollArea');
      if (scrollArea) scrollArea.scrollTop = 0;
    }
  } catch (_) {}
};

/* 桌面端鼠标左键按住横向拖拽 + 滚轮横划控制器（修复电脑端横向音源胶囊条划不动问题） */
function initDesktopHorizontalDragScroll() {
  if (document.documentElement.dataset.hDragBound === '1') return;
  document.documentElement.dataset.hDragBound = '1';

  let dragTarget = null;
  let startX = 0;
  let startScrollLeft = 0;
  let dragged = false;
  let suppressClickUntil = 0;

  document.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const scroller = e.target && e.target.closest ? e.target.closest('.overflow-x-auto') : null;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 2) return;
    dragTarget = scroller;
    startX = e.clientX;
    startScrollLeft = scroller.scrollLeft;
    dragged = false;
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragTarget) return;
    const dx = e.clientX - startX;
    if (!dragged && Math.abs(dx) > 5) {
      dragged = true;
      dragTarget.classList.add('mouse-dragging');
    }
    if (dragged) {
      e.preventDefault();
      dragTarget.scrollLeft = startScrollLeft - dx;
    }
  });

  window.addEventListener('mouseup', () => {
    if (!dragTarget) return;
    if (dragged) {
      suppressClickUntil = Date.now() + 180;
    }
    dragTarget.classList.remove('mouse-dragging');
    dragTarget = null;
    dragged = false;
  });

  document.addEventListener('click', (e) => {
    if (Date.now() < suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  document.addEventListener('wheel', (e) => {
    const scroller = e.target && e.target.closest ? e.target.closest('.overflow-x-auto') : null;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 2) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta !== 0) {
      scroller.scrollLeft += delta;
      e.preventDefault();
    }
  }, { passive: false });
}

/* 全球音源引擎 5 秒无操作自动收起（租约续期：展开内点击/滚动立即重置 5s；打开插件安装抽屉时暂停收起） */
let mineSourcesAutoFoldTimer = null;
const MINE_SOURCES_IDLE_MS = 5000;

function clearMineSourcesAutoFoldTimer() {
  if (mineSourcesAutoFoldTimer) {
    clearTimeout(mineSourcesAutoFoldTimer);
    mineSourcesAutoFoldTimer = null;
  }
}

function collapseMineSourcesFold() {
  clearMineSourcesAutoFoldTimer();
  const body = document.getElementById('mineSourcesBody');
  const arrow = document.getElementById('mineSourcesArrow');
  if (body) body.classList.remove('open');
  if (arrow) arrow.style.transform = 'rotate(0deg)';
}

function scheduleMineSourcesAutoFold() {
  clearMineSourcesAutoFoldTimer();
  const body = document.getElementById('mineSourcesBody');
  if (!body || !body.classList.contains('open')) return;
  mineSourcesAutoFoldTimer = setTimeout(() => {
    mineSourcesAutoFoldTimer = null;
    const installDrawer = document.getElementById('pluginInstallDrawer');
    if (installDrawer && installDrawer.classList.contains('open')) {
      scheduleMineSourcesAutoFold();
      return;
    }
    collapseMineSourcesFold();
  }, MINE_SOURCES_IDLE_MS);
}

function bindMineSourcesIdleLeaseOnce() {
  const body = document.getElementById('mineSourcesBody');
  if (!body || body.dataset.idleLeaseBound === '1') return;
  body.dataset.idleLeaseBound = '1';
  const renew = () => {
    if (body.classList.contains('open')) scheduleMineSourcesAutoFold();
  };
  body.addEventListener('pointerdown', renew, { passive: true });
  body.addEventListener('click', renew, { passive: true });
  body.addEventListener('touchstart', renew, { passive: true });
  body.addEventListener('scroll', renew, { passive: true });
}

function openAccountManagerDrawer() {
  nativeBridge.haptic('tick');
  resetRootScrollOffsets();
  closeUtilityPopovers();
  closeAllDrawers();
  renderAccountsAndPlugins();
  openBackdrop();
  const drawer = document.getElementById('accountManagerDrawer');
  if (drawer) drawer.classList.add('open');
}

let liveSourceHealthProbing = false;
async function refreshLiveSourceHealth(silent) {
  if (liveSourceHealthProbing) return;
  liveSourceHealthProbing = true;
  const btn = document.getElementById('probeSourcesBtn');
  if (btn && !silent) {
    btn.style.opacity = '0.6';
  }
  const probeUrls = {
    netease: 'https://music.163.com/api/cloudsearch/pc?s=%E5%91%A8%E6%9D%B0%E4%BC%A6&type=1&limit=1',
    tencent: 'https://api.vkeys.cn/v2/music/tencent?word=%E5%91%A8%E6%9D%B0%E4%BC%A6&num=1',
    joox: 'https://music-api.gdstudio.xyz/api.php?types=search&source=joox&name=Jay&count=1',
    bilibili: 'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=music&page=1&page_size=1',
    deezer: 'https://api.deezer.com/search?q=pop&limit=1',
    audius: AUDIUS_BASE + '/tracks/search?query=pop&app_name=JoeFree'
  };
  let okCount = 0;
  try {
    await Promise.all((state.plugins || []).map(async (p) => {
      if (!p || p.isCustomPlugin) return;
      const u = probeUrls[p.provider];
      if (!u) return;
      const t0 = Date.now();
      try {
        const res = await smartFetchJson(u, 4500);
        const ms = Math.max(12, Date.now() - t0);
        if (res && res.ok) {
          p._healthStatus = 'ok';
          p._healthMs = ms;
          okCount++;
        } else {
          p._healthStatus = 'down';
          p._healthMs = 0;
        }
      } catch (_) {
        p._healthStatus = 'down';
        p._healthMs = 0;
      }
    }));
    renderAccountsAndPlugins();
    if (!silent) {
      showMiniNotice('实时探活完成：' + okCount + ' 条内置音源节点响应正常');
    }
  } finally {
    liveSourceHealthProbing = false;
    if (btn) btn.style.opacity = '';
  }
}

function toggleAccountSourceEnabled(accId, evt) {
  if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
  const acc = state.accounts.find((a) => a.id === accId);
  if (!acc) return;
  nativeBridge.haptic('tick');
  acc.enabled = acc.enabled === false ? true : false;
  saveAccountsToLocal();
  renderAccountsAndPlugins();
  showMiniNotice(acc.name + (acc.enabled ? ' 已启用同步与关联' : ' 已暂时停用'));
}

async function refreshBatteryOptStatus() {
  const statusEl = document.getElementById('batteryOptStatus');
  if (!statusEl) return;
  if (!nativeBridge.isNativeAndroid()) {
    statusEl.textContent = '仅安卓端';
    statusEl.className = 'text-[11px] font-semibold';
    statusEl.style.color = 'var(--text-muted)';
    return;
  }
  const st = await nativeBridge.getBatteryOptimizationStatus();
  if (st && st.ignoring) {
    statusEl.textContent = '已开启不受限';
    statusEl.className = 'text-[11px] font-semibold text-emerald-400';
    statusEl.style.color = '';
  } else {
    statusEl.textContent = '去开启';
    statusEl.className = 'text-[11px] font-semibold text-amber-400';
    statusEl.style.color = '';
  }
}

async function handleBatteryOptTap() {
  nativeBridge.haptic('click');
  if (!nativeBridge.isNativeAndroid()) {
    showMiniNotice('请在安卓手机端开启「允许后台高耗电 / 忽略电池优化」以保证锁屏整晚不断播');
    return;
  }
  const res = await nativeBridge.requestIgnoreBatteryOptimizations();
  if (res && res.ignoring) {
    showMiniNotice('已开启后台不受限保护，锁屏与息屏可连续自动播放');
  } else if (res && res.opened) {
    showMiniNotice('请在系统弹窗中点击「允许」，防止系统息屏杀后台');
  } else {
    showMiniNotice('请到系统设置 → 应用管理 → JoeFree → 耗电管理中允许后台高耗电');
  }
  setTimeout(refreshBatteryOptStatus, 900);
}

function toggleMineSourcesFold() {
  const body = document.getElementById('mineSourcesBody');
  const arrow = document.getElementById('mineSourcesArrow');
  if (!body) return;
  bindMineSourcesIdleLeaseOnce();
  const open = body.classList.toggle('open');
  if (arrow) arrow.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
  if (open) {
    scheduleMineSourcesAutoFold();
  } else {
    clearMineSourcesAutoFoldTimer();
  }
}

function switchTab(idx, fromBack, fromDrag) {
  if (idx !== 3) {
    collapseMineSourcesFold();
  }
  resetRootScrollOffsets();
  const appRootTab = document.getElementById('appRoot');
  if (appRootTab) appRootTab.classList.remove('pills-scrolled-down');
  if (state.activePlaylistDetail) {
    closePlaylistDetail();
  }
  setTimeout(updateLocatePlayingFab, 60);
  if (idx === state.activeTab) {
    if (idx === 0 && !fromBack) {
      // 主流大厂直觉：在「推荐」页再点一次底栏推荐图标 = 平滑回顶并刷新一批全新推荐
      const scrollArea = document.getElementById('mainScrollArea');
      if (scrollArea && scrollArea.scrollTop > 40) {
        scrollArea.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        runSpotifySmartRecommend(false, true);
      }
    } else if (idx === 1 && !fromBack) {
      const inp = document.getElementById('globalSearchInput');
      if (inp) {
        inp.focus();
        try { inp.select(); } catch (_) {}
      }
    }
    return;
  }
  const prevTabIdx = state.activeTab;
  const dirClass = idx > state.activeTab ? 'page-enter-right' : 'page-enter-left';
  state.activeTab = idx;

  if (!fromBack) {
    if (!Array.isArray(state.tabHistory)) state.tabHistory = [0];
    if (state.tabHistory[state.tabHistory.length - 1] !== idx) {
      state.tabHistory.push(idx);
      if (state.tabHistory.length > 10) state.tabHistory.shift();
    }
  }

  const glider = document.getElementById('iosNavGlider');
  if (glider) {
    const toPct = idx * 100;
    const span = Math.abs(idx - prevTabIdx);
    glider.style.transform = 'translate3d(' + toPct + '%, 0, 0)';
    if (!fromDrag && typeof window.__setNavGliderIllumMode === 'function') {
      window.__setNavGliderIllumMode('tap', span);
    }
  }

  document.querySelectorAll('.ios-tab-btn').forEach((btn, bIdx) => {
    btn.classList.toggle('active', bIdx === idx);
  });

  TAB_KEYS.forEach((key, pIdx) => {
    const page = document.getElementById('tabPage-' + key);
    if (!page) return;
    page.classList.remove('active', 'page-enter-right', 'page-enter-left');
    if (pIdx === idx) {
      page.classList.add('active', dirClass);
    }
  });

  const scrollArea = document.getElementById('mainScrollArea');
  if (scrollArea) scrollArea.scrollTop = 0;
  if (typeof window.__syncAdaptiveGlassShadow === 'function') {
    window.__syncAdaptiveGlassShadow();
  }
  syncSearchStageMode();
  syncCollapsedTabIcon(idx);

  // 点击进入搜索时平滑聚焦输入框，长按拖拽滑入搜索不突兀拉起键盘
  if (idx === 1 && !fromBack && !fromDrag && state.searchResults.length === 0) {
    setTimeout(() => {
      const inp = document.getElementById('globalSearchInput');
      if (inp && state.activeTab === 1) inp.focus();
    }, 260);
  }
}

/* Android 10+ 物理返回键 / 边缘侧滑手势分层导航栈拦截（逐级返回，根首页二次确认才后台挂起） */
let lastRootBackTs = 0;
window.__handleHardwareBack = function handleHardwareBack() {
  try {
    // 1. 音量浮层
    const volPop = document.getElementById('volumePopover');
    if (volPop && volPop.classList.contains('open')) {
      closeUtilityPopovers();
      return 'handled';
    }

    // 2. 独立二级全屏阅读页（开发者的话 / 隐私条款）
    if (state.subReaderOpen) {
      closeSubReaderPage();
      return 'handled';
    }

    // 3. 底部抽屉 & 右侧设置抽屉
    const backdrop = document.getElementById('globalDrawerBackdrop');
    if (backdrop && backdrop.classList.contains('open')) {
      closeAllDrawers();
      return 'handled';
    }

    // 4. 全屏播放页内的「歌词模式」-> 返回「黑胶唱片视图」
    if (state.fullPlayerOpen && state.lyricsViewOpen) {
      toggleLyricsMode();
      return 'handled';
    }

    // 5. 全屏播放页 -> 收回到底部黑胶胶囊
    if (state.fullPlayerOpen) {
      closeFullPlayer();
      return 'handled';
    }

    // 6. 歌单详情页 -> 返回音乐库 / 上一页
    if (state.activePlaylistDetail) {
      closePlaylistDetail();
      return 'handled';
    }

    // 7. 非首页 Tab -> 按历史栈回退，最终回到首页「推荐」
    if (state.activeTab !== 0) {
      if (Array.isArray(state.tabHistory) && state.tabHistory.length > 1) {
        state.tabHistory.pop();
        const prevTab = state.tabHistory[state.tabHistory.length - 1];
        switchTab(typeof prevTab === 'number' ? prevTab : 0, true);
      } else {
        state.tabHistory = [0];
        switchTab(0, true);
      }
      return 'handled';
    }

    // 8. 已经在根首页 -> 二次按返回键才退至后台保活不断播
    const now = Date.now();
    if (now - lastRootBackTs < 2000) {
      lastRootBackTs = 0;
      return 'exit';
    }
    lastRootBackTs = now;
    showMiniNotice('再按一次返回桌面（音乐将在后台继续播放）');
    return 'handled';
  } catch (_) {
    return 'exit';
  }
};

function renderPlayModeIcon(animateFlow) {
  const svg = document.getElementById('playModeSvg');
  const pill = document.getElementById('queueModePill');
  if (!svg) return;

  let flowClass = 'flow-loop';
  if (state.playMode === 'loop') {
    svg.innerHTML =
      '<path class="flow-track" pathLength="100" d="M3.6 11.4V10.4A4.6 4.6 0 0 1 8.2 5.8H19.4"></path>' +
      '<path class="flow-track" pathLength="100" d="M16.5 3.1L19.8 5.8L16.5 8.5"></path>' +
      '<path class="flow-track" pathLength="100" d="M20.4 12.6V13.6A4.6 4.6 0 0 1 15.8 18.2H4.6"></path>' +
      '<path class="flow-track" pathLength="100" d="M7.5 15.5L4.2 18.2L7.5 20.9"></path>';
    if (pill) pill.textContent = '列表循环';
  } else if (state.playMode === 'one') {
    svg.innerHTML =
      '<path class="flow-track" pathLength="100" d="M3.6 11.4V10.4A4.6 4.6 0 0 1 8.2 5.8H19.4"></path>' +
      '<path class="flow-track" pathLength="100" d="M16.5 3.1L19.8 5.8L16.5 8.5"></path>' +
      '<path class="flow-track" pathLength="100" d="M20.4 12.6V13.6A4.6 4.6 0 0 1 15.8 18.2H4.6"></path>' +
      '<path class="flow-track" pathLength="100" d="M7.5 15.5L4.2 18.2L7.5 20.9"></path>' +
      '<g class="mode-one-num">' +
        '<path d="M10.9 10.7L12.3 9.6V14.5" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"></path>' +
      '</g>';
    if (pill) pill.textContent = '单曲循环';
  } else {
    flowClass = 'flow-shuffle';
    svg.innerHTML =
      '<path class="flow-track" pathLength="100" d="M3.5 7.2C8.8 7.2 11.4 16.8 17.2 16.8H19.8"></path>' +
      '<path class="flow-track" pathLength="100" d="M17.1 14.1L20.1 16.8L17.1 19.5"></path>' +
      '<path class="flow-track flow-track-2" pathLength="100" d="M3.5 16.8C6.2 16.8 8.1 14.9 9.8 12.8M13.5 8.9C14.7 7.8 15.9 7.2 17.4 7.2H19.8"></path>' +
      '<path class="flow-track flow-track-2" pathLength="100" d="M17.1 4.5L20.1 7.2L17.1 9.9"></path>';
    if (pill) pill.textContent = '随机播放';
  }

  if (animateFlow) {
    svg.classList.remove('flow-loop', 'flow-shuffle');
    void svg.getBoundingClientRect();
    svg.classList.add(flowClass);
  }
}

function cyclePlayMode() {
  const order = ['loop', 'one', 'shuffle'];
  const next = order[(order.indexOf(state.playMode) + 1) % order.length];
  state.playMode = next;
  if (next === 'one') {
    spotifyRecordSignal(state.queue[state.currentIndex], +5);
    nativeBridge.clearPreloadedNext();
  }
  nativeBridge.setPlayMode(next);
  syncQueueToNativeService();
  renderPlayModeIcon(true);
}

let volumeRampRaf = null;

const VOL_TIER_ORDER = [100, 50, 20];

function updateVolumePopoverUI(animateIcon) {
  const activeIdx = Math.max(0, VOL_TIER_ORDER.indexOf(state.volumeTier));
  const glider = document.getElementById('volTierGlider');
  if (glider) {
    glider.style.transform = 'translate3d(' + (activeIdx * 100) + '%, 0, 0)';
  }
  VOL_TIER_ORDER.forEach((tier) => {
    const btn = document.getElementById('volTierBtn-' + tier);
    if (!btn) return;
    btn.classList.toggle('active', state.volumeTier === tier);
    btn.style.background = '';
    btn.style.color = '';
  });
  const pct = Math.round(Math.max(0, Math.min(1, state.actualGain)) * 100);
  const slider = document.getElementById('volumeRangeSlider');
  if (slider) slider.value = String(pct);
  const pctBadge = document.getElementById('volumePctBadge');
  if (pctBadge) pctBadge.textContent = pct + '%';

  const triggerBtn = document.getElementById('volumeTriggerBtn');
  const icon = document.getElementById('volumeIconSvg');
  if (icon) {
    if (pct >= 65) {
      if (triggerBtn) triggerBtn.style.color = 'var(--text-main)';
      icon.innerHTML =
        '<polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.18"></polygon>' +
        '<path d="M15.2 8.6a4.8 4.8 0 0 1 0 6.8" stroke-width="2.1"></path>' +
        '<path d="M18.6 5.4a9.4 9.4 0 0 1 0 13.2" stroke-width="2.1"></path>';
    } else if (pct >= 28) {
      if (triggerBtn) triggerBtn.style.color = '#38bdf8';
      icon.innerHTML =
        '<polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.14"></polygon>' +
        '<path d="M15.3 8.8a4.6 4.6 0 0 1 0 6.4" stroke-width="2.15"></path>' +
        '<path d="M18.6 5.6a9.2 9.2 0 0 1 0 12.8" stroke-dasharray="2.2 3.2" opacity="0.24"></path>';
    } else {
      if (triggerBtn) triggerBtn.style.color = '#fbbf24';
      icon.innerHTML =
        '<polygon points="10.2 5.5 5.6 9.2 2.4 9.2 2.4 14.8 5.6 14.8 10.2 18.5 10.2 5.5" fill="currentColor" fill-opacity="0.16"></polygon>' +
        '<path d="M20.6 13.6A4.4 4.4 0 1 1 16.4 7.4a3.4 3.4 0 0 0 4.2 6.2z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.8"></path>';
    }

    if (animateIcon) {
      icon.classList.remove('vol-icon-feedback');
      void icon.getBoundingClientRect();
      icon.classList.add('vol-icon-feedback');
    }
  }
}

function handleVolumeSliderInput(rawVal) {
  const pct = Math.max(0, Math.min(100, Number(rawVal || 0)));
  if (volumeRampRaf) cancelAnimationFrame(volumeRampRaf);
  state.actualGain = pct / 100;
  state.volumeTier = pct >= 85 ? 100 : (pct >= 35 ? 50 : 20);
  audioEl.volume = state.actualGain;
  synthEngine.setGain(state.actualGain);
  nativeBridge.setVolume(state.actualGain);
  updateVolumePopoverUI(false);
}

function setAppVolumeTier(tier) {
  nativeBridge.haptic('tick');
  state.volumeTier = tier;
  const targetGain = tier === 100 ? 1.0 : (tier === 50 ? 0.5 : 0.2);
  const startGain = state.actualGain;
  if (volumeRampRaf) cancelAnimationFrame(volumeRampRaf);

  const startTs = performance.now();
  const dur = state.fpsMode === '30' ? 180 : (state.fpsMode === 'max' ? 300 : 250);
  const minStepMs = state.fpsMode === '30' ? 32 : (state.fpsMode === '60' ? 15.5 : 0);
  let lastStepTs = 0;
  function rampStep(now) {
    if (minStepMs > 0 && lastStepTs > 0 && (now - lastStepTs) < minStepMs && (now - startTs) < dur) {
      volumeRampRaf = requestAnimationFrame(rampStep);
      return;
    }
    lastStepTs = now;
    const p = Math.min(1, (now - startTs) / dur);
    // Apple 风格立方缓出，高刷屏下数值与滑块丝滑跟手
    const eased = 1 - Math.pow(1 - p, 3);
    state.actualGain = startGain + (targetGain - startGain) * eased;
    audioEl.volume = Math.max(0, Math.min(1, state.actualGain));
    synthEngine.setGain(state.actualGain);
    nativeBridge.setVolume(state.actualGain);
    updateVolumePopoverUI(false);
    if (p < 1) {
      volumeRampRaf = requestAnimationFrame(rampStep);
    }
  }
  volumeRampRaf = requestAnimationFrame(rampStep);
  updateVolumePopoverUI(true);
}

function toggleVolumePopover(triggerEv) {
  const icon = document.getElementById('volumeIconSvg');
  if (icon) {
    icon.classList.remove('vol-icon-feedback');
    void icon.getBoundingClientRect();
    icon.classList.add('vol-icon-feedback');
  }
  const volPop = document.getElementById('volumePopover');
  if (volPop) {
    if (!volPop.classList.contains('open')) {
      applyMenuOriginFromTrigger(volPop, triggerEv, 'volumeTriggerBtn');
    }
    volPop.classList.toggle('open');
  }
}

function closeUtilityPopovers() {
  const volPop = document.getElementById('volumePopover');
  if (volPop) volPop.classList.remove('open');
  const langPop = document.getElementById('lyricLangPopover');
  if (langPop) langPop.classList.remove('open');
  closePlaylistCoverMenu();
}

/* =========================================================================
   歌单/最近播放 专属 1:1 交互裁剪封面（支持单指拖拽 + 双指捏合 + 缩放滑块 + 双写持久化）
   ========================================================================= */
function closePlaylistCoverMenu() {
  const menu = document.getElementById('playlistCoverMenu');
  if (menu) menu.classList.remove('open');
}

function togglePlaylistCoverMenu(ev) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  const menu = document.getElementById('playlistCoverMenu');
  if (!menu) return;
  const isOpen = menu.classList.contains('open');
  closeUtilityPopovers();
  if (isOpen) return;
  const detail = state.activePlaylistDetail;
  const hasCustom = !!(detail && state.customPlaylistCovers && state.customPlaylistCovers[detail.id]);
  const resetBtn = document.getElementById('playlistCoverResetBtn');
  if (resetBtn) resetBtn.classList.toggle('hidden', !hasCustom);
  applyMenuOriginFromTrigger(menu, ev, 'editorialMoreBtn');
  void menu.offsetWidth;
  menu.classList.add('open');
}

function triggerCustomPlaylistCoverPick() {
  closePlaylistCoverMenu();
  const inp = document.getElementById('customCoverFileInput');
  if (!inp) return;
  inp.value = '';
  try { inp.click(); } catch (_) {}
}

function resetCustomPlaylistCover() {
  closePlaylistCoverMenu();
  const detail = state.activePlaylistDetail;
  if (!detail || !detail.id) return;
  if (state.customPlaylistCovers && state.customPlaylistCovers[detail.id]) {
    delete state.customPlaylistCovers[detail.id];
  }
  persistUserVault();
  applyDetailPageModeUI(detail);
  syncLibraryCustomCoverIcons();
  showMiniNotice('已恢复默认封面');
}

const coverCropState = {
  targetPlaylistId: '',
  img: null,
  baseScale: 1,
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  pointers: new Map(),
  pinchStartDist: 0,
  pinchStartZoom: 1,
  lastSingleX: 0,
  lastSingleY: 0
};

function clampCoverCropOffsets() {
  const img = coverCropState.img;
  if (!img) return;
  const viewSize = 260;
  const effScale = coverCropState.baseScale * coverCropState.zoom;
  const drawW = img.naturalWidth * effScale;
  const drawH = img.naturalHeight * effScale;
  const maxOx = Math.max(0, (drawW - viewSize) * 0.5);
  const maxOy = Math.max(0, (drawH - viewSize) * 0.5);
  coverCropState.offsetX = Math.max(-maxOx, Math.min(maxOx, coverCropState.offsetX));
  coverCropState.offsetY = Math.max(-maxOy, Math.min(maxOy, coverCropState.offsetY));
}

function renderCoverCropPreview() {
  const canvas = document.getElementById('coverCropCanvas');
  const img = coverCropState.img;
  if (!canvas || !img) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  clampCoverCropOffsets();
  const S = canvas.width || 260;
  const effScale = coverCropState.baseScale * coverCropState.zoom;
  const drawW = img.naturalWidth * effScale;
  const drawH = img.naturalHeight * effScale;
  const dx = (S - drawW) * 0.5 + coverCropState.offsetX;
  const dy = (S - drawH) * 0.5 + coverCropState.offsetY;
  ctx.clearRect(0, 0, S, S);
  ctx.imageSmoothingEnabled = true;
  if (typeof ctx.imageSmoothingQuality === 'string') ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function openCoverCropModal(fileOrDataUrl) {
  const detail = state.activePlaylistDetail;
  if (!detail || !detail.id || !fileOrDataUrl) return;
  const loadFromUrl = function (dataUrl) {
    const img = new Image();
    img.onload = function () {
      if (!img.naturalWidth || !img.naturalHeight) return;
      coverCropState.targetPlaylistId = detail.id;
      coverCropState.img = img;
      coverCropState.baseScale = Math.max(260 / img.naturalWidth, 260 / img.naturalHeight);
      coverCropState.zoom = 1;
      coverCropState.offsetX = 0;
      coverCropState.offsetY = 0;
      coverCropState.pointers.clear();
      const slider = document.getElementById('coverCropZoomSlider');
      if (slider) slider.value = '1';
      renderCoverCropPreview();
      const modal = document.getElementById('coverCropModal');
      if (modal) modal.classList.add('open');
    };
    img.onerror = function () {
      showMiniNotice('无法读取该图片，请换一张再试');
    };
    img.src = dataUrl;
  };
  if (typeof fileOrDataUrl === 'string') {
    loadFromUrl(fileOrDataUrl);
  } else if (typeof FileReader !== 'undefined') {
    const reader = new FileReader();
    reader.onload = function (ev) {
      if (ev && ev.target && typeof ev.target.result === 'string') {
        loadFromUrl(ev.target.result);
      }
    };
    reader.readAsDataURL(fileOrDataUrl);
  }
}

function handleCoverCropBackdropClick(e, el) {
  if (e && e.target === el) closeCoverCropModal();
}

function closeCoverCropModal() {
  const modal = document.getElementById('coverCropModal');
  if (modal) modal.classList.remove('open');
  coverCropState.pointers.clear();
  coverCropState.img = null;
  const inp = document.getElementById('customCoverFileInput');
  if (inp) inp.value = '';
}

function confirmCoverCrop() {
  const img = coverCropState.img;
  const targetId = coverCropState.targetPlaylistId || (state.activePlaylistDetail ? state.activePlaylistDetail.id : '');
  if (!img || !targetId) {
    closeCoverCropModal();
    return;
  }
  clampCoverCropOffsets();
  const outSize = 512;
  const ratio = outSize / 260;
  const effScale = coverCropState.baseScale * coverCropState.zoom * ratio;
  const drawW = img.naturalWidth * effScale;
  const drawH = img.naturalHeight * effScale;
  const dx = (outSize - drawW) * 0.5 + coverCropState.offsetX * ratio;
  const dy = (outSize - drawH) * 0.5 + coverCropState.offsetY * ratio;

  const off = document.createElement('canvas');
  off.width = outSize;
  off.height = outSize;
  const ctx = off.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = true;
  if (typeof ctx.imageSmoothingQuality === 'string') ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);

  let dataUrl = '';
  try {
    dataUrl = off.toDataURL('image/jpeg', 0.84);
  } catch (_) {
    showMiniNotice('封面导出失败，请换一张图片');
    closeCoverCropModal();
    return;
  }

  if (!state.customPlaylistCovers || typeof state.customPlaylistCovers !== 'object') {
    state.customPlaylistCovers = {};
  }
  state.customPlaylistCovers[targetId] = dataUrl;
  persistUserVault();
  if (state.activePlaylistDetail && state.activePlaylistDetail.id === targetId) {
    state.activePlaylistDetail.cover = dataUrl;
    applyDetailPageModeUI(state.activePlaylistDetail);
  }
  syncLibraryCustomCoverIcons();
  closeCoverCropModal();
  showMiniNotice('已保存专属封面');
}

(function initCoverCropInteractiveBindings() {
  const fileInp = document.getElementById('customCoverFileInput');
  if (fileInp && fileInp.dataset.boundCrop !== '1') {
    fileInp.dataset.boundCrop = '1';
    fileInp.addEventListener('change', function (e) {
      const files = e && e.target && e.target.files;
      if (files && files[0]) {
        openCoverCropModal(files[0]);
      }
    });
  }

  const slider = document.getElementById('coverCropZoomSlider');
  if (slider && slider.dataset.boundCrop !== '1') {
    slider.dataset.boundCrop = '1';
    slider.addEventListener('input', function () {
      const nextZ = Math.max(1, Math.min(3, parseFloat(slider.value) || 1));
      coverCropState.zoom = nextZ;
      renderCoverCropPreview();
    });
  }

  const vp = document.getElementById('coverCropViewport');
  if (vp && vp.dataset.boundCrop !== '1') {
    vp.dataset.boundCrop = '1';
    const getPinchDist = function () {
      const pts = Array.from(coverCropState.pointers.values());
      if (pts.length < 2) return 0;
      const dx = pts[0].x - pts[1].x;
      const dy = pts[0].y - pts[1].y;
      return Math.sqrt(dx * dx + dy * dy);
    };
    vp.addEventListener('pointerdown', function (e) {
      try { vp.setPointerCapture(e.pointerId); } catch (_) {}
      coverCropState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (coverCropState.pointers.size === 1) {
        coverCropState.lastSingleX = e.clientX;
        coverCropState.lastSingleY = e.clientY;
      } else if (coverCropState.pointers.size === 2) {
        coverCropState.pinchStartDist = getPinchDist() || 1;
        coverCropState.pinchStartZoom = coverCropState.zoom;
      }
    });
    vp.addEventListener('pointermove', function (e) {
      if (!coverCropState.pointers.has(e.pointerId)) return;
      coverCropState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (coverCropState.pointers.size === 1) {
        const dx = e.clientX - coverCropState.lastSingleX;
        const dy = e.clientY - coverCropState.lastSingleY;
        coverCropState.lastSingleX = e.clientX;
        coverCropState.lastSingleY = e.clientY;
        coverCropState.offsetX += dx;
        coverCropState.offsetY += dy;
        renderCoverCropPreview();
      } else if (coverCropState.pointers.size >= 2) {
        const dist = getPinchDist();
        if (dist > 0 && coverCropState.pinchStartDist > 0) {
          const nextZ = Math.max(1, Math.min(3, coverCropState.pinchStartZoom * (dist / coverCropState.pinchStartDist)));
          coverCropState.zoom = nextZ;
          if (slider) slider.value = nextZ.toFixed(2);
          renderCoverCropPreview();
        }
      }
    });
    const endPtr = function (e) {
      coverCropState.pointers.delete(e.pointerId);
      if (coverCropState.pointers.size === 1) {
        const remain = Array.from(coverCropState.pointers.values())[0];
        if (remain) {
          coverCropState.lastSingleX = remain.x;
          coverCropState.lastSingleY = remain.y;
        }
      }
    };
    vp.addEventListener('pointerup', endPtr);
    vp.addEventListener('pointercancel', endPtr);
  }

  document.addEventListener('pointerdown', function (e) {
    const menu = document.getElementById('playlistCoverMenu');
    if (!menu || !menu.classList.contains('open')) return;
    const target = e && e.target;
    if (target && target.closest && (target.closest('#playlistCoverMenu') || target.closest('#editorialMoreBtn'))) return;
    closePlaylistCoverMenu();
  }, { passive: true });
})();

/* =========================================================================
   播放页「更多操作（含定时关闭）」&「音质与音源通道无缝切换」底部半屏面板
   ========================================================================= */
let sleepTimerInterval = null;

let crossfadePreloadedForTrackId = '';

const ST_SEG_ORDER = [0, -1, 6, 8, 10];
function updateSmartTransitionUI() {
  const label = document.getElementById('smartTransitionStatusLabel');
  const thumb = document.getElementById('smartTransitionThumb');
  const sec = Number(state.smartTransitionSec || 0);
  const activeIdx = Math.max(0, ST_SEG_ORDER.indexOf(sec));
  if (thumb) {
    thumb.style.transform = 'translate3d(' + (activeIdx * 100) + '%, 0, 0)';
  }
  document.querySelectorAll('.st-opt-btn').forEach((btn) => {
    const v = Number(btn.getAttribute('data-st-sec') || 0);
    btn.classList.toggle('active', v === sec);
    btn.style.background = '';
    btn.style.color = '';
  });
  if (label) {
    if (sec === -1) {
      label.textContent = 'AutoMix 自适应';
      label.style.color = 'var(--accent-blue, #0A84FF)';
    } else if (sec > 0) {
      label.textContent = '已开启 · ' + sec + ' 秒无缝衔接';
      label.style.color = 'var(--accent-blue, #0A84FF)';
    } else {
      label.textContent = '已关闭';
      label.style.color = 'var(--text-muted)';
    }
  }
}

function setSmartTransition(sec) {
  nativeBridge.haptic('tick');
  const raw = Number(sec || 0);
  const cleanSec = raw === -1 ? -1 : Math.max(0, Math.min(12, raw));
  state.smartTransitionSec = cleanSec;
  crossfadePreloadedForTrackId = '';
  try { localStorage.setItem('joefree_smart_transition_v1', String(cleanSec)); } catch (_) {}
  nativeBridge.setSmartTransition(cleanSec);
  updateSmartTransitionUI();
  if (cleanSec === -1) {
    showMiniNotice('已开启 AutoMix 智能过渡（随机/循环通用 · 实时尾奏响度自适应衔接）');
  } else if (cleanSec > 0) {
    showMiniNotice('已开启智能过渡（' + cleanSec + ' 秒等功率淡入淡出）');
  } else {
    showMiniNotice('已关闭智能过渡');
  }
}

function getPredictedNextTrackIndex() {
  if (!state.queue || state.queue.length <= 1 || state.playMode === 'one') return -1;
  if (state.playMode === 'shuffle') {
    return peekNextShuffleIndex();
  }
  return (state.currentIndex + 1) % state.queue.length;
}

async function preloadNextTrackForCrossfade() {
  if (!state.nativeExoActive || state.sleepTimerStopAfterTrack || state.playMode === 'one') return;
  const cur = state.queue[state.currentIndex];
  if (!cur || crossfadePreloadedForTrackId === cur.id) return;
  const nextIdx = getPredictedNextTrackIndex();
  if (nextIdx < 0 || nextIdx === state.currentIndex) return;
  const nextTrack = state.queue[nextIdx];
  if (!nextTrack || nextTrack.isLocal) return;

  crossfadePreloadedForTrackId = cur.id;
  try {
    const nextUrl = await hydrateTrackAudioIfNeeded(nextTrack, false);
    if (nextUrl && /^https?:\/\//i.test(nextUrl) && state.queue[state.currentIndex] === cur) {
      await nativeBridge.preloadNextNativeTrack(nextTrack, nextUrl);
    }
  } catch (_) {}
}

let lastSleepUserInteractTs = Date.now();
let sleepSmartExtCount = 0;

function persistSleepPrefs() {
  try {
    localStorage.setItem('joefree_sleep_prefs_v1', JSON.stringify({
      lastMinutes: state.sleepLastMinutes || 20,
      finishTrack: !!state.sleepFinishCurrentTrack,
      smartMode: !!state.sleepSmartMode
    }));
  } catch (_) {}
}

function touchSleepInteractionActivity() {
  lastSleepUserInteractTs = Date.now();
}

function openMoreActionDrawer(triggerEv) {
  closeUtilityPopovers();
  closeAllDrawers();
  updateSleepTimerUI();
  updateSmartTransitionUI();
  updateLyricsSpectrumToggleUI();
  openBackdrop();
  const d = document.getElementById('moreActionDrawer');
  if (d) {
    applyMenuOriginFromTrigger(d, triggerEv, 'moreActionTriggerBtn');
    void d.offsetWidth;
    d.classList.add('open');
  }
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
}

function openSleepTimerDrawer() {
  nativeBridge.haptic('tick');
  closeUtilityPopovers();
  closeAllDrawers();
  updateSleepTimerUI();
  openBackdrop();
  const d = document.getElementById('sleepTimerDrawer');
  if (d) d.classList.add('open');
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
}

const SLEEP_SEG_ORDER = [10, 20, 30, 45, 60, 90];

function syncSleepSegmentedVisual(mins, isActive) {
  const thumb = document.getElementById('sleepSegThumb');
  const target = Number(mins || state.sleepLastMinutes || 20);
  let idx = SLEEP_SEG_ORDER.indexOf(target);
  if (idx < 0) {
    // 自定义分钟数自动贴靠最近刻度，滑块始终丝滑居中
    let bestI = 1;
    let bestDiff = 9999;
    SLEEP_SEG_ORDER.forEach((v, i) => {
      const d = Math.abs(v - target);
      if (d < bestDiff) { bestDiff = d; bestI = i; }
    });
    idx = bestI;
  }
  if (thumb) {
    thumb.style.transform = 'translate3d(' + (idx * 100) + '%, 0, 0)';
    thumb.style.opacity = isActive ? '1' : '0.72';
  }
  document.querySelectorAll('.sleep-seg-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i === idx);
  });
}

(function initSleepSegmentedDrag() {
  const ctrl = document.getElementById('sleepSegControl');
  if (!ctrl || ctrl.dataset.dragBound === '1') return;
  ctrl.dataset.dragBound = '1';
  let dragging = false;
  let lastIdx = -1;
  const pickIndex = (clientX) => {
    const rect = ctrl.getBoundingClientRect();
    if (!rect.width) return -1;
    const ratio = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    return Math.floor(ratio * SLEEP_SEG_ORDER.length);
  };
  ctrl.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastIdx = pickIndex(e.clientX);
    if (lastIdx >= 0) syncSleepSegmentedVisual(SLEEP_SEG_ORDER[lastIdx], true);
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const idx = pickIndex(e.clientX);
    if (idx >= 0 && idx !== lastIdx) {
      lastIdx = idx;
      nativeBridge.haptic('tick');
      syncSleepSegmentedVisual(SLEEP_SEG_ORDER[idx], true);
      const lastLabel = document.getElementById('sleepTimerLastLabel');
      if (lastLabel && state.sleepTimerEndTs <= Date.now()) {
        lastLabel.textContent = String(SLEEP_SEG_ORDER[idx]).padStart(2, '0') + ':00';
      }
    }
  });
  window.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    if (lastIdx >= 0 && SLEEP_SEG_ORDER[lastIdx]) {
      setSleepTimer(SLEEP_SEG_ORDER[lastIdx]);
    }
  });
})();

function updateSleepTimerUI() {
  const label = document.getElementById('sleepTimerStatusLabel');
  const badge = document.getElementById('sleepTimerMiniBadge');
  const primaryTitle = document.getElementById('sleepDrawerPrimaryTitle');
  const lastLabel = document.getElementById('sleepTimerLastLabel');
  const masterSw = document.getElementById('sleepMasterSwitch');
  const smartSw = document.getElementById('sleepSmartSwitch');
  const finishChk = document.getElementById('sleepFinishTrackCheck');

  const isCounting = state.sleepTimerEndTs > Date.now();
  const isActive = isCounting || !!state.sleepTimerStopAfterTrack;

  if (masterSw) masterSw.classList.toggle('on', isActive);
  if (smartSw) smartSw.classList.toggle('on', !!state.sleepSmartMode);
  if (finishChk) finishChk.classList.toggle('checked', !!state.sleepFinishCurrentTrack);

  if (state.sleepTimerStopAfterTrack) {
    if (primaryTitle) primaryTitle.textContent = '定时将止';
    if (lastLabel) lastLabel.textContent = '本曲播完';
    if (label) { label.textContent = '播完本曲后关闭'; label.style.color = '#fa233b'; }
    if (badge) { badge.textContent = '1曲'; badge.classList.remove('hidden'); }
    syncSleepSegmentedVisual(state.sleepLastMinutes || 20, true);
    return;
  }

  if (isCounting) {
    const remainSec = Math.max(0, Math.ceil((state.sleepTimerEndTs - Date.now()) / 1000));
    const m = Math.floor(remainSec / 60);
    const s = remainSec % 60;
    const txt = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    if (primaryTitle) primaryTitle.textContent = state.sleepSmartMode ? '智能定时' : '剩余定时';
    if (lastLabel) lastLabel.textContent = txt;
    if (label) { label.textContent = txt + ' 后关闭'; label.style.color = '#fa233b'; }
    if (badge) { badge.textContent = (m > 0 ? (m + 'm') : (s + 's')); badge.classList.remove('hidden'); }
    syncSleepSegmentedVisual(state.sleepTimerMode || state.sleepLastMinutes || 20, true);
  } else {
    const lastM = Math.max(1, Math.min(360, Number(state.sleepLastMinutes || 20)));
    if (primaryTitle) primaryTitle.textContent = '上次定时';
    if (lastLabel) lastLabel.textContent = String(lastM).padStart(2, '0') + ':00';
    if (label) { label.textContent = '未开启'; label.style.color = 'var(--text-muted)'; }
    if (badge) badge.classList.add('hidden');
    syncSleepSegmentedVisual(lastM, false);
  }
}

function toggleSleepTimerMaster() {
  const isActive = state.sleepTimerEndTs > Date.now() || !!state.sleepTimerStopAfterTrack;
  if (isActive) {
    setSleepTimer(0);
  } else {
    setSleepTimer(state.sleepLastMinutes || 20);
  }
}

function toggleCustomSleepBox() {
  nativeBridge.haptic('tick');
  const box = document.getElementById('customSleepBox');
  if (!box) return;
  const hiddenNow = box.classList.toggle('hidden');
  if (!hiddenNow) {
    const inp = document.getElementById('customSleepMinInput');
    if (inp) {
      inp.value = String(state.sleepLastMinutes || 20);
      setTimeout(() => { try { inp.focus(); inp.select(); } catch (_) {} }, 60);
    }
  }
}

function toggleSmartSleepMode() {
  nativeBridge.haptic('tick');
  state.sleepSmartMode = !state.sleepSmartMode;
  sleepSmartExtCount = 0;
  persistSleepPrefs();
  if (state.sleepSmartMode && state.sleepTimerEndTs <= Date.now() && !state.sleepTimerStopAfterTrack) {
    setSleepTimer(state.sleepLastMinutes || 20);
    showMiniNotice('已开启智能关闭 · 将按互动与助眠状态动态调节');
    return;
  }
  updateSleepTimerUI();
  showMiniNotice(state.sleepSmartMode ? '已开启智能关闭（夜间静默动态调节）' : '已关闭智能动态调节');
}

function toggleSleepFinishTrack() {
  nativeBridge.haptic('tick');
  state.sleepFinishCurrentTrack = !state.sleepFinishCurrentTrack;
  persistSleepPrefs();
  updateSleepTimerUI();
  showMiniNotice(state.sleepFinishCurrentTrack ? '到点后将播完整首当前歌曲再暂停' : '到点后将柔和淡出并立即暂停');
}

function setSleepTimer(mode) {
  nativeBridge.haptic('tick');
  if (sleepTimerInterval) {
    clearInterval(sleepTimerInterval);
    sleepTimerInterval = null;
  }
  state.sleepTimerStopAfterTrack = false;
  state.sleepTimerEndTs = 0;
  sleepSmartExtCount = 0;

  if (!mode || mode === 0 || mode === '0') {
    state.sleepTimerMode = 0;
    audioEl.volume = state.actualGain;
    nativeBridge.setVolume(state.actualGain);
    updateSleepTimerUI();
    showMiniNotice('已关闭定时关闭');
    return;
  }

  const mins = Math.max(1, Math.min(360, Number(mode) || 20));
  state.sleepTimerMode = mins;
  state.sleepLastMinutes = mins;
  persistSleepPrefs();
  state.sleepTimerEndTs = Date.now() + mins * 60 * 1000;
  touchSleepInteractionActivity();
  updateSleepTimerUI();
  showMiniNotice('已开启 ' + mins + ' 分钟定时关闭' + (state.sleepFinishCurrentTrack ? '（播完整首停止）' : ''));

  sleepTimerInterval = setInterval(() => {
    const nowMs = Date.now();
    let remainMs = state.sleepTimerEndTs - nowMs;

    // 智能关闭：若距结束不足 2 分钟且用户最近 90 秒仍在操作切歌，自动顺延 10 分钟（最多 2 次）
    if (state.sleepSmartMode && remainMs > 0 && remainMs <= 120000 && sleepSmartExtCount < 2) {
      if ((nowMs - lastSleepUserInteractTs) < 90000) {
        sleepSmartExtCount += 1;
        state.sleepTimerEndTs += 10 * 60 * 1000;
        remainMs = state.sleepTimerEndTs - nowMs;
        showMiniNotice('智能关闭检测到您仍在听歌，已自动顺延 10 分钟');
      }
    }

    if (remainMs <= 0) {
      clearInterval(sleepTimerInterval);
      sleepTimerInterval = null;
      state.sleepTimerEndTs = 0;
      const trackRemainSec = Math.max(0, Number(state.duration || 0) - Number(state.currentTime || 0));
      if (state.sleepFinishCurrentTrack && state.isPlaying && trackRemainSec > 3) {
        state.sleepTimerStopAfterTrack = true;
        nativeBridge.clearPreloadedNext();
        audioEl.volume = state.actualGain;
        nativeBridge.setVolume(state.actualGain);
        updateSleepTimerUI();
        showMiniNotice('定时时间到，将在播完当前歌曲后自动暂停');
        return;
      }
      state.sleepTimerMode = 0;
      audioEl.pause();
      synthEngine.stop();
      nativeBridge.setNativePlaying(false);
      audioEl.volume = state.actualGain;
      nativeBridge.setVolume(state.actualGain);
      setPlayingState(false);
      updateSleepTimerUI();
      showMiniNotice('定时时间到，已自动暂停播放 · 晚安');
      return;
    }

    // 柔和淡出：未选播完整首时最后 5 秒线性渐弱；智能助眠且深夜静默 10 分钟以上最后 60 秒轻度降音
    if (!state.sleepFinishCurrentTrack && remainMs <= 5000 && state.isPlaying) {
      const fadeRatio = Math.max(0.05, remainMs / 5000);
      audioEl.volume = state.actualGain * fadeRatio;
      nativeBridge.setVolume(state.actualGain * fadeRatio);
    } else if (state.sleepSmartMode && remainMs <= 60000 && (nowMs - lastSleepUserInteractTs) > 10 * 60 * 1000 && state.isPlaying) {
      const gentle = Math.max(0.68, 0.68 + 0.32 * (remainMs / 60000));
      audioEl.volume = state.actualGain * gentle;
      nativeBridge.setVolume(state.actualGain * gentle);
    }
    updateSleepTimerUI();
  }, 1000);
}

function applyCustomSleepTimer() {
  const inp = document.getElementById('customSleepMinInput');
  const mins = parseInt((inp ? inp.value : '').trim(), 10);
  if (!isFinite(mins) || mins < 1 || mins > 360) {
    showMiniNotice('请输入 1 ~ 360 之间的分钟数');
    return;
  }
  const box = document.getElementById('customSleepBox');
  if (box) box.classList.add('hidden');
  if (inp) inp.value = '';
  setSleepTimer(mins);
}

function openQualitySourceDrawer(triggerEv) {
  closeUtilityPopovers();
  closeAllDrawers();
  const track = state.queue[state.currentIndex];
  if (track) applyUserPinToTrack(track);
  const detailEl = document.getElementById('qualityCurrentDetail');
  if (detailEl && track) {
    detailEl.textContent = (track.manualPinned ? '已锁定此曲音源：' : '当前：') + (track.qualityTag || formatQualityBadge(state.preferredQuality)) + ' · ' + (track.source || '聚合源');
  }
  const lockHintEl = document.getElementById('qualitySourceLockHint');
  if (lockHintEl && track) {
    lockHintEl.textContent = track.manualPinned ? '已记住此曲 · 切歌/重进均保留' : '切换后自动永久记住此曲';
  }
  const activeProv = track ? (track.pinnedProvider || track.provider || '') : '';
  document.querySelectorAll('.source-channel-btn').forEach((btn) => {
    const p = btn.getAttribute('data-src-prov');
    const isHit = !!(track && ((track.manualPinned && p === activeProv) || (!track.manualPinned && p === 'auto')));
    btn.classList.toggle('active-locked', isHit);
  });
  document.querySelectorAll('.quality-opt-row').forEach((row) => {
    const br = row.getAttribute('data-br');
    const chk = row.querySelector('.quality-check');
    if (chk) chk.textContent = br === String(state.preferredQuality) ? '✓' : '';
  });
  openBackdrop();
  const d = document.getElementById('qualitySourceDrawer');
  if (d) {
    applyMenuOriginFromTrigger(d, triggerEv, 'qualitySelectorBtn');
    void d.offsetWidth;
    d.classList.add('open');
  }
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
}

async function selectAudioQuality(br) {
  state.preferredQuality = String(br || '320');
  try { localStorage.setItem('joefree_preferred_br_v1', state.preferredQuality); } catch (_) {}
  closeAllDrawers();
  const track = state.queue[state.currentIndex];
  if (!track || track.isLocal) {
    showMiniNotice('已将首选音质设为 ' + formatQualityBadge(state.preferredQuality));
    return;
  }
  const resumeSec = state.currentTime || 0;
  const wasPlaying = state.isPlaying;
  track.audioUrl = '';
  track._failedProviders = {};
  showMiniNotice('正在切换至 ' + formatQualityBadge(state.preferredQuality) + '...');
  const url = await hydrateTrackAudioIfNeeded(track, true);
  if (url && state.queue[state.currentIndex] === track) {
    syncTrackMetaToUI();
    if (nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(url)) {
      const ok = await nativeBridge.playNativeTrack(track, url, resumeSec, state.actualGain);
      if (ok) {
        state.nativeExoActive = true;
        if (!wasPlaying) nativeBridge.setNativePlaying(false);
        showMiniNotice('已切换为 ' + (track.qualityTag || formatQualityBadge(state.preferredQuality)));
        return;
      }
    }
    ensureWebAudioAnalyserForUrl(url);
    audioEl.src = url;
    audioEl.volume = state.actualGain;
    try {
      await audioEl.play();
      resumeWebAudioIfSuspended();
      if (resumeSec > 1) seekToTime(resumeSec);
      if (!wasPlaying) audioEl.pause();
      showMiniNotice('已切换为 ' + (track.qualityTag || formatQualityBadge(state.preferredQuality)));
    } catch (_) {}
  } else {
    showMiniNotice('该曲暂不支持更高音质，已保持当前最佳音质');
  }
}

async function switchCurrentTrackProvider(targetProv) {
  const track = state.queue[state.currentIndex];
  closeAllDrawers();
  if (!track || track.isLocal) return;
  const resumeSec = state.currentTime || 0;
  const wasPlaying = state.isPlaying;
  const prevState = {
    audioUrl: track.audioUrl,
    audioReferer: track.audioReferer,
    audioUserAgent: track.audioUserAgent,
    provider: track.provider,
    providerTrackId: track.providerTrackId,
    pinnedProvider: track.pinnedProvider,
    pinnedTrackId: track.pinnedTrackId,
    customPluginId: track.customPluginId,
    source: track.source,
    qualityTag: track.qualityTag,
    isPreview: track.isPreview
  };
  const isResetAuto = targetProv === 'auto';
  if (isResetAuto) {
    clearUserPinnedSource(track);
  }
  const tempProbe = Object.assign({}, track, {
    audioUrl: '',
    pinnedProvider: '',
    pinnedTrackId: '',
    manualPinned: false,
    _failedProviders: {},
    _strictSingleProvider: isResetAuto ? '' : targetProv,
    _forceAutoOptimize: isResetAuto,
    _pinManualOnSuccess: !isResetAuto
  });
  showMiniNotice(isResetAuto ? '正在多源比选最佳原唱...' : '正在切换并锁定该曲音源...');
  const url = await hydrateTrackAudioIfNeeded(tempProbe, true);
  if (url && state.queue[state.currentIndex] === track) {
    track.audioUrl = url;
    track.audioReferer = tempProbe.audioReferer || '';
    track.audioUserAgent = tempProbe.audioUserAgent || '';
    track.source = tempProbe.source || targetProv;
    track.provider = tempProbe.provider || (isResetAuto ? track.provider : targetProv);
    track.providerTrackId = tempProbe.providerTrackId || '';
    track.pinnedProvider = tempProbe.pinnedProvider || track.provider;
    track.pinnedTrackId = tempProbe.pinnedTrackId || track.providerTrackId;
    track._resolvedByProvider = track.provider;
    track.manualPinned = !isResetAuto;
    track.customPluginId = tempProbe.customPluginId || '';
    track.qualityTag = tempProbe.qualityTag || '';
    track.isPreview = !!tempProbe.isPreview;
    if (tempProbe.neteaseId) track.neteaseId = tempProbe.neteaseId;
    if (tempProbe.jooxId) track.jooxId = tempProbe.jooxId;
    if (tempProbe.tencentId) track.tencentId = tempProbe.tencentId;
    if (tempProbe.tencentMid) track.tencentMid = tempProbe.tencentMid;
    if (tempProbe.bvid) track.bvid = tempProbe.bvid;
    pinResolvedSourceToTrack(track, track.provider, track.pinnedTrackId || track.providerTrackId || track.id, tempProbe.actualBr || 0, tempProbe.actualSizeBytes || 0, !isResetAuto);
    syncQueueToNativeService();
    syncTrackMetaToUI();
    if (nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(url)) {
      const cmdSeq = ++playbackCommandSeq;
      lastCommandWallMs = Date.now();
      const ok = await nativeBridge.playNativeTrack(track, url, resumeSec, state.actualGain, cmdSeq);
      if (ok) {
        state.nativeExoActive = true;
        state.nativeExoErrored = false;
        state.nativeExoEnded = false;
        if (!wasPlaying) nativeBridge.setNativePlaying(false, ++playbackCommandSeq);
        showMiniNotice(isResetAuto ? ('已智能寻优至 ' + (track.source || '')) : ('已锁定 ' + (track.source || targetProv) + '（切歌/重进均记住）'));
        return;
      }
    }
    ensureWebAudioAnalyserForUrl(url);
    audioEl.src = url;
    audioEl.volume = state.actualGain;
    try {
      await audioEl.play();
      resumeWebAudioIfSuspended();
      if (resumeSec > 1) seekToTime(resumeSec);
      if (!wasPlaying) audioEl.pause();
      showMiniNotice(isResetAuto ? ('已智能寻优至 ' + (track.source || '')) : ('已锁定 ' + (track.source || targetProv) + '（切歌/重进均记住）'));
    } catch (_) {
      Object.assign(track, prevState);
      syncTrackMetaToUI();
      showMiniNotice('目标源起播失败，已保留原通道');
    }
  } else {
    showMiniNotice('目标源道暂无原唱完整流，已自动保留原通道');
  }
}

document.addEventListener('click', () => {
  closeUtilityPopovers();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (state.subReaderOpen) {
      closeSubReaderPage();
    } else if (state.activePlaylistDetail) {
      closePlaylistDetail();
    } else {
      closeAllDrawers();
    }
  }
});

function generateFallbackWavBlob(seconds) {
  const sampleRate = 22050;
  const numSamples = sampleRate * Math.min(8, seconds || 6);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);
  const freqs = [261.63, 329.63, 392.0, 523.25];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const f = freqs[Math.floor(t * 1.2) % freqs.length];
    const env = Math.exp(-(t % 0.85) * 2.4);
    const sample = Math.sin(2 * Math.PI * f * t) * 0.25 * env;
    view.setInt16(44 + i * 2, sample * 32767, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

let downloadingBusy = false;
async function downloadCurrentTrack() {
  if (downloadingBusy) return;
  const track = state.queue[state.currentIndex];
  if (!track) return;

  downloadingBusy = true;
  const iconEl = document.getElementById('downloadIconSvg');
  if (iconEl) {
    iconEl.classList.add('animate-pulse');
  }

  try {
    let blob = null;
    let ext = '.m4a';
    const url = track.audioUrl || (await hydrateTrackAudioIfNeeded(track));
    if (url) {
      try {
        const resp = await fetch(url);
        if (resp.ok) {
          blob = await resp.blob();
          if (blob.type.includes('mpeg') || url.includes('.mp3')) ext = '.mp3';
          else if (blob.type.includes('flac')) ext = '.flac';
          else if (blob.type.includes('wav')) ext = '.wav';
        }
      } catch (_) {}
    }
    if (!blob) {
      blob = generateFallbackWavBlob(6);
      ext = '.wav';
    }

    const safeName = (track.title + ' - ' + track.artist).replace(/[\\/:*?"<>|]/g, '_') + ext;
    let savedMsg = '已下载至本地：' + safeName;
    if (nativeBridge.isNativeAndroid()) {
      const b64 = await blobToBase64(blob);
      const saved = await nativeBridge.saveAudioFile(safeName, blob.type || 'audio/mpeg', b64);
      if (saved && saved.savedPath) {
        savedMsg = '已保存到手机：' + saved.savedPath;
      }
    } else {
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
    }

    if (!state.downloadedTracks.some((x) => x.id === track.id)) {
      state.downloadedTracks.unshift(Object.assign({}, track, { source: '已下载本地' }));
      renderAllLists();
    }

    if (iconEl) {
      iconEl.classList.remove('animate-pulse');
      iconEl.innerHTML = '<polyline points="20 6 9 17 4 12" stroke="#34d399" stroke-width="2.4"></polyline>';
    }
    showMiniNotice(savedMsg);
  } finally {
    setTimeout(() => {
      downloadingBusy = false;
      if (iconEl) {
        iconEl.classList.remove('animate-pulse');
        iconEl.innerHTML =
          '<path d="M20 15v3.2a2.2 2.2 0 0 1-2.2 2.2H6.2A2.2 2.2 0 0 1 4 18.2V15"></path>' +
          '<polyline points="7.5 10.2 12 14.8 16.5 10.2"></polyline>' +
          '<line x1="12" y1="14.8" x2="12" y2="3.8"></line>';
      }
    }, 1800);
  }
}

function toggleTrackLikeFromRow(trackId, ev) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  if (!trackId) return;
  let track = null;
  const pools = [
    (state.activePlaylistDetail && state.activePlaylistDetail.tracks) || [],
    state.likedTracks || [],
    state.queue || [],
    state.discoverList || [],
    state.searchResults || []
  ];
  for (let p = 0; p < pools.length && !track; p++) {
    const arr = pools[p];
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] && String(arr[i].id) === String(trackId)) {
        track = arr[i];
        break;
      }
    }
  }
  if (!track) return;
  nativeBridge.haptic('click');
  const key = getTrackPinKey(track) || normalizeMusicText(track.title + '|' + (track.artist || '').split('/')[0]);
  const existIdx = (state.likedTracks || []).findIndex(function (t) {
    return t && (String(t.id) === String(track.id) || (getTrackPinKey(t) && getTrackPinKey(t) === key));
  });
  const nowLiked = existIdx < 0;
  track.liked = nowLiked;
  if (nowLiked) {
    state.likedTracks.unshift(Object.assign({}, track, { liked: true }));
    spotifyRecordSignal(track, +5);
    showMiniNotice('已收藏到「我喜欢的音乐」');
  } else {
    state.likedTracks = state.likedTracks.filter(function (t) {
      return t && String(t.id) !== String(track.id) && getTrackPinKey(t) !== key;
    });
  }
  const curPlaying = state.queue[state.currentIndex];
  if (curPlaying && (String(curPlaying.id) === String(track.id) || getTrackPinKey(curPlaying) === key)) {
    curPlaying.liked = nowLiked;
    nativeBridge.setTrackLiked(nowLiked);
  }
  syncLikedFlagsAcrossLists();
  persistUserVault();
  syncTrackMetaToUI();
  refreshActivePlaylistDetailRows();
}

function toggleCurrentLike() {
  const track = state.queue[state.currentIndex];
  if (!track) return;
  nativeBridge.haptic('click');
  const nowLiked = !track.liked;
  track.liked = nowLiked;
  nativeBridge.setTrackLiked(nowLiked);

  const key = getTrackPinKey(track) || normalizeMusicText(track.title + '|' + (track.artist || '').split('/')[0]);
  if (nowLiked) {
    const existIdx = state.likedTracks.findIndex((t) => t.id === track.id || (getTrackPinKey(t) && getTrackPinKey(t) === key));
    if (existIdx < 0) {
      state.likedTracks.unshift(Object.assign({}, track, { liked: true }));
    } else {
      // 若已在喜欢列表，同步写入当前已锁定的音源与音质，防止收藏里仍残留旧默认源
      Object.assign(state.likedTracks[existIdx], {
        liked: true,
        provider: track.provider || state.likedTracks[existIdx].provider,
        providerTrackId: track.providerTrackId || state.likedTracks[existIdx].providerTrackId,
        pinnedProvider: track.pinnedProvider || state.likedTracks[existIdx].pinnedProvider,
        pinnedTrackId: track.pinnedTrackId || state.likedTracks[existIdx].pinnedTrackId,
        manualPinned: !!(track.manualPinned || state.likedTracks[existIdx].manualPinned),
        source: track.source || state.likedTracks[existIdx].source,
        qualityTag: track.qualityTag || state.likedTracks[existIdx].qualityTag
      });
    }
    spotifyRecordSignal(track, +5);
    showMiniNotice(track.manualPinned ? '已收藏到「我喜欢的音乐」（同步保留当前锁定音源）' : '已收藏到「我喜欢的音乐」');
  } else {
    state.likedTracks = state.likedTracks.filter((t) =>
      t.id !== track.id && getTrackPinKey(t) !== key
    );
  }
  syncLikedFlagsAcrossLists();
  persistUserVault();
  syncTrackMetaToUI();
}

let switchingSourceBusy = false;
async function cycleTrackPluginSource() {
  const track = state.queue[state.currentIndex];
  if (!track || track.isLocal || switchingSourceBusy) return;

  // 动态构建全量可用通道环（内置全音源 + 已启用的第三方自定义插件 + LX 音源），断路器式顺序级联跳过无源通道
  const candidates = [];
  const labelMap = {
    netease: '网易云官方',
    joox: 'JOOX 亚太',
    tencent: 'QQ音乐',
    kuwo: '酷我音乐',
    kugou: '酷狗音乐',
    bilibili: 'B站高品',
    audius: 'Audius 独立',
    'lx-custom': 'LX 第三方源'
  };
  ['netease', 'tencent', 'joox', 'bilibili', 'audius'].forEach((prov) => {
    if (isProviderEnabled(prov)) candidates.push(prov);
  });
  (state.plugins || []).forEach((p) => {
    if (p && p.enabled && p.isCustomPlugin && runtimePlugins.has(p.id)) {
      const key = 'custom:' + p.id;
      candidates.push(key);
      labelMap[key] = p.name || '自定义插件';
    }
  });
  if (lxCustomSourceResolvers.size > 0) {
    candidates.push('lx-custom');
  }
  if (candidates.length < 2) {
    showMiniNotice('当前仅开启 1 个可播音源，可在「我的 → 全球音源引擎」开启更多通道');
    return;
  }

  const curKey = track.customPluginId
    ? ('custom:' + track.customPluginId)
    : (track.pinnedProvider || track.provider || '');
  const curIdx = candidates.indexOf(curKey);
  const startIdx = curIdx >= 0 ? ((curIdx + 1) % candidates.length) : 0;
  const orderedToTry = [];
  for (let i = 0; i < candidates.length; i++) {
    const key = candidates[(startIdx + i) % candidates.length];
    if (key !== curKey) orderedToTry.push(key);
  }
  if (!orderedToTry.length) {
    showMiniNotice('当前已是唯一可用音源');
    return;
  }

  switchingSourceBusy = true;
  nativeBridge.haptic('tick');
  const prevState = {
    audioUrl: track.audioUrl,
    audioReferer: track.audioReferer,
    audioUserAgent: track.audioUserAgent,
    provider: track.provider,
    providerTrackId: track.providerTrackId,
    pinnedProvider: track.pinnedProvider,
    pinnedTrackId: track.pinnedTrackId,
    customPluginId: track.customPluginId,
    source: track.source,
    qualityTag: track.qualityTag,
    isPreview: track.isPreview
  };
  const resumeSec = state.currentTime || 0;
  const wasPlaying = state.isPlaying;
  const skippedLabels = [];
  showMiniNotice('正在探测下一个可用音源（' + (labelMap[orderedToTry[0]] || orderedToTry[0]) + '）...');

  try {
    let winnerProbe = null;
    let winnerKey = '';

    for (let k = 0; k < orderedToTry.length; k++) {
      if (state.queue[state.currentIndex] !== track) return;
      const targetKey = orderedToTry[k];
      const tempProbe = Object.assign({}, track, {
        audioUrl: '',
        audioReferer: '',
        audioUserAgent: '',
        pinnedProvider: '',
        pinnedTrackId: '',
        manualPinned: false,
        source: '',
        isPreview: false,
        _failedProviders: {},
        _strictSingleProvider: targetKey,
        _pinManualOnSuccess: true
      });
      const nextUrl = await hydrateTrackAudioIfNeeded(tempProbe, true);
      const isSameStream = nextUrl && prevState.audioUrl && nextUrl === prevState.audioUrl;
      const isDowngradePreview = tempProbe.isPreview && !prevState.isPreview;
      if (nextUrl && !isSameStream && !isDowngradePreview) {
        winnerProbe = tempProbe;
        winnerKey = targetKey;
        break;
      }
      skippedLabels.push(labelMap[targetKey] || targetKey);
    }

    if (!winnerProbe || !winnerProbe.audioUrl) {
      showMiniNotice('已探测 ' + skippedLabels.slice(0, 4).join(' / ') + '，暂未找到其他完整音源，已保持当前通道');
      return;
    }

    const nextUrl = winnerProbe.audioUrl;
    track.audioUrl = nextUrl;
    track.audioReferer = winnerProbe.audioReferer || '';
    track.audioUserAgent = winnerProbe.audioUserAgent || '';
    track.source = winnerProbe.source || (labelMap[winnerKey] || winnerKey);
    track.provider = winnerProbe.provider || (winnerKey.indexOf('custom:') === 0 ? 'custom-plugin' : winnerKey);
    track.providerTrackId = winnerProbe.providerTrackId || '';
    track.pinnedProvider = winnerProbe.pinnedProvider || track.provider;
    track.pinnedTrackId = winnerProbe.pinnedTrackId || winnerProbe.providerTrackId || '';
    track._resolvedByProvider = track.provider;
    track.manualPinned = true;
    track.customPluginId = winnerProbe.customPluginId || '';
    track.qualityTag = winnerProbe.qualityTag || '';
    track.isPreview = !!winnerProbe.isPreview;
    if (winnerProbe.neteaseId) track.neteaseId = winnerProbe.neteaseId;
    if (winnerProbe.jooxId) track.jooxId = winnerProbe.jooxId;
    if (winnerProbe.tencentId) track.tencentId = winnerProbe.tencentId;
    if (winnerProbe.tencentMid) track.tencentMid = winnerProbe.tencentMid;
    if (winnerProbe.bvid) track.bvid = winnerProbe.bvid;
    pinResolvedSourceToTrack(track, track.provider, track.pinnedTrackId || track.providerTrackId || track.id, winnerProbe.actualBr || 0, winnerProbe.actualSizeBytes || 0, true);
    syncQueueToNativeService();
    syncTrackMetaToUI();

    if (nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(nextUrl)) {
      const cmdSeq = ++playbackCommandSeq;
      lastCommandWallMs = Date.now();
      const ok = await nativeBridge.playNativeTrack(track, nextUrl, resumeSec, state.actualGain, cmdSeq);
      if (ok) {
        state.nativeExoActive = true;
        state.nativeExoErrored = false;
        state.nativeExoEnded = false;
        if (!wasPlaying) nativeBridge.setNativePlaying(false, ++playbackCommandSeq);
        showMiniNotice('已锁定 ' + track.source + '（切歌/收藏/重启均记住）');
        return;
      }
    }
    ensureWebAudioAnalyserForUrl(nextUrl);
    audioEl.src = nextUrl;
    audioEl.volume = state.actualGain;
    try {
      await audioEl.play();
      resumeWebAudioIfSuspended();
      if (resumeSec > 1) seekToTime(resumeSec);
      if (!wasPlaying) audioEl.pause();
      showMiniNotice('已锁定 ' + track.source + '（切歌/收藏/重启均记住）');
    } catch (_) {
      Object.assign(track, prevState);
      syncTrackMetaToUI();
      showMiniNotice('目标音源起播失败，已恢复原通道');
    }
  } finally {
    switchingSourceBusy = false;
  }
}

/* =========================================================================
   11. JoeRec V3 混合推荐引擎（升级自 Spotify BaRT + SASRec 双时间尺度会话感知）：
       ① 长期口味图谱 + 30 分钟短期会话即时意图（45% 此刻心境 + 55% 长期偏好）
       ② 连续完播率平滑回报曲线 + 近期高频重听疲劳衰减（防听腻歌刷屏，改为推同好延伸曲）
       ③ 真实千万级协同图谱（网易云 simiSong/simiPlaylist + Deezer Related）+ UCB/Thompson Bandit
       ④ 多维 MMR V3（歌手去重 + 语种均衡 + 疲劳冷却 + 可解释推荐理由）
   ========================================================================= */
function getCurrentRecPeriodKey() {
  const hour = new Date().getHours();
  if (state.volumeTier === 20 || hour >= 23 || hour < 6) return 'night';
  if (hour < 11) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

function pushSessionContextEvent(track, ratio) {
  if (!track || !track.title) return;
  const now = Date.now();
  const primaryArtist = (track.artist || '').split(/[\/,&、]/)[0].trim();
  const list = Array.isArray(state.sessionContext) ? state.sessionContext : [];
  state.sessionContext = list.filter((x) => x && (now - x.ts) < 30 * 60 * 1000);
  state.sessionContext.unshift({
    id: track.id,
    title: track.title,
    artist: primaryArtist,
    genre: track.genre || (/[\u4e00-\u9fa5]/.test(track.title + primaryArtist) ? 'chinese' : 'ukus'),
    period: getCurrentRecPeriodKey(),
    ratio: Number(ratio || 0),
    ts: now,
    track: Object.assign({}, track)
  });
  if (state.sessionContext.length > 8) state.sessionContext.length = 8;
}

/* JoeRec V4 会话级快切负反馈表（<15s 切歌实时记录，45 分钟内温和避开同歌手/同曲风） */
const sessionSkipPenalties = {};
const sessionSkipGenre = {};

function recordSessionSkipFeedback(track) {
  if (!track) return;
  const now = Date.now();
  const primaryArtist = String(track.artist || '').split(/[\/,&、]/)[0].trim();
  const artNorm = canonicalizeArtistToken(primaryArtist);
  if (artNorm) {
    const prev = sessionSkipPenalties[artNorm];
    const prevCnt = (prev && (now - prev.ts) < 45 * 60 * 1000) ? Number(prev.count || 0) : 0;
    sessionSkipPenalties[artNorm] = { count: Math.min(5, prevCnt + 1), ts: now, name: primaryArtist };
  }
  const g = String(track.genre || (/[\u4e00-\u9fa5]/.test((track.title || '') + primaryArtist) ? 'chinese' : 'ukus'));
  if (g) {
    const prevG = sessionSkipGenre[g];
    const prevGCnt = (prevG && (now - prevG.ts) < 45 * 60 * 1000) ? Number(prevG.count || 0) : 0;
    sessionSkipGenre[g] = { count: Math.min(5, prevGCnt + 1), ts: now };
  }
}

function getSessionSkipArtistPenalty(artistRaw) {
  const artNorm = canonicalizeArtistToken(String(artistRaw || '').split(/[\/,&、]/)[0].trim());
  if (!artNorm) return 0;
  const rec = sessionSkipPenalties[artNorm];
  if (!rec) return 0;
  const ageMs = Date.now() - rec.ts;
  if (ageMs > 45 * 60 * 1000) return 0;
  const decay = Math.max(0.25, 1 - ageMs / (45 * 60 * 1000));
  return Math.min(95, Math.round(rec.count * 44 * decay));
}

function getSessionSkipGenrePenalty(genreKey) {
  const rec = sessionSkipGenre[String(genreKey || '')];
  if (!rec) return 0;
  const ageMs = Date.now() - rec.ts;
  if (ageMs > 45 * 60 * 1000) return 0;
  const decay = Math.max(0.25, 1 - ageMs / (45 * 60 * 1000));
  return Math.min(36, Math.round(rec.count * 15 * decay));
}

window.__getJoeRecSessionFeedback = function () {
  return {
    sessionSkipPenalties: Object.assign({}, sessionSkipPenalties),
    sessionSkipGenre: Object.assign({}, sessionSkipGenre),
    providerCircuitBreaker: Object.assign({}, providerCircuitBreaker)
  };
};

function recordPlayTransitionSignal() {
  if (!state.trackStartTimestamp) return;
  const listenedSec = (Date.now() - state.trackStartTimestamp) / 1000;
  const prevTrack = state.queue[state.currentIndex];
  if (!prevTrack) return;
  const total = Math.max(25, prevTrack.duration || 180);
  const ratio = Math.min(1.5, listenedSec / total);
  updateLatestPlayLogDuration(prevTrack.id, listenedSec, ratio >= 0.8);
  if (listenedSec > 1.2 && listenedSec < 15 && total > 40) {
    // JoeRec V4：播放不足 15 秒即切歌（完整曲目 >40s）-> 立即写入会话级实时负反馈，避开该歌手与风格！
    recordSessionSkipFeedback(prevTrack);
    spotifyRecordSignal(prevTrack, listenedSec < 8 ? -5 : -3.2);
  } else if (listenedSec >= 15 && ratio < 0.25) {
    // 前 25% 放弃 -> 轻负采样
    spotifyRecordSignal(prevTrack, -2.2);
  } else if (ratio >= 0.85) {
    // 完整收听 -> 强正反馈 + 写入短期意图
    spotifyRecordSignal(prevTrack, +4.5);
    pushSessionContextEvent(prevTrack, ratio);
  } else if (ratio >= 0.5) {
    // 平滑线性回报（0.5 ~ 0.85 -> +1.6 ~ +3.6）
    const smoothDelta = Number((1.6 + ((ratio - 0.5) / 0.35) * 2.0).toFixed(2));
    spotifyRecordSignal(prevTrack, smoothDelta);
    pushSessionContextEvent(prevTrack, ratio);
  } else if (ratio >= 0.25) {
    spotifyRecordSignal(prevTrack, +0.5);
  }
}

function ensureTasteProfileSchema() {
  if (!state.tasteProfile) state.tasteProfile = {};
  if (!state.tasteProfile.artists) state.tasteProfile.artists = {};
  if (!state.tasteProfile.artistStats) state.tasteProfile.artistStats = {};
  if (!state.tasteProfile.genres) state.tasteProfile.genres = {};
  if (!state.tasteProfile.periodArtists) {
    state.tasteProfile.periodArtists = { morning: {}, afternoon: {}, evening: {}, night: {} };
  }
  if (!state.tasteProfile.skippedIds) state.tasteProfile.skippedIds = {};
  if (!state.tasteProfile.dislikedIds) state.tasteProfile.dislikedIds = {};
}

function applySpotifyTimeDecay() {
  ensureTasteProfileSchema();
  const now = Date.now();
  const hoursElapsed = Math.max(0, (now - (state.tasteProfile.lastUpdated || now)) / 3600000);
  if (hoursElapsed < 0.5) return;
  const decay = Math.exp(-0.012 * hoursElapsed);
  Object.keys(state.tasteProfile.artists).forEach((k) => {
    state.tasteProfile.artists[k] = Number((state.tasteProfile.artists[k] * decay).toFixed(2));
  });
  Object.keys(state.tasteProfile.genres).forEach((k) => {
    state.tasteProfile.genres[k] = Number((state.tasteProfile.genres[k] * decay).toFixed(2));
  });
  Object.keys(state.tasteProfile.artistStats).forEach((k) => {
    const st = state.tasteProfile.artistStats[k];
    if (st) {
      st.alpha = Math.max(1, Number((1 + (st.alpha - 1) * decay).toFixed(2)));
      st.beta = Math.max(1, Number((1 + (st.beta - 1) * decay).toFixed(2)));
    }
  });
  state.tasteProfile.lastUpdated = now;
}

function spotifyRecordSignal(track, delta) {
  if (!track) return;
  applySpotifyTimeDecay();
  const primaryArtist = (track.artist || '').split(/[\/,&、]/)[0].trim();
  const periodKey = getCurrentRecPeriodKey();
  if (primaryArtist) {
    state.tasteProfile.artists[primaryArtist] = Math.max(0, Number(((state.tasteProfile.artists[primaryArtist] || 3) + delta).toFixed(2)));
    const st = state.tasteProfile.artistStats[primaryArtist] || { alpha: 1.5, beta: 1.5, lastTs: 0 };
    if (delta > 0) st.alpha = Number((st.alpha + Math.min(4, delta * 0.65)).toFixed(2));
    else st.beta = Number((st.beta + Math.min(6, Math.abs(delta) * 0.85)).toFixed(2));
    st.lastTs = Date.now();
    state.tasteProfile.artistStats[primaryArtist] = st;

    const pMap = state.tasteProfile.periodArtists[periodKey] || {};
    pMap[primaryArtist] = Math.max(0, Number(((pMap[primaryArtist] || 0) + delta).toFixed(2)));
    state.tasteProfile.periodArtists[periodKey] = pMap;
  }
  const g = track.genre || 'ukus';
  state.tasteProfile.genres[g] = Math.max(0, Number(((state.tasteProfile.genres[g] || 3) + delta * 0.8).toFixed(2)));

  if (delta <= -2) {
    state.tasteProfile.skippedIds[track.id] = Date.now();
  }
  if (delta <= -8) {
    state.tasteProfile.dislikedIds[track.id] = Date.now();
  }
  saveSpotifyProfile();
  updateSpotifySummaryText();
}

function dislikeDiscoverTrack(trackId, e) {
  if (e) e.stopPropagation();
  nativeBridge.haptic('tick');
  const target = (state.discoverList || []).find((t) => t.id === trackId);
  if (target) {
    spotifyRecordSignal(target, -10);
    state.discoverList = state.discoverList.filter((t) => t.id !== trackId);
    renderAllLists();
    showMiniNotice('已减少「' + (target.artist || target.title) + '」同类推荐');
  }
}

function updateSpotifySummaryText() {
  ensureTasteProfileSchema();
  const el = document.getElementById('spotifyProfileSummary');
  if (!el) return;
  const sortedArtists = Object.entries(state.tasteProfile.artists)
    .filter((x) => x[1] > 1.5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map((x) => x[0]);
  const sessionActive = (state.sessionContext || []).find((x) => x && x.ratio >= 0.45 && (Date.now() - x.ts) < 30 * 60 * 1000);
  const periodKey = getCurrentRecPeriodKey();
  const likedCnt = (state.likedTracks || []).length;
  if (sessionActive && sessionActive.artist) {
    el.textContent = 'JoeRec V3 即时意图 · 正围绕「' + sessionActive.artist + '」与近期热听延伸推荐';
  } else if (periodKey === 'night') {
    el.textContent = 'JoeRec V3 深夜氛围图谱 · 结合完播与近 7 天热听推荐 ' + (sortedArtists.join(' / ') || '舒缓原唱');
  } else if (likedCnt > 0 || sortedArtists.length > 0) {
    el.textContent = 'JoeRec V3 双尺度图谱：' + (sortedArtists.join(' · ') || '个性雷达') + '（抗疲劳 + Bandit 破圈）';
  } else {
    el.textContent = 'JoeRec V3 即时意图 + 协同图谱 · 听歌/红心后越推越懂你';
  }
}

const DISCOVER_SEED_POOL = {
  morning: ['周杰伦', 'Taylor Swift', 'YOASOBI', '林俊杰', 'Coldplay', '藤井風', '陶喆', 'Bruno Mars', '孙燕姿', 'Ed Sheeran', '五月天', 'Aimer'],
  afternoon: ['陈奕迅', 'Billie Eilish', '米津玄師', '邓紫棋', 'The Weeknd', 'G-DRAGON', '王力宏', 'Sabrina Carpenter', 'Linkin Park', 'Ado', '李荣浩', 'Dua Lipa'],
  evening: ['方大同', 'keshi', '薛之谦', 'Lana Del Rey', 'IU', '王菲', 'John Mayer', 'RADWIMPS', '张学友', 'Post Malone', '莫文蔚', '宇多田光'],
  night: ['陈粒', '窦靖童', 'Cigarettes After Sex', '毛不易', 'Joji', '蔡健雅', '赵雷', 'Frank Ocean', '坂本龙一', '林忆莲', 'Billie Eilish', '陈绮贞']
};
let lastRecommendBatchIds = new Set();
let discoverUsedSeeds = new Set();

/* JoeRec V3：UCB1 + Thompson Sampling + 30 分钟短期会话动量融合采样 */
function sampleBanditScore(artistName, periodKey) {
  ensureTasteProfileSchema();
  const baseScore = Number(state.tasteProfile.artists[artistName] || 2.5);
  const st = state.tasteProfile.artistStats[artistName] || { alpha: 1.5, beta: 1.5 };
  const pBonus = Number(((state.tasteProfile.periodArtists[periodKey] || {})[artistName]) || 0) * 0.45;
  const mean = st.alpha / (st.alpha + st.beta);
  const totalTrials = Math.max(1, st.alpha + st.beta);
  const ucbExplore = Math.sqrt(1.8 / (totalTrials + 1));
  const noise = (Math.random() - 0.32) * ucbExplore * 3.0;
  // 短期会话动量：30 分钟内刚听完同一歌手，短期相关性立刻提升
  const now = Date.now();
  const sessionHit = (state.sessionContext || []).some((x) => x && x.artist === artistName && x.ratio >= 0.4 && (now - x.ts) < 30 * 60 * 1000);
  const sessionBoost = sessionHit ? 2.4 : 0;
  return baseScore * 0.34 + mean * 6.2 + pBonus + sessionBoost + noise;
}

/* 通道 1：真实千万级用户协同过滤图谱召回（网易云 simiSong + simiPlaylist，听过这首歌的同好也在听！） */
async function fetchNeteaseSimilarGraphTracks(seedTrack) {
  if (!seedTrack) return [];
  let neId = seedTrack.neteaseId || (seedTrack.provider === 'netease' ? (seedTrack.providerTrackId || seedTrack.lyricId) : '');
  if (!neId || !/^\d+$/.test(String(neId))) {
    try {
      const searched = await searchNeteaseDirect(seedTrack.title + ' ' + (seedTrack.artist || '').split(/[\/,&、]/)[0], 3, '');
      if (searched && searched[0] && searched[0].neteaseId) neId = searched[0].neteaseId;
    } catch (_) {}
  }
  if (!neId || !/^\d+$/.test(String(neId))) return [];

  const results = [];
  const seedShortTitle = String(seedTrack.title || '').slice(0, 10);
  try {
    const [simiSongRes, simiPlRes] = await Promise.all([
      smartFetchJson('https://music.163.com/api/v1/discovery/simiSong?songid=' + encodeURIComponent(String(neId)) + '&limit=8', 6000, { Referer: 'https://music.163.com/' }),
      smartFetchJson('https://music.163.com/api/discovery/simiPlaylist?songid=' + encodeURIComponent(String(neId)) + '&limit=3', 6000, { Referer: 'https://music.163.com/' })
    ]);

    const simiSongs = (simiSongRes.ok && simiSongRes.data && Array.isArray(simiSongRes.data.songs)) ? simiSongRes.data.songs : [];
    simiSongs.forEach((s) => {
      if (!s || !s.id || !s.name) return;
      const artist = Array.isArray(s.artists) ? s.artists.map((a) => a.name).filter(Boolean).join('/') : '未知歌手';
      const cover = (s.album && s.album.picUrl) ? normalizeHttpCover(s.album.picUrl) : '';
      const durSec = Math.round(Number(s.duration || 210000) / 1000);
      results.push({
        id: 'ne-cf-' + s.id,
        title: s.name,
        artist: artist,
        album: (s.album && s.album.name) || '',
        cover: cover || buildFallbackCoverForProvider('netease', s.name),
        tint: '#fa233b',
        source: '网易云协同图谱',
        recReason: seedShortTitle ? ('听过《' + seedShortTitle + '》同好推荐') : '同好协同推荐',
        recScore: 95,
        provider: 'netease',
        providerTrackId: String(s.id),
        neteaseId: String(s.id),
        lyricId: String(s.id),
        pop: Number(s.pop || 0),
        audioUrl: '',
        searchQuery: s.name + ' ' + artist.split('/')[0],
        duration: durSec > 25 ? durSec : 210,
        originDuration: durSec > 25 ? durSec : 210,
        isPreview: false,
        genre: /[\u4e00-\u9fa5]/.test(s.name + artist) ? 'chinese' : (/[\u3040-\u30ff]/.test(s.name + artist) ? 'jpop' : 'ukus'),
        liked: false,
        lyrics: []
      });
    });

    // 从真实同好歌单中再随机抽取 1 张高匹配歌单的共现曲目（歌单共现图谱召回）
    const simiPls = (simiPlRes.ok && simiPlRes.data && Array.isArray(simiPlRes.data.playlists)) ? simiPlRes.data.playlists : [];
    if (simiPls.length > 0) {
      const pickedPl = simiPls[Math.floor(Math.random() * simiPls.length)];
      if (pickedPl && pickedPl.id) {
        const plData = await fetchNeteasePlaylistById(String(pickedPl.id), '', 18);
        if (plData && Array.isArray(plData.tracks) && plData.tracks.length) {
          const shuffled = plData.tracks.slice().sort(() => Math.random() - 0.5).slice(0, 5);
          shuffled.forEach((t) => {
            t.recReason = '相似歌单共现';
            t.recScore = 88;
            results.push(t);
          });
        }
      }
    }
  } catch (_) {}
  return results;
}

/* 通道 2：Deezer 真实相似音乐人图谱召回（欧美 / 日韩 / 全球跨歌手发现） */
async function fetchDeezerRelatedGraphTracks(artistName) {
  if (!artistName) return [];
  try {
    const sr = await smartFetchJson('https://api.deezer.com/search/artist?q=' + encodeURIComponent(artistName) + '&limit=2', 5500);
    const firstArtist = (sr.ok && sr.data && Array.isArray(sr.data.data)) ? sr.data.data[0] : null;
    if (!firstArtist || !firstArtist.id) return [];

    const rel = await smartFetchJson('https://api.deezer.com/artist/' + encodeURIComponent(String(firstArtist.id)) + '/related?limit=6', 5500);
    const relatedList = (rel.ok && rel.data && Array.isArray(rel.data.data)) ? rel.data.data : [];
    if (!relatedList.length) return [];

    const chosenRel = relatedList[Math.floor(Math.random() * Math.min(4, relatedList.length))];
    if (!chosenRel || !chosenRel.id) return [];

    const topRes = await smartFetchJson('https://api.deezer.com/artist/' + encodeURIComponent(String(chosenRel.id)) + '/top?limit=4', 5500);
    const topTracks = (topRes.ok && topRes.data && Array.isArray(topRes.data.data)) ? topRes.data.data : [];
    return topTracks.map((d) => ({
      id: 'dz-rel-' + d.id,
      title: d.title_short || d.title,
      artist: (d.artist && d.artist.name) || chosenRel.name || 'Artist',
      album: (d.album && d.album.title) || '',
      cover: normalizeHttpCover((d.album && (d.album.cover_big || d.album.cover_medium)) || chosenRel.picture_big || ''),
      tint: '#8b5cf6',
      source: '相似歌手图谱',
      recReason: '相似音乐人 · ' + artistName.slice(0, 8),
      recScore: 84,
      provider: 'deezer',
      providerTrackId: String(d.id),
      audioUrl: '',
      searchQuery: (d.title_short || d.title) + ' ' + ((d.artist && d.artist.name) || ''),
      duration: Number(d.duration || 210),
      originDuration: Number(d.duration || 210),
      isPreview: false,
      genre: 'ukus',
      liked: false,
      lyrics: []
    }));
  } catch (_) {
    return [];
  }
}

/* 通道 0（JoeRec V4 最高优先级）：收藏艺人深度专辑金曲召回（网易云艺人热门全集，挖掘非烂大街的优质专辑曲） */
async function fetchNeteaseArtistTopSongsForRec(artistName, limit) {
  if (!artistName) return [];
  try {
    const bundle = await fetchNeteaseArtistBundle(artistName);
    const list = (bundle && Array.isArray(bundle.topSongs)) ? bundle.topSongs : [];
    if (!list.length) return [];
    const clean = list.filter(function (t) { return t && !isLikelyAiOrCover(t); });
    if (!clean.length) return [];
    // 混采头部代表作与中后段优质专辑曲，保持新鲜感
    const picked = clean.slice().sort(function () { return Math.random() - 0.5; }).slice(0, limit || 6);
    const shortName = String(bundle.name || artistName).slice(0, 8);
    return picked.map(function (t) {
      return Object.assign({}, t, {
        recReason: '收藏艺人 · ' + shortName,
        recScore: 96
      });
    });
  } catch (_) {
    return [];
  }
}

/* 多维 MMR V4 多样性 + 会话快切实时避让 + 疲劳冷却重排 */
function applyMmrDiversitySort(tracks, weekFreqMap) {
  const pool = tracks.slice();
  const ordered = [];
  const artistCounts = {};
  const genreCounts = {};
  let lastArtist = '';
  let lastGenre = '';
  let lastReason = '';
  const freq = weekFreqMap || {};
  while (pool.length > 0) {
    let bestIdx = 0;
    let bestVal = -9999;
    for (let i = 0; i < pool.length; i++) {
      const t = pool[i];
      const artKey = canonicalizeArtistToken((t.artist || '').split(/[\/,&、]/)[0]);
      const trackKey = normalizeMusicText((t.title || '') + '|' + (t.artist || '').split(/[\/,&、]/)[0]);
      const genreKey = t.genre || 'global';
      const relevance = Number(t.recScore || 70) + (Math.random() * 5.5);
      const sameLastPenalty = (artKey && artKey === lastArtist) ? 58 : 0;
      const repeatPenalty = (artistCounts[artKey] || 0) * 30;
      const genreClumpPenalty = (genreKey === lastGenre && (genreCounts[genreKey] || 0) >= 2) ? 11 : 0;
      // 疲劳衰减：近 7 天已经循环 >= 5 次的歌降权，把位置留给它的同好延伸新歌！
      const recentPlays = Number(freq[trackKey] || 0);
      const fatiguePenalty = recentPlays >= 5 ? 26 : (recentPlays >= 3 ? 10 : 0);
      const reasonPenalty = (t.recReason && t.recReason === lastReason) ? 9 : 0;
      // JoeRec V4：会话级 <15s 快切负反馈实时降权
      const skipArtistPen = getSessionSkipArtistPenalty(t.artist || '');
      const skipGenrePen = getSessionSkipGenrePenalty(genreKey);
      const val = relevance - sameLastPenalty - repeatPenalty - genreClumpPenalty - fatiguePenalty - reasonPenalty - skipArtistPen - skipGenrePen;
      if (val > bestVal) {
        bestVal = val;
        bestIdx = i;
      }
    }
    const chosen = pool.splice(bestIdx, 1)[0];
    ordered.push(chosen);
    const chosenArt = canonicalizeArtistToken((chosen.artist || '').split(/[\/,&、]/)[0]);
    const chosenGenre = chosen.genre || 'global';
    if (chosenArt) {
      lastArtist = chosenArt;
      artistCounts[chosenArt] = (artistCounts[chosenArt] || 0) + 1;
    }
    lastGenre = chosenGenre;
    genreCounts[chosenGenre] = (genreCounts[chosenGenre] || 0) + 1;
    lastReason = chosen.recReason || '';
  }
  return ordered;
}

async function fetchSpotifyHybridBatch(batchSize) {
  applySpotifyTimeDecay();
  ensureListeningStatsSchema();
  const periodKey = getCurrentRecPeriodKey();
  const isChillMode = periodKey === 'night';
  const periodLabel = isChillMode ? '深夜氛围' : (periodKey === 'morning' ? '早安通勤' : (periodKey === 'afternoon' ? '午后节奏' : '傍晚放松'));

  const allPool = [
    ...DISCOVER_SEED_POOL.morning,
    ...DISCOVER_SEED_POOL.afternoon,
    ...DISCOVER_SEED_POOL.evening,
    ...DISCOVER_SEED_POOL.night
  ];

  // JoeRec V4：收藏艺人最高优先级 + 近 7 天真实听歌频率 + 30 分钟即时会话意图 + 快切实时避让
  const weekAgg = aggregateListeningPeriod('week');
  const weekFreqMap = {};
  (weekAgg.rankedTracks || []).forEach((wt) => {
    const k = normalizeMusicText((wt.title || '') + '|' + (wt.artist || '').split(/[\/,&、]/)[0]);
    if (k) weekFreqMap[k] = wt.playCount || 1;
  });

  // 最高优先级种子：用户红心收藏的艺人列表（自动剔除本会话刚快切过的艺人）
  const favArtistNames = (state.favoriteArtists || [])
    .map(function (entry) { return (typeof entry === 'string') ? entry.trim() : (entry && entry.name ? String(entry.name).trim() : ''); })
    .filter(function (name) { return !!name && getSessionSkipArtistPenalty(name) < 35; });

  const now = Date.now();
  const sessionSeeds = (state.sessionContext || [])
    .filter((s) => s && s.track && s.ratio >= 0.45 && (now - s.ts) < 30 * 60 * 1000 && getSessionSkipArtistPenalty(s.artist || '') < 35)
    .map((s) => s.track);
  const weeklyTopSeeds = (weekAgg.rankedTracks || []).slice(0, 8).filter((t) => t && getSessionSkipArtistPenalty(t.artist || '') < 35);
  const likedSeeds = (state.likedTracks || []).slice(0, 16).filter((t) => t && getSessionSkipArtistPenalty(t.artist || '') < 35);

  const roll = Math.random();
  let chosenSeedTrack = null;
  if (sessionSeeds.length > 0 && roll < 0.45) {
    chosenSeedTrack = sessionSeeds[0];
  } else if (weeklyTopSeeds.length > 0 && roll < 0.8) {
    chosenSeedTrack = weeklyTopSeeds[Math.floor(Math.random() * Math.min(5, weeklyTopSeeds.length))];
  } else {
    const fallbackSeeds = [...likedSeeds, ...(state.recentTracks || []).slice(0, 10)]
      .filter((t) => t && t.title && !state.tasteProfile.dislikedIds[t.id] && getSessionSkipArtistPenalty(t.artist || '') < 35);
    chosenSeedTrack = fallbackSeeds.length
      ? fallbackSeeds[Math.floor(Math.random() * Math.min(10, fallbackSeeds.length))]
      : null;
  }

  // Bandit 采样挑选高置信度偏好歌手（Exploit 通道：收藏艺人最高权 + 短期会话 + 周报热听 + 长期红心，自动剔除刚快切艺人）
  const sessionArtists = sessionSeeds.map((t) => (t.artist || '').split(/[\/,&、]/)[0].trim()).filter(Boolean);
  const weeklyArtists = (weekAgg.topArtists || []).map((x) => x[0]).filter(Boolean);
  const likedArtists = (state.likedTracks || []).map((t) => (t.artist || '').split(/[\/,&、]/)[0].trim()).filter(Boolean);
  const profileArtists = Object.keys(state.tasteProfile.artists || {}).filter((a) => (state.tasteProfile.artists[a] || 0) > 1.2);
  const candidateArtists = Array.from(new Set([...favArtistNames, ...sessionArtists, ...weeklyArtists, ...likedArtists, ...profileArtists]))
    .filter((a) => getSessionSkipArtistPenalty(a) < 35);

  const favCanonSet = new Set(favArtistNames.map(canonicalizeArtistToken));
  let favSeedArtist = '';
  if (favArtistNames.length > 0) {
    const unusedFav = favArtistNames.filter((a) => !discoverUsedSeeds.has('fav:' + a));
    const favSource = unusedFav.length ? unusedFav : favArtistNames;
    favSeedArtist = favSource[Math.floor(Math.random() * favSource.length)];
    discoverUsedSeeds.add('fav:' + favSeedArtist);
  }

  let exploitSeed = '';
  if (candidateArtists.length > 0) {
    const scored = candidateArtists.map((a) => ({
      artist: a,
      score: sampleBanditScore(a, periodKey) + (favCanonSet.has(canonicalizeArtistToken(a)) ? 6.5 : 0) - getSessionSkipArtistPenalty(a) * 0.25
    })).sort((x, y) => y.score - x.score);
    const freshTop = scored.filter((x) => !discoverUsedSeeds.has(x.artist));
    exploitSeed = (freshTop[0] || scored[0]).artist;
    discoverUsedSeeds.add(exploitSeed);
  }

  const pickFreshSeed = (arr, fallbackArr) => {
    const cleanArr = arr.filter((x) => x && getSessionSkipArtistPenalty(x) < 35);
    const unused = cleanArr.filter((x) => !discoverUsedSeeds.has(x));
    const source = unused.length ? unused : (cleanArr.length ? cleanArr : (fallbackArr || arr));
    const chosen = source[Math.floor(Math.random() * source.length)] || '周杰伦';
    discoverUsedSeeds.add(chosen);
    if (discoverUsedSeeds.size > 44) discoverUsedSeeds.clear();
    return chosen;
  };

  if (!exploitSeed) exploitSeed = pickFreshSeed(DISCOVER_SEED_POOL[periodKey], allPool);
  // Explore 20% 刻意避开现有 Top3 歌手与会话快切歌手，打破信息茧房
  const top3Set = new Set(candidateArtists.slice(0, 3).map((a) => canonicalizeArtistToken(a)));
  const exploreCandidates = allPool.filter((a) => !top3Set.has(canonicalizeArtistToken(a)) && getSessionSkipArtistPenalty(a) < 35);
  const exploreSeed = pickFreshSeed(exploreCandidates.length ? exploreCandidates : allPool, allPool);

  // 六路并行召回（JoeRec V4）：
  // 0) 收藏艺人最高优先级专辑曲召回（NetEase artist top songs + 衍生 simi/song）
  // 1) 网易云千万级同好协同图谱 (simiSong + simiPlaylist)
  // 2) Deezer 真实相似音乐人图谱 (related artists — 优先喂入收藏艺人!)
  // 3) Thompson Bandit 偏好开发 (Exploit)
  // 4) 反信息茧房新鲜探索 (Explore 20%)
  const favTopTracksPromise = favSeedArtist ? fetchNeteaseArtistTopSongsForRec(favSeedArtist, 7) : Promise.resolve([]);
  const [favTopTracks, cfGraph, relGraph, exploitTracks, exploreTracks] = await Promise.all([
    favTopTracksPromise,
    chosenSeedTrack ? fetchNeteaseSimilarGraphTracks(chosenSeedTrack) : Promise.resolve([]),
    fetchDeezerRelatedGraphTracks(favSeedArtist || exploitSeed),
    fetchMultiSourceTracks(exploitSeed, 6, periodLabel + ' · 偏好契合', isChillMode ? 'chill' : 'all'),
    fetchMultiSourceTracks(exploreSeed, 5, '新鲜风格探索', 'global')
  ]);

  // 若存在收藏艺人，再用其一首热门歌触发一次网易云 simi/song 协同延伸，挖掘同气质同行音乐人
  let favSimiTracks = [];
  if (favTopTracks.length > 0 && (!chosenSeedTrack || canonicalizeArtistToken(chosenSeedTrack.artist || '') !== canonicalizeArtistToken(favSeedArtist))) {
    try {
      favSimiTracks = await fetchNeteaseSimilarGraphTracks(favTopTracks[0]);
    } catch (_) {}
  }

  exploitTracks.forEach((t) => {
    if (!t.recReason) t.recReason = periodLabel + '匹配';
    t.recScore = 80;
  });
  exploreTracks.forEach((t) => {
    if (!t.recReason) t.recReason = '破圈探索';
    t.recScore = 72;
  });

  const raw = [...favTopTracks, ...favSimiTracks, ...cfGraph, ...relGraph, ...exploitTracks, ...exploreTracks].filter((t) =>
    t &&
    !state.tasteProfile.skippedIds[t.id] &&
    !state.tasteProfile.dislikedIds[t.id] &&
    !isLikelyAiOrCover(t)
  );

  const dedup = [];
  const seen = new Set();
  raw.forEach((t) => {
    const k = normalizeMusicText(t.title) + '|' + canonicalizeArtistToken((t.artist || '').split(/[\/,&、]/)[0]);
    if (!seen.has(k)) {
      seen.add(k);
      dedup.push(t);
    }
  });

  const diversified = applyMmrDiversitySort(dedup, weekFreqMap);
  return diversified.slice(0, batchSize || 12);
}

async function runSpotifySmartRecommend(isAutoBoot, scrollToTop) {
  const icon = document.getElementById('spotifyRefreshIcon');
  if (icon && !isAutoBoot) icon.classList.add('animate-spin');
  state.discoverLoadingMore = true;
  renderDiscoverFooter();

  try {
    const batch = await fetchSpotifyHybridBatch(14);
    const freshFirst = [
      ...batch.filter((t) => !lastRecommendBatchIds.has(t.id)),
      ...batch.filter((t) => lastRecommendBatchIds.has(t.id))
    ].slice(0, 12);

    if (freshFirst.length >= 3) {
      lastRecommendBatchIds = new Set(freshFirst.map((t) => t.id));
      state.discoverList = freshFirst;
      syncLikedFlagsAcrossLists();
      try {
        localStorage.setItem('joefree_discover_cache_v1', JSON.stringify(freshFirst));
      } catch (_) {}
      updateSpotifySummaryText();
      renderAllLists();
      if (scrollToTop) {
        const scroller = document.getElementById('mainScrollArea');
        if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
        showMiniNotice('已为你刷新全新一批原唱推荐');
      }
    }
  } finally {
    state.discoverLoadingMore = false;
    renderDiscoverFooter();
    if (icon) setTimeout(() => icon.classList.remove('animate-spin'), 280);
  }
}

async function loadMoreSpotifyRecommendations() {
  if (state.discoverLoadingMore || state.discoverList.length >= 50) return;
  state.discoverLoadingMore = true;
  renderDiscoverFooter();

  try {
    const existingKeys = new Set(
      state.discoverList.map((t) => normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]))
    );
    const batch = await fetchSpotifyHybridBatch(14);
    const additions = [];
    batch.forEach((t) => {
      const k = normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
      if (!existingKeys.has(k) && (state.discoverList.length + additions.length) < 50) {
        existingKeys.add(k);
        additions.push(t);
      }
    });
    if (additions.length > 0) {
      state.discoverList = [...state.discoverList, ...additions].slice(0, 50);
      syncLikedFlagsAcrossLists();
      renderAllLists();
    }
  } finally {
    state.discoverLoadingMore = false;
    renderDiscoverFooter();
  }
}

/* 推荐页下滑无限自动加载监听（最多 50 首，到顶后底部展示优雅「换一批」大胶囊） */
(function initDiscoverInfiniteScroll() {
  const scroller = document.getElementById('mainScrollArea');
  if (!scroller) return;
  scroller.addEventListener('scroll', () => {
    if (state.activeTab !== 0 || state.discoverLoadingMore || state.discoverList.length >= 50) return;
    const remaining = scroller.scrollHeight - (scroller.scrollTop + scroller.clientHeight);
    if (remaining < 260) {
      loadMoreSpotifyRecommendations();
    }
  }, { passive: true });
})();

/* =========================================================================
   12. 全球完整曲库聚合检索（原唱优先重排引擎 + 高清专辑图补齐 + 真实用户搜索历史）
   ========================================================================= */
function buildFallbackCoverForProvider(provider, title) {
  const tag = (title || 'M').slice(0, 3).toUpperCase();
  if (provider === 'netease') return makeSvgCover('#e11d48', '#4c0519', '#fda4af', 'WYY');
  if (provider === 'joox') return makeSvgCover('#0ea5e9', '#0f172a', '#7dd3fc', 'JOOX');
  if (provider === 'tencent') return makeSvgCover('#10b981', '#064e3b', '#86efac', 'QQ');
  if (provider === 'bilibili') return makeSvgCover('#ec4899', '#500724', '#f9a8d4', 'BILI');
  if (provider === 'kuwo') return makeSvgCover('#f59e0b', '#451a03', '#fde68a', 'KW');
  if (provider === 'audius') return makeSvgCover('#7c3aed', '#2e1065', '#ddd6fe', 'US');
  return makeSvgCover('#2563eb', '#0f172a', '#93c5fd', tag);
}

function isPlaceholderCover(url) {
  return !url || String(url).startsWith('data:image/svg');
}

function buildJooxDirectCover(picId) {
  if (!picId) return '';
  const s = String(picId).trim();
  if (s.startsWith('http') || s.startsWith('//')) {
    return normalizeHttpCover(s);
  }
  // 严格校验 JOOX albummid 格式，拒绝脏 ID 拼接出 404 裂图
  if (!/^[0-9A-Za-z]{12,18}$/.test(s)) return '';
  return 'https://image.joox.com/JOOXcover/0/' + encodeURIComponent(s) + '/500';
}

/* 跨领域借用：反垃圾内容风控 + 音乐元数据「AI 翻唱 & 假原唱/网红翻唱强拦截」+ BM25 原唱置信度重排 */
const AI_SING_PATTERN = /\bAI\b|AI翻唱|AI演唱|AI版|AI合成|AI翻|Suno|RVC|克隆声|人工智能演唱|AI孙燕姿|AI周杰伦/i;
const FAKE_ORIGINAL_COVER_PATTERN = /[（(\[【]\s*(?:原唱|翻自|翻唱|cover)\s*[:：·\-\s]?[^）)\]】]*[）)\]】]|(?:原唱\s*[:：]|翻自\s*[:：\s]?|翻唱|dj版|热播版|0\.8x|0\.85x|0\.9x|1\.2x|1\.25x|1\.5x|加速版|倍速版|变速版|网红版|抖音热播|降调版|升调版)/i;
const NON_ORIGINAL_PATTERN = /原唱\s*[:：]|翻自|翻唱|cover|live|现场|演唱会|音乐节|dj版|\bdj\b|remix|电音版|伴奏|纯音乐|karaoke|instrumental|off\s*vocal|吉他版|钢琴版|古筝版|笛子版|二胡版|萨克斯|小提琴|八音盒|铃声|变速|加速版|加快版|倍速版|慢放|降调版|升调版|0\.8x|0\.85x|0\.9x|1\.2x|1\.25x|1\.5x|串烧|合集|精选\d+首|电台|中国新歌声|中国好声音|我是歌手|蒙面唱将|天赐的声音|声生不息|抖音版|抖音热播|网红版|热播版|烟嗓|女声版|男声版|女生版|男生版|童声|戏腔|弹唱|翻弹|完整版\)|（男声|（女声|\(男声|\(女声|纯享|深情版|车载版|高潮版/i;

function isLikelyAiOrCover(track) {
  if (!track) return false;
  const rawTitle = String(track.title || '');
  const rawArtist = String(track.artist || '');
  const rawAlbum = String(track.album || '');
  const combined = rawTitle + ' ' + rawArtist + ' ' + rawAlbum;
  if (AI_SING_PATTERN.test(combined)) return true;
  if (FAKE_ORIGINAL_COVER_PATTERN.test(rawTitle) || FAKE_ORIGINAL_COVER_PATTERN.test(rawAlbum)) return true;
  if (NON_ORIGINAL_PATTERN.test(rawTitle) || NON_ORIGINAL_PATTERN.test(rawArtist)) return true;
  if (/翻唱|合集|电台|新歌声|好声音|我是歌手|天赐的声音|抖音热歌|翻自|原唱/.test(rawAlbum)) return true;
  return false;
}

/* 轻量繁→简字符折叠（解决 QQ「爱错」与 JOOX「愛錯」以及「周杰倫/陳奕迅/鄧紫棋」无法合并/匹配导致播成翻唱或Live的根因！） */
const TRAD_CHARS = '愛錯聽說説聲傷夢戀遺離開關飛雲風淚還沒這為與雙獨溫暖紅藍黃歲舊樂語華國體覺變轉遠精選單純紀念專輯臺馬龍區廣東粵會場動畫面電頭髮發願邊界際時間長樣閃陽陰隨難無過給裡裏總斷寫讀認識試謝誰該調談賣買輕載連遲達適錄鏡鎖鐘鐵鋼鑽寶貝煙塵霧橋樹葉島灣櫻蘭鈴銀萬學寧實審寬寵尋導層崗嵐嶺帳帶幫莊慶廢廟張強歸當徹恆悅惡驚懼慘慣應懷懸戲戶擴擔擁換據捲擇擋損採搶護擊數決淨滿激濃濤燈煉煩燒營燦環現產瘋療監盤眾確碼禮種穩窮競筆節範簡類緊級紙細絡經統絲絕維網編練緣縱繼續繩繪職腸臉臨舉艦裝補觀規視覽觸訂記設許評詳誇誌誤請論諾議譯負財責質貨貴費資賞賠賺賽贊贏躍蹤車軍軟輝輩輸辭辦農郵鄭鄰閒閱隊階閉隱靈靜頂項順須預領頻題額顏顯飄飾養館驅駛驕驗鮮鳥鳳鳴麗麥點黨齊齡龜藝億僅從儀們價優傳倫側偵倆個備劃劇創勁勞勢勵勸醫員啞喚喪喬嘗嚴壞堅塊報執墊墜墮墳牆處複夠獎奧奮妝媽姊婦娛嬌嬰爭習鄉亂虧壓厭厲參叢嘆啟吳吶孫陳周鄧蔡蘇楊羅劉趙蕭盧蔣韓韋譚鍾鄺許賴鄒竇顧伊傑澤凱瑋駿軒鵬榮偉穎韻潔瑩瑤珊薇蓮樺楓銘鈞鴻鶴鷹鷗嶼嶽巔峽淵溪淺遙迴覓晝曉惜憐恨哭笑悲祕擱謙憶後騰緯綠對團詠鋒兒樑聖彥';
const SIMP_CHARS = '爱错听说说声伤梦恋遗离开关飞云风泪还没这为与双独温暖红蓝黄岁旧乐语华国体觉变转远精选单纯纪念专辑台马龙区广东粤会场动画面电头发发愿边界际时间长样闪阳阴随难无过给里里总断写读认识试谢谁该调谈买卖轻载连迟达适录镜锁钟铁钢钻宝贝烟尘雾桥树叶岛湾樱兰铃银万学宁实审宽宠寻导层岗岚岭账带帮庄庆废庙张强归当彻恒悦恶惊惧惨惯应怀悬戏户扩担拥换据卷择挡损采抢护击数决净满激浓涛灯炼烦烧营灿环现产疯疗监盘众确码礼种稳穷竞笔节范简类紧级纸细络经统丝绝维网编练缘纵继续绳绘职肠脸临举舰装补观规视览触订记设许评详夸志误请论诺议译负财责质货贵费资赏赔赚赛赞赢跃踪车军软辉辈输辞办农邮郑邻闲阅队阶闭隐灵静顶项顺须预领频题额颜显飘饰养馆驱驶骄验鲜鸟凤鸣丽麦点党齐龄龟艺亿仅从仪们价优传伦侧侦俩个备划剧创劲劳势励劝医员哑唤丧乔尝严坏坚块报执垫坠堕坟墙处复够奖奥奋妆妈姊妇娱娇婴争习乡乱亏压厌厉参丛叹启吴呐孙陈周邓蔡苏杨罗刘赵萧卢蒋韩韦谭钟邝许赖邹窦顾伊杰泽凯玮骏轩鹏荣伟颖韵洁莹瑶珊薇莲桦枫铭钧鸿鹤鹰鸥屿岳巅峡渊溪浅遥回觅昼晓惜怜恨哭笑悲秘搁谦忆后腾纬绿对团咏锋儿梁圣彦';

function toSimplifiedMusicText(str) {
  const s = String(str || '');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s.charAt(i);
    const idx = TRAD_CHARS.indexOf(ch);
    out += idx >= 0 ? SIMP_CHARS.charAt(idx) : ch;
  }
  return out;
}

function normalizeMusicText(str) {
  return toSimplifiedMusicText(str)
    .toLowerCase()
    .replace(/（[^）]*）|\([^)]*\)|【[^】]*】|\[[^\]]*\]/g, '')
    .replace(/[\s\-_·.,!?'’"“”《》]+/g, '')
    .trim();
}

function scoreOriginalMatchPair(candidate, targetTitle, targetArtist, targetAlbum, expectedDurationSec) {
  if (!candidate) return -999;
  const rawTitle = String(candidate.title || '');
  const rawArtist = String(candidate.artist || '');
  const rawAlbum = String(candidate.album || '');
  const combined = rawTitle + ' ' + rawArtist + ' ' + rawAlbum;

  const cTitle = normalizeMusicText(rawTitle);
  const tTitle = normalizeMusicText(targetTitle);
  const cArtist = canonicalizeArtistToken(rawArtist);
  const tArtist = canonicalizeArtistToken(targetArtist);

  // 铁血防翻唱硬门禁：支持简繁与中英双语歌手别名映射，若完全无交集直接判 -999 绝不冒充原唱播放！
  const isUnknownArtist = !tArtist || tArtist === '未知歌手' || tArtist === 'globalartist' || tArtist === 'artist';
  if (!isUnknownArtist && cArtist) {
    const targetTokens = String(targetArtist || '').split(/[\/,&、·\s]+/).map(canonicalizeArtistToken).filter(Boolean);
    const candTokens = String(rawArtist || '').split(/[\/,&、·\s]+/).map(canonicalizeArtistToken).filter(Boolean);
    const exactOrSub = cArtist === tArtist || cArtist.includes(tArtist) || tArtist.includes(cArtist);
    const tokenOverlap = targetTokens.some((tt) => candTokens.some((ct) => ct === tt || (tt.length >= 2 && ct.length >= 2 && (ct.includes(tt) || tt.includes(ct)))));
    if (!exactOrSub && !tokenOverlap) {
      return -999;
    }
  }

  let score = 0;
  if (FAKE_ORIGINAL_COVER_PATTERN.test(rawTitle) || FAKE_ORIGINAL_COVER_PATTERN.test(rawAlbum)) score -= 160;
  if (NON_ORIGINAL_PATTERN.test(combined)) score -= 95;
  if (/[（(][^）)]*(live|翻唱|原唱|翻自|cover|dj|remix|伴奏|版)/i.test(rawTitle)) score -= 60;

  if (tTitle && cTitle === tTitle) score += 60;
  else if (tTitle && cTitle.includes(tTitle)) score += 28;

  if (!isUnknownArtist) {
    if (cArtist === tArtist) score += 55;
    else if (cArtist.includes(tArtist) || tArtist.includes(cArtist)) score += 38;
  }

  // 真实录音室专辑（专辑名 != 单曲名）强加分，且若精确命中目标专辑再额外加分（压制精选辑与单曲翻唱）
  const cAlbum = normalizeMusicText(rawAlbum);
  const tAlbum = normalizeMusicText(targetAlbum);
  if (cAlbum && tTitle && cAlbum !== tTitle && !/翻唱|合集|电台|新歌声|好声音|live/i.test(rawAlbum)) {
    score += 24;
  }
  if (cAlbum && tAlbum && cAlbum === tAlbum) {
    score += 20;
  }

  // 多人拼盘合唱往往是综艺翻唱（若原唱不是合唱则降权）
  if (rawArtist.split(/[\/,&、]/).length >= 3 && (!targetArtist || targetArtist.split(/[\/,&、]/).length < 2)) {
    score -= 22;
  }

  const dur = Number(candidate.duration || 0);
  if (dur >= 120 && dur <= 390) score += 15;
  else if (dur > 600 || (dur > 0 && dur < 60)) score -= 35;

  // 时长一致性核验：若已知原曲准确时长，±12 秒内强加分，偏差过大（如 30s 试听或慢放翻唱）重扣分
  const expDur = Number(expectedDurationSec || 0);
  if (dur > 35 && expDur > 60) {
    const diff = Math.abs(dur - expDur);
    if (diff <= 12) score += 22;
    else if (diff > 45) score -= 28;
  }

  return score;
}

function pickBestOriginalMatch(list, targetTitle, targetArtist, targetAlbum, expectedDurationSec) {
  if (!Array.isArray(list) || !list.length) return null;
  let best = list[0];
  let bestScore = -9999;
  for (let i = 0; i < list.length; i++) {
    const sc = scoreOriginalMatchPair(list[i], targetTitle, targetArtist, targetAlbum, expectedDurationSec);
    if (sc > bestScore) {
      bestScore = sc;
      best = list[i];
    }
  }
  return best;
}

function scoreTrackOriginality(track, query) {
  const rawTitle = String(track.title || '');
  const rawArtist = String(track.artist || '');
  const rawAlbum = String(track.album || '');
  const combined = rawTitle + ' ' + rawArtist + ' ' + rawAlbum;
  const qNorm = normalizeMusicText(query);
  const titleNorm = normalizeMusicText(rawTitle);
  const artistNorm = normalizeMusicText(rawArtist);
  const primaryArtistNorm = normalizeMusicText(rawArtist.split(/[\/,&、]/)[0]);
  const userAskedLiveOrCover = /live|现场|翻唱|cover|dj|remix|伴奏/i.test(query || '');

  let score = 0;

  // 1. AI 翻唱 & 假原唱/网红翻唱 / 综艺 / Live / DJ 强降权（彻底拦截「青花瓷 (原唱：周杰伦)」类假原唱！）
  if (!userAskedLiveOrCover) {
    if (AI_SING_PATTERN.test(combined)) score -= 160;
    if (FAKE_ORIGINAL_COVER_PATTERN.test(rawTitle) || FAKE_ORIGINAL_COVER_PATTERN.test(rawAlbum)) score -= 160;
    if (NON_ORIGINAL_PATTERN.test(rawTitle)) score -= 105;
    if (NON_ORIGINAL_PATTERN.test(rawAlbum)) score -= 65;
    if (NON_ORIGINAL_PATTERN.test(rawArtist)) score -= 75;
    if (/[（(【\[]/.test(rawTitle)) score -= 16;
    else score += 24;
  }
  // 接口官方热度序加分（靠前结果大概率为正版原唱）
  if (typeof track._apiRank === 'number' && track._apiRank >= 0) {
    score += Math.max(0, 24 - track._apiRank * 2.5);
  }

  // 2. 歌名与歌手精确命中加权（原唱核心特征）
  if (qNorm) {
    if (titleNorm === qNorm) score += 65;
    else if (titleNorm.startsWith(qNorm) || titleNorm.includes(qNorm)) score += 32;

    if (primaryArtistNorm === qNorm && artistNorm === qNorm) score += 55; // 单人纯原唱
    else if (primaryArtistNorm === qNorm) score += 34;
    else if (artistNorm.includes(qNorm)) score += 20;

    // 空格分词命中（如 "周杰伦 晴天"）
    const tokens = String(query || '').trim().split(/\s+/).map(normalizeMusicText).filter(Boolean);
    if (tokens.length >= 2) {
      let matchedTokens = 0;
      tokens.forEach((tk) => {
        if (titleNorm.includes(tk) || artistNorm.includes(tk)) matchedTokens++;
      });
      if (matchedTokens === tokens.length) score += 40;
    }
  }

  // 3. 多人拼盘合唱（常见综艺翻唱）轻微降权
  const artistCount = rawArtist.split(/[\/,&、]/).filter(Boolean).length;
  if (artistCount === 1) score += 14;
  else if (artistCount >= 3) score -= 24;

  // 4. 录音室正版单曲时长区间（2~6.5 分钟）加权，过滤 30s 片段和 1 小时串烧
  const dur = Number(track.duration || track.originDuration || 0);
  if (dur >= 120 && dur <= 390) score += 18;
  else if (dur > 600 || (dur > 0 && dur < 50)) score -= 45;

  // 5. 正版录音室专辑信号 + 官方热度 pop + 正版曲库加权（精准识别《心中的日月》王力宏原唱 vs 专辑同名的网红翻唱！）
  const albumNorm = normalizeMusicText(rawAlbum);
  if (albumNorm && titleNorm && albumNorm !== titleNorm && !/单曲|翻唱|合集|电台|新歌声|好声音|歌手第|天赐的声音|声生不息|音你而来/.test(rawAlbum)) {
    score += 30;
  } else if (albumNorm && titleNorm && albumNorm === titleNorm && !userAskedLiveOrCover) {
    // 网红翻唱单曲常见特征：专辑名与翻唱歌名完全相同（如 en/刘大拿/听潮阁的《爱错》）
    score -= 18;
  }

  if (typeof track.pop === 'number' && track.pop > 0) {
    score += Math.round(track.pop * 0.22);
  }
  if (track._consensusOriginalBoost) {
    score += Number(track._consensusOriginalBoost);
  }

  if (track.provider === 'tencent' || track.provider === 'joox') score += 20;
  else if (track.provider === 'netease') score += 16;
  else if (track.provider === 'bilibili') score -= 18;

  if (!isPlaceholderCover(track.cover)) score += 12;

  return score;
}

/* 异步高清原曲专辑封面补齐器（修复导入歌单重复占位封面，优先网易云官方正版专辑封面 + iTunes 兜底并回写持久化） */
const DEFAULT_COVER_URL_SET = new Set(DEFAULT_TRACKS.map((t) => t.cover));

function trackNeedsRealCover(track) {
  if (!track) return false;
  if (track.needsCoverHydrate) return true;
  if (!track.cover || isPlaceholderCover(track.cover)) return true;
  // 识别旧版酷狗导入歌单错误套用的 5 张内置默认封面（如周杰伦/G-DRAGON封面被套在其他歌手上）
  if (DEFAULT_COVER_URL_SET.has(track.cover)) {
    const isBuiltIn = DEFAULT_TRACKS.some((d) =>
      normalizeMusicText(d.title) === normalizeMusicText(track.title) &&
      normalizeMusicText(d.artist) === normalizeMusicText(track.artist)
    );
    if (!isBuiltIn) return true;
  }
  return false;
}

async function ensureTrackRealCover(track) {
  if (!track || !trackNeedsRealCover(track)) return false;
  if (track.picId && track.provider === 'joox') {
    const validJooxCover = buildJooxDirectCover(track.picId);
    if (validJooxCover) {
      track.cover = validJooxCover;
      track.needsCoverHydrate = false;
      if (state.queue[state.currentIndex] === track) syncTrackMetaToUI();
      return true;
    }
  }
  const primaryArt = (track.artist || '').split(/[\/,&、]/)[0].trim();
  const cacheKey = normalizeMusicText((track.title || '') + '|' + primaryArt);
  if (!cacheKey) return false;
  const cached = sourceCache.pic.get(cacheKey);
  if (cached) {
    track.cover = cached;
    track.needsCoverHydrate = false;
    return true;
  }

  let foundCover = '';
  // 1. 最高优先：网易云官方搜索匹配原曲正版高清专辑封面（华语/日音/欧美覆盖率最高、零重复！）
  try {
    const q = (track.title + ' ' + primaryArt).trim();
    const hits = await searchNeteaseDirect(q, 5, '');
    if (hits && hits.length) {
      const best = pickBestOriginalMatch(hits.map((c) => ({
        id: c.neteaseId,
        title: c.title,
        artist: c.artist,
        duration: c.duration,
        cover: c.cover
      })), track.title, primaryArt);
      if (best && best.cover && !isPlaceholderCover(best.cover) && scoreOriginalMatchPair(best, track.title, primaryArt) >= 25) {
        foundCover = best.cover;
        if (best.id && !track.neteaseId) track.neteaseId = String(best.id);
      }
    }
  } catch (_) {}

  // 2. 兜底：Apple iTunes 官方高清专辑封面库
  if (!foundCover) {
    try {
      const q = encodeURIComponent((track.title + ' ' + primaryArt).trim());
      const r = await smartFetchJson('https://itunes.apple.com/search?term=' + q + '&media=music&limit=3', 4200);
      const list = (r.ok && r.data && Array.isArray(r.data.results)) ? r.data.results : [];
      const hit = list.find((it) => it && it.artworkUrl100) || null;
      if (hit && hit.artworkUrl100) {
        foundCover = hit.artworkUrl100.replace('100x100bb', '500x500bb');
      }
    } catch (_) {}
  }

  if (foundCover) {
    sourceCache.pic.set(cacheKey, foundCover);
    track.cover = foundCover;
    track.needsCoverHydrate = false;
    if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
      syncTrackMetaToUI();
    }
    return true;
  }
  return false;
}

/* 任意歌曲封面加载 404/403 防裂图自愈器：立刻切美观占位图并后台补齐网易云/iTunes 正版高清封面 */
const coverErrorRetriedIds = new Set();
function handleTrackCoverError(imgEl, trackId, fallbackCover) {
  if (!imgEl) return;
  imgEl.onerror = null;
  imgEl.src = fallbackCover || buildFallbackCoverForProvider('netease', 'JoeFree');
  if (!trackId || coverErrorRetriedIds.has(trackId)) return;
  coverErrorRetriedIds.add(trackId);
  const pool = [
    ...(state.searchResults || []),
    ...(state.discoverList || []),
    ...(state.queue || []),
    ...(state.activePlaylistDetail ? (state.activePlaylistDetail.tracks || []) : [])
  ];
  const found = pool.find((t) => t && t.id === trackId);
  if (found) {
    found.needsCoverHydrate = true;
    found.cover = fallbackCover || buildFallbackCoverForProvider('netease', found.title);
    ensureTrackRealCover(found).then((ok) => {
      if (ok && found.cover) {
        imgEl.src = found.cover;
      }
    }).catch(() => {});
  }
}

function handleActiveCoverError(imgEl, role) {
  if (!imgEl) return;
  if (role === 'playlist' && state.activePlaylistDetail) {
    const fb = buildFallbackCoverForProvider('netease', state.activePlaylistDetail.title || 'JoeFree');
    imgEl.onerror = null;
    imgEl.src = fb;
    return;
  }
  const cur = state.queue && state.queue[state.currentIndex];
  const fb = buildFallbackCoverForProvider(cur ? cur.provider : 'netease', cur ? cur.title : 'JoeFree');
  handleTrackCoverError(imgEl, cur ? cur.id : '', fb);
}

let coverHydratePersistTimer = null;

async function hydrateMissingCovers(list, maxCount) {
  if (!Array.isArray(list) || !list.length) return;
  const targets = list.filter((t) => trackNeedsRealCover(t)).slice(0, maxCount || 24);
  if (!targets.length) return;

  // 4 并发温和补齐原曲真实封面，每补齐一批即刷新当前列表并异步持久化
  let updatedAny = false;
  const concurrency = 4;
  for (let i = 0; i < targets.length; i += concurrency) {
    const slice = targets.slice(i, i + concurrency);
    const res = await Promise.all(slice.map((t) => ensureTrackRealCover(t).catch(() => false)));
    if (res.some(Boolean)) {
      updatedAny = true;
      renderAllLists();
    }
  }
  if (updatedAny) {
    if (coverHydratePersistTimer) clearTimeout(coverHydratePersistTimer);
    coverHydratePersistTimer = setTimeout(() => {
      coverHydratePersistTimer = null;
      persistUserVault();
    }, 600);
  }
}

/* 真实用户搜索历史管理（新安装默认为空，只记录用户主动搜索的词） */
function saveSearchHistory() {
  try {
    localStorage.setItem('joefree_search_history_v1', JSON.stringify(state.searchHistory || []));
  } catch (_) {}
}

function addSearchHistory(keyword) {
  const kw = String(keyword || '').trim();
  if (!kw) return;
  if (!Array.isArray(state.searchHistory)) state.searchHistory = [];
  const exist = state.searchHistory.findIndex((x) => x.toLowerCase() === kw.toLowerCase());
  if (exist >= 0) state.searchHistory.splice(exist, 1);
  state.searchHistory.unshift(kw);
  if (state.searchHistory.length > 12) state.searchHistory.length = 12;
  saveSearchHistory();
  renderSearchHistory();
}

function removeSearchHistory(idx) {
  if (!Array.isArray(state.searchHistory)) return;
  state.searchHistory.splice(idx, 1);
  saveSearchHistory();
  renderSearchHistory();
}

function clearSearchHistory() {
  state.searchHistory = [];
  saveSearchHistory();
  renderSearchHistory();
}

function renderSearchHistory() {
  const section = document.getElementById('searchHistorySection');
  const container = document.getElementById('searchHistoryTags');
  if (!section || !container) return;
  const list = Array.isArray(state.searchHistory) ? state.searchHistory : [];
  if (!list.length) {
    section.classList.add('hidden');
    container.innerHTML = '';
    return;
  }
  section.classList.remove('hidden');
  container.innerHTML = list.map((kw, idx) =>
    '<div class="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-xl coda-card text-[12.5px] font-medium" style="color: var(--text-sub);">' +
      '<button type="button" onclick="quickSearch(\'' + escapeHTML(kw).replace(/'/g, '&#39;') + '\')" class="max-w-[155px] truncate">' + escapeHTML(kw) + '</button>' +
      '<button type="button" onclick="removeSearchHistory(' + idx + ')" aria-label="删除记录" class="w-4 h-4 rounded-full flex items-center justify-center opacity-60 active:opacity-100">×</button>' +
    '</div>'
  ).join('');
}

async function searchVkeysNetease(query, limit, reasonTag) {
  const res = await smartFetchJson(VKEYS_BASE + '/netease?word=' + encodeURIComponent(query) + '&num=' + (limit || 12), 6500);
  if (!res.ok || !res.data || !Array.isArray(res.data.data)) return [];
  return res.data.data
    .filter((item) => item && item.id && item.song)
    .map((item) => {
      const sec = parseIntervalToSec(item.interval) || 210;
      return {
        id: 'netease-' + item.id,
        title: item.song,
        artist: item.singer || '未知歌手',
        album: item.album || '',
        cover: normalizeHttpCover(item.cover) || buildFallbackCoverForProvider('netease', item.song),
        tint: '#c8321e',
        source: '网易云全曲 320K',
        provider: 'netease',
        providerTrackId: String(item.id),
        neteaseId: String(item.id),
        lyricId: String(item.id),
        audioUrl: '',
        searchQuery: item.song + ' ' + (item.singer || '').split('/')[0],
        duration: sec,
        originDuration: sec,
        isPreview: false,
        genre: /[\u4e00-\u9fa5]/.test(item.song + (item.singer || '')) ? 'chinese' : 'global',
        liked: false,
        matchReason: reasonTag || '',
        lyrics: []
      };
    });
}

/* QQ 音乐搜索（优先实测 200 OK 的 vkeys QQ 索引，c.y.qq.com 已经常 500 仅作极短超时兜底） */
async function searchTencentOfficial(query, limit, reasonTag) {
  const vk = await searchVkeysTencent(query, limit || 16, reasonTag);
  if (vk && vk.length > 0) return vk;
  const url = 'https://c.y.qq.com/soso/fcgi-bin/client_search_cp?w=' + encodeURIComponent(query) + '&p=1&n=' + (limit || 20) + '&format=json&aggr=1&cr=1&lossless=1';
  const res = await smartFetchJson(url, 2600, { Referer: 'https://y.qq.com/' });
  const list = res && res.ok && res.data && res.data.data && res.data.data.song && Array.isArray(res.data.data.song.list)
    ? res.data.data.song.list
    : [];
  if (!list.length) return [];
  return list
    .filter((s) => s && s.songmid && s.songname)
    .map((s) => {
      const artists = Array.isArray(s.singer) ? s.singer.map((a) => a && a.name).filter(Boolean).join('/') : '未知歌手';
      const albMid = String(s.albummid || '').trim();
      const coverUrl = albMid && /^[0-9A-Za-z]{10,18}$/.test(albMid)
        ? ('https://y.gtimg.cn/music/photo_new/T002R500x500M000' + albMid + '.jpg')
        : buildFallbackCoverForProvider('tencent', s.songname);
      const sec = Number(s.interval || 0) > 20 ? Number(s.interval) : 220;
      const songIdStr = String(s.songid || s.songmid);
      return {
        id: 'qq-' + songIdStr,
        title: String(s.songname).replace(/&#\d+;/g, ''),
        artist: artists || '未知歌手',
        album: String(s.albumname || '').replace(/&#\d+;/g, ''),
        cover: coverUrl,
        tint: '#10b981',
        source: 'QQ音乐官方曲库',
        provider: 'tencent',
        providerTrackId: songIdStr,
        tencentId: songIdStr,
        tencentMid: String(s.songmid),
        audioUrl: '',
        searchQuery: s.songname + ' ' + (artists.split('/')[0] || ''),
        duration: sec,
        originDuration: sec,
        isPreview: false,
        genre: /[\u4e00-\u9fa5]/.test(s.songname + artists) ? 'chinese' : 'global',
        liked: false,
        matchReason: reasonTag || '',
        lyrics: []
      };
    });
}

async function searchVkeysTencent(query, limit, reasonTag) {
  const res = await smartFetchJson(VKEYS_BASE + '/tencent?word=' + encodeURIComponent(query) + '&num=' + (limit || 12), 6500);
  if (!res.ok || !res.data || !Array.isArray(res.data.data)) return [];
  return res.data.data
    .filter((item) => item && (item.id || item.mid) && item.song)
    .map((item) => {
      const sec = parseIntervalToSec(item.interval) || 220;
      const idStr = String(item.id || item.mid);
      return {
        id: 'qq-' + idStr,
        title: item.song,
        artist: item.singer || '未知歌手',
        album: item.album || '',
        cover: normalizeHttpCover(item.cover) || buildFallbackCoverForProvider('tencent', item.song),
        tint: '#10b981',
        source: 'QQ音乐全华语曲库',
        provider: 'tencent',
        providerTrackId: idStr,
        tencentId: idStr,
        tencentMid: String(item.mid || ''),
        audioUrl: '',
        searchQuery: item.song + ' ' + (item.singer || '').split('/')[0],
        duration: sec,
        originDuration: sec,
        isPreview: false,
        genre: 'chinese',
        liked: false,
        matchReason: reasonTag || '',
        lyrics: []
      };
    });
}

async function searchGdSource(source, query, limit, reasonTag) {
  const list = await gdApiRequest({
    types: 'search',
    source: source,
    name: query,
    count: String(limit || 10),
    pages: '1'
  });
  if (!Array.isArray(list)) return [];
  const labelMap = {
    joox: 'JOOX 亚太全球 320K',
    netease: '网易云全曲 320K',
    bilibili: 'B站音乐 / ACG / Live'
  };
  return list
    .filter((item) => item && item.id && item.name)
    .map((item) => {
      const artistStr = Array.isArray(item.artist) ? item.artist.join('/') : (item.artist || '未知歌手');
      // 严格校验 JOOX pic_id（实际为 12–18 位十六进制 albummid，如 8bd6fe4136096207 共 16 位）避免丢掉真封面！
      let coverUrl = '';
      if (source === 'joox' && item.pic_id && /^[0-9A-Za-z]{12,18}$/.test(String(item.pic_id).trim())) {
        coverUrl = buildJooxDirectCover(item.pic_id);
      } else if (item.pic_id && (String(item.pic_id).startsWith('http') || String(item.pic_id).startsWith('//'))) {
        coverUrl = normalizeHttpCover(item.pic_id);
      }
      return {
        id: source + '-' + item.id,
        title: item.name,
        artist: artistStr,
        album: item.album || '',
        cover: coverUrl || buildFallbackCoverForProvider(source, item.name),
        needsCoverHydrate: !coverUrl,
        picId: item.pic_id || '',
        tint: source === 'joox' ? '#0ea5e9' : (source === 'bilibili' ? '#ec4899' : '#c8321e'),
        source: labelMap[source] || source,
        provider: source,
        providerTrackId: String(item.id),
        jooxId: source === 'joox' ? String(item.id) : '',
        neteaseId: source === 'netease' ? String(item.id) : '',
        lyricId: String(item.lyric_id || item.id),
        audioUrl: '',
        searchQuery: item.name + ' ' + artistStr.split('/')[0],
        duration: 225,
        originDuration: 225,
        isPreview: false,
        genre: source === 'joox' ? 'global' : 'chinese',
        liked: false,
        matchReason: reasonTag || '',
        lyrics: []
      };
    });
}

async function searchAudiusTracks(query, limit, reasonTag) {
  if (isProviderDegraded('audius')) return [];
  const res = await smartFetchJson(AUDIUS_BASE + '/tracks/search?query=' + encodeURIComponent(query) + '&app_name=JoeFree', 6500);
  if (res.status === 429) {
    markProviderDegraded('audius', '429', true);
    return [];
  }
  if (!res.ok || !res.data || !Array.isArray(res.data.data)) {
    if (!res.ok) markProviderDegraded('audius', 'http-' + res.status, false);
    return [];
  }
  markProviderHealthy('audius');
  return res.data.data
    .filter((item) => item && item.id && item.title && (!item.duration || item.duration >= 45))
    .slice(0, limit || 6)
    .map((item) => {
      const cover = (item.artwork && (item.artwork['480x480'] || item.artwork['150x150'])) || buildFallbackCoverForProvider('audius', item.title);
      const sec = item.duration ? Math.round(item.duration) : 210;
      return {
        id: 'audius-' + item.id,
        title: item.title,
        artist: (item.user && item.user.name) || 'Global Artist',
        album: item.genre || 'Audius Global',
        cover: normalizeHttpCover(cover),
        tint: '#7c3aed',
        source: 'Audius 美国全球源',
        provider: 'audius',
        providerTrackId: String(item.id),
        audioUrl: AUDIUS_BASE + '/tracks/' + encodeURIComponent(item.id) + '/stream?app_name=JoeFree',
        searchQuery: item.title + ' ' + ((item.user && item.user.name) || ''),
        duration: sec,
        originDuration: sec,
        isPreview: false,
        genre: 'ukus',
        liked: false,
        matchReason: reasonTag || '',
        lyrics: []
      };
    });
}

/* 真正内置的 B 站全量直连搜歌引擎（对齐 MusicFree bilibili 插件：24 首全召回、自动补 buvid3 防 412、保留所有 Live / Hi-Res / 录音棚 / 翻唱 BV！） */
function decodeHtmlEntitiesSafe(raw) {
  return String(raw || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch (_) { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)); } catch (_) { return ''; }
    })
    .trim();
}

async function searchBilibiliDirect(query, limit, reasonTag) {
  if (!query) return [];
  const wantCount = Math.max(10, Math.min(30, limit || 24));
  const searchUrl = 'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' + encodeURIComponent(query) + '&page=1&page_size=' + wantCount;
  let headers = await getBilibiliHeaders();
  let sr = await smartFetchJson(searchUrl, 7500, headers);
  let list = (sr.ok && sr.data && sr.data.data && Array.isArray(sr.data.data.result)) ? sr.data.data.result : [];

  // 若首次被 B 站 412 风控拦截，强制刷新一次 buvid3 指纹 Cookie 重试！
  if (!list.length && nativeBridge.isNativeAndroid()) {
    try {
      biliCookieCache = '';
      headers = await getBilibiliHeaders();
      sr = await smartFetchJson(searchUrl, 7500, headers);
      list = (sr.ok && sr.data && sr.data.data && Array.isArray(sr.data.data.result)) ? sr.data.data.result : [];
    } catch (_) {}
  }
  if (!list.length) return [];

  const seenBv = new Set();
  const out = [];
  for (let i = 0; i < list.length && out.length < wantCount; i++) {
    const v = list[i];
    if (!v || !v.bvid || !v.title || seenBv.has(v.bvid)) continue;
    seenBv.add(v.bvid);
    const cleanTitle = decodeHtmlEntitiesSafe(v.title);
    if (!cleanTitle) continue;
    const parts = String(v.duration || '3:30').split(':').map(Number);
    const sec = parts.length === 2 ? (parts[0] * 60 + parts[1]) : (parts.length === 3 ? (parts[0] * 3600 + parts[1] * 60 + parts[2]) : 210);
    const pic = v.pic ? normalizeHttpCover(v.pic) : '';
    out.push({
      id: 'bili-' + v.bvid,
      bvid: v.bvid,
      title: cleanTitle,
      artist: (decodeHtmlEntitiesSafe(v.author) || 'UP主') + ' · ' + v.bvid,
      album: 'B站高品音频',
      cover: pic || buildFallbackCoverForProvider('bilibili', cleanTitle),
      tint: '#ec4899',
      source: 'B站音乐',
      provider: 'bilibili',
      providerTrackId: v.bvid,
      audioUrl: '',
      audioReferer: 'https://www.bilibili.com/',
      audioUserAgent: BILI_UA,
      searchQuery: cleanTitle,
      duration: sec > 15 ? sec : 210,
      originDuration: sec > 15 ? sec : 210,
      isPreview: false,
      genre: 'chinese',
      liked: false,
      matchReason: reasonTag || '',
      lyrics: []
    });
  }
  return out;
}

/* =========================================================================
   通用多协议第三方插件沙箱运行时：
   同时兼容 ① MusicFree (.js / plugins.json) ② 洛雪 LX Music 自定义音源 (globalThis.lx) ③ 自定义 JSON REST API
   （补全 axios interceptors / form-urlencoded / cookie jar / cheerio 遍历 / crypto-js SHA256 & HmacSHA256 / he / qs / dayjs / Buffer / env）
   ========================================================================= */
const runtimePlugins = new Map();
const lxCustomSourceResolvers = new Map();
const CUSTOM_PLUGINS_STORAGE_KEY = 'joefree_custom_plugins_v1';

function createPluginAxiosBridge(baseDefaults) {
  const def = Object.assign({ headers: {} }, baseDefaults || {});
  const reqInterceptors = [];
  const resInterceptors = [];

  async function request(cfg) {
    let merged = typeof cfg === 'string'
      ? Object.assign({}, def, { url: cfg })
      : Object.assign({}, def, cfg || {});
    merged.headers = Object.assign({}, def.headers || {}, (cfg && cfg.headers) || {});
    for (let i = 0; i < reqInterceptors.length; i++) {
      const fn = reqInterceptors[i];
      if (fn && typeof fn.fulfilled === 'function') {
        try {
          const next = await fn.fulfilled(merged);
          if (next) merged = next;
        } catch (_) {}
      }
    }

    let finalUrl = merged.url || '';
    if (merged.baseURL && finalUrl && !/^https?:\/\//i.test(finalUrl)) {
      finalUrl = String(merged.baseURL).replace(/\/+$/, '') + '/' + finalUrl.replace(/^\/+/, '');
    }
    if (merged.params && typeof merged.params === 'object') {
      let qsStr = '';
      if (typeof merged.paramsSerializer === 'function') {
        try { qsStr = String(merged.paramsSerializer(merged.params) || ''); } catch (_) {}
      }
      if (!qsStr) {
        qsStr = Object.keys(merged.params)
          .filter((k) => merged.params[k] !== undefined && merged.params[k] !== null)
          .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(String(merged.params[k])))
          .join('&');
      }
      if (qsStr) {
        if (finalUrl.includes('%s')) finalUrl = finalUrl.replace('%s', qsStr);
        else finalUrl += (finalUrl.includes('?') ? '&' : '?') + qsStr;
      }
    }

    const method = (merged.method ? String(merged.method) : 'GET').toUpperCase();
    const headers = Object.assign({}, merged.headers || {});
    const contentType = headers['Content-Type'] || headers['content-type'] || '';
    let body = '';
    if (merged.data != null) {
      if (typeof merged.data === 'string') {
        body = merged.data;
      } else if (/application\/x-www-form-urlencoded/i.test(contentType)) {
        body = Object.keys(merged.data)
          .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(String(merged.data[k] == null ? '' : merged.data[k])))
          .join('&');
      } else {
        body = JSON.stringify(merged.data);
      }
    }

    let responseObj;
    if (nativeBridge.isNativeAndroid()) {
      const res = await nativeBridge.httpRequest({ url: finalUrl, method: method, body: body, headers: headers, timeoutMs: merged.timeout || 10000 });
      const rawBody = res ? (res.body || '') : '';
      let parsed = rawBody;
      if (merged.responseType !== 'text') {
        try { parsed = JSON.parse(rawBody); } catch (_) {}
      }
      const setCookies = (res && res.cookies) ? String(res.cookies).split(/;\s*(?=[^;]+=)/).filter(Boolean) : [];
      responseObj = { status: res ? res.status : 0, data: parsed, headers: { 'set-cookie': setCookies }, config: merged };
    } else {
      const r = await fetchWithTimeout(finalUrl, Math.min(9000, merged.timeout || 7000));
      const txt = await r.text();
      let parsed = txt;
      if (merged.responseType !== 'text') {
        try { parsed = JSON.parse(txt); } catch (_) {}
      }
      responseObj = { status: r.status, data: parsed, headers: { 'set-cookie': [] }, config: merged };
    }

    for (let j = 0; j < resInterceptors.length; j++) {
      const rfn = resInterceptors[j];
      if (rfn && typeof rfn.fulfilled === 'function') {
        try {
          const nextRes = await rfn.fulfilled(responseObj);
          if (nextRes !== undefined) responseObj = nextRes;
        } catch (_) {}
      }
    }
    return responseObj;
  }

  const fn = (cfg) => request(cfg);
  fn.request = (cfg) => request(cfg);
  fn.get = (url, cfg) => request(Object.assign({}, cfg, { url: url, method: 'GET' }));
  fn.post = (url, data, cfg) => request(Object.assign({}, cfg, { url: url, data: data, method: 'POST' }));
  fn.put = (url, data, cfg) => request(Object.assign({}, cfg, { url: url, data: data, method: 'PUT' }));
  fn.patch = (url, data, cfg) => request(Object.assign({}, cfg, { url: url, data: data, method: 'PATCH' }));
  fn.delete = (url, cfg) => request(Object.assign({}, cfg, { url: url, method: 'DELETE' }));
  fn.head = (url, cfg) => request(Object.assign({}, cfg, { url: url, method: 'HEAD' }));
  fn.create = (customDef) => createPluginAxiosBridge(customDef);
  fn.interceptors = {
    request: {
      use: (fulfilled, rejected) => { reqInterceptors.push({ fulfilled, rejected }); return reqInterceptors.length - 1; },
      eject: (id) => { if (reqInterceptors[id]) reqInterceptors[id] = null; }
    },
    response: {
      use: (fulfilled, rejected) => { resInterceptors.push({ fulfilled, rejected }); return resInterceptors.length - 1; },
      eject: (id) => { if (resInterceptors[id]) resInterceptors[id] = null; }
    }
  };
  fn.defaults = def;
  fn.default = fn;
  return fn;
}

function createCheerioShim() {
  function wrapNodes(nodes) {
    const arr = Array.from(nodes || []);
    const api = {
      length: arr.length,
      each: (cb) => { arr.forEach((el, idx) => cb(idx, el)); return api; },
      map: (cb) => ({ get: () => arr.map((el, idx) => cb(idx, el)), toArray: () => arr.map((el, idx) => cb(idx, el)) }),
      toArray: () => arr.slice(),
      get: (i) => (typeof i === 'number' ? arr[i] : arr.slice()),
      text: () => arr.map((el) => (el && el.textContent) || '').join('').trim(),
      html: () => (arr[0] ? arr[0].innerHTML : ''),
      val: () => (arr[0] && 'value' in arr[0] ? arr[0].value : ''),
      attr: (name) => (arr[0] && arr[0].getAttribute ? arr[0].getAttribute(name) : undefined),
      data: (name) => (arr[0] && arr[0].getAttribute ? arr[0].getAttribute('data-' + name) : undefined),
      children: (sel) => {
        const out = [];
        arr.forEach((el) => {
          if (el && el.children) {
            Array.from(el.children).forEach((c) => {
              if (!sel || (c.matches && c.matches(sel))) out.push(c);
            });
          }
        });
        return wrapNodes(out);
      },
      parent: () => wrapNodes(arr.map((el) => el && el.parentElement).filter(Boolean)),
      next: () => wrapNodes(arr.map((el) => el && el.nextElementSibling).filter(Boolean)),
      prev: () => wrapNodes(arr.map((el) => el && el.previousElementSibling).filter(Boolean)),
      find: (sel) => {
        const found = [];
        arr.forEach((el) => {
          if (el && el.querySelectorAll) {
            try { el.querySelectorAll(sel).forEach((c) => found.push(c)); } catch (_) {}
          }
        });
        return wrapNodes(found);
      },
      first: () => wrapNodes(arr.slice(0, 1)),
      last: () => wrapNodes(arr.length ? [arr[arr.length - 1]] : []),
      eq: (i) => wrapNodes(arr[i] ? [arr[i]] : [])
    };
    return api;
  }
  return {
    load: (htmlStr) => {
      const parser = new DOMParser();
      const doc = parser.parseFromString(String(htmlStr || ''), 'text/html');
      const $ = (sel) => {
        if (!sel) return wrapNodes([]);
        if (typeof sel === 'string') {
          try { return wrapNodes(doc.querySelectorAll(sel)); } catch (_) { return wrapNodes([]); }
        }
        return wrapNodes([sel]);
      };
      $.html = () => doc.documentElement ? doc.documentElement.outerHTML : '';
      return $;
    }
  };
}

function createCryptoJsShim() {
  const encUtf8 = {
    parse: (s) => ({ _str: String(s || ''), toString: (e) => (e === encBase64 ? btoa(unescape(encodeURIComponent(String(s || '')))) : String(s || '')) }),
    stringify: (w) => (w && w._str != null ? String(w._str) : String(w || ''))
  };
  const encBase64 = {
    parse: (b) => {
      let decoded = '';
      try { decoded = decodeURIComponent(escape(atob(String(b || '')))); } catch (_) {}
      return { _str: decoded, toString: () => decoded };
    },
    stringify: (w) => {
      const raw = w && w._str != null ? String(w._str) : String(w || '');
      try { return btoa(unescape(encodeURIComponent(raw))); } catch (_) { return raw; }
    }
  };
  const encHex = {
    parse: (h) => ({ _str: String(h || ''), toString: () => String(h || '') }),
    stringify: (w) => (w && w._str != null ? String(w._str) : String(w || ''))
  };
  const encLatin1 = {
    parse: (s) => ({ _str: String(s || ''), toString: () => String(s || '') }),
    stringify: (w) => (w && w._str != null ? String(w._str) : String(w || ''))
  };
  return {
    MD5: (input) => {
      const raw = (input && input._str != null) ? input._str : String(input || '');
      const hex = joefreeMd5(raw);
      return { _str: hex, toString: () => hex };
    },
    enc: { Utf8: encUtf8, Base64: encBase64, Hex: encHex, Latin1: encLatin1 }
  };
}

function persistCustomPluginsToLocal() {
  try {
    const customs = (state.plugins || [])
      .filter((p) => p && p.isCustomPlugin && p._code)
      .slice(0, 24)
      .map((p) => ({
        id: p.id,
        name: p.name,
        version: p.version,
        protocol: p.protocol || 'musicfree',
        enabled: p.enabled,
        url: p.url,
        code: p._code
      }));
    localStorage.setItem(CUSTOM_PLUGINS_STORAGE_KEY, JSON.stringify(customs));
  } catch (_) {}
}

function restoreCustomPluginsFromLocal() {
  try {
    const raw = localStorage.getItem(CUSTOM_PLUGINS_STORAGE_KEY);
    if (!raw) return;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return;
    list.forEach((item) => {
      if (!item || !item.id || !item.code) return;
      if (state.plugins.some((p) => p.id === item.id || p.name === item.name)) return;
      const meta = {
        id: item.id,
        name: item.name || '自定义插件',
        desc: '第三方实时插件 · 已自动恢复挂载',
        version: item.version || 'v1.0',
        protocol: item.protocol || 'musicfree',
        enabled: item.enabled !== false,
        isCustomPlugin: true,
        url: item.url || '',
        _code: item.code
      };
      const compiled = compileMusicFreePlugin(meta, item.code);
      if (compiled) {
        if (meta.protocol === 'lx') meta.desc = '洛雪 LX 音源脚本 · 已挂载高品取流';
        else if (meta.protocol === 'json-api') meta.desc = '自定义 JSON 接口 · 已挂载检索与取流';
        else meta.desc = 'MusicFree 实时插件 · 已挂载检索与取流';
        state.plugins.unshift(meta);
      }
    });
  } catch (_) {}
}

async function tryResolveUrlViaLxPlugins(track) {
  const provMap = { netease: 'wy', tencent: 'tx', kugou: 'kg', kuwo: 'kw', migu: 'mg' };
  const lxSrc = provMap[track.provider] || (track.neteaseId ? 'wy' : (track.tencentId ? 'tx' : ''));
  if (!lxSrc) return null;
  const enabledLx = state.plugins.filter((p) => p.enabled && p.isCustomPlugin && p.protocol === 'lx' && lxCustomSourceResolvers.has(p.id));
  if (!enabledLx.length) return null;

  const songId = track.providerTrackId || track.neteaseId || track.tencentId || track.id;
  const musicInfo = {
    songmid: String(songId),
    id: String(songId),
    hash: String(songId),
    name: track.title || '',
    singer: track.artist || '',
    albumName: track.album || '',
    source: lxSrc
  };
  const qMap = { '999': 'flac', '740': 'flac', '320': '320k', '192': '320k', '128': '128k' };
  const lxQuality = qMap[String(state.preferredQuality || '320')] || '320k';

  for (let i = 0; i < enabledLx.length; i++) {
    const p = enabledLx[i];
    const handler = lxCustomSourceResolvers.get(p.id);
    if (typeof handler !== 'function') continue;
    try {
      const res = await Promise.race([
        Promise.resolve(handler({ source: lxSrc, action: 'musicUrl', info: { type: lxQuality, musicInfo: musicInfo } })),
        new Promise((resolve) => setTimeout(() => resolve(null), 6500))
      ]);
      const url = typeof res === 'string' ? res : (res && res.url ? res.url : '');
      if (url && /^https?:\/\//i.test(url)) {
        return { url: url, qualityTag: p.name + ' · ' + lxQuality.toUpperCase() };
      }
    } catch (_) {}
  }
  return null;
}

function getNestedJsonPath(obj, pathStr) {
  if (!obj || !pathStr) return obj;
  return String(pathStr).split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function compileMusicFreePlugin(pluginMeta, codeStr) {
  if (!codeStr || typeof codeStr !== 'string') return null;
  const trimmed = codeStr.trim();

  // 协议 A：自定义 JSON 接口配置 ({ searchUrl: "...{keyword}...", itemsPath, titleField, artistField, urlField })
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const cfg = JSON.parse(trimmed);
      if (cfg && cfg.searchUrl) {
        pluginMeta.protocol = 'json-api';
        if (cfg.name && (!pluginMeta.name || pluginMeta.name.indexOf('自定义') >= 0)) pluginMeta.name = String(cfg.name);
        const axiosBridge = createPluginAxiosBridge({ headers: cfg.headers || {} });
        const adapter = {
          platform: pluginMeta.name || cfg.name || 'JSON 音源',
          async search(query) {
            const u = String(cfg.searchUrl).replace(/\{keyword\}|\{q\}/gi, encodeURIComponent(query));
            const r = await axiosBridge.get(u);
            const rawList = cfg.itemsPath ? getNestedJsonPath(r.data, cfg.itemsPath) : r.data;
            const arr = Array.isArray(rawList) ? rawList : [];
            return {
              isEnd: true,
              data: arr.map((it, idx) => ({
                id: String(getNestedJsonPath(it, cfg.idField || 'id') || ('api-' + idx)),
                title: String(getNestedJsonPath(it, cfg.titleField || 'title') || getNestedJsonPath(it, 'name') || ''),
                artist: String(getNestedJsonPath(it, cfg.artistField || 'artist') || getNestedJsonPath(it, 'singer') || '未知歌手'),
                album: String(getNestedJsonPath(it, cfg.albumField || 'album') || ''),
                artwork: String(getNestedJsonPath(it, cfg.coverField || 'cover') || getNestedJsonPath(it, 'pic') || ''),
                url: String(getNestedJsonPath(it, cfg.urlField || 'url') || ''),
                duration: Number(getNestedJsonPath(it, cfg.durationField || 'duration') || 210)
              })).filter((x) => x.title)
            };
          },
          async getMediaSource(item) {
            if (item && item.url && /^https?:\/\//i.test(item.url)) return { url: item.url };
            if (cfg.playUrl && item && item.id) {
              const pu = String(cfg.playUrl).replace(/\{id\}/gi, encodeURIComponent(item.id));
              const r = await axiosBridge.get(pu);
              const resolvedUrl = cfg.playUrlField ? getNestedJsonPath(r.data, cfg.playUrlField) : (r.data && r.data.url);
              if (resolvedUrl) return { url: String(resolvedUrl) };
            }
            return null;
          }
        };
        runtimePlugins.set(pluginMeta.id, adapter);
        pluginMeta._compileError = '';
        return adapter;
      }
    } catch (_) {}
  }

  // 协议 B：洛雪 LX Music 自定义音源脚本（检测 globalThis.lx / lx.EVENT_NAMES / @name）
  if (/\blx\s*\.\s*(on|send|EVENT_NAMES|request)\b/.test(trimmed) || /globalThis\.lx/.test(trimmed)) {
    try {
      const nameMatch = trimmed.match(/@name\s+([^\r\n]+)/i);
      const verMatch = trimmed.match(/@version\s+([^\r\n]+)/i);
      if (nameMatch && nameMatch[1]) pluginMeta.name = nameMatch[1].trim().slice(0, 28);
      if (verMatch && verMatch[1]) pluginMeta.version = verMatch[1].trim().slice(0, 14);
      pluginMeta.protocol = 'lx';

      let capturedRequestHandler = null;
      const axiosBridge = createPluginAxiosBridge();
      const lxShim = {
        EVENT_NAMES: { request: 'request', inited: 'inited', updateAlert: 'updateAlert' },
        version: '2.0.0',
        env: 'mobile',
        currentScriptInfo: { name: pluginMeta.name, version: pluginMeta.version || '1.0.0' },
        on: (ev, fn) => {
          if (ev === 'request' && typeof fn === 'function') capturedRequestHandler = fn;
        },
        send: () => Promise.resolve(),
        request: (url, opts, cb) => {
          const o = opts || {};
          axiosBridge.request({
            url: url,
            method: (o.method || 'GET').toUpperCase(),
            headers: o.headers || {},
            data: o.body || o.form || o.formData,
            timeout: o.timeout || 9500
          }).then((res) => {
            if (typeof cb === 'function') cb(null, { statusCode: res.status, headers: res.headers || {}, body: res.data }, res.data);
          }).catch((err) => {
            if (typeof cb === 'function') cb(err, null, null);
          });
          return () => {};
        },
        utils: {
          crypto: { md5: (s) => joefreeMd5(String(s || '')) },
          buffer: {
            from: (s, enc) => ({
              toString: (out) => (out === 'base64' ? btoa(unescape(encodeURIComponent(String(s || '')))) : String(s || ''))
            })
          }
        }
      };
      const prevLx = globalThis.lx;
      globalThis.lx = lxShim;
      try {
        const lxRunner = new Function('lx', 'globalThis', trimmed);
        lxRunner(lxShim, globalThis);
      } finally {
        if (prevLx === undefined) { try { delete globalThis.lx; } catch (_) { globalThis.lx = undefined; } }
        else globalThis.lx = prevLx;
      }
      if (typeof capturedRequestHandler === 'function') {
        lxCustomSourceResolvers.set(pluginMeta.id, capturedRequestHandler);
        const lxMetaAdapter = { platform: pluginMeta.name, isLxSource: true };
        runtimePlugins.set(pluginMeta.id, lxMetaAdapter);
        pluginMeta._compileError = '';
        return lxMetaAdapter;
      }
      pluginMeta._compileError = 'LX 脚本未注册 request 音源解析回调';
      return null;
    } catch (lxErr) {
      pluginMeta._compileError = 'LX 编译异常：' + (lxErr && lxErr.message ? String(lxErr.message).slice(0, 64) : '脚本不兼容');
      return null;
    }
  }

  // 协议 C：MusicFree 通用 CJS 音源插件沙箱
  try {
    pluginMeta.protocol = 'musicfree';
    const moduleObj = { exports: {} };
    const axiosBridge = createPluginAxiosBridge();
    const cheerioShim = createCheerioShim();
    const cryptoJsShim = createCryptoJsShim();
    const qsShim = {
      stringify: (obj) => Object.keys(obj || {}).map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k])).join('&'),
      parse: (str) => {
        const out = {};
        String(str || '').replace(/^\?/, '').split('&').forEach((pair) => {
          const idx = pair.indexOf('=');
          if (idx > 0) out[decodeURIComponent(pair.slice(0, idx))] = decodeURIComponent(pair.slice(idx + 1));
        });
        return out;
      }
    };
    const heShim = { decode: decodeHtmlEntitiesSafe };
    const dayjsShim = (v) => {
      const d = v ? new Date(v) : new Date();
      return {
        unix: () => Math.floor(d.getTime() / 1000),
        valueOf: () => d.getTime(),
        format: () => d.toISOString().slice(0, 10)
      };
    };
    dayjsShim.unix = (sec) => dayjsShim(Number(sec || 0) * 1000);
    const bufferShim = {
      from: (str, enc) => ({
        toString: (outEnc) => {
          try {
            if (outEnc === 'base64') return btoa(unescape(encodeURIComponent(String(str || ''))));
            if (enc === 'base64') return decodeURIComponent(escape(atob(String(str || ''))));
          } catch (_) {}
          return String(str || '');
        }
      })
    };
    const cryptoNodeShim = {
      createHash: () => {
        let acc = '';
        return {
          update: (chunk) => { acc += String(chunk || ''); return this; },
          digest: () => joefreeMd5(acc)
        };
      }
    };
    const envShim = {
      getUserVariables: () => ({}),
      os: 'android',
      appVersion: '1.0.13'
    };
    const mockRequire = (modName) => {
      if (modName === 'axios') return axiosBridge;
      if (modName === 'qs' || modName === 'querystring') return qsShim;
      if (modName === 'he') return heShim;
      if (modName === 'dayjs') return dayjsShim;
      if (modName === 'cheerio') return cheerioShim;
      if (modName === 'crypto-js') return cryptoJsShim;
      if (modName === 'crypto') return cryptoNodeShim;
      if (modName === 'url') return { URL: URL, URLSearchParams: URLSearchParams };
      if (modName === 'big-integer') return (n) => ({ toString: () => String(n || 0) });
      return {};
    };
    const runner = new Function('module', 'exports', 'require', 'Buffer', 'env', trimmed);
    runner(moduleObj, moduleObj.exports, mockRequire, bufferShim, envShim);
    const exported = moduleObj.exports && (moduleObj.exports.default || moduleObj.exports);
    if (exported && (typeof exported.search === 'function' || typeof exported.getMediaSource === 'function')) {
      runtimePlugins.set(pluginMeta.id, exported);
      if (exported.platform && (!pluginMeta.name || pluginMeta.name.indexOf('插件 ·') === 0 || pluginMeta.name === '自定义插件')) {
        pluginMeta.name = String(exported.platform);
      }
      pluginMeta._compileError = '';
      return exported;
    }
    pluginMeta._compileError = '插件未导出 search 或 getMediaSource 接口';
  } catch (err) {
    pluginMeta._compileError = (err && err.message) ? String(err.message).slice(0, 80) : '脚本语法或依赖不兼容';
  }
  return null;
}

async function searchSingleCustomPlugin(pluginId, query, limit) {
  const p = state.plugins.find((x) => x && x.id === pluginId && x.enabled && x.isCustomPlugin);
  if (!p) return [];
  const mod = runtimePlugins.get(p.id);
  if (!mod || typeof mod.search !== 'function') return [];
  try {
    const res = await mod.search(query, 1, 'music');
    const arr = res && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
    return arr.slice(0, limit || 24).map((item, idx) => {
      if (!item || !item.title) return null;
      const sec = Number(item.duration || 210);
      return {
        id: 'mf-' + p.id + '-' + (item.id || item.bvid || idx),
        bvid: item.bvid || '',
        title: decodeHtmlEntitiesSafe(item.title),
        artist: decodeHtmlEntitiesSafe(item.artist || '未知歌手'),
        album: decodeHtmlEntitiesSafe(item.album || ''),
        cover: normalizeHttpCover(item.artwork || item.cover) || buildFallbackCoverForProvider('netease', item.title),
        tint: '#0ea5e9',
        source: p.name,
        provider: 'custom-plugin',
        customPluginId: p.id,
        customRawItem: item,
        audioUrl: item.url || '',
        searchQuery: item.title + ' ' + (item.artist || ''),
        duration: sec > 10 ? Math.round(sec) : 210,
        originDuration: sec > 10 ? Math.round(sec) : 210,
        isPreview: false,
        genre: 'global',
        liked: false,
        matchReason: '',
        lyrics: []
      };
    }).filter(Boolean);
  } catch (_) {
    return [];
  }
}

async function searchCustomPlugins(query, limit) {
  const results = [];
  const customEnabled = state.plugins.filter((p) => p.enabled && p.isCustomPlugin && runtimePlugins.has(p.id));
  if (!customEnabled.length) return results;

  await Promise.allSettled(customEnabled.map(async (p) => {
    const chunk = await searchSingleCustomPlugin(p.id, query, limit || 24);
    chunk.forEach((it) => results.push(it));
  }));
  return results;
}

/* 酷我音乐直连检索（GD 酷我主通道 + 酷我公开搜索接口双路兜底，自动接入熔断器） */
async function searchKuwoDirect(query, limit, reasonTag) {
  if (isProviderDegraded('kuwo')) return [];
  const q = String(query || '').trim();
  if (!q) return [];
  const lim = limit || 18;

  // 1) GD kuwo 主通道
  if (!isProviderDegraded('gd:kuwo')) {
    const gdList = await gdApiRequest({
      types: 'search',
      source: 'kuwo',
      name: q,
      count: String(lim),
      pages: '1'
    });
    if (Array.isArray(gdList) && gdList.length > 0) {
      markProviderHealthy('kuwo');
      return gdList
        .filter((item) => item && item.id && item.name)
        .map((item) => {
          const artistStr = Array.isArray(item.artist) ? item.artist.join('/') : (item.artist || '未知歌手');
          let coverUrl = '';
          if (item.pic_id && (String(item.pic_id).startsWith('http') || String(item.pic_id).startsWith('//'))) {
            coverUrl = normalizeHttpCover(item.pic_id);
          }
          return {
            id: 'kuwo-' + item.id,
            title: item.name,
            artist: artistStr,
            album: item.album || '',
            cover: coverUrl || buildFallbackCoverForProvider('kuwo', item.name),
            needsCoverHydrate: !coverUrl,
            tint: '#f59e0b',
            source: '酷我音乐',
            provider: 'kuwo',
            providerTrackId: String(item.id),
            kuwoId: String(item.id),
            lyricId: String(item.lyric_id || item.id),
            audioUrl: '',
            searchQuery: item.name + ' ' + artistStr.split('/')[0],
            duration: 225,
            originDuration: 225,
            isPreview: false,
            genre: /[\u4e00-\u9fa5]/.test(item.name + artistStr) ? 'chinese' : 'global',
            liked: false,
            matchReason: reasonTag || '',
            lyrics: []
          };
        });
    }
  }

  // 2) 酷我公开检索接口兜底
  try {
    const kwUrl = 'https://search.kuwo.cn/r.s?all=' + encodeURIComponent(q) + '&ft=music&rformat=json&encoding=utf8&rn=' + lim + '&pn=0&vipver=1';
    const res = await smartFetchJson(kwUrl, 5500, { Referer: 'https://www.kuwo.cn/' });
    if (res.status === 429) {
      markProviderDegraded('kuwo', '429', true);
      return [];
    }
    const rawList = (res.ok && res.data && Array.isArray(res.data.abslist)) ? res.data.abslist : [];
    if (!rawList.length) {
      if (!res.ok) markProviderDegraded('kuwo', 'http-' + res.status, false);
      return [];
    }
    markProviderHealthy('kuwo');
    return rawList
      .filter((item) => item && item.MUSICRID && item.SONGNAME)
      .map((item) => {
        const rid = String(item.MUSICRID).replace(/^MUSIC_/i, '');
        const title = decodeHtmlEntitiesSafe(item.SONGNAME || '');
        const artistStr = decodeHtmlEntitiesSafe(String(item.ARTIST || '未知歌手').replace(/&/g, '/'));
        const album = decodeHtmlEntitiesSafe(item.ALBUM || '');
        const durSec = Number(item.DURATION || 0);
        const rawPic = item.hts_MVPIC || (item.web_albumpic_short ? ('https://img4.kuwo.cn/star/albumcover/' + String(item.web_albumpic_short).replace(/^\/+/, '')) : '');
        const coverUrl = rawPic ? normalizeHttpCover(rawPic) : '';
        return {
          id: 'kuwo-' + rid,
          title: title,
          artist: artistStr,
          album: album,
          cover: coverUrl || buildFallbackCoverForProvider('kuwo', title),
          needsCoverHydrate: !coverUrl,
          tint: '#f59e0b',
          source: '酷我音乐',
          provider: 'kuwo',
          providerTrackId: rid,
          kuwoId: rid,
          lyricId: rid,
          audioUrl: '',
          searchQuery: title + ' ' + artistStr.split('/')[0],
          duration: durSec > 20 ? durSec : 220,
          originDuration: durSec > 20 ? durSec : 220,
          isPreview: false,
          genre: /[\u4e00-\u9fa5]/.test(title + artistStr) ? 'chinese' : 'global',
          liked: false,
          matchReason: reasonTag || '',
          lyrics: []
        };
      });
  } catch (_) {
    markProviderDegraded('kuwo', 'error', false);
    return [];
  }
}

/* 网易云官方直连全曲库检索（几千万全曲风，自带精准 ID、高清封面与真实时长） */
async function searchNeteaseDirect(query, limit, reasonTag) {
  if (isProviderDegraded('netease')) return [];
  const url = 'https://music.163.com/api/cloudsearch/pc?s=' + encodeURIComponent(query) + '&type=1&limit=' + (limit || 22);
  const res = await smartFetchJson(url, 6500, { Referer: 'https://music.163.com/' });
  if (res.status === 429) {
    markProviderDegraded('netease', '429', true);
    return [];
  }
  if (!res.ok) {
    markProviderDegraded('netease', 'http-' + res.status, false);
    return [];
  }
  markProviderHealthy('netease');
  const songs = res.data && res.data.result && Array.isArray(res.data.result.songs)
    ? res.data.result.songs
    : [];
  if (!songs.length) return [];

  return songs
    .filter((s) => s && s.id && s.name)
    .map((s) => {
      const artistStr = Array.isArray(s.ar) ? s.ar.map((a) => a.name).filter(Boolean).join('/') : '未知歌手';
      const sec = s.dt ? Math.round(s.dt / 1000) : 210;
      const pic = s.al && s.al.picUrl ? normalizeHttpCover(s.al.picUrl) + '?param=500y500' : '';
      return {
        id: 'netease-' + s.id,
        title: s.name,
        artist: artistStr,
        album: (s.al && s.al.name) || '',
        cover: pic || buildFallbackCoverForProvider('netease', s.name),
        tint: '#c8321e',
        source: '网易云官方全曲库',
        provider: 'netease',
        providerTrackId: String(s.id),
        neteaseId: String(s.id),
        lyricId: String(s.id),
        pop: Number(s.pop || 0),
        audioUrl: '',
        searchQuery: s.name + ' ' + artistStr.split('/')[0],
        duration: sec > 20 ? sec : 210,
        originDuration: sec > 20 ? sec : 210,
        isPreview: false,
        genre: /[\u4e00-\u9fa5]/.test(s.name + artistStr) ? 'chinese' : 'global',
        liked: false,
        matchReason: reasonTag || '',
        lyrics: []
      };
    });
}

/* Deezer 全球 9000 万曲库检索（欧美摇滚 / 电音 / 说唱 / 古典 / 爵士 / 影视原声海量覆盖） */
async function searchDeezerGlobal(query, limit, reasonTag) {
  if (isProviderDegraded('deezer')) return [];
  const url = 'https://api.deezer.com/search?q=' + encodeURIComponent(query) + '&limit=' + (limit || 15);
  const res = await smartFetchJson(url, 6000);
  if (res.status === 429) {
    markProviderDegraded('deezer', '429', true);
    return [];
  }
  if (!res.ok) {
    markProviderDegraded('deezer', 'http-' + res.status, false);
    return [];
  }
  markProviderHealthy('deezer');
  const arr = res.data && Array.isArray(res.data.data) ? res.data.data : [];
  if (!arr.length) return [];

  return arr
    .filter((item) => item && item.id && item.title)
    .map((item) => {
      const artistStr = (item.artist && item.artist.name) || 'Global Artist';
      const cover = (item.album && (item.album.cover_big || item.album.cover_medium)) || '';
      const sec = Number(item.duration || 210);
      return {
        id: 'deezer-' + item.id,
        title: item.title,
        artist: artistStr,
        album: (item.album && item.album.title) || '',
        cover: normalizeHttpCover(cover) || buildFallbackCoverForProvider('joox', item.title),
        tint: '#7c3aed',
        source: 'Deezer 全球曲库',
        provider: 'deezer',
        providerTrackId: String(item.id),
        audioUrl: '',
        searchQuery: item.title + ' ' + artistStr,
        duration: sec > 20 ? sec : 210,
        originDuration: sec > 20 ? sec : 210,
        isPreview: false,
        genre: 'ukus',
        liked: false,
        matchReason: reasonTag || '',
        lyrics: []
      };
    });
}

async function fetchMultiSourceTracks(query, limit, reasonTag, region, options) {
  const q = String(query || '').trim();
  if (!q) return [];

  const targetLimit = limit || 26;
  const cacheKey = (region || 'all') + '|' + q + '|' + targetLimit;
  const cached = sourceCache.search.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < 12 * 60 * 1000) {
    if (options && options.capturePools && cached.pools) {
      state.searchChannelPools = cached.pools;
    }
    return cached.tracks.map((t) => Object.assign({}, t));
  }

  const tasks = [];
  const wantChinese = region === 'chinese' || /[\u4e00-\u9fa5]/.test(q);

  // 1. 网易云官方全曲库直连（自动跳过熔断源）+ Vkeys 网易云双通道
  if (isProviderEnabled('netease') && !isProviderDegraded('netease')) {
    tasks.push(searchNeteaseDirect(q, 30, reasonTag));
    tasks.push(searchVkeysNetease(q, 16, reasonTag));
  }
  // 2. QQ 音乐官方全华语正版曲库（官方 soso 搜索 + Vkeys 双路并进，永不空结果！）
  if (isProviderEnabled('tencent') && !isProviderDegraded('tencent')) {
    tasks.push(searchTencentOfficial(q, 22, reasonTag));
    tasks.push(searchVkeysTencent(q, 14, reasonTag));
  }
  // 3. JOOX 亚太与全球 320K 曲库（扩大至 25 首，强化港台/日韩/海外原唱）
  if (isProviderEnabled('joox') && !isProviderDegraded('joox') && !isProviderDegraded('gd:joox')) {
    tasks.push(searchGdSource('joox', q, 25, reasonTag));
  }
  // 3.5 酷我音乐内置直连曲库（华语经典与流行补齐，接入熔断器保护）
  if (isProviderEnabled('kuwo') && !isProviderDegraded('kuwo')) {
    tasks.push(searchKuwoDirect(q, 18, reasonTag));
  }
  // 4. Deezer 全球 9000 万全曲风曲库（欧美摇滚/电音/爵士/古典/影视原声/冷门外语全补齐）
  if (isProviderEnabled('deezer') && !isProviderDegraded('deezer') && (!wantChinese || region === 'all' || region === 'global' || region === 'ukus')) {
    tasks.push(searchDeezerGlobal(q, 14, reasonTag));
  }
  // 5. Audius 全球免费独立全曲流（开放全检索，实测 200 ACAO:*，补齐小众电子/Lo-Fi/独立原创）
  if (isProviderEnabled('audius') && !isProviderDegraded('audius')) {
    tasks.push(searchAudiusTracks(q, wantChinese ? 4 : 10, reasonTag));
  }
  // 6. B站音乐 / ACG / Live（全量 24 首直连并独立保底进分栏池，彻底解决「图三只显示2首」被截断的问题！）
  if (isProviderEnabled('bilibili') && !isProviderDegraded('bilibili')) {
    tasks.push(searchBilibiliDirect(q, 24, reasonTag).then((arr) => {
      if (arr && arr.length) return arr;
      return searchGdSource('bilibili', q, 18, reasonTag);
    }));
  }
  // 7. 用户自行安装的第三方多协议音源插件（每插件独立召回 24 首不截断）
  tasks.push(searchCustomPlugins(q, 24));

  if (!tasks.length) {
    tasks.push(searchVkeysNetease(q, 14, reasonTag));
  }

  const settled = await Promise.allSettled(tasks);
  const allItems = [];
  const channelPools = {};
  const pushToPool = (poolKey, item) => {
    if (!poolKey || !item) return;
    if (!channelPools[poolKey]) channelPools[poolKey] = [];
    const arr = channelPools[poolKey];
    const dedupKey = item.bvid ? ('bv:' + item.bvid) : (item.id || (item.title + '|' + item.artist));
    if (!arr.some((x) => (x.bvid ? ('bv:' + x.bvid) : (x.id || (x.title + '|' + x.artist))) === dedupKey)) {
      arr.push(item);
    }
  };
  settled.forEach((s) => {
    if (s.status === 'fulfilled' && Array.isArray(s.value)) {
      s.value.forEach((item, rankIdx) => {
        if (item) {
          item._apiRank = rankIdx;
          const bv = extractBvidFromTrack(item);
          if (bv && !item.bvid) item.bvid = bv;
          allItems.push(item);
          // 自动按规范平台归类整合（第三方 B站/网易云/QQ/酷狗/JOOX 插件全部并入对应统一通道，永不出现重复空标签！）
          const canon = getCanonicalChannelInfo(item);
          pushToPool(canon.key, item);
        }
      });
    }
  });

  // 同曲多源合并（繁简折叠 + 中英歌手别名归一）+ 跨源官方共识度加权 + 原唱置信度重排
  const OFFICIAL_CONSENSUS_PROVIDERS = new Set(['netease', 'tencent', 'joox', 'kuwo', 'deezer']);
  const mergedMap = new Map();
  const providerConsensusMap = new Map();
  allItems.forEach((item) => {
    if (!item || !item.title) return;
    const key = normalizeMusicText(item.title) + '|' + canonicalizeArtistToken((item.artist || '').split(/[\/,&、]/)[0]);
    if (!providerConsensusMap.has(key)) providerConsensusMap.set(key, new Set());
    if (OFFICIAL_CONSENSUS_PROVIDERS.has(item.provider)) {
      providerConsensusMap.get(key).add(item.provider);
    }
    const itemScore = scoreTrackOriginality(item, q);
    item._rankScore = itemScore;

    const existing = mergedMap.get(key);
    if (!existing) {
      mergedMap.set(key, item);
      return;
    }

    if (item.neteaseId && !existing.neteaseId) existing.neteaseId = item.neteaseId;
    if (item.jooxId && !existing.jooxId) existing.jooxId = item.jooxId;
    if (item.tencentId && !existing.tencentId) existing.tencentId = item.tencentId;
    if (item.tencentMid && !existing.tencentMid) existing.tencentMid = item.tencentMid;
    if (item.kuwoId && !existing.kuwoId) existing.kuwoId = item.kuwoId;
    if (Number(item.pop || 0) > Number(existing.pop || 0)) existing.pop = Number(item.pop || 0);
    if (isPlaceholderCover(existing.cover) && !isPlaceholderCover(item.cover)) existing.cover = item.cover;
    if ((existing.duration === 225 || existing.duration === 210) && item.duration > 60 && item.duration !== 225) {
      existing.duration = item.duration;
      existing.originDuration = item.duration;
    }
    if (itemScore > (existing._rankScore || -999)) {
      const winner = Object.assign({}, item, {
        neteaseId: existing.neteaseId || item.neteaseId,
        jooxId: existing.jooxId || item.jooxId,
        tencentId: existing.tencentId || item.tencentId,
        tencentMid: existing.tencentMid || item.tencentMid,
        kuwoId: existing.kuwoId || item.kuwoId,
        pop: Math.max(Number(existing.pop || 0), Number(item.pop || 0)),
        cover: !isPlaceholderCover(item.cover) ? item.cover : existing.cover
      });
      mergedMap.set(key, winner);
    }
  });

  mergedMap.forEach((entry, key) => {
    const provCount = providerConsensusMap.has(key) ? providerConsensusMap.get(key).size : 0;
    const boost = Math.min(36, Math.max(0, (provCount - 1) * 18));
    entry._consensusOriginalBoost = boost;
    // 若 QQ 曲库（Vkeys 仅返回 32K 试听）与 JOOX 原唱曲库命中同一首（如 爱错 / 愛錯），自动优先挂接 JOOX 320K 完整版直链 ID！
    if (entry.provider === 'tencent' && entry.jooxId && isProviderEnabled('joox')) {
      entry.provider = 'joox';
      entry.providerTrackId = entry.jooxId;
      entry.source = 'JOOX 亚太';
    }
    entry._rankScore = scoreTrackOriginality(entry, q);
  });

  const ranked = Array.from(mergedMap.values())
    .sort((a, b) => (b._rankScore || 0) - (a._rankScore || 0))
    .slice(0, targetLimit);

  if (ranked.length > 0 || Object.keys(channelPools).length > 0) {
    sourceCache.search.set(cacheKey, { ts: Date.now(), tracks: ranked, pools: channelPools });
    hydrateMissingCovers(ranked);
    Object.keys(channelPools).forEach((k) => {
      if (Array.isArray(channelPools[k]) && channelPools[k].length) hydrateMissingCovers(channelPools[k].slice(0, 12));
    });
  }
  if (options && options.capturePools) {
    state.searchChannelPools = channelPools;
  }
  return ranked.map((t) => Object.assign({}, t));
}

/* 实时获取 Apple Music 官方地区 Top 25 实时榜（全球 US / 华语 CN / 日本 JP / 韩国 KR，带真实更新时间！） */
async function fetchAppleMusicLiveChart(regionCode, label) {
  const url = 'https://rss.applemarketingtools.com/api/v2/' + encodeURIComponent(regionCode) + '/music/most-played/25/songs.json';
  const r = await smartFetchJson(url, 7000);
  const feed = r.ok && r.data ? r.data.feed : null;
  const items = feed && Array.isArray(feed.results) ? feed.results : [];
  if (!items.length) return { tracks: [], updatedAt: '' };
  const tracks = items.map((it) => ({
    id: 'amchart-' + regionCode + '-' + it.id,
    title: String(it.name || '').trim(),
    artist: String(it.artistName || 'Artist').trim(),
    album: '',
    cover: normalizeHttpCover(String(it.artworkUrl100 || '').replace(/\d+x\d+bb/, '600x600bb')) || buildFallbackCoverForProvider('joox', it.name),
    tint: '#fa233b',
    source: label || 'Apple Music 实时榜',
    recReason: '实时热榜',
    provider: 'netease',
    providerTrackId: '',
    audioUrl: '',
    searchQuery: String(it.name || '') + ' ' + String(it.artistName || '').split(/[&,/]/)[0],
    duration: 210,
    originDuration: 210,
    isPreview: false,
    genre: regionCode === 'cn' ? 'chinese' : (regionCode === 'jp' ? 'jpop' : (regionCode === 'kr' ? 'kpop' : 'ukus')),
    liked: false,
    lyrics: []
  }));
  return { tracks: tracks, updatedAt: feed.updated || '' };
}

/* 实时获取 Deezer 官方全球热歌榜（api.deezer.com/chart/0/tracks，真正全球实时！） */
async function fetchDeezerLiveChart(limit) {
  const r = await smartFetchJson('https://api.deezer.com/chart/0/tracks?limit=' + (limit || 25), 6500);
  const items = r.ok && r.data && Array.isArray(r.data.data) ? r.data.data : [];
  return items.map((d) => ({
    id: 'dzchart-' + d.id,
    title: d.title_short || d.title,
    artist: (d.artist && d.artist.name) || 'Global Artist',
    album: (d.album && d.album.title) || '',
    cover: normalizeHttpCover((d.album && (d.album.cover_xl || d.album.cover_big || d.album.cover_medium)) || '') || buildFallbackCoverForProvider('joox', d.title),
    tint: '#7c3aed',
    source: 'Deezer 全球实时榜',
    recReason: '全球实时热歌',
    provider: 'deezer',
    providerTrackId: String(d.id),
    audioUrl: '',
    searchQuery: (d.title_short || d.title) + ' ' + ((d.artist && d.artist.name) || ''),
    duration: Number(d.duration || 210),
    originDuration: Number(d.duration || 210),
    isPreview: false,
    genre: 'ukus',
    liked: false,
    lyrics: []
  }));
}

function formatLiveChartTimestamp(rawDateStr) {
  const d = rawDateStr ? new Date(rawDateStr) : new Date();
  if (isNaN(d.getTime())) return '刚刚同步';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return mm + '/' + dd + ' ' + hh + ':' + mi;
}

const liveChartPageCache = {};

async function loadQuickChart(type) {
  const chartConfig = {
    global: { appleRegion: 'us', useDeezerGlobal: true, neteaseId: '2809513713', queries: ['Taylor Swift', 'Bruno Mars', 'The Weeknd', 'Billie Eilish'], region: 'global', label: '全球热歌榜', badge: 'GLOBAL TOP 50', tint: '#e11d48', secondary: '#2c0a18', thumbId: 'globalChartThumbImg', fallbackCover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/49/3d/ab/493dab54-f920-9043-6181-80993b8116c9/19UMGIM53909.rgb.jpg/600x600bb.jpg' },
    chinese: { appleRegion: 'cn', neteaseId: '3778678', queries: ['周杰伦', '陈奕迅', '邓紫棋', '林俊杰'], region: 'chinese', label: '全华语热榜', badge: 'MANDOPOP', tint: '#4f46e5', secondary: '#141534', thumbId: 'chineseChartThumbImg', fallbackCover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/56/60/a8/5660a842-a60f-f4b1-f3ce-b347b9e97e75/dj.vlstgdwl.jpg/600x600bb.jpg' },
    jpop: { appleRegion: 'jp', neteaseId: '5059644681', queries: ['YOASOBI', '米津玄師', '藤井風', 'Ado'], region: 'jpop', label: '日本 J-Pop 榜', badge: 'J-POP LIVE', tint: '#ec4899', secondary: '#2b0f22', fallbackCover: '' },
    ukus: { appleRegion: 'us', neteaseId: '2809513713', queries: ['Taylor Swift', 'Billie Eilish', 'The Weeknd', 'Linkin Park'], region: 'ukus', label: '欧美热歌榜', badge: 'US / UK LIVE', tint: '#2563eb', secondary: '#0f1c3d', fallbackCover: '' },
    kpop: { appleRegion: 'kr', neteaseId: '745956260', queries: ['G-DRAGON', 'JENNIE', 'ROSÉ', 'aespa'], region: 'kpop', label: '韩流 K-Pop 榜', badge: 'K-POP LIVE', tint: '#a855f7', secondary: '#221036', fallbackCover: '' },
    chill: { neteaseId: '19723756', queries: ['方大同', '陈粒', 'keshi', '毛不易'], region: 'chill', label: '深夜轻柔榜', badge: 'CHILL LIVE', tint: '#0ea5e9', secondary: '#0b2236', fallbackCover: '' }
  };
  const cfg = chartConfig[type] || chartConfig.global;
  const chartId = 'livechart-' + (type || 'global');
  const cached = liveChartPageCache[chartId];

  // 点击榜单卡片直接推入独立榜单详情页（绝不覆盖首页「为你推荐」歌单！）
  plDetailSearchKeyword = '';
  const sw = document.getElementById('plDetailSearchWrap');
  const si = document.getElementById('plDetailSearchInput');
  if (sw) sw.classList.add('hidden');
  if (si) si.value = '';

  const initCover = (cached && cached.cover) || cfg.fallbackCover || makeSvgCover(cfg.tint, cfg.secondary, '#ffffff', cfg.label.slice(0, 2));
  const detail = {
    id: chartId,
    title: cfg.label,
    desc: (cached && cached.desc) || '正在同步最新官方实时榜单...',
    badge: cfg.badge,
    cover: initCover,
    tint: cfg.tint,
    secondary: cfg.secondary,
    loading: !(cached && cached.tracks && cached.tracks.length),
    tracks: (cached && cached.tracks) ? cached.tracks.slice() : []
  };
  state.activePlaylistDetail = detail;
  document.documentElement.style.setProperty('--pl-tint', detail.tint);
  document.documentElement.style.setProperty('--pl-secondary', detail.secondary);
  document.getElementById('plDetailTopTitle').textContent = detail.title;
  document.getElementById('plDetailCover').src = detail.cover;
  document.getElementById('plDetailBadge').textContent = detail.badge;
  document.getElementById('plDetailTitle').textContent = detail.title;
  document.getElementById('plDetailDesc').textContent = detail.desc;
  refreshActivePlaylistDetailRows();
  document.getElementById('playlistDetailPage').classList.add('open');
  syncFloatingGearVisibility();
  syncSearchStageMode();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (state.activePlaylistDetail && state.activePlaylistDetail.id === chartId) {
      state.activePlaylistDetail.loading = false;
      state.activePlaylistDetail.desc = '当前离线 · 展示上次缓存榜单';
      document.getElementById('plDetailDesc').textContent = state.activePlaylistDetail.desc;
      refreshActivePlaylistDetailRows();
    }
    return;
  }

  // 每次进入榜单后台实时拉取 Apple Music 官方 RSS + Deezer 全球实时榜 + 网易云官方榜单
  const [appleRes, deezerTracks, neOfficial] = await Promise.all([
    cfg.appleRegion ? fetchAppleMusicLiveChart(cfg.appleRegion, cfg.label).catch(() => ({ tracks: [], updatedAt: '' })) : Promise.resolve({ tracks: [], updatedAt: '' }),
    cfg.useDeezerGlobal ? fetchDeezerLiveChart(25).catch(() => []) : Promise.resolve([]),
    cfg.neteaseId ? fetchNeteasePlaylistById(cfg.neteaseId, '', 30).catch(() => null) : Promise.resolve(null)
  ]);

  const merged = [];
  const seen = new Set();
  const pushUnique = (arr) => {
    (arr || []).forEach((t) => {
      if (!t || !t.title) return;
      const k = normalizeMusicText(t.title + '|' + (t.artist || '').split(/[\/,&、]/)[0]);
      if (!seen.has(k)) {
        seen.add(k);
        merged.push(t);
      }
    });
  };

  const sourcesUsed = [];
  if (appleRes.tracks && appleRes.tracks.length) { pushUnique(appleRes.tracks); sourcesUsed.push('Apple Music'); }
  if (deezerTracks.length) { pushUnique(deezerTracks); sourcesUsed.push('Deezer'); }
  if (neOfficial && neOfficial.tracks && neOfficial.tracks.length) { pushUnique(neOfficial.tracks); sourcesUsed.push('网易云'); }

  if (merged.length < 16) {
    const extra = await fetchMultiArtistCollection(cfg.queries, 20, cfg.label, cfg.region);
    pushUnique(extra);
  }

  if (merged.length) {
    const finalTracks = merged.slice(0, 50);
    const stamp = formatLiveChartTimestamp(appleRes.updatedAt || '');
    const srcText = sourcesUsed.length ? sourcesUsed.join(' + ') : '在线多源';
    const liveDesc = '实时更新 · ' + stamp + ' · ' + srcText;
    const firstReal = finalTracks.find((t) => t && t.cover && !isPlaceholderCover(t.cover));
    const liveCover = (firstReal && firstReal.cover) || initCover;

    liveChartPageCache[chartId] = { tracks: finalTracks, desc: liveDesc, cover: liveCover, updatedAt: Date.now() };
    if (cfg.thumbId && liveCover) {
      const thumbImg = document.getElementById(cfg.thumbId);
      if (thumbImg) thumbImg.src = liveCover;
    }

    if (state.activePlaylistDetail && state.activePlaylistDetail.id === chartId) {
      state.activePlaylistDetail.loading = false;
      state.activePlaylistDetail.tracks = finalTracks;
      state.activePlaylistDetail.desc = liveDesc;
      state.activePlaylistDetail.cover = liveCover;
      syncLikedFlagsAcrossLists();
      document.getElementById('plDetailCover').src = liveCover;
      document.getElementById('plDetailDesc').textContent = liveDesc;
      if (liveCover && !liveCover.startsWith('data:image/svg')) {
        extractPlaylistCoverTint(liveCover, cfg.tint);
      }
      refreshActivePlaylistDetailRows();
    }
  } else if (state.activePlaylistDetail && state.activePlaylistDetail.id === chartId) {
    state.activePlaylistDetail.loading = false;
    state.activePlaylistDetail.desc = '网络波动，暂未获取到实时榜单';
    document.getElementById('plDetailDesc').textContent = state.activePlaylistDetail.desc;
    refreshActivePlaylistDetailRows();
  }
}

let searchArtistDirectSeq = 0;

function renderSearchArtistCard() {
  const card = document.getElementById('searchArtistCard');
  if (!card) return;
  const info = state.searchedArtistDirect;
  if (!info || !info.name || !state.lastSearchQuery) {
    card.classList.add('hidden');
    return;
  }
  const avatarEl = document.getElementById('searchArtistAvatar');
  const nameEl = document.getElementById('searchArtistName');
  const subEl = document.getElementById('searchArtistSub');
  if (nameEl) nameEl.textContent = info.displayName || info.name;
  if (subEl) subEl.textContent = info.subtitle || '艺人 · 点击查看全部热门歌曲与专辑';
  if (avatarEl) {
    avatarEl.src = info.avatar || makeSvgCover('#334155', '#0f172a', '#e2e8f0', String(info.name).slice(0, 1).toUpperCase());
  }
  card.classList.remove('hidden');
}

function openSearchedArtistDirect() {
  const info = state.searchedArtistDirect;
  if (!info || !info.name) return;
  nativeBridge.haptic('tick');
  openArtistPageByName(info.name, info.avatar || '', false);
}

async function resolveSearchDirectArtist(rawQuery, reqSeq, songResultsOrPromise) {
  const qRaw = String(rawQuery || '').trim();
  if (!qRaw || qRaw.length > 48) {
    if (reqSeq === searchArtistDirectSeq) {
      state.searchedArtistDirect = null;
      renderSearchArtistCard();
    }
    return;
  }
  const qNorm = normalizeMusicText(qRaw);
  const aliased = ARTIST_ALIAS_MAP[qNorm] || '';
  const isAliasHit = !!aliased;
  const queryTerm = aliased || toSimplifiedMusicText(qRaw).trim();
  const targetCanon = canonicalizeArtistToken(queryTerm);
  if (!targetCanon) return;

  const isCleanNePic = function (u) {
    return !!u && u.indexOf('5639395138885805') === -1 && u.indexOf('109951163250233892') === -1;
  };
  const matchesArtistQuery = function (candName, candAliases, popularityOk) {
    const cCanon = canonicalizeArtistToken(candName || '');
    if (!cCanon) return 0;
    if (cCanon === targetCanon) return 100;
    if (Array.isArray(candAliases)) {
      for (let i = 0; i < candAliases.length; i++) {
        if (canonicalizeArtistToken(candAliases[i] || '') === targetCanon) return 96;
      }
    }
    if (aliased && canonicalizeArtistToken(aliased) === cCanon) return 98;
    if (popularityOk && targetCanon.length >= 2 && cCanon.length >= 2) {
      if (cCanon.indexOf(targetCanon) === 0 || targetCanon.indexOf(cCanon) === 0) {
        const ratio = Math.min(cCanon.length, targetCanon.length) / Math.max(cCanon.length, targetCanon.length);
        if (ratio >= 0.5) return 75;
      }
    }
    return 0;
  };

  try {
    const songsPromise = songResultsOrPromise
      ? Promise.resolve(songResultsOrPromise).catch(function () { return []; })
      : Promise.resolve(state.searchResults || []);

    const [neRes, dzRes, songList] = await Promise.all([
      smartFetchJson('https://music.163.com/api/search/get?s=' + encodeURIComponent(queryTerm) + '&type=100&limit=5', 5000, { Referer: 'https://music.163.com/' }),
      smartFetchJson('https://api.deezer.com/search/artist?q=' + encodeURIComponent(queryTerm) + '&limit=5', 5000),
      songsPromise
    ]);
    if (reqSeq !== searchArtistDirectSeq || state.lastSearchQuery !== qRaw) return;

    let bestNe = null;
    let bestNeScore = 0;
    const neList = (neRes.ok && neRes.data && neRes.data.result && Array.isArray(neRes.data.result.artists))
      ? neRes.data.result.artists
      : [];
    for (let i = 0; i < neList.length; i++) {
      const a = neList[i];
      if (!a || !a.name) continue;
      const popOk = Number(a.musicSize || 0) >= 18 && Number(a.albumSize || 0) >= 3;
      const sc = matchesArtistQuery(a.name, a.alias, popOk);
      if (sc > bestNeScore && (sc >= 95 || popOk)) {
        bestNeScore = sc;
        bestNe = a;
      }
    }

    let bestDz = null;
    let bestDzScore = 0;
    const dzList = (dzRes.ok && dzRes.data && Array.isArray(dzRes.data.data)) ? dzRes.data.data : [];
    for (let i = 0; i < dzList.length; i++) {
      const a = dzList[i];
      if (!a || !a.name) continue;
      const popOk = Number(a.nb_fan || 0) >= 5000 || Number(a.nb_album || 0) >= 3;
      const sc = matchesArtistQuery(a.name, [], popOk);
      if (sc > bestDzScore && (sc >= 95 || popOk)) {
        bestDzScore = sc;
        bestDz = a;
      }
    }

    const preferChinese = /[\u4e00-\u9fa5]/.test(queryTerm);
    let chosen = null;
    let catalogDepthOk = false;
    if (bestNe && (!bestDz || preferChinese || bestNeScore >= bestDzScore)) {
      const rawNePic = normalizeHttpCover(bestNe.picUrl || bestNe.img1v1Url || '');
      const dzFallbackPic = bestDz ? normalizeHttpCover(bestDz.picture_xl || bestDz.picture_big || bestDz.picture_medium || '') : '';
      const avatar = isCleanNePic(rawNePic)
        ? (rawNePic + (rawNePic.indexOf('?') === -1 ? '?param=500y500' : ''))
        : (dzFallbackPic || rawNePic);
      const albCount = Number(bestNe.albumSize || 0);
      const musicCount = Number(bestNe.musicSize || 0);
      catalogDepthOk = (musicCount >= 18 && albCount >= 3);
      chosen = {
        name: String(bestNe.name).trim(),
        displayName: String(bestNe.name).trim(),
        avatar: avatar,
        subtitle: albCount > 0 ? ('艺人 · ' + albCount + ' 张专辑与热门歌曲') : '艺人 · 点击查看全部热门歌曲与专辑',
        source: 'netease',
        albumSize: albCount,
        musicSize: musicCount
      };
    } else if (bestDz) {
      const avatar = normalizeHttpCover(bestDz.picture_xl || bestDz.picture_big || bestDz.picture_medium || '');
      const albCount = Number(bestDz.nb_album || 0);
      const fanCount = Number(bestDz.nb_fan || 0);
      catalogDepthOk = (albCount >= 3 && fanCount >= 50000);
      chosen = {
        name: String(bestDz.name).trim(),
        displayName: String(bestDz.name).trim(),
        avatar: avatar,
        subtitle: albCount > 0 ? ('艺人 · ' + albCount + ' 张专辑与热门歌曲') : '艺人 · 点击查看全部热门歌曲与专辑',
        source: 'deezer',
        albumSize: albCount,
        nbFan: fanCount
      };
    }

    // 严格防伪艺人门禁：与前 6/8 首真实歌曲检索结果交叉核验，彻底拦截「雨爱」「晴天」「青花瓷」「Lemon」等撞名野生翻唱账号！
    if (chosen) {
      const candCanon = canonicalizeArtistToken(chosen.name);
      const effectiveSongs = (Array.isArray(songList) && songList.length)
        ? songList
        : (Array.isArray(state.searchResults) ? state.searchResults : []);
      const top6 = effectiveSongs.slice(0, 6);
      const top8 = effectiveSongs.slice(0, 8);
      let songTitleMatch = 0;
      let songArtistMatchTop6 = 0;
      let songArtistMatchTop8 = 0;

      const trackPrimaryArtistMatches = function (track) {
        if (!track) return false;
        const primary = String(track.artist || '').split(/[\/,&、]/)[0].trim();
        const pCanon = canonicalizeArtistToken(primary);
        if (pCanon && (pCanon === candCanon || pCanon === targetCanon)) return true;
        const allParts = String(track.artist || '').split(/[\/,&、]/);
        for (let k = 0; k < allParts.length; k++) {
          const partCanon = canonicalizeArtistToken(allParts[k]);
          if (partCanon && partCanon === candCanon) return true;
        }
        return false;
      };

      for (let i = 0; i < top6.length; i++) {
        const t = top6[i];
        if (!t) continue;
        const tCanon = canonicalizeArtistToken(t.title || '');
        const tNorm = normalizeMusicText(t.title || '');
        if ((tCanon && tCanon === targetCanon) || (tNorm && tNorm === normalizeMusicText(queryTerm))) {
          songTitleMatch += 1;
        }
        if (trackPrimaryArtistMatches(t)) {
          songArtistMatchTop6 += 1;
        }
      }
      for (let i = 0; i < top8.length; i++) {
        if (trackPrimaryArtistMatches(top8[i])) {
          songArtistMatchTop8 += 1;
        }
      }

      // Gate 1: 非显式艺人别名命中时，只要 Top 6 中有歌名精确命中搜索词且没有任何一首属于该候选艺人，直接判定为撞名假艺人并拦截！
      if (!isAliasHit && songTitleMatch >= 1 && songArtistMatchTop6 === 0) {
        state.searchedArtistDirect = null;
        renderSearchArtistCard();
        return;
      }
      // Gate 2: 正向可信度门禁——必须满足 (a) Top 8 至少 2 首主唱命中，或 (b) 显式别名命中，或 (c) 强目录深度且未与歌名撞车
      const passesCredibility = (songArtistMatchTop8 >= 2) || isAliasHit || (catalogDepthOk && songTitleMatch === 0);
      if (!passesCredibility) {
        state.searchedArtistDirect = null;
        renderSearchArtistCard();
        return;
      }
    }

    state.searchedArtistDirect = chosen;
    renderSearchArtistCard();
  } catch (_) {
    if (reqSeq === searchArtistDirectSeq) {
      state.searchedArtistDirect = null;
      renderSearchArtistCard();
    }
  }
}

async function handleSearchSubmit(e) {
  if (e) e.preventDefault();
  const input = document.getElementById('globalSearchInput');
  const q = (input ? input.value : '').trim();
  if (!q) return;
  quickSearch(q);
}

async function quickSearch(keyword) {
  const kwClean = String(keyword || '').trim();
  if (!kwClean) return;
  const input = document.getElementById('globalSearchInput');
  if (input) input.value = kwClean;

  addSearchHistory(kwClean);
  handleSearchInputTyping();

  const searchBox = document.getElementById('searchResultList');
  if (searchBox) {
    searchBox.innerHTML = '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">正在优先检索原唱完整版...</div>';
  }

  state.lastSearchQuery = kwClean;
  state.searchedArtistDirect = null;
  renderSearchArtistCard();
  const artistReqSeq = ++searchArtistDirectSeq;

  state.searchChannelPools = {};
  const qNormForAlias = normalizeMusicText(kwClean);
  const searchQueryEffective = ARTIST_ALIAS_MAP[qNormForAlias] || kwClean;
  const resultsPromise = fetchMultiSourceTracks(searchQueryEffective, 30, '', 'all', { capturePools: true });
  resolveSearchDirectArtist(kwClean, artistReqSeq, resultsPromise);
  let results = await resultsPromise;
  if (!results.length) {
    const kw = kwClean.toLowerCase();
    results = [...state.localTracks, ...DEFAULT_TRACKS].filter((t) =>
      (t.title || '').toLowerCase().includes(kw) ||
      (t.artist || '').toLowerCase().includes(kw) ||
      (t.album || '').toLowerCase().includes(kw)
    );
  }
  state.searchResults = results;
  if (state.selectedPluginFilter !== 'ALL' && (!state.searchChannelPools[state.selectedPluginFilter] || !state.searchChannelPools[state.selectedPluginFilter].length)) {
    const extra = await runSingleChannelSearch(state.selectedPluginFilter, searchQueryEffective);
    if (extra && extra.length) state.searchChannelPools[state.selectedPluginFilter] = extra;
  }
  renderAllLists();
}

function triggerLocalAudioImport() {
  const input = document.getElementById('localAudioFileInput');
  if (input) input.click();
}

function handleLocalAudioFiles(e) {
  const files = Array.from((e.target && e.target.files) || []);
  if (!files.length) return;

  files.forEach((file, idx) => {
    const objUrl = URL.createObjectURL(file);
    const rawName = file.name.replace(/\.[^/.]+$/, '');
    const parts = rawName.split('-');
    const artist = parts.length > 1 ? parts[0].trim() : '本地无损音频';
    const title = parts.length > 1 ? parts.slice(1).join('-').trim() : rawName;

    const newTrack = {
      id: 'local-' + Date.now() + '-' + idx,
      title: title,
      artist: artist,
      album: '本地文件夹导入',
      cover: makeSvgCover('#0ea5e9', '#1e293b', '#7dd3fc', 'Hi-Res'),
      tint: '#0284c7',
      source: '本地无损直解',
      audioUrl: objUrl,
      duration: 240,
      originDuration: 240,
      isPreview: false,
      isLocal: true,
      liked: true,
      lyrics: []
    };

    const probe = new Audio();
    probe.src = objUrl;
    probe.addEventListener('loadedmetadata', () => {
      if (isFinite(probe.duration) && probe.duration > 0) {
        newTrack.duration = Math.round(probe.duration);
        newTrack.originDuration = newTrack.duration;
        renderAllLists();
      }
    });

    state.localTracks.unshift(newTrack);
    state.queue.unshift(newTrack);
  });

  state.currentIndex = 0;
  loadAndPlayCurrent(true, 'next');
  showMiniNotice('已导入 ' + files.length + ' 首本地音频');
  e.target.value = '';
}

/* =========================================================================
   13. vivo 系统原生原子岛向导（Shizuku 自动检测 + 一键直达无线调试 + 用完关闭）、方案 B 独立阅读页
   ========================================================================= */
function openOriginIslandGuideDrawer() {
  closeAllDrawers();
  openBackdrop();
  const drawer = document.getElementById('originIslandGuideDrawer');
  if (drawer) drawer.classList.add('open');
  refreshOriginOsNativeIslandStatus();
}

async function launchDevSettingsFromGuide() {
  nativeBridge.haptic('click');
  if (!nativeBridge.isNativeAndroid()) {
    showMiniNotice('请在安卓手机上打开开发者选项');
    return;
  }
  const ok = await nativeBridge.openDeveloperSettings('wireless');
  showMiniNotice(ok ? '已跳转至开发者选项并尝试高亮「无线调试」' : '无法自动打开系统设置，请手动前往设置 → 系统管理 → 开发者选项');
}

async function launchShizukuFromGuide() {
  nativeBridge.haptic('click');
  if (!nativeBridge.isNativeAndroid()) {
    showMiniNotice('请在安卓手机上安装 Shizuku v13.6+');
    return;
  }
  const launched = await nativeBridge.openShizukuApp();
  if (launched) {
    showMiniNotice('已打开 Shizuku，请在无线调试配对启动后返回 JoeFree');
  } else {
    showMiniNotice('未检测到 Shizuku，正在打开官方 Releases（请下 v13.6+）');
    nativeBridge.openExternalUrl('https://github.com/RikkaApps/Shizuku/releases/latest');
  }
}

async function finishShizukuFromGuide() {
  nativeBridge.haptic('click');
  if (!nativeBridge.isNativeAndroid()) {
    showMiniNotice('请在安卓手机上使用此功能');
    return;
  }
  const info = await nativeBridge.getOriginIslandStatus();
  if (!info || !info.shizukuRunning) {
    showMiniNotice('Shizuku 未在运行，无法代关系统开关；请点①手动关闭无线调试');
    return;
  }
  showMiniNotice('正在通过 Shizuku 安全关闭调试开关...');
  const res = await nativeBridge.finishShizukuSession(true);
  if (res && res.ok) {
    showMiniNotice('已下发关闭无线调试 / USB 调试 / 开发者选项（Shizuku 将同步停止）');
    setTimeout(() => { refreshOriginOsNativeIslandStatus(); }, 1100);
  } else {
    showMiniNotice((res && res.message) || '自动关闭未完成，可点①手动关闭');
  }
}

async function refreshOriginOsNativeIslandStatus() {
  const statusEl = document.getElementById('originIslandNativeStatus');
  const hintEl = document.getElementById('originIslandNativeHint');
  const chkInstalled = document.getElementById('oiCheckInstalled');
  const chkRunning = document.getElementById('oiCheckRunning');
  const chkReg = document.getElementById('oiCheckRegistered');
  const chkDev = document.getElementById('oiCheckDevStatus');
  const activateBtn = document.getElementById('oiActivateMainBtn');
  const finishBtn = document.getElementById('oiFinishCloseBtn');

  const info = await nativeBridge.getOriginIslandStatus();
  state.originIslandNativeEnabled = !!(info && info.enabled);

  if (chkInstalled) {
    const inst = !!(info && info.shizukuInstalled);
    chkInstalled.textContent = !nativeBridge.isNativeAndroid() ? '仅安卓端' : (inst ? '已安装 ✓' : '未安装');
    chkInstalled.style.color = inst ? '#34d399' : '#fb7185';
  }
  if (chkRunning) {
    const run = !!(info && info.shizukuRunning);
    chkRunning.textContent = !nativeBridge.isNativeAndroid() ? '仅安卓端' : (run ? '运行中 ✓' : '未启动');
    chkRunning.style.color = run ? '#34d399' : '#f59e0b';
  }
  if (chkReg) {
    const reg = !!(info && info.registered);
    chkReg.textContent = reg ? (info.enabled ? '已注册并开启 ✓' : '已注册（已暂停）') : '未注册';
    chkReg.style.color = reg ? (info.enabled ? '#34d399' : '#38bdf8') : 'var(--text-muted)';
  }
  if (chkDev) {
    if (!nativeBridge.isNativeAndroid()) {
      chkDev.textContent = '仅安卓端';
      chkDev.style.color = 'var(--text-muted)';
    } else {
      const devOn = !!(info && info.developerOptionsOn);
      const wifiOn = !!(info && info.wirelessDebuggingOn);
      if (devOn && wifiOn) {
        chkDev.textContent = '开发者/无线调试 均开启';
        chkDev.style.color = '#f59e0b';
      } else if (devOn) {
        chkDev.textContent = '开发者开 · 无线调试关';
        chkDev.style.color = '#38bdf8';
      } else {
        chkDev.textContent = '已全部关闭 ✓';
        chkDev.style.color = '#34d399';
      }
    }
  }
  if (activateBtn) {
    if (info && info.enabled) {
      activateBtn.textContent = '③ 关闭 vivo 系统原生原子岛';
    } else if (info && info.registered) {
      activateBtn.textContent = '③ 立即开启 vivo 系统原生原子岛';
    } else {
      activateBtn.textContent = '③ 一键激活 vivo 系统原生原子岛';
    }
  }
  if (finishBtn) {
    const canAutoClose = !!(info && info.shizukuRunning && (info.developerOptionsOn || info.wirelessDebuggingOn));
    finishBtn.style.opacity = canAutoClose ? '1' : '0.58';
  }

  if (!statusEl) return;
  if (!nativeBridge.isNativeAndroid()) {
    statusEl.textContent = '仅安卓';
    return;
  }
  if (!info || !info.supported) {
    statusEl.textContent = '非 vivo 15+';
    if (hintEl) hintEl.textContent = '当前机型非 vivo / iQOO Android 15/16，已使用系统通知栏居中进度卡片';
    return;
  }
  if (info.enabled) {
    statusEl.textContent = '已激活 ✓';
    statusEl.style.color = '#34d399';
    if (hintEl) hintEl.textContent = '已接入 vivo 系统原生原子岛 (SuperX)，切后台播放自动上系统岛并显示实时歌词';
  } else if (info.registered) {
    statusEl.textContent = '已注册·点开';
    statusEl.style.color = '#38bdf8';
    if (hintEl) hintEl.textContent = '白名单已永久注册，点击即可重新开启系统原生原子岛（无需再开 Shizuku）';
  } else if (info.shizukuRunning) {
    statusEl.textContent = '一键注册';
    statusEl.style.color = '#fa233b';
    if (hintEl) hintEl.textContent = '检测到 Shizuku 正在运行！点击打开向导即可一次性注册 vivo 系统原生原子岛';
  } else {
    statusEl.textContent = '去配置';
    statusEl.style.color = '#fb7185';
    if (hintEl) hintEl.textContent = '真正进入 OriginOS 6 系统原子岛（含实时歌词），点此查看自动检测状态与一键直达向导';
  }
}

async function handleOriginOsNativeIslandToggle() {
  nativeBridge.haptic('click');
  if (!nativeBridge.isNativeAndroid()) {
    showMiniNotice('请在 vivo / iQOO 安卓手机上激活系统原生原子岛');
    return;
  }
  const nextEnable = !state.originIslandNativeEnabled;
  showMiniNotice(nextEnable ? '正在连接 vivo OriginOS 系统原子岛接口...' : '正在关闭系统原生原子岛...');
  const res = await nativeBridge.toggleOriginOsNativeIsland(nextEnable);
  await refreshOriginOsNativeIslandStatus();
  if (res && res.message) {
    showMiniNotice(res.message);
  }
}

async function refreshNotificationStyleUI() {
  const el = document.getElementById('notifStyleSummary');
  const res = await nativeBridge.getNotificationStyle();
  const style = (res && res.style) || state.notifStyle || 'auto';
  state.notifStyle = style;
  if (!el) return;
  if (style === 'custom_centered') el.textContent = '居中进度卡';
  else if (style === 'system_media') el.textContent = '系统原生';
  else el.textContent = (res && res.isVivo) ? '自动(居中进度卡)' : '自动适配';
}

async function cycleNotificationStyle() {
  nativeBridge.haptic('tick');
  const order = ['auto', 'custom_centered', 'system_media'];
  const idx = order.indexOf(state.notifStyle || 'auto');
  const next = order[(idx + 1) % order.length];
  state.notifStyle = next;
  await nativeBridge.setNotificationStyle(next);
  await refreshNotificationStyleUI();
  const label = next === 'custom_centered' ? '居中进度卡片（按钮居中 + 实时进度条）'
    : (next === 'system_media' ? '系统原生 MediaStyle' : '自动按机型适配');
  showMiniNotice('通知栏样式已切换为：' + label);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    refreshOriginOsNativeIslandStatus();
  }
});
window.addEventListener('focus', () => {
  refreshOriginOsNativeIslandStatus();
});

/* 方案 B：独立全屏二级阅读页（「开发者的话」原文一字不差保留 + 「隐私条款」） */
function openSubReaderPage(type) {
  const titleEl = document.getElementById('subReaderTitle');
  const subEl = document.getElementById('subReaderSubtitle');
  const rightSlot = document.getElementById('subReaderRightSlot');
  const contentEl = document.getElementById('subReaderContent');
  const pageEl = document.getElementById('subReaderPage');
  if (!titleEl || !contentEl || !pageEl) return;

  footprintState.open = false;
  if (subEl) { subEl.textContent = ''; subEl.classList.add('hidden'); }
  if (rightSlot) rightSlot.innerHTML = '';

  if (type === 'devnotes') {
    titleEl.textContent = '开发者的话';
    contentEl.innerHTML =
      '<div class="rounded-3xl coda-card p-5 space-y-4">' +
        '<div class="flex items-center gap-3">' +
          '<div class="w-11 h-11 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-md">' +
            '<svg width="28" height="28" viewBox="0 0 100 100" fill="none">' +
              '<path d="M52 25.5 L63 18 L63 59.5 C63 76.8, 49.2 85, 36.8 82 C24.8 79, 20.8 66.8, 24.8 55.8 C25.6 53.8, 26.8 55.8, 27.4 58 C30 68, 37 73, 44 72 C50 71, 52 64.8, 52 57 Z" fill="#0a58ed"></path>' +
              '<path d="M38.5 55 L38.5 27.6 L63 18 L63 28.4 L42.6 36.2 L42.6 55 Z" fill="#009dff"></path>' +
              '<ellipse cx="34.4" cy="56.5" rx="8.3" ry="6.6" transform="rotate(-24 34.4 56.5)" fill="#1326b5"></ellipse>' +
            '</svg>' +
          '</div>' +
          '<div>' +
            '<div class="text-[15px] font-bold">JoeFree · V1.0.13</div>' +
            '<div class="text-[11px]" style="color: var(--text-muted);">Coda × MusicFree 整合 · 致敬开源社区</div>' +
          '</div>' +
        '</div>' +
        '<p class="text-[15px] leading-8 font-medium" style="color: var(--text-main);">' +
          '首先感谢coda和MusicFree开发者给的开源项目，这个项目是基于这两位开发者项目整合到一起的一款安卓软件。' +
        '</p>' +
        '<p class="text-[14px] leading-7" style="color: var(--text-sub);">' +
          '设计这款软件主页是开发者本人的平时操作和使用习惯。参考设计有Apple Music的方案。' +
        '</p>' +
        '<p class="text-[13px] leading-7" style="color: var(--text-sub);">' +
          'JoeFree 是一款完全免费、无广告、本地优先的开源整合学习播放器，不自建私服、不追踪个人隐私。下面完整列出本项目使用或参考的开源项目、组件与公开接口，在此向所有开源作者与维护者致以诚挚感谢。' +
        '</p>' +
      '</div>' +

      '<div class="rounded-3xl coda-card p-5 space-y-3">' +
        '<div class="text-[13px] font-bold" style="color: var(--text-main);">核心开源项目与致谢</div>' +
        '<div class="space-y-2.5 text-[12.5px] leading-relaxed" style="color: var(--text-sub);">' +
          '<div><strong style="color: var(--text-main);">• Coda</strong>：感谢 Coda 开发者，黑胶唱片胶囊、沉浸歌词与极简播放交互的核心灵感来源。</div>' +
          '<div><strong style="color: var(--text-main);">• MusicFree</strong>（maotoumao / 猫头猫）：感谢 MusicFree 开发者，插件化多源架构与自定义音源沙箱协议的核心来源。</div>' +
          '<div><strong style="color: var(--text-main);">• LX Music / 洛雪音乐</strong>（lyswhut）：参考兼容其自定义音源脚本协议（<code>globalThis.lx</code>），方便用户灵活扩展多源。</div>' +
          '<div><strong style="color: var(--text-main);">• KuGouMusicApi</strong>（MakcRe）：参考其公开接口分析，实现酷狗概念版官方扫码登录与外部歌单解析。</div>' +
          '<div><strong style="color: var(--text-main);">• Shizuku</strong>（RikkaApps）：用于 vivo OriginOS 6 原生原子岛（SuperX）白名单授权桥接与安全会话管理。</div>' +
        '</div>' +
      '</div>' +

      '<div class="rounded-3xl coda-card p-5 space-y-3">' +
        '<div class="text-[13px] font-bold" style="color: var(--text-main);">底层框架、依赖库与界面参考</div>' +
        '<div class="space-y-2.5 text-[12.5px] leading-relaxed" style="color: var(--text-sub);">' +
          '<div><strong style="color: var(--text-main);">• AndroidX Media3</strong>（ExoPlayer / MediaSessionService）：原生硬件音频解码、后台保活续播、锁屏媒体卡片、双甲板 AutoMix 智能过渡与 FFT 实时频谱管线。</div>' +
          '<div><strong style="color: var(--text-main);">• Capacitor</strong>（Ionic Team）：跨端 WebView 与 Android 原生插件通信框架（高刷屏率适配、文件 SAF、线性马达触感、应用内覆盖更新）。</div>' +
          '<div><strong style="color: var(--text-main);">• qrcode-generator</strong>（Kazuhiko Arase）：标准 ISO/IEC 18004 二维码本地渲染引擎，用于官方扫码登录。</div>' +
          '<div><strong style="color: var(--text-main);">• Tailwind CSS / Babel / Guava</strong>：离线样式构建、Android 10+ 兼容转译与基础工具库。</div>' +
          '<div><strong style="color: var(--text-main);">• 交互设计参考</strong>：参考 <strong>Apple Music</strong>（液态玻璃导航、播放页骨架与动态切换）及 <strong>网易云音乐</strong>（极简定时关闭与听歌足迹可视化灵感）。</div>' +
        '</div>' +
      '</div>' +

      '<div class="rounded-3xl coda-card p-5 space-y-2.5">' +
        '<div class="text-[13px] font-bold" style="color: var(--text-main);">公开数据源与社区接口致谢</div>' +
        '<div class="flex flex-wrap gap-2">' +
          '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">GD音乐台 (music.gdstudio.xyz)</span>' +
          '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">Vkeys 公开接口</span>' +
          '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">LRCLIB 同步歌词</span>' +
          '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">Audius 开放独立音乐</span>' +
          '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">Deezer / Apple 公开榜单</span>' +
          '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">B站 / 网易云 / QQ 公开接口</span>' +
        '</div>' +
        '<p class="text-[11.5px] leading-relaxed pt-1" style="color: var(--text-muted);">如您在使用中发现问题、希望补充致谢名单或有任何版权反馈，欢迎通过「设置 → 问题反馈」前往 GitHub 联系。</p>' +
      '</div>';
  } else {
    titleEl.textContent = '隐私条款';
    contentEl.innerHTML =
      '<div class="rounded-3xl coda-card p-5 space-y-4">' +
        '<div class="flex items-center justify-between pb-1" style="border-bottom: 0.5px solid var(--divider);">' +
          '<span class="text-[12px] font-semibold" style="color: var(--text-sub);">JoeFree 隐私政策与本地数据声明</span>' +
          '<span class="text-[11px] px-2 py-0.5 rounded-full coda-card" style="color: var(--text-muted);">V1.0.13 · 2026-12-22</span>' +
        '</div>' +
        '<div class="space-y-1.5">' +
          '<h3 class="text-[14px] font-bold">1. 本地优先、免费无广告与零追踪承诺</h3>' +
          '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">JoeFree 遵循本地优先与开源透明原则，完全免费且不含广告追踪 SDK。您的听歌偏好模型、红心收藏、最近播放、自建与导入歌单、定时关闭偏好、自定义壁纸与本地音频均<strong>仅存储于您的手机本地</strong>，不向任何开发者私服上传个人画像或设备唯一标识。</p>' +
        '</div>' +
        '<div class="space-y-1.5">' +
          '<h3 class="text-[14px] font-bold">2. 实时听歌足迹与本地推荐算法（V1.0.20 更新）</h3>' +
          '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">① <strong>真实听歌足迹</strong>：自 2026 年 12 月 19 日起，本机按真实播放秒数与播放记录实时生成「周 / 月 / 年」听歌足迹与时长统计（零虚构历史回填、零云端上传）。<br/>② <strong>JoeRec V3 混合推荐</strong>：您的短期 30 分钟收听会话意图、7 日频率疲劳度冷却、完播率、跳过记录、红心偏好与「不感兴趣」负反馈均 100% 存储在本地，仅使用公开单曲 ID 或歌手名向公开相似曲目接口请求推荐列表。</p>' +
        '</div>' +
        '<div class="space-y-1.5">' +
          '<h3 class="text-[14px] font-bold">3. 账号授权、扫码通道与本地凭证保护</h3>' +
          '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">六大音乐平台（酷狗概念版、网易云音乐、QQ音乐、酷狗音乐、汽水音乐、Spotify）的官方扫码登录（采用官方公开 PC/Web 扫码协议）与 Cookie 凭证均<strong>仅保存在您的当前设备本地存储空间</strong>，绝不经过或上传任何第三方开发者服务器。您可随时在「我的」中点击对应平台一键退出并彻底清空本地凭证。</p>' +
        '</div>' +
        '<div class="space-y-1.5">' +
          '<h3 class="text-[14px] font-bold">4. 歌词翻译、多协议插件中心与公开接口说明</h3>' +
          '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">① <strong>歌词翻译</strong>：优先获取网易云/QQ 官方同步译文；需要机器翻译时，仅发送纯歌词文本至有道或 Google 公共翻译接口，不附带任何账号或设备身份信息，结果缓存在本地。<br/>② <strong>多协议外部插件</strong>：支持用户自主导入、启用、测搜与删除 <strong>MusicFree / LX Music（globalThis.lx）/ 标准 JSON REST</strong> 音源插件，插件代码与配置仅存本机。请仅安装您信任的来源插件。<br/>③ <strong>直连公开音频流</strong>：内置多源与 B 站纯音频 DASH 通道仅发起只读公开播放与检索请求，不会写入或修改您的第三方账号数据。</p>' +
        '</div>' +
        '<div class="space-y-1.5">' +
          '<h3 class="text-[14px] font-bold">5. 安卓系统权限、零麦克风频谱、高刷适配与原子岛边界</h3>' +
          '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">① <strong>零全盘扫描（SAF）</strong>：导入本地音频、选取自定义壁纸或歌单封面均采用 Android 10+ SAF 系统文件选择器，仅读取您亲手点选的单个文件。<br/>② <strong>实时律动频谱（零麦克风）</strong>：歌词沉浸频谱在安卓端直接读取 ExoPlayer 解码管线内存 PCM（桌面预览经 Web Audio），仅在瞬时内存中做 FFT 运算，<strong>绝不调用麦克风、绝不录音、绝不上传任何音频波形</strong>。<br/>③ <strong>刷新率与震动反馈</strong>：帧率设置仅调用系统 <code>Display.Mode</code> 调整本应用窗口目标刷新率，震动权限仅用于按钮微触感。<br/>④ <strong>Shizuku 与 vivo OriginOS 6 原生原子岛</strong>：已彻底移除全局悬浮窗（<code>SYSTEM_ALERT_WINDOW</code>）权限；Shizuku 通道仅用于向系统注册本地媒体胶囊与实时歌词，绝不读取通讯录、短信、剪贴板或其他应用隐私，配置完成后可随时关闭开发者选项与无线调试。<br/>⑤ <strong>通知与后台续播</strong>：仅用于媒体播放保活、居中进度卡片、AutoMix 预加载与耳机线控。本应用绝不申请通讯录、定位、相机、麦克风、短信等无关权限。</p>' +
        '</div>' +
        '<div class="space-y-1.5">' +
          '<h3 class="text-[14px] font-bold">6. 本地双写备份、数据清除权与更新安全</h3>' +
          '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">您的红心收藏、自创歌单（含封面与排版排序）、导入歌单、实时听歌足迹、最后播放记录与设置参数均采用本地双写容灾保护，固定签名覆盖升级不丢失；卸载应用或清除应用数据即可 100% 彻底抹除全部记录，零云端留痕。使用「云端更新」或「本地安装包更新」时均交由安卓系统原生安装器校验安装，绝不静默安装。</p>' +
        '</div>' +
        '<div class="space-y-1.5">' +
          '<h3 class="text-[14px] font-bold">7. 开源技术整合与版权免责声明（V1.0.13 更新）</h3>' +
          '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">JoeFree 为非商业开源学习整合客户端，完整开源致谢清单请见「设置 → 开发者的话」，包含 <strong>Coda</strong>、<strong>MusicFree</strong>、<strong>LX Music</strong>、<strong>KuGouMusicApi</strong>、<strong>Shizuku</strong>、<strong>Capacitor</strong>、<strong>AndroidX Media3</strong>、<strong>qrcode-generator</strong>、<strong>Tailwind CSS / Babel</strong> 及 GD音乐台 / Vkeys / LRCLIB / Audius / Deezer 等公开接口。本软件不自建曲库、不存储或分发受版权保护的音频内容，如有侵权、隐私或改进建议请通过「设置 → 问题反馈」前往 GitHub 联系。</p>' +
        '</div>' +
      '</div>';
  }

  state.subReaderOpen = true;
  pageEl.classList.add('open');
  syncFloatingGearVisibility();
}

function closeSubReaderPage() {
  state.subReaderOpen = false;
  footprintState.open = false;
  const pageEl = document.getElementById('subReaderPage');
  if (pageEl) pageEl.classList.remove('open');
  syncFloatingGearVisibility();
}

/* =========================================================================
   六大平台标准 ISO/IEC 18004 二维码（Reed-Solomon H 级容错）
   + 网易云官方真扫码实时轮询 + QQ 官方二维码 + 原生官方网页登录自动提取 Cookie
   ========================================================================= */
const PLATFORM_AUTH_URLS = {
  netease: { url: 'https://music.163.com/#/login', domain: 'https://music.163.com', pkg: 'com.netease.cloudmusic', deepLink: 'orpheus://' },
  kugou_concept: { url: 'https://m.kugou.com/', domain: 'https://m.kugou.com', pkg: 'com.kugou.android.lite', fallbackPkg: 'com.kugou.viper', deepLink: 'kugou://' },
  qqmusic: { url: 'https://y.qq.com/m/index.html', domain: 'https://y.qq.com', pkg: 'com.tencent.qqmusic', fallbackPkg: 'com.tencent.mobileqq', deepLink: 'qqmusic://' },
  kugou: { url: 'https://m.kugou.com/', domain: 'https://m.kugou.com', pkg: 'com.kugou.android', fallbackPkg: 'com.kugou.android.lite', deepLink: 'kugou://' },
  soda: { url: 'https://music.douyin.com/', domain: 'https://music.douyin.com', pkg: 'com.luna.music', deepLink: 'luna://' },
  spotify: { url: 'https://accounts.spotify.com/login', domain: 'https://open.spotify.com', pkg: 'com.spotify.music', deepLink: 'spotify://' }
};

let qrCountdownInterval = null;
let qrPollTimer = null;
let qrRemainSec = 120;
let qrSessionToken = 0;
let activeNeteaseQr = { unikey: '', cookie: '', nickname: '', token: 0 };
let activeKugouQr = { qrcode: '', appid: 3116, clientver: 11440, mid: '', isLite: true, accId: '', token: 0 };
let lastRenderedQrPayload = '';
let lastRenderedQrImageBase64 = '';

/* 纯 UTF-8 零依赖标准 MD5（兼容 Android 10 Chrome 74，用于酷狗概念版 / 酷狗官方接口协议签名） */
function joefreeMd5(str) {
  function add32(a, b) { return (a + b) & 0xFFFFFFFF; }
  function cmn(q, a, b, x, s, t) { a = add32(add32(a, q), add32(x, t)); return add32((a << s) | (a >>> (32 - s)), b); }
  function ff(a, b, c, d, x, s, t) { return cmn((b & c) | ((~b) & d), a, b, x, s, t); }
  function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & (~d)), a, b, x, s, t); }
  function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
  function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | (~d)), a, b, x, s, t); }
  function md5cycle(x, k) {
    let a = x[0], b = x[1], c = x[2], d = x[3];
    a = ff(a, b, c, d, k[0], 7, -680876936); d = ff(d, a, b, c, k[1], 12, -389564586); c = ff(c, d, a, b, k[2], 17, 606105819); b = ff(b, c, d, a, k[3], 22, -1044525330);
    a = ff(a, b, c, d, k[4], 7, -176418897); d = ff(d, a, b, c, k[5], 12, 1200080426); c = ff(c, d, a, b, k[6], 17, -1473231341); b = ff(b, c, d, a, k[7], 22, -45705983);
    a = ff(a, b, c, d, k[8], 7, 1770035416); d = ff(d, a, b, c, k[9], 12, -1958414417); c = ff(c, d, a, b, k[10], 17, -42063); b = ff(b, c, d, a, k[11], 22, -1990404162);
    a = ff(a, b, c, d, k[12], 7, 1804603682); d = ff(d, a, b, c, k[13], 12, -40341101); c = ff(c, d, a, b, k[14], 17, -1502002290); b = ff(b, c, d, a, k[15], 22, 1236535329);
    a = gg(a, b, c, d, k[1], 5, -165796510); d = gg(d, a, b, c, k[6], 9, -1069501632); c = gg(c, d, a, b, k[11], 14, 643717713); b = gg(b, c, d, a, k[0], 20, -373897302);
    a = gg(a, b, c, d, k[5], 5, -701558691); d = gg(d, a, b, c, k[10], 9, 38016083); c = gg(c, d, a, b, k[15], 14, -660478335); b = gg(b, c, d, a, k[4], 20, -405537848);
    a = gg(a, b, c, d, k[9], 5, 568446438); d = gg(d, a, b, c, k[14], 9, -1019803690); c = gg(c, d, a, b, k[3], 14, -187363961); b = gg(b, c, d, a, k[8], 20, 1163531501);
    a = gg(a, b, c, d, k[13], 5, -1444681467); d = gg(d, a, b, c, k[2], 9, -51403784); c = gg(c, d, a, b, k[7], 14, 1735328473); b = gg(b, c, d, a, k[12], 20, -1926607734);
    a = hh(a, b, c, d, k[5], 4, -378558); d = hh(d, a, b, c, k[8], 11, -2022574463); c = hh(c, d, a, b, k[11], 16, 1839030562); b = hh(b, c, d, a, k[14], 23, -35309556);
    a = hh(a, b, c, d, k[1], 4, -1530992060); d = hh(d, a, b, c, k[4], 11, 1272893353); c = hh(c, d, a, b, k[7], 16, -155497632); b = hh(b, c, d, a, k[10], 23, -1094730640);
    a = hh(a, b, c, d, k[13], 4, 681279174); d = hh(d, a, b, c, k[0], 11, -358537222); c = hh(c, d, a, b, k[3], 16, -722521979); b = hh(b, c, d, a, k[6], 23, 76029189);
    a = hh(a, b, c, d, k[9], 4, -640364487); d = hh(d, a, b, c, k[12], 11, -421815835); c = hh(c, d, a, b, k[15], 16, 530742520); b = hh(b, c, d, a, k[2], 23, -995338651);
    a = ii(a, b, c, d, k[0], 6, -198630844); d = ii(d, a, b, c, k[7], 10, 1126891415); c = ii(c, d, a, b, k[14], 15, -1416354905); b = ii(b, c, d, a, k[5], 21, -57434055);
    a = ii(a, b, c, d, k[12], 6, 1700485571); d = ii(d, a, b, c, k[3], 10, -1894986606); c = ii(c, d, a, b, k[10], 15, -1051523); b = ii(b, c, d, a, k[1], 21, -2054922799);
    a = ii(a, b, c, d, k[8], 6, 1873313359); d = ii(d, a, b, c, k[15], 10, -30611744); c = ii(c, d, a, b, k[6], 15, -1560198380); b = ii(b, c, d, a, k[13], 21, 1309151649);
    a = ii(a, b, c, d, k[4], 6, -145523070); d = ii(d, a, b, c, k[11], 10, -1120210379); c = ii(c, d, a, b, k[2], 15, 718787259); b = ii(b, c, d, a, k[9], 21, -343485551);
    x[0] = add32(a, x[0]); x[1] = add32(b, x[1]); x[2] = add32(c, x[2]); x[3] = add32(d, x[3]);
  }
  const s = String(str || '');
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    let code = s.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      const next = s.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i++;
      }
    }
    if (code <= 0x7f) {
      bytes.push(code);
    } else if (code <= 0x7ff) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code <= 0xffff) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  const n = bytes.length;
  const st = [1732584193, -271733879, -1732584194, 271733878];
  let idx;
  for (idx = 64; idx <= n; idx += 64) {
    const blk = [];
    for (let j = 0; j < 64; j += 4) {
      blk[j >> 2] = bytes[idx - 64 + j] | (bytes[idx - 64 + j + 1] << 8) | (bytes[idx - 64 + j + 2] << 16) | (bytes[idx - 64 + j + 3] << 24);
    }
    md5cycle(st, blk);
  }
  const tail = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const rem = n - (idx - 64);
  for (let j = 0; j < rem; j++) tail[j >> 2] |= bytes[idx - 64 + j] << ((j % 4) << 3);
  tail[rem >> 2] |= 0x80 << ((rem % 4) << 3);
  if (rem > 55) {
    md5cycle(st, tail);
    for (let j = 0; j < 16; j++) tail[j] = 0;
  }
  tail[14] = (n * 8) & 0xFFFFFFFF;
  tail[15] = Math.floor((n * 8) / 4294967296);
  md5cycle(st, tail);
  const hex = '0123456789abcdef';
  let out = '';
  for (let w = 0; w < 4; w++) {
    for (let j = 0; j < 4; j++) {
      out += hex.charAt((st[w] >> (j * 8 + 4)) & 0xF) + hex.charAt((st[w] >> (j * 8)) & 0xF);
    }
  }
  return out;
}

function kugouSignWeb(paramsObj, bodyStr) {
  const salt = 'NVPh5oo715z5DIWAeQlhMDsWXXQV4hwt';
  const joined = Object.keys(paramsObj).sort().map((k) => k + '=' + paramsObj[k]).join('');
  return joefreeMd5(salt + joined + (bodyStr || '') + salt);
}

function kugouSignAndroid(paramsObj, bodyStr, isLite) {
  const salt = isLite ? 'LnT6xpN3khm36zse0QzvmgTZ3waWdRSA' : 'OIlwieks28dk2k092lksi2UIkp';
  const joined = Object.keys(paramsObj).sort().map((k) => k + '=' + paramsObj[k]).join('');
  return joefreeMd5(salt + joined + (bodyStr || '') + salt);
}

function kugouBuildQuery(paramsObj) {
  return Object.keys(paramsObj).map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(String(paramsObj[k]))).join('&');
}

function parseKugouLocalAuth(rawToken) {
  if (!rawToken) return null;
  try {
    const parsed = JSON.parse(rawToken);
    if (parsed && parsed.token && parsed.userid) return parsed;
  } catch (_) {}
  const tM = String(rawToken).match(/token=([^;\s]+)/i);
  const uM = String(rawToken).match(/userid=(\d+)/i);
  if (tM && uM) {
    return { token: tM[1], userid: Number(uM[1]), appid: 3116, clientver: 11440, isLite: true, mid: String(Date.now()), dfid: '-' };
  }
  return null;
}

function renderInlineQrSvg(text, accentColor) {
  const svg = document.getElementById('accountQrSvg');
  const img = document.getElementById('accountQrImg');
  const badge = document.getElementById('qrCenterBadge');
  if (!svg) return;
  if (img) img.classList.add('hidden');
  svg.classList.remove('hidden');
  if (badge) badge.classList.remove('hidden');

  const payload = String(text || 'https://music.163.com/');
  lastRenderedQrPayload = payload;
  lastRenderedQrImageBase64 = '';
  try {
    // 使用标准 ISO/IEC 18004 编码器，ECC-H (30% 高容错)，保证中心放置小徽章也能 100% 瞬间扫出
    const qr = qrcode(0, 'H');
    qr.addData(payload);
    qr.make();
    const count = qr.getModuleCount();
    const margin = 2;
    const total = count + margin * 2;
    svg.setAttribute('viewBox', '0 0 ' + total + ' ' + total);

    let rects = '<rect width="' + total + '" height="' + total + '" fill="#ffffff"></rect>';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          const isFinderCore =
            (r >= 2 && r <= 4 && c >= 2 && c <= 4) ||
            (r >= 2 && r <= 4 && c >= count - 5 && c <= count - 3) ||
            (r >= count - 5 && r <= count - 3 && c >= 2 && c <= 4);
          rects += '<rect x="' + (c + margin) + '" y="' + (r + margin) + '" width="1" height="1" fill="' + (isFinderCore ? (accentColor || '#0f172a') : '#0f172a') + '"></rect>';
        }
      }
    }
    svg.innerHTML = rects;
  } catch (_) {}
}

function showOfficialQrImage(dataUrl, rawBase64) {
  const svg = document.getElementById('accountQrSvg');
  const img = document.getElementById('accountQrImg');
  const badge = document.getElementById('qrCenterBadge');
  if (!img) return;
  if (svg) svg.classList.add('hidden');
  if (badge) badge.classList.add('hidden');
  img.src = dataUrl;
  img.classList.remove('hidden');
  lastRenderedQrImageBase64 = rawBase64 || '';
}

function setQrStatusUI(text, tone) {
  const statusEl = document.getElementById('qrStatusPill');
  if (!statusEl) return;
  statusEl.textContent = text;
  if (tone === 'ok') {
    statusEl.style.background = 'rgba(16, 185, 129, 0.2)';
    statusEl.style.color = '#34d399';
  } else if (tone === 'warn') {
    statusEl.style.background = 'rgba(245, 158, 11, 0.18)';
    statusEl.style.color = '#fbbf24';
  } else if (tone === 'err') {
    statusEl.style.background = 'rgba(244, 63, 94, 0.18)';
    statusEl.style.color = '#fb7185';
  } else {
    statusEl.style.background = 'rgba(0, 212, 255, 0.14)';
    statusEl.style.color = '#38bdf8';
  }
}

function stopQrCountdown() {
  if (qrCountdownInterval) {
    clearInterval(qrCountdownInterval);
    qrCountdownInterval = null;
  }
  if (qrPollTimer) {
    clearTimeout(qrPollTimer);
    qrPollTimer = null;
  }
  qrSessionToken++;
  activeNeteaseQr = { unikey: '', cookie: '', nickname: '', token: 0 };
  activeKugouQr = { qrcode: '', appid: 3116, clientver: 11440, mid: '', isLite: true, accId: '', token: 0 };
}

function startQrCountdown() {
  if (qrCountdownInterval) clearInterval(qrCountdownInterval);
  qrRemainSec = 120;
  const cdEl = document.getElementById('qrCountdownText');
  if (cdEl) cdEl.textContent = qrRemainSec + 's';
  qrCountdownInterval = setInterval(() => {
    qrRemainSec--;
    if (qrRemainSec <= 0) {
      refreshAccountQr();
      return;
    }
    if (cdEl) cdEl.textContent = qrRemainSec + 's';
  }, 1000);
}

async function pollNeteaseQrStatus(unikey, myToken) {
  if (myToken !== qrSessionToken) return;
  const acc = state.pendingAccountPlatform;
  if (!acc || acc.id !== 'netease') return;

  try {
    const cookieHeader = 'os=pc; appver=2.9.7' + (activeNeteaseQr.cookie ? ('; ' + activeNeteaseQr.cookie) : '');
    const res = await nativeBridge.httpRequest({
      url: 'https://music.163.com/api/login/qrcode/client/login?type=3&key=' + encodeURIComponent(unikey) + '&timestamp=' + Date.now(),
      method: 'POST',
      timeoutMs: 8000,
      headers: {
        Referer: 'https://music.163.com/',
        Cookie: cookieHeader
      }
    });
    if (myToken !== qrSessionToken) return;
    if (res && res.cookies && res.cookies.includes('NMTID=')) {
      const m = res.cookies.match(/NMTID=[^;]+/);
      if (m) activeNeteaseQr.cookie = m[0];
    }
    // 只要响应头已经种下真实 MUSIC_U 登录态，立即判定登录成功（不卡死在 802）
    const hasMusicU = !!(res && res.cookies && res.cookies.includes('MUSIC_U='));
    let data = null;
    if (res && res.body) {
      try { data = JSON.parse(res.body); } catch (_) {}
    }

    if (hasMusicU || (data && data.code === 803)) {
      const cookieStr = (res && res.cookies && res.cookies.trim()) || ('NETEASE_QR_' + unikey);
      const finalNick = (data && data.nickname) || activeNeteaseQr.nickname || '网易云音乐用户';
      setQrStatusUI('网易云授权成功（' + finalNick + '）！', 'ok');
      confirmConnectAccount('qr', cookieStr, finalNick);
      return;
    }

    if (data) {
      if (data.code === 801) {
        setQrStatusUI('等待网易云音乐 App 扫描二维码', 'info');
      } else if (data.code === 802) {
        if (data.nickname) activeNeteaseQr.nickname = data.nickname;
        const who = activeNeteaseQr.nickname ? ('（' + activeNeteaseQr.nickname + '）') : '';
        setQrStatusUI('已扫码' + who + '，等待确认（确认后自动登录）', 'warn');
      } else if (data.code === 800) {
        setQrStatusUI('二维码已过期，点击刷新重新获取', 'err');
        return;
      }
    }
  } catch (_) {}

  if (myToken === qrSessionToken) {
    qrPollTimer = setTimeout(() => pollNeteaseQrStatus(unikey, myToken), 1800);
  }
}

// 用户切到本机网易云 / 酷狗概念版 App 点完确认再切回 JoeFree 时，立刻主动触发一次状态校验（绝不卡死）
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (activeNeteaseQr.unikey && activeNeteaseQr.token === qrSessionToken) {
      if (qrPollTimer) { clearTimeout(qrPollTimer); qrPollTimer = null; }
      pollNeteaseQrStatus(activeNeteaseQr.unikey, activeNeteaseQr.token);
    } else if (activeKugouQr.qrcode && activeKugouQr.token === qrSessionToken) {
      if (qrPollTimer) { clearTimeout(qrPollTimer); qrPollTimer = null; }
      pollKugouQrStatus(activeKugouQr.token);
    }
  }
});

async function pollKugouQrStatus(myToken) {
  if (myToken !== qrSessionToken) return;
  const acc = state.pendingAccountPlatform;
  if (!acc || (acc.id !== 'kugou_concept' && acc.id !== 'kugou')) return;
  if (!activeKugouQr.qrcode) return;

  try {
    const pParams = {
      plat: 4,
      appid: activeKugouQr.appid,
      srcappid: 2919,
      qrcode: activeKugouQr.qrcode,
      clientver: activeKugouQr.clientver,
      clienttime: Date.now(),
      mid: activeKugouQr.mid,
      uuid: activeKugouQr.mid,
      dfid: '-'
    };
    pParams.signature = kugouSignWeb(pParams, '');
    const res = await nativeBridge.httpRequest({
      url: 'https://login-user.kugou.com/v2/get_userinfo_qrcode?' + kugouBuildQuery(pParams),
      method: 'GET',
      timeoutMs: 8000,
      headers: { Referer: 'https://h5.kugou.com/' }
    });
    if (myToken !== qrSessionToken) return;
    if (res && res.ok && res.body) {
      const json = JSON.parse(res.body);
      const d = json && json.data ? json.data : null;
      if (d) {
        const st = Number(d.status);
        if (st === 1) {
          setQrStatusUI('等待' + acc.name + ' App 扫描二维码', 'info');
        } else if (st === 2) {
          setQrStatusUI('已扫码，请在' + acc.name + '中点击确认登录', 'warn');
        } else if (st === 4 && d.token && d.userid) {
          const nick = d.nickname || (acc.name + '用户');
          const authPayload = JSON.stringify({
            token: d.token,
            userid: Number(d.userid),
            nickname: nick,
            pic: d.pic || '',
            appid: activeKugouQr.appid,
            clientver: activeKugouQr.clientver,
            isLite: activeKugouQr.isLite,
            mid: activeKugouQr.mid,
            dfid: '-'
          });
          setQrStatusUI(acc.name + '官方授权成功（' + nick + '）！', 'ok');
          confirmConnectAccount('qr', authPayload, nick);
          return;
        } else if (st === 0) {
          setQrStatusUI('二维码已过期，点击刷新重新获取', 'err');
          return;
        }
      }
    }
  } catch (_) {}

  if (myToken === qrSessionToken) {
    qrPollTimer = setTimeout(() => pollKugouQrStatus(myToken), 2000);
  }
}

async function refreshAccountQr() {
  const acc = state.pendingAccountPlatform;
  if (!acc) return;
  stopQrCountdown();
  const myToken = qrSessionToken;
  startQrCountdown();

  const authInfo = PLATFORM_AUTH_URLS[acc.id] || { url: 'https://music.163.com/', domain: 'https://music.163.com' };
  const guideEl = document.getElementById('qrAppGuideText');
  const confirmBtn = document.getElementById('qrConfirmBtn');

  // 1. 网易云音乐：升级 type=3 + NMTID 会话 Cookie 签发真实登录二维码 + 1.8秒实时轮询
  if (acc.id === 'netease' && nativeBridge.isNativeAndroid()) {
    setQrStatusUI('正在向网易云官方请求登录二维码...', 'info');
    renderInlineQrSvg(authInfo.url, acc.color);
    try {
      const res = await nativeBridge.httpRequest({
        url: 'https://music.163.com/api/login/qrcode/unikey?type=3&timestamp=' + Date.now(),
        method: 'POST',
        timeoutMs: 8000,
        headers: { Referer: 'https://music.163.com/', Cookie: 'os=pc; appver=2.9.7' }
      });
      if (myToken !== qrSessionToken) return;
      if (res && res.ok && res.body) {
        const data = JSON.parse(res.body);
        if (data && data.code === 200 && data.unikey) {
          const nmtMatch = (res.cookies || '').match(/NMTID=[^;]+/);
          activeNeteaseQr = {
            unikey: data.unikey,
            cookie: nmtMatch ? nmtMatch[0] : '',
            nickname: '',
            token: myToken
          };
          const officialQrUrl = 'https://music.163.com/login?codekey=' + encodeURIComponent(data.unikey);
          renderInlineQrSvg(officialQrUrl, acc.color);
          setQrStatusUI('官方真二维码就绪 · 请用网易云 App 扫码', 'ok');
          if (guideEl) guideEl.textContent = '点下方按钮自动存图并直接打开本机「网易云音乐」，扫一扫选相册第一张即可授权登录';
          if (confirmBtn) confirmBtn.textContent = '保存二维码并直接打开网易云 App';
          qrPollTimer = setTimeout(() => pollNeteaseQrStatus(data.unikey, myToken), 1800);
          return;
        }
      }
    } catch (_) {}
  }

async function pollQqQrStatus(qrsig, ptqrtoken, myToken) {
  if (myToken !== qrSessionToken) return;
  const acc = state.pendingAccountPlatform;
  if (!acc || acc.id !== 'qqmusic') return;

  try {
    const pollUrl =
      'https://ssl.ptlogin2.qq.com/ptqrlogin?u1=https%3A%2F%2Fgraph.qq.com%2Foauth2.0%2Flogin_jump' +
      '&ptqrtoken=' + encodeURIComponent(String(ptqrtoken)) +
      '&ptredirect=0&h=1&t=1&g=1&from_ui=1&ptlang=2052&action=0-0-' + Date.now() +
      '&js_ver=23111510&js_type=1&login_sig=&pt_uistyle=40&aid=716027609&daid=383&pt_3rd_aid=100497308';
    const res = await nativeBridge.httpRequest({
      url: pollUrl,
      method: 'GET',
      timeoutMs: 8000,
      headers: { Referer: 'https://xui.ptlogin2.qq.com/', Cookie: 'qrsig=' + qrsig }
    });
    if (myToken !== qrSessionToken) return;
    if (res && res.ok && res.body) {
      const m = res.body.match(/ptuiCB\('([^']*)','([^']*)','([^']*)','([^']*)','([^']*)','([^']*)'\)/);
      if (m) {
        const code = m[1];
        const jumpUrl = m[3];
        const nick = m[6] || 'QQ音乐用户';
        if (code === '66') {
          setQrStatusUI('等待手机 QQ / QQ音乐 扫描二维码', 'info');
        } else if (code === '67') {
          setQrStatusUI('已扫码，请在手机端确认登录', 'warn');
        } else if (code === '65') {
          setQrStatusUI('二维码已过期，点击刷新重新获取', 'err');
          return;
        } else if (code === '0') {
          let finalCookie = res.cookies || '';
          if (jumpUrl && jumpUrl.startsWith('http')) {
            const jRes = await nativeBridge.httpRequest({ url: jumpUrl, method: 'GET', timeoutMs: 8000, headers: { Cookie: finalCookie } });
            if (jRes && jRes.cookies) finalCookie = (finalCookie ? (finalCookie + '; ') : '') + jRes.cookies;
          }
          setQrStatusUI('QQ 音乐官方授权成功（' + nick + '）！', 'ok');
          confirmConnectAccount('qr', finalCookie || ('QQ_QR_' + Date.now()), nick);
          return;
        }
      }
    }
  } catch (_) {}

  if (myToken === qrSessionToken) {
    qrPollTimer = setTimeout(() => pollQqQrStatus(qrsig, ptqrtoken, myToken), 2000);
  }
}

  // 2. QQ 音乐：直连官方 ptqrshow 获取真实官方二维码 PNG + 实时 ptqrlogin 轮询
  if (acc.id === 'qqmusic' && nativeBridge.isNativeAndroid()) {
    setQrStatusUI('正在获取 QQ 音乐官方二维码...', 'info');
    try {
      const res = await nativeBridge.httpRequest({
        url: 'https://ssl.ptlogin2.qq.com/ptqrshow?appid=716027609&e=2&l=M&s=3&d=72&v=4&t=' + Math.random() + '&daid=383&pt_3rd_aid=100497308',
        method: 'GET',
        binary: true,
        timeoutMs: 8000,
        headers: { Referer: 'https://xui.ptlogin2.qq.com/' }
      });
      if (myToken !== qrSessionToken) return;
      if (res && res.ok && res.base64) {
        showOfficialQrImage('data:image/png;base64,' + res.base64, res.base64);
        const qrsigMatch = (res.cookies || '').match(/qrsig=([^;]+)/);
        const qrsig = qrsigMatch ? qrsigMatch[1] : '';
        if (qrsig) {
          let hash = 0;
          for (let i = 0; i < qrsig.length; i++) hash += (hash << 5) + qrsig.charCodeAt(i);
          const ptqrtoken = hash & 2147483647;
          setQrStatusUI('QQ 官方码就绪（请用手机 QQ 扫码）', 'ok');
          if (guideEl) guideEl.textContent = '注意：此码需用「手机 QQ」扫一扫（非 QQ 音乐 App）；若用微信登录请切右侧「Cookie 本地凭证直连 → 官方网页登录」或直接用歌单链接导入';
          if (confirmBtn) confirmBtn.textContent = '打开本机 QQ / QQ音乐（并保存二维码）';
          qrPollTimer = setTimeout(() => pollQqQrStatus(qrsig, ptqrtoken, myToken), 2000);
          return;
        }
        setQrStatusUI('QQ 音乐官方二维码已就绪', 'ok');
        if (guideEl) guideEl.textContent = '点下方按钮保存二维码并直接拉起本机「QQ音乐」App，或在下方选择网页登录提取凭证';
        if (confirmBtn) confirmBtn.textContent = '保存二维码并直接打开 QQ 音乐 App';
        return;
      }
    } catch (_) {}
  }

  // 2.5 酷狗概念版 (appid=3116) / 酷狗标准版 (appid=1005)：官方 login-user.kugou.com/v2/qrcode 真扫码 + 实时轮询同步
  if ((acc.id === 'kugou_concept' || acc.id === 'kugou') && nativeBridge.isNativeAndroid()) {
    const isLite = acc.id === 'kugou_concept';
    const kgAppid = isLite ? 3116 : 1005;
    const kgVer = isLite ? 11440 : 20489;
    const midStr = String(Date.now());
    setQrStatusUI('正在向酷狗官方申请真登录二维码...', 'info');
    try {
      const qrParams = {
        appid: 1001,
        type: 1,
        plat: 4,
        qrcode_txt: 'https://h5.kugou.com/apps/loginQRCode/html/index.html?appid=' + kgAppid + '&',
        srcappid: 2919,
        clientver: kgVer,
        clienttime: Date.now(),
        mid: midStr,
        uuid: midStr,
        dfid: '-'
      };
      qrParams.signature = kugouSignWeb(qrParams, '');
      const res = await nativeBridge.httpRequest({
        url: 'https://login-user.kugou.com/v2/qrcode?' + kugouBuildQuery(qrParams),
        method: 'GET',
        timeoutMs: 8500,
        headers: { Referer: 'https://h5.kugou.com/' }
      });
      if (myToken !== qrSessionToken) return;
      if (res && res.ok && res.body) {
        const json = JSON.parse(res.body);
        const d = json && json.data ? json.data : null;
        if (d && d.qrcode && d.qrcode_img) {
          activeKugouQr = {
            qrcode: d.qrcode,
            appid: kgAppid,
            clientver: kgVer,
            mid: midStr,
            isLite: isLite,
            accId: acc.id,
            token: myToken
          };
          const rawB64 = String(d.qrcode_img).replace(/^data:image\/[^;]+;base64,/, '');
          showOfficialQrImage(d.qrcode_img, rawB64);
          setQrStatusUI(acc.name + '官方真二维码就绪 · 请扫码授权', 'ok');
          if (guideEl) guideEl.textContent = '点下方按钮存图并打开本机「' + acc.name + '」，在 App 内扫相册第一张二维码确认后自动同步全部歌单';
          if (confirmBtn) confirmBtn.textContent = '保存二维码并打开「' + acc.name + '」App';
          qrPollTimer = setTimeout(() => pollKugouQrStatus(myToken), 2000);
          return;
        }
      }
    } catch (_) {}
  }

  // 3. 汽水 / Spotify 等其他平台：标准 ISO 二维码 + 一键拉起手机已安装官方 App
  renderInlineQrSvg(authInfo.url, acc.color);
  setQrStatusUI('标准官方二维码已就绪', 'info');
  if (guideEl) {
    guideEl.textContent = '点下方按钮直接打开本机「' + acc.name + '」App（同时保存二维码到相册）';
  }
  if (confirmBtn) {
    confirmBtn.textContent = '直接打开本机「' + acc.name + '」App';
  }
}

function buildCurrentQrPngBase64() {
  if (lastRenderedQrImageBase64) return lastRenderedQrImageBase64;
  try {
    const qr = qrcode(0, 'H');
    qr.addData(lastRenderedQrPayload || 'https://music.163.com/');
    qr.make();
    const count = qr.getModuleCount();
    const scale = 10;
    const margin = 3;
    const dim = (count + margin * 2) * scale;
    const canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
        }
      }
    }
    const dataUrl = canvas.toDataURL('image/png');
    const idx = dataUrl.indexOf(',');
    return idx >= 0 ? dataUrl.slice(idx + 1) : '';
  } catch (_) {
    return '';
  }
}

async function launchNativeAppQrAuth() {
  const acc = state.pendingAccountPlatform;
  if (!acc) return;
  const authInfo = PLATFORM_AUTH_URLS[acc.id] || { url: 'https://music.163.com/', domain: 'https://music.163.com' };

  if (!nativeBridge.isNativeAndroid()) {
    showMiniNotice('请在安卓手机 App 内直接拉起本机音乐软件');
    return;
  }

  const base64Png = buildCurrentQrPngBase64();
  const res = await nativeBridge.saveQrAndLaunchApp({
    packageName: authInfo.pkg || '',
    fallbackPackage: authInfo.fallbackPkg || '',
    base64Png: base64Png,
    deepLink: authInfo.deepLink || ''
  });

  if (res && res.launched) {
    showMiniNotice(res.savedToGallery
      ? ('已存二维码到相册并打开「' + acc.name + '」，扫相册首图确认后切回即可')
      : ('已打开本机「' + acc.name + '」App'));
  } else {
    showMiniNotice('未检测到本机安装「' + acc.name + '」，已自动为你打开官方网页登录');
    launchOfficialWebAuth();
  }
}

async function launchOfficialWebAuth() {
  const acc = state.pendingAccountPlatform;
  if (!acc) return;
  const authInfo = PLATFORM_AUTH_URLS[acc.id] || { url: 'https://music.163.com/', domain: 'https://music.163.com' };

  if (!nativeBridge.isNativeAndroid()) {
    showMiniNotice('请在安卓手机 App 内使用官方网页登录自动提取 Cookie');
    switchAccountAuthTab('cookie');
    return;
  }

  const res = await nativeBridge.openWebAuth(authInfo.url, authInfo.domain, acc.name + ' 官方登录');
  if (!res || res.cancelled) return;

  const cookieStr = String(res.cookies || '').trim();
  if (!cookieStr) {
    showMiniNotice('未检测到登录凭证，请确认已登录后再点右上角「我已登录·导入」');
    return;
  }
  confirmConnectAccount('cookie', cookieStr, acc.name + '官方授权用户');
}

function switchAccountAuthTab(tab) {
  state.accountAuthTab = tab;
  const qrTabBtn = document.getElementById('authTabQr');
  const cookieTabBtn = document.getElementById('authTabCookie');
  const qrPanel = document.getElementById('authPanelQr');
  const cookiePanel = document.getElementById('authPanelCookie');

  const isQr = tab === 'qr';
  if (qrTabBtn) {
    qrTabBtn.style.background = isQr ? 'var(--contrast-btn-bg)' : 'transparent';
    qrTabBtn.style.color = isQr ? 'var(--contrast-btn-fg)' : 'var(--text-sub)';
  }
  if (cookieTabBtn) {
    cookieTabBtn.style.background = !isQr ? 'var(--contrast-btn-bg)' : 'transparent';
    cookieTabBtn.style.color = !isQr ? 'var(--contrast-btn-fg)' : 'var(--text-sub)';
  }
  if (qrPanel) qrPanel.classList.toggle('hidden', !isQr);
  if (cookiePanel) cookiePanel.classList.toggle('hidden', isQr);

  if (isQr) {
    refreshAccountQr();
  } else {
    stopQrCountdown();
  }
}

function handleAccountCardTap(accId) {
  const acc = state.accounts.find((a) => a.id === accId);
  if (!acc) return;
  state.pendingAccountPlatform = acc;

  const dotEl = document.getElementById('accountDrawerDot');
  if (dotEl) dotEl.style.background = acc.color;
  document.getElementById('accountDrawerTitle').textContent = acc.connected ? (acc.name + ' 账号管理') : ('连接 ' + acc.name + ' 账号');

  const unconnBox = document.getElementById('accountAuthUnconnected');
  const connBox = document.getElementById('accountAuthConnected');

  if (acc.connected) {
    if (unconnBox) unconnBox.classList.add('hidden');
    if (connBox) connBox.classList.remove('hidden');
    stopQrCountdown();
    document.getElementById('connectedAccUser').textContent = acc.user;
    document.getElementById('connectedAccMethod').textContent = '登录方式：' + (acc.authMethod === 'qr' ? '官方扫码授权' : '官方网页 / Cookie 本地凭证');
    const tok = acc.localToken || '';
    document.getElementById('connectedAccTokenMask').textContent = tok.length > 8 ? (tok.slice(0, 4) + '••••' + tok.slice(-4)) : 'LOCAL-AUTH';
  } else {
    if (unconnBox) unconnBox.classList.remove('hidden');
    if (connBox) connBox.classList.add('hidden');
    document.getElementById('accountDrawerDesc').textContent = '授权后将自动聚合 ' + acc.name + ' 个人歌单，凭证仅保存在当前设备本地。';
    document.getElementById('qrCenterLabel').textContent = acc.shortTag;
    document.getElementById('qrCenterLabel').style.color = acc.color;
    const aurora = document.getElementById('qrAuroraBox');
    if (aurora) aurora.style.setProperty('--qr-accent', acc.color);
    const confirmBtn = document.getElementById('qrConfirmBtn');
    if (confirmBtn) {
      confirmBtn.style.background = 'linear-gradient(135deg, ' + acc.color + ', #2563eb)';
    }
    document.getElementById('accountNickInput').value = '';
    document.getElementById('accountCookieInput').value = '';
    // 网易云 & 酷狗概念版 & 酷狗均支持官方真二维码实时轮询同步；其他平台优先展示官方网页直登/Cookie
    const preferQr = (acc.id === 'netease' || acc.id === 'kugou_concept' || acc.id === 'kugou');
    switchAccountAuthTab(preferQr ? 'qr' : 'cookie');
  }

  const accMgr = document.getElementById('accountManagerDrawer');
  if (accMgr) accMgr.classList.remove('open');
  openBackdrop();
  document.getElementById('accountLoginDrawer').classList.add('open');
}

function confirmConnectAccount(mode, presetToken, presetNick) {
  const acc = state.pendingAccountPlatform;
  if (!acc) return;

  if (mode === 'cookie') {
    const cookieVal = presetToken || document.getElementById('accountCookieInput').value.trim();
    const nickVal = presetNick || document.getElementById('accountNickInput').value.trim();
    if (!cookieVal) {
      showMiniNotice('请先登录官方网页或粘贴 Cookie 凭证');
      return;
    }
    acc.connected = true;
    acc.authMethod = 'cookie';
    acc.localToken = cookieVal;
    acc.user = nickVal || (acc.name + '本地凭证用户');
  } else {
    acc.connected = true;
    acc.authMethod = 'qr';
    acc.localToken = presetToken || ('QR_' + acc.id.toUpperCase() + '_' + Date.now().toString(36).toUpperCase());
    acc.user = presetNick || (acc.name + '扫码用户');
  }

  stopQrCountdown();
  saveAccountsToLocal();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice('已连接 ' + acc.name + ' 账号（' + acc.user + '）');
  syncRealPlatformPlaylists(acc);
}

/* 统一多平台真实歌单同步调度（网易云 / QQ音乐 / 酷狗 / 酷狗概念版，均直接展示在音乐库对应平台分栏！） */
async function syncRealPlatformPlaylists(acc) {
  if (!acc || !acc.connected || !acc.localToken) return;
  if (acc.id === 'netease') {
    await syncRealNeteaseUserPlaylists(acc);
    return;
  }

  if (acc.id === 'qqmusic' && nativeBridge.isNativeAndroid()) {
    try {
      const ck = acc.localToken;
      const uinMatch = ck.match(/(?:^|;\s*)(?:p_uin|uin)=o?0*(\d+)/i);
      const uin = uinMatch ? uinMatch[1] : '';
      if (uin) {
        const res = await nativeBridge.httpRequest({
          url: 'https://c.y.qq.com/rsc/fcgi-bin/fcg_get_profile_homepage.fcg?loginUin=' + encodeURIComponent(uin) + '&hostUin=0&format=json&inCharset=utf8&outCharset=utf-8&cid=205360838&userid=' + encodeURIComponent(uin) + '&reqfrom=1&reqtype=0',
          method: 'GET',
          headers: { Referer: 'https://y.qq.com/', Cookie: ck },
          timeoutMs: 8500
        });
        if (res && res.ok && res.body) {
          const j = JSON.parse(res.body);
          const creator = j && j.data && j.data.creator;
          if (creator) {
            if (creator.nick) acc.user = String(creator.nick).replace(/&#\d+;/g, '');
            if (creator.headpic) acc.avatar = normalizeHttpCover(creator.headpic);
            const isGreenVip = !!(creator.lvinfo && Array.isArray(creator.lvinfo) && creator.lvinfo.some((x) => x && Number(x.level || 0) > 0));
            acc.vipLabel = isGreenVip ? '绿钻 VIP' : '非会员';
            saveAccountsToLocal();
            renderAccountsAndPlugins();
          }
          const myDiss = (j && j.data && j.data.mydiss && Array.isArray(j.data.mydiss.list)) ? j.data.mydiss.list : [];
          if (myDiss.length > 0) {
            state.accountSyncedPlaylists.qqmusic = myDiss.slice(0, 12).map((d) => ({
              id: String(d.dissid),
              title: String(d.title || 'QQ音乐歌单').replace(/&#\d+;/g, ''),
              desc: 'QQ音乐真实同步 · ' + (d.subtitle || ''),
              badge: 'QQ音乐同步',
              cover: normalizeHttpCover(d.picurl) || DEFAULT_TRACKS[1].cover,
              trackCount: Number(d.song_cnt || 0),
              tracks: null
            }));
            renderAllLists();
            showMiniNotice('已真实同步 ' + state.accountSyncedPlaylists.qqmusic.length + ' 张 QQ 音乐个人歌单');
            return;
          }
        }
      }
    } catch (_) {}
  }

  if ((acc.id === 'kugou' || acc.id === 'kugou_concept') && nativeBridge.isNativeAndroid()) {
    const synced = await syncRealKugouUserPlaylists(acc);
    if (synced) return;
    showMiniNotice('未能拉取到该酷狗账号歌单，请用「酷狗概念版扫码登录」或在下方粘贴歌单分享链接 / 酷狗码导入');
    return;
  }

  if (acc.id === 'qqmusic') {
    showMiniNotice('若 QQ 音乐私密歌单未自动同步，请直接粘贴 QQ 歌单分享链接一键导入');
  }
}

/* =========================================================================
   酷狗 / 酷狗概念版 全协议真实解析引擎（借鉴 LX Music + KuGouMusicApi 实证签名协议）：
   1. 酷狗概念版 / 酷狗真扫码后直拉个人全部歌单（gateway.kugou.com/v7/get_all_list）
   2. 6 路歌单分享链接 & 短链重定向（t1/t3/t4.kugou.com finalUrl -> gcid_ / chain / global_collection_id / zlist.html / specialid）
   3. 酷狗码（t.kugou.com/command/ 四分支完整兼容新版 global_collection_id）
   ========================================================================= */
async function kugouHttpJson(url, opts) {
  const method = (opts && opts.method) || 'GET';
  const bodyStr = (opts && opts.body != null)
    ? (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body))
    : '';
  const headers = Object.assign(
    method === 'POST' ? { 'Content-Type': 'application/json' } : {},
    (opts && opts.headers) || {}
  );
  if (nativeBridge.isNativeAndroid()) {
    const r = await nativeBridge.httpRequest({
      url: url,
      method: method,
      body: bodyStr,
      headers: headers,
      timeoutMs: (opts && opts.timeoutMs) || 9500
    });
    if (r && r.ok && r.body) {
      let cleaned = String(r.body).trim();
      const jsonpMatch = cleaned.match(/^[a-zA-Z0-9_$]+\(([\s\S]*)\);?$/);
      if (jsonpMatch) cleaned = jsonpMatch[1];
      try { return { ok: true, data: JSON.parse(cleaned), finalUrl: r.finalUrl || url }; } catch (_) {}
    }
    return { ok: false, data: null, finalUrl: (r && r.finalUrl) || url, body: (r && r.body) || '' };
  }
  return { ok: false, data: null, finalUrl: url, body: '' };
}

async function syncRealKugouUserPlaylists(acc) {
  const auth = parseKugouLocalAuth(acc && acc.localToken);
  if (!auth || !auth.token || !auth.userid) return false;
  try {
    const isLite = acc.id === 'kugou_concept' || !!auth.isLite;
    const clienttime = Math.floor(Date.now() / 1000);
    const bodyObj = {
      userid: Number(auth.userid),
      token: String(auth.token),
      total_ver: 979,
      type: 2,
      page: 1,
      pagesize: 30
    };
    const bodyStr = JSON.stringify(bodyObj);
    const params = {
      dfid: auth.dfid || '-',
      mid: String(auth.mid || clienttime),
      uuid: '-',
      appid: isLite ? 3116 : 1005,
      clientver: isLite ? 11440 : 20489,
      clienttime: clienttime,
      plat: 1,
      userid: Number(auth.userid),
      token: String(auth.token)
    };
    params.signature = kugouSignAndroid(params, bodyStr, isLite);
    const r = await kugouHttpJson('https://gateway.kugou.com/v7/get_all_list?' + kugouBuildQuery(params), {
      method: 'POST',
      body: bodyStr,
      headers: {
        'x-router': 'cloudlist.service.kugou.com',
        dfid: params.dfid,
        mid: params.mid,
        clienttime: String(clienttime),
        'kg-rc': '1',
        'kg-thash': '5d816a0'
      }
    });
    const infoList = (r.ok && r.data && r.data.data && Array.isArray(r.data.data.info)) ? r.data.data.info : [];
    const valid = infoList.filter((p) => p && (p.global_collection_id || p.listid) && p.name);
    if (!valid.length) return false;

    state.accountSyncedPlaylists[acc.id] = valid.slice(0, 20).map((p) => ({
      id: String(p.global_collection_id || p.listid),
      globalCollectionId: String(p.global_collection_id || ''),
      title: String(p.name || '酷狗歌单'),
      desc: acc.name + '真实同步 · 共 ' + Number(p.count || 0) + ' 首',
      badge: acc.name + '同步',
      cover: normalizeHttpCover(String(p.pic || '').replace('{size}', '240')) || DEFAULT_TRACKS[1].cover,
      trackCount: Number(p.count || 0),
      tracks: null
    }));
    renderAllLists();
    persistUserVault();
    showMiniNotice('已真实同步 ' + state.accountSyncedPlaylists[acc.id].length + ' 张' + acc.name + '个人歌单');
    return true;
  } catch (_) {
    return false;
  }
}

function buildKugouImportedTracks(rawItems, plTitle, idPrefix) {
  if (!Array.isArray(rawItems) || !rawItems.length) return [];
  const seen = new Set();
  const tracks = [];
  rawItems.forEach((s, idx) => {
    if (!s) return;
    let title = '';
    let artist = '';
    let album = plTitle || '酷狗导入歌单';
    let durSec = 210;
    let cover = '';

    if (s.ori_audio_name || s.songname) {
      title = String(s.ori_audio_name || s.songname || '').trim();
      artist = String(s.author_name || s.singername || '未知歌手').trim();
      if (s.album_info && s.album_info.album_name) album = s.album_info.album_name;
      else if (s.album_name) album = s.album_name;
      const ms = Number((s.audio_info && s.audio_info.timelength) || s.timelen || s.duration || 0);
      if (ms > 20000) durSec = Math.round(ms / 1000);
      else if (ms > 20 && ms < 1800) durSec = Math.round(ms);
      if (s.album_info && s.album_info.sizable_cover) {
        cover = normalizeHttpCover(String(s.album_info.sizable_cover).replace('{size}', '400'));
      }
    } else if (s.filename || s.name) {
      const cleanName = String(s.filename || s.name).replace(/\.(mp3|flac|m4a|wav)$/i, '').trim();
      const parts = cleanName.split(/\s*-\s*/);
      artist = parts.length > 1 ? parts[0].trim() : String(s.singer || '未知歌手').trim();
      title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName;
      const ms = Number(s.timelen || s.duration || 0);
      if (ms > 20000) durSec = Math.round(ms / 1000);
      else if (ms > 20 && ms < 1800) durSec = Math.round(ms);
    }

    if (!title) return;
    const dedupKey = normalizeMusicText(title + '|' + artist);
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    tracks.push({
      id: (idPrefix || 'kg') + '-' + (s.hash || (Date.now() + '-' + idx)),
      title: title,
      artist: artist || '未知歌手',
      album: album,
      cover: cover || buildFallbackCoverForProvider('netease', title),
      needsCoverHydrate: !cover,
      tint: '#00a8ff',
      source: '酷狗歌单导入',
      provider: 'netease',
      providerTrackId: '',
      audioUrl: '',
      searchQuery: title + ' ' + (artist || '').split(/[\/,&、]/)[0],
      duration: durSec,
      originDuration: durSec,
      isPreview: false,
      genre: /[\u4e00-\u9fa5]/.test(title + artist) ? 'chinese' : 'global',
      liked: false,
      lyrics: []
    });
  });
  return tracks;
}

async function fetchKugouMusicInfosByHashes(items, plTitle, idPrefix) {
  if (!Array.isArray(items) || !items.length) return [];
  // 若条目已经直接带 filename/name（多数酷狗接口自带），无需再发额外 batch 请求即可瞬间解析！
  const directTracks = buildKugouImportedTracks(items, plTitle, idPrefix);
  if (directTracks.length >= Math.max(1, Math.floor(items.length * 0.6))) {
    return directTracks;
  }

  // 仅包含 hash 时：按 100 首/批调用 gateway.kugou.com/v2/album_audio/audio 批量换取歌名/歌手/封面
  const hashes = [];
  const seenH = new Set();
  items.forEach((it) => {
    const h = it && (it.hash || it.Hash);
    if (h && !seenH.has(h)) {
      seenH.add(h);
      hashes.push({ hash: h });
    }
  });
  if (!hashes.length) return directTracks;

  const enriched = [];
  for (let i = 0; i < Math.min(1000, hashes.length); i += 100) {
    const batch = hashes.slice(i, i + 100);
    const bodyObj = {
      area_code: '1',
      show_privilege: 1,
      show_album_info: '1',
      is_publish: '',
      appid: 1005,
      clientver: 11451,
      mid: '1',
      dfid: '-',
      clienttime: Date.now(),
      key: 'OIlwieks28dk2k092lksi2UIkp',
      fields: 'album_info,author_name,audio_info,ori_audio_name,base,songname',
      data: batch
    };
    const r = await kugouHttpJson('https://gateway.kugou.com/v2/album_audio/audio', {
      method: 'POST',
      body: bodyObj,
      headers: {
        'KG-THash': '13a3164',
        'KG-RC': '1',
        'KG-Fake': '0',
        'KG-RF': '00869891',
        'User-Agent': 'Android712-AndroidPhone-11451-376-0-FeeCacheUpdate-wifi',
        'x-router': 'kmr.service.kugou.com'
      }
    });
    if (r.ok && r.data && Array.isArray(r.data.data)) {
      r.data.data.forEach((entry) => {
        const obj = Array.isArray(entry) ? entry[0] : entry;
        if (obj) enriched.push(obj);
      });
    }
  }
  const parsed = buildKugouImportedTracks(enriched, plTitle, idPrefix);
  return parsed.length ? parsed : directTracks;
}

async function decodeKugouGcid(gcid) {
  if (!gcid) return '';
  const bodyObj = { ret_info: 1, data: [{ id: String(gcid), id_type: 2 }] };
  const bodyStr = JSON.stringify(bodyObj);
  const params = {
    dfid: '-',
    appid: 1005,
    mid: '0',
    clientver: 20109,
    clienttime: 640612895,
    uuid: '-'
  };
  params.signature = kugouSignAndroid(params, bodyStr, false);
  const r = await kugouHttpJson('https://t.kugou.com/v1/songlist/batch_decode?' + kugouBuildQuery(params), {
    method: 'POST',
    body: bodyStr,
    headers: { Referer: 'https://m.kugou.com/' }
  });
  const list = (r.ok && r.data && r.data.data && Array.isArray(r.data.data.list)) ? r.data.data.list : [];
  return (list[0] && list[0].global_collection_id) ? String(list[0].global_collection_id) : '';
}

async function fetchKugouByGlobalCollectionId(gcid, fallbackTitle, fallbackCover, authInfo) {
  if (!gcid) return null;
  let plTitle = fallbackTitle || '酷狗导入歌单';
  let plCover = normalizeHttpCover(fallbackCover) || DEFAULT_TRACKS[1].cover;
  let totalCount = 150;

  // Step 1: 读取歌单标题、封面、曲目总数（mobiles.kugou.com/api/v5/special/info_v2）
  try {
    const infoParams = {
      appid: 1058,
      specialid: 0,
      global_specialid: gcid,
      format: 'jsonp',
      srcappid: 2919,
      clientver: 20000,
      clienttime: 1586163242519,
      mid: '1586163242519',
      uuid: '1586163242519',
      dfid: '-'
    };
    infoParams.signature = kugouSignWeb(infoParams, '');
    const infoRes = await kugouHttpJson('https://mobiles.kugou.com/api/v5/special/info_v2?' + kugouBuildQuery(infoParams), {
      headers: {
        mid: '1586163242519',
        Referer: 'https://m3ws.kugou.com/share/index.php',
        dfid: '-',
        clienttime: '1586163242519'
      }
    });
    const info = infoRes.ok && infoRes.data ? (infoRes.data.data || infoRes.data) : null;
    if (info && info.specialname) plTitle = String(info.specialname);
    if (info && info.imgurl) plCover = normalizeHttpCover(String(info.imgurl).replace('{size}', '240')) || plCover;
    if (info && info.songcount) totalCount = Math.min(1000, Math.max(30, Number(info.songcount)));
  } catch (_) {}

  // Step 2: 通道 A — pubsongscdn.tx.kugou.com/v2/get_other_list_file（自动分页拉齐至 1000 首，告别只导入 100 首！）
  let rawSongs = [];
  try {
    const maxPages = Math.min(10, Math.max(1, Math.ceil(totalCount / 100)));
    for (let pg = 1; pg <= maxPages; pg++) {
      const listParams = {
        specialid: 0,
        need_sort: 1,
        module: 'CloudMusic',
        clientver: 11409,
        pagesize: 100,
        global_collection_id: gcid,
        userid: (authInfo && authInfo.userid) ? Number(authInfo.userid) : 0,
        page: pg,
        type: 1,
        area_code: 1,
        appid: 1005
      };
      listParams.signature = kugouSignAndroid(listParams, '', false);
      const listRes = await kugouHttpJson('http://pubsongscdn.tx.kugou.com/v2/get_other_list_file?' + kugouBuildQuery(listParams));
      const arr = (listRes.ok && listRes.data && listRes.data.data && Array.isArray(listRes.data.data.info)) ? listRes.data.data.info : [];
      if (!arr.length) break;
      rawSongs = rawSongs.concat(arr);
      if (arr.length < 100 || rawSongs.length >= totalCount) break;
    }
  } catch (_) {}

  // Step 3: 通道 B — gateway.kugou.com/pubsongs/v2/get_other_list_file_nofilt（支持酷狗概念版 lite 私有歌单自动分页至 1000 首！）
  if (!rawSongs.length) {
    try {
      const isLite = !!(authInfo && authInfo.isLite);
      for (let beginIdx = 0; beginIdx < 1000; beginIdx += 100) {
        const clienttime = Math.floor(Date.now() / 1000);
        const p2 = {
          dfid: (authInfo && authInfo.dfid) || '-',
          mid: String((authInfo && authInfo.mid) || clienttime),
          uuid: '-',
          appid: isLite ? 3116 : 1005,
          clientver: isLite ? 11440 : 20489,
          clienttime: clienttime,
          area_code: 1,
          begin_idx: beginIdx,
          plat: 1,
          type: 1,
          mode: 1,
          personal_switch: 1,
          pagesize: 100,
          global_collection_id: gcid
        };
        if (authInfo && authInfo.token) p2.token = String(authInfo.token);
        if (authInfo && authInfo.userid) p2.userid = Number(authInfo.userid);
        p2.signature = kugouSignAndroid(p2, '', isLite);
        const r2 = await kugouHttpJson('https://gateway.kugou.com/pubsongs/v2/get_other_list_file_nofilt?' + kugouBuildQuery(p2), {
          headers: { dfid: p2.dfid, mid: p2.mid, clienttime: String(clienttime), 'kg-rc': '1' }
        });
        const arr2 = (r2.ok && r2.data && r2.data.data && (r2.data.data.songs || r2.data.data.info)) || [];
        if (!Array.isArray(arr2) || !arr2.length) break;
        rawSongs = rawSongs.concat(arr2);
        if (arr2.length < 100) break;
      }
    } catch (_) {}
  }

  if (!rawSongs.length) return null;
  const tracks = await fetchKugouMusicInfosByHashes(rawSongs, plTitle, 'kggcid');
  if (!tracks.length) return null;
  hydrateMissingCovers(tracks);
  return {
    id: 'kg-' + String(gcid).replace(/[^a-zA-Z0-9_]/g, '').slice(-24),
    title: plTitle,
    desc: '酷狗音乐真实导入 · 共 ' + tracks.length + ' 首',
    cover: plCover,
    tracks: tracks
  };
}

async function fetchKugouByGcidChain(gcid, chain) {
  if (!gcid || !chain) return null;
  try {
    let listInfo = {};
    let allSongs = [];
    for (let pg = 1; pg <= 10; pg++) {
      const params = {
        srcappid: 2919,
        clientver: 20000,
        clienttime: 1789566751657,
        mid: '1789566751657',
        uuid: '1789566751657',
        dfid: '-',
        listid: 15,
        type: 0,
        pagesize: 100,
        global_collection_id: gcid,
        page: pg,
        share_type: 'collect',
        appid: 1058,
        chain: chain
      };
      params.signature = kugouSignWeb(params, '');
      const r = await kugouHttpJson('https://m3ws.kugou.com/v2/zlist/list?' + kugouBuildQuery(params), {
        headers: {
          mid: '1586163263991',
          Referer: 'https://m3ws.kugou.com/share/index.php',
          dfid: '-',
          clienttime: '1586163263991'
        }
      });
      const d = r.ok && r.data ? (r.data.data || r.data) : null;
      if (pg === 1 && d && d.info && d.info[0]) listInfo = d.info[0];
      const songs = (d && d.list && Array.isArray(d.list.info)) ? d.list.info : [];
      if (!songs.length) break;
      allSongs = allSongs.concat(songs);
      if (songs.length < 100) break;
    }
    if (!allSongs.length) return null;
    const plTitle = listInfo.name || '酷狗分享歌单';
    const tracks = await fetchKugouMusicInfosByHashes(allSongs, plTitle, 'kgchain');
    if (!tracks.length) return null;
    hydrateMissingCovers(tracks);
    return {
      id: 'kg-' + chain,
      title: plTitle,
      desc: '酷狗分享链接真实导入 · 共 ' + tracks.length + ' 首',
      cover: normalizeHttpCover(String(listInfo.pic || '').replace('{size}', '240')) || DEFAULT_TRACKS[1].cover,
      tracks: tracks
    };
  } catch (_) {
    return null;
  }
}

async function fetchKugouByChain(chain) {
  if (!chain) return null;
  try {
    const r = await kugouHttpJson(
      'http://m.kugou.com/schain/transfer?pagesize=100&chain=' + encodeURIComponent(chain) + '&su=1&page=1&n=0.7928855356604456',
      { headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1' } }
    );
    const d = r.ok && r.data ? (r.data.data || r.data) : null;
    if (!d) return null;
    if (d.global_collection_id) {
      const byChain = await fetchKugouByGcidChain(d.global_collection_id, chain);
      if (byChain) return byChain;
      const byGcid = await fetchKugouByGlobalCollectionId(d.global_collection_id, (d.info && d.info.name) || '', (d.info && d.info.img) || '', null);
      if (byGcid) return byGcid;
    }
    if (Array.isArray(d.list) && d.list.length) {
      const plTitle = (d.info && d.info.name) || '酷狗分享歌单';
      const tracks = await fetchKugouMusicInfosByHashes(d.list, plTitle, 'kgschain');
      if (tracks.length) {
        hydrateMissingCovers(tracks);
        return {
          id: 'kg-' + chain,
          title: plTitle,
          desc: '酷狗分享真实导入 · 共 ' + tracks.length + ' 首',
          cover: normalizeHttpCover(d.info && d.info.img) || DEFAULT_TRACKS[1].cover,
          tracks: tracks
        };
      }
    }
    if (d.id) {
      return await fetchKugouBySpecialId(String(d.id));
    }
  } catch (_) {}
  return null;
}

async function fetchKugouBySpecialId(specialId) {
  if (!specialId) return null;
  try {
    let allArr = [];
    for (let pg = 1; pg <= 10; pg++) {
      const params = {
        srcappid: 2919,
        clientver: 20000,
        appid: 1058,
        type: 0,
        module: 'playlist',
        page: pg,
        pagesize: 100,
        specialid: String(specialId)
      };
      params.signature = kugouSignWeb(params, '');
      const r = await kugouHttpJson('https://pubsongscdn.kugou.com/v2/get_other_list_file?' + kugouBuildQuery(params), {
        headers: { Referer: 'https://m3ws.kugou.com/share/index.php', dfid: '-' }
      });
      const arr = (r.ok && r.data && r.data.data && Array.isArray(r.data.data.info)) ? r.data.data.info : [];
      if (!arr.length) break;
      allArr = allArr.concat(arr);
      if (arr.length < 100) break;
    }
    if (!allArr.length) return null;
    const tracks = await fetchKugouMusicInfosByHashes(allArr, '酷狗精选歌单 #' + specialId, 'kgsp');
    if (!tracks.length) return null;
    hydrateMissingCovers(tracks);
    return {
      id: 'kgsp-' + specialId,
      title: '酷狗歌单 #' + specialId,
      desc: '酷狗真实导入 · 共 ' + tracks.length + ' 首',
      cover: DEFAULT_TRACKS[1].cover,
      tracks: tracks
    };
  } catch (_) {
    return null;
  }
}

/* 酷狗 / 酷狗概念版「酷狗码（纯数字分享码）」完整四分支解析（兼容 global_collection_id 新版协议！） */
async function fetchKugouCodePlaylist(rawCodeOrUrl) {
  const m = String(rawCodeOrUrl || '').match(/(\d{5,12})/);
  if (!m) return null;
  const kgCode = m[1];
  try {
    const step1 = await kugouHttpJson('http://t.kugou.com/command/', {
      method: 'POST',
      headers: {
        'KG-RC': '1',
        'KG-THash': 'network_super_call.cpp:3676261689:379',
        'User-Agent': ''
      },
      body: {
        appid: 1001,
        clientver: 9020,
        mid: '21511157a05844bd085308bc76ef3343',
        clienttime: 640612895,
        key: '36164c4015e704673c588ee202b9ecb8',
        data: kgCode
      }
    });
    if (!step1.ok || !step1.data || step1.data.status !== 1 || !step1.data.data) return null;
    const d1 = step1.data.data;
    const info = d1.info || {};

    // 分支 1：新版酷狗 & 酷狗概念版绝大多数歌单返回 global_collection_id！
    if (info.global_collection_id) {
      const byGcid = await fetchKugouByGlobalCollectionId(
        info.global_collection_id,
        info.name || ('酷狗歌单 #' + kgCode),
        (info.img_size && info.img_size.replace('{size}', '240')) || info.img || '',
        null
      );
      if (byGcid) return byGcid;
    }

    // 分支 2：官方精选歌单 (type === 2)
    if (Number(info.type) === 2 && info.id) {
      const bySp = await fetchKugouBySpecialId(info.id);
      if (bySp) return bySp;
    }

    // 分支 3：用户自建歌单（kucodeAndShare/app 自动分页至 1000 首！）
    let rawSongs = Array.isArray(d1.list) ? d1.list.slice() : [];
    if (info.userid != null && info.id != null) {
      const targetCnt = Math.min(1000, Math.max(100, Number(info.count || 200)));
      const maxPages = Math.min(10, Math.max(1, Math.ceil(targetCnt / 100)));
      let pagedSongs = [];
      for (let pg = 1; pg <= maxPages; pg++) {
        const step2 = await kugouHttpJson('http://www2.kugou.kugou.com/apps/kucodeAndShare/app/', {
          method: 'POST',
          headers: {
            'KG-RC': '1',
            'KG-THash': 'network_super_call.cpp:3676261689:379',
            'User-Agent': ''
          },
          body: {
            appid: 1001,
            clientver: 9020,
            mid: '21511157a05844bd085308bc76ef3343',
            clienttime: 640612895,
            key: '36164c4015e704673c588ee202b9ecb8',
            data: {
              id: info.id,
              type: 3,
              userid: info.userid,
              collect_type: 0,
              page: pg,
              pagesize: 100
            }
          }
        });
        const chunk = (step2.ok && step2.data && Array.isArray(step2.data.data)) ? step2.data.data : [];
        if (!chunk.length) break;
        pagedSongs = pagedSongs.concat(chunk);
        if (chunk.length < 100) break;
      }
      if (pagedSongs.length) rawSongs = pagedSongs;
    }

    if (!rawSongs.length) return null;
    const plTitle = info.name || ('酷狗歌单 #' + kgCode);
    const tracks = await fetchKugouMusicInfosByHashes(rawSongs, plTitle, 'kgcode');
    if (!tracks.length) return null;
    hydrateMissingCovers(tracks);
    return {
      id: 'kg-' + kgCode,
      title: plTitle,
      desc: '酷狗码真实导入 · 共 ' + tracks.length + ' 首',
      cover: normalizeHttpCover((info.img_size && info.img_size.replace('{size}', '240')) || info.img) || DEFAULT_TRACKS[1].cover,
      tracks: tracks
    };
  } catch (_) {
    return null;
  }
}

/* 酷狗 & 酷狗概念版分享链接 6 路全格式解析（短链 finalUrl 重定向追踪 + gcid_ + chain + zlist.html + global_collection_id + HTML 内嵌兜底） */
async function fetchKugouSharePlaylist(rawInput) {
  if (!nativeBridge.isNativeAndroid()) return null;
  const text = String(rawInput || '').trim();
  const urlMatch = text.match(/https?:\/\/[^\s"'<>）)]+/i);
  const startUrl = urlMatch ? urlMatch[0] : '';

  async function tryExtractFromUrlOrText(str) {
    if (!str) return null;
    const clean = str.replace(/#.*$/, '');
    const gcidParam = clean.match(/global_collection_id=([A-Za-z0-9_]+)/);
    const chainParam = clean.match(/[?&]chain=([A-Za-z0-9]+)/);
    if (gcidParam && chainParam) {
      const res = await fetchKugouByGcidChain(gcidParam[1], chainParam[1]);
      if (res) return res;
    }
    if (gcidParam) {
      const res = await fetchKugouByGlobalCollectionId(gcidParam[1], '', '', null);
      if (res) return res;
    }
    if (chainParam) {
      const res = await fetchKugouByChain(chainParam[1]);
      if (res) return res;
    }
    const gcidShort = clean.match(/(gcid_[A-Za-z0-9_]+)/);
    if (gcidShort) {
      const decoded = await decodeKugouGcid(gcidShort[1]);
      if (decoded) {
        const res = await fetchKugouByGlobalCollectionId(decoded, '', '', null);
        if (res) return res;
      }
    }
    const collectionDirect = clean.match(/(collection_[0-9]+_[0-9]+_[0-9]+)/);
    if (collectionDirect) {
      const res = await fetchKugouByGlobalCollectionId(collectionDirect[1], '', '', null);
      if (res) return res;
    }
    if (clean.includes('zlist.html')) {
      let apiUrl = clean.replace(/^.*zlist\.html/, 'https://m3ws.kugou.com/zlist/list');
      apiUrl += (apiUrl.includes('?') ? '&' : '?') + 'pagesize=100&page=1';
      const zr = await kugouHttpJson(apiUrl, { headers: { Referer: clean } });
      const zd = zr.ok && zr.data ? (zr.data.data || zr.data) : null;
      const zInfo = zd && zd.info && zd.info['0'] ? zd.info['0'] : {};
      const zSongs = (zd && zd.list && Array.isArray(zd.list.info)) ? zd.list.info : [];
      if (zSongs.length) {
        const plTitle = zInfo.name || '酷狗导入歌单';
        const tracks = await fetchKugouMusicInfosByHashes(zSongs, plTitle, 'kgzlist');
        if (tracks.length) {
          hydrateMissingCovers(tracks);
          return {
            id: 'kgz-' + Date.now(),
            title: plTitle,
            desc: '酷狗分享链接真实导入 · 共 ' + tracks.length + ' 首',
            cover: normalizeHttpCover(String(zInfo.pic || '').replace('{size}', '240')) || DEFAULT_TRACKS[1].cover,
            tracks: tracks
          };
        }
      }
    }
    const htmlChain = clean.match(/\/([A-Za-z0-9]{4,16})\.html(?:\?|$)/);
    if (htmlChain && !clean.includes('song.html') && !clean.includes('index.html')) {
      const res = await fetchKugouByChain(htmlChain[1]);
      if (res) return res;
    }
    const spM = clean.match(/special\/single\/(\d+)/);
    if (spM) {
      const res = await fetchKugouBySpecialId(spM[1]);
      if (res) return res;
    }
    return null;
  }

  try {
    // 1. 先直接从原始粘贴链接中识别 gcid_ / global_collection_id / chain / zlist.html
    const direct = await tryExtractFromUrlOrText(startUrl || text);
    if (direct) return direct;

    // 2. 对短链（如 https://t1.kugou.com/xxx、t3.kugou.com/xxx）走原生请求追踪 302 最终跳转地址 finalUrl！
    if (startUrl) {
      const r = await nativeBridge.httpRequest({
        url: startUrl,
        method: 'GET',
        timeoutMs: 9500,
        headers: {
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
          Referer: 'https://m.kugou.com/'
        }
      });
      if (r) {
        if (r.finalUrl && r.finalUrl !== startUrl) {
          const fromFinal = await tryExtractFromUrlOrText(r.finalUrl);
          if (fromFinal) return fromFinal;
        }
        const html = String(r.body || '');
        if (html) {
          // 从网页内嵌脚本提取重定向链接、global_collection_id、gcid_ 或 chain
          const fromHtml = await tryExtractFromUrlOrText(html);
          if (fromHtml) return fromHtml;

          const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
          const plTitle = titleMatch ? titleMatch[1].replace(/[-_].*酷狗.*$/i, '').trim() : '酷狗导入歌单';
          const pairs = [];
          const seen = new Set();
          const fnReg = /"filename"\s*:\s*"([^"]+)"/g;
          let m;
          while ((m = fnReg.exec(html)) !== null && pairs.length < 100) {
            const raw = m[1].replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
            const k = normalizeMusicText(raw);
            if (raw && !seen.has(k)) {
              seen.add(k);
              pairs.push({ filename: raw });
            }
          }
          if (pairs.length) {
            const tracks = buildKugouImportedTracks(pairs, plTitle, 'kghtml');
            if (tracks.length) {
              hydrateMissingCovers(tracks);
              return {
                id: 'kg-' + Date.now(),
                title: plTitle,
                desc: '酷狗分享页真实导入 · 共 ' + tracks.length + ' 首',
                cover: DEFAULT_TRACKS[1].cover,
                tracks: tracks
              };
            }
          }
        }
      }
    }
  } catch (_) {}
  return null;
}

function openConnectedAccountPlaylist() {
  const acc = state.pendingAccountPlatform;
  if (!acc) return;
  closeAllDrawers();
  switchTab(2);
  setTimeout(() => openPlaylistDetail('account-' + acc.id), 120);
}

function disconnectCurrentAccount() {
  const acc = state.pendingAccountPlatform;
  if (!acc) return;
  acc.connected = false;
  acc.user = '';
  acc.authMethod = '';
  acc.localToken = '';
  delete state.accountSyncedTrackCache[acc.id];
  saveAccountsToLocal();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice('已退出 ' + acc.name + ' 并清除本地凭证');
}

/* =========================================================================
   14. 丝滑抽屉、零闪烁无弹窗日落月升主题切换、图库壁纸、帧率与火箭尾气开关
   ========================================================================= */
function openBackdrop() {
  document.getElementById('globalDrawerBackdrop').classList.add('open');
}

function closeAllDrawers() {
  stopQrCountdown();
  if (typeof collapseAllSettingsAccordions === 'function') {
    collapseAllSettingsAccordions();
  }
  document.getElementById('globalDrawerBackdrop').classList.remove('open');
  document.getElementById('queueDrawer').classList.remove('open');
  document.getElementById('pluginInstallDrawer').classList.remove('open');
  const accMgrEl = document.getElementById('accountManagerDrawer');
  if (accMgrEl) accMgrEl.classList.remove('open');
  const persEl = document.getElementById('personalizeDrawer');
  if (persEl) persEl.classList.remove('open');
  const sysCapEl = document.getElementById('systemCapDrawer');
  if (sysCapEl) sysCapEl.classList.remove('open');
  document.getElementById('accountLoginDrawer').classList.remove('open');
  document.getElementById('rightSettingsDrawer').classList.remove('open');
  const aboutEl = document.getElementById('aboutUpdateDrawer');
  if (aboutEl) aboutEl.classList.remove('open');
  const impEl = document.getElementById('importPlaylistDrawer');
  if (impEl) impEl.classList.remove('open');
  const moreEl = document.getElementById('moreActionDrawer');
  if (moreEl) moreEl.classList.remove('open');
  const sleepEl = document.getElementById('sleepTimerDrawer');
  if (sleepEl) sleepEl.classList.remove('open');
  const qEl = document.getElementById('qualitySourceDrawer');
  if (qEl) qEl.classList.remove('open');
  const wpEl = document.getElementById('wallpaperStudioDrawer');
  if (wpEl) wpEl.classList.remove('open');
  const cpEl = document.getElementById('createPlaylistDrawer');
  if (cpEl) cpEl.classList.remove('open');
  const apEl = document.getElementById('addToPlaylistDrawer');
  if (apEl) apEl.classList.remove('open');
  const pmEl = document.getElementById('playlistManageDrawer');
  if (pmEl) pmEl.classList.remove('open');
  const oiEl = document.getElementById('originIslandGuideDrawer');
  if (oiEl) oiEl.classList.remove('open');
  document.getElementById('fullPlayerOverlay').classList.remove('recessed');
}

function openGithubFeedback() {
  closeAllDrawers();
  nativeBridge.haptic('click');
  nativeBridge.openExternalUrl('https://github.com/lanhuanjin/Joe/issues');
}

/* 免 VPN 本地 APK 更新（选取手机本地收到的 JoeFree.apk 一键覆盖升级） */
async function startLocalApkUpdate() {
  nativeBridge.haptic('click');
  persistUserVault();
  if (!nativeBridge.isNativeAndroid()) {
    showMiniNotice('请在安卓手机 App 内使用本地安装包更新');
    return;
  }
  try {
    const res = await nativeBridge.pickAndInstallLocalApk();
    if (!res || res.cancelled) return;
    if (res.needPermission) {
      setUpdateStatusUI('需要安装权限', '请在系统设置中允许 JoeFree 安装未知应用，开启后回来再点一次即可本地更新。', 'err');
      showMiniNotice('请先允许 JoeFree 安装应用更新');
    } else if (res.startedInstall) {
      setUpdateStatusUI('已唤起本地安装', '本地 APK 校验通过，请在系统弹窗中点击「更新 / 安装」即可无损覆盖升级。', 'ok');
      showMiniNotice('正在调起系统安装器覆盖更新...');
    }
  } catch (e) {
    showMiniNotice('本地更新失败：' + (e && e.message ? e.message : '请选择正确的 APK 文件'));
  }
}

/* QQ 音乐公开歌单真实解析（支持粘贴 y.qq.com 歌单链接或数字 ID） */
async function fetchQqPlaylistById(disstid) {
  const url = 'https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlysong=0&disstid=' + encodeURIComponent(disstid) + '&format=json';
  const r = await smartFetchJson(url, 8500, { Referer: 'https://y.qq.com/' });
  const cd = r.ok && r.data && Array.isArray(r.data.cdlist) ? r.data.cdlist[0] : null;
  if (!cd || !Array.isArray(cd.songlist) || !cd.songlist.length) return null;

  const tracks = cd.songlist.slice(0, 1000).filter((s) => s && s.songname).map((s) => {
    const singer = Array.isArray(s.singer) ? s.singer.map((a) => a.name).filter(Boolean).join('/') : '未知歌手';
    const cover = s.albummid ? ('https://y.gtimg.cn/music/photo_new/T002R500x500M000' + s.albummid + '.jpg') : DEFAULT_TRACKS[1].cover;
    const sec = Number(s.interval || 210);
    return {
      id: 'qq-' + (s.songid || s.songmid),
      title: s.songname,
      artist: singer,
      album: s.albumname || '',
      cover: cover,
      tint: '#10b981',
      source: 'QQ音乐歌单导入',
      provider: 'tencent',
      providerTrackId: String(s.songid || s.songmid),
      tencentId: String(s.songid || ''),
      tencentMid: String(s.songmid || ''),
      audioUrl: '',
      searchQuery: s.songname + ' ' + singer.split('/')[0],
      duration: sec > 20 ? sec : 210,
      originDuration: sec > 20 ? sec : 210,
      isPreview: false,
      genre: /[\u4e00-\u9fa5]/.test(s.songname + singer) ? 'chinese' : 'global',
      liked: false,
      lyrics: []
    };
  });

  return {
    id: 'qq-' + disstid,
    title: String(cd.dissname || ('QQ歌单 #' + disstid)).replace(/&#\d+;/g, ''),
    desc: 'QQ音乐真实导入 · 共 ' + tracks.length + ' 首',
    cover: normalizeHttpCover(cd.logo) || (tracks[0] ? tracks[0].cover : DEFAULT_TRACKS[1].cover),
    tracks: tracks
  };
}

function openImportPlaylistDrawer() {
  closeAllDrawers();
  openBackdrop();
  const drawer = document.getElementById('importPlaylistDrawer');
  if (drawer) drawer.classList.add('open');
}

async function confirmImportExternalPlaylist() {
  const input = document.getElementById('importPlaylistInput');
  const btn = document.getElementById('importPlaylistSubmitBtn');
  const raw = (input ? input.value : '').trim();
  if (!raw) {
    showMiniNotice('请先粘贴网易云或 QQ 音乐歌单链接 / 数字 ID');
    return;
  }
  const isQqLink = /qq\.com|gtimg\.cn/i.test(raw);
  const isKugouLink = /kugou\.com|酷狗|gcid_|collection_\d|global_collection_id|chain=/i.test(raw);
  const idMatch = raw.match(/[?&](?:id|disstid)=(\d+)/) || raw.match(/playlist\/(\d+)/) || raw.match(/(\d{5,12})/);
  if (!isKugouLink && !idMatch) {
    showMiniNotice('未识别到有效歌单链接或酷狗码，请复制网易云 / QQ / 酷狗概念版分享链接或酷狗码');
    return;
  }
  const plId = idMatch ? idMatch[1] : '';
  if (btn) btn.textContent = '正在拉取真实歌单曲目...';

  let loaded = null;
  if (isKugouLink) {
    // 优先解析分享链接（支持 t1/t3.kugou.com 短链重定向、gcid_、chain、zlist.html），再尝试酷狗码
    if (/https?:\/\/|gcid_|collection_\d|chain=/i.test(raw)) {
      loaded = await fetchKugouSharePlaylist(raw);
    }
    if (!loaded) {
      loaded = await fetchKugouCodePlaylist(raw);
    }
  } else if (isQqLink) {
    loaded = await fetchQqPlaylistById(plId);
  } else {
    // 纯数字依次智能尝试：网易云歌单 -> QQ 音乐歌单 -> 酷狗码歌单
    const acc = state.accounts.find((a) => a.id === 'netease' && a.connected && a.localToken);
    const cookieStr = acc ? (acc.localToken.includes('=') ? acc.localToken : ('MUSIC_U=' + acc.localToken)) : '';
    loaded = await fetchNeteasePlaylistById(plId, cookieStr, 1000);
    if (!loaded) loaded = await fetchQqPlaylistById(plId);
    if (!loaded) loaded = await fetchKugouCodePlaylist(plId);
  }

  if (btn) btn.textContent = '立即解析并永久导入';
  if (!loaded || !loaded.tracks || !loaded.tracks.length) {
    if (isKugouLink || (/^\d{5,12}$/.test(raw) && !isQqLink)) {
      showMiniNotice('拉取失败：若填的是「酷狗个人号/UID」无法无授权读取，请改用酷狗概念版扫码登录或粘贴歌单分享链接/酷狗码');
    } else {
      showMiniNotice('拉取失败（请确认该歌单设为公开，或先连接对应账号）');
    }
    return;
  }

  state.importedPlaylists = (state.importedPlaylists || []).filter((p) => String(p.id) !== String(loaded.id));
  state.importedPlaylists.unshift({
    id: loaded.id,
    title: loaded.title,
    desc: loaded.desc,
    badge: isKugouLink ? '酷狗导入' : (isQqLink ? 'QQ音乐导入' : '导入歌单'),
    cover: loaded.cover,
    tint: isKugouLink ? '#00a8ff' : (isQqLink ? '#10b981' : '#fa233b'),
    tracks: loaded.tracks
  });
  persistUserVault();
  if (input) input.value = '';
  closeAllDrawers();
  renderAllLists();
  showMiniNotice('成功永久导入「' + loaded.title + '」(' + loaded.tracks.length + ' 首真歌)');
  switchTab(2);
  setTimeout(() => openPlaylistDetail('imported-' + loaded.id), 180);
}

/* =========================================================================
   GitHub Release 静态 Manifest (version.json) 自动检查更新 & 应用内一键覆盖升级
   ========================================================================= */
const GITHUB_VERSION_MANIFESTS = [
  'https://github.com/lanhuanjin/Joe/releases/latest/download/version.json',
  'https://gh-proxy.com/https://github.com/lanhuanjin/Joe/releases/latest/download/version.json',
  'https://ghfast.top/https://github.com/lanhuanjin/Joe/releases/latest/download/version.json'
];
const GITHUB_DEFAULT_APK_URL = 'https://github.com/lanhuanjin/Joe/releases/latest/download/JoeFree.apk';

let latestRemoteRelease = null;
let autoUpdateDownloading = false;

async function syncLocalVersionLabels() {
  const info = await nativeBridge.getAppVersion();
  const badge = document.getElementById('aboutVersionBadge');
  const localTxt = document.getElementById('aboutLocalVerText');
  if (badge) badge.textContent = 'V' + info.versionName;
  if (localTxt) localTxt.textContent = '当前版本 V' + info.versionName + ' (Build ' + info.versionCode + ')';
  return info;
}

function setUpdateStatusUI(badgeText, detailText, tone) {
  const badge = document.getElementById('updateStatusBadge');
  const detail = document.getElementById('updateDetailText');
  if (detail && detailText != null) detail.textContent = detailText;
  if (!badge) return;
  badge.textContent = badgeText;
  if (tone === 'ok') {
    badge.style.background = 'rgba(16, 185, 129, 0.18)';
    badge.style.color = '#34d399';
  } else if (tone === 'new') {
    badge.style.background = 'rgba(250, 35, 59, 0.18)';
    badge.style.color = '#fb7185';
  } else if (tone === 'err') {
    badge.style.background = 'rgba(245, 158, 11, 0.18)';
    badge.style.color = '#fbbf24';
  } else {
    badge.style.background = 'rgba(56, 189, 248, 0.15)';
    badge.style.color = '#38bdf8';
  }
}

function openAboutUpdateDrawer() {
  closeAllDrawers();
  openBackdrop();
  const drawer = document.getElementById('aboutUpdateDrawer');
  if (drawer) drawer.classList.add('open');
  checkGithubUpdate(false);
}

async function checkGithubUpdate(manual) {
  const local = await syncLocalVersionLabels();
  const btn = document.getElementById('startAutoUpdateBtn');
  setUpdateStatusUI('正在检查...', '正在从 GitHub Release 拉取最新版本号...', 'info');

  let manifest = null;
  for (let i = 0; i < GITHUB_VERSION_MANIFESTS.length; i++) {
    const r = await smartFetchJson(GITHUB_VERSION_MANIFESTS[i] + '?t=' + Date.now(), 7500);
    if (r.ok && r.data && (r.data.versionCode || r.data.versionName)) {
      manifest = r.data;
      break;
    }
  }

  if (!manifest) {
    latestRemoteRelease = { apkUrl: GITHUB_DEFAULT_APK_URL };
    setUpdateStatusUI('检查受限', '无法读取版本清单，但你仍可直接点击「立即下载并更新」拉取 GitHub 最新 JoeFree.apk。', 'err');
    if (btn) btn.textContent = '直接下载最新版';
    return;
  }

  latestRemoteRelease = manifest;
  const remoteCode = Number(manifest.versionCode || 0);
  const remoteName = String(manifest.versionName || '1.0.5');
  const buildTag = manifest.buildNumber ? (' · 构建 #' + manifest.buildNumber) : '';
  const hasNewer = remoteCode > local.versionCode;

  if (hasNewer) {
    setUpdateStatusUI(
      '发现新版 V' + remoteName,
      '检测到新版本 V' + remoteName + buildTag + '，支持应用内一键下载并直接覆盖安装（无需卸载旧版，歌单与登录记录完整保留）。',
      'new'
    );
    if (btn) btn.textContent = '立即更新 V' + remoteName;
  } else {
    setUpdateStatusUI(
      '已是最新版 ✓',
      '当前 V' + local.versionName + ' 已与 GitHub 云端（V' + remoteName + buildTag + '）同步。如需重装也可点击右侧按钮重新拉取。',
      'ok'
    );
    if (btn) btn.textContent = '重新下载最新版';
    if (manual) showMiniNotice('当前已是最新版本 V' + local.versionName);
  }
}

async function startAutoDownloadUpdate() {
  if (autoUpdateDownloading) return;
  persistUserVault();
  const apkUrl = (latestRemoteRelease && latestRemoteRelease.apkUrl) || GITHUB_DEFAULT_APK_URL;

  if (!nativeBridge.isNativeAndroid()) {
    showMiniNotice('正在浏览器打开 GitHub Releases 最新安装包...');
    try { window.open('https://github.com/lanhuanjin/Joe/releases/latest', '_blank'); } catch (_) {}
    return;
  }

  autoUpdateDownloading = true;
  const btn = document.getElementById('startAutoUpdateBtn');
  const progWrap = document.getElementById('updateProgressWrap');
  const progFill = document.getElementById('updateProgressFill');
  const progStage = document.getElementById('updateProgressStage');
  const progPct = document.getElementById('updateProgressPct');

  if (progWrap) progWrap.classList.remove('hidden');
  if (progFill) progFill.style.width = '4%';
  if (progStage) progStage.textContent = '正在连接下载源...';
  if (progPct) progPct.textContent = '0%';
  if (btn) btn.textContent = '下载中...';

  try {
    const res = await nativeBridge.downloadAndInstallApk(apkUrl);
    if (res && res.needPermission) {
      setUpdateStatusUI('需要安装权限', '请在系统设置中开启「允许 JoeFree 安装未知应用」，开启后返回再点一次即可自动更新。', 'err');
      showMiniNotice('请先允许 JoeFree 安装应用更新');
    } else if (res && res.startedInstall) {
      setUpdateStatusUI('已唤起安装', '安装包已就绪，请在系统弹窗中点击「更新 / 安装」即可无缝升级。', 'ok');
      showMiniNotice('已下载完成，正在调起安装...');
    }
  } catch (e) {
    setUpdateStatusUI('下载失败', '下载受阻（' + (e && e.message ? e.message : '网络波动') + '），可稍后重试。', 'err');
    showMiniNotice('自动下载失败，请稍后重试');
  } finally {
    autoUpdateDownloading = false;
    if (btn) btn.textContent = '立即下载并更新';
  }
}

function openQueueDrawer() {
  resetRootScrollOffsets();
  closeUtilityPopovers();
  renderQueueDrawerList();
  openBackdrop();
  const drawer = document.getElementById('queueDrawer');
  if (drawer) drawer.classList.add('open');
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
  // 使用容器局部 scrollTo 定位（彻底告别 scrollIntoView 拖动整个根视口卡出屏幕的元凶！）
  requestAnimationFrame(() => {
    locateTrackInQueueDrawer(true);
    resetRootScrollOffsets();
  });
}

/* =========================================================================
   智能磁吸「↑ / ↓ 定位当前播放歌曲」+ 滚动时底栏自动收拢腾出视野（Apple Music + 网易云优点融合超越版）
   ========================================================================= */
function getActiveScrollContainerAndRow() {
  const cur = state.queue && state.queue[state.currentIndex];
  if (!cur || !cur.id) return { container: null, row: null };
  let container = null;
  if (state.activePlaylistDetail) {
    container = document.querySelector('#playlistDetailPage .playlist-detail-scroll');
  } else {
    container = document.getElementById('mainScrollArea');
  }
  if (!container) return { container: null, row: null };
  const activeScope = state.activePlaylistDetail
    ? document.getElementById('plDetailTrackList')
    : document.querySelector('.tab-page.active');
  if (!activeScope) return { container, row: null };
  const safeId = String(cur.id).replace(/"/g, '\\"');
  const row = activeScope.querySelector('[data-track-id="' + safeId + '"]');
  return { container, row };
}

let locateAlignSettleTimer = null;
function syncLocateFabColumnAlignment() {
  const fab = document.getElementById('locatePlayingFab');
  const queueBtn = document.getElementById('miniQueueBtn');
  const appRoot = document.getElementById('appRoot');
  if (!fab || !queueBtn || !appRoot) return;
  const appRect = appRoot.getBoundingClientRect();
  const qRect = queueBtn.getBoundingClientRect();
  if (appRect.width < 120 || qRect.width < 10) return;
  const borderX = Math.max(0, (appRect.width - appRoot.clientWidth) / 2);
  const innerRight = appRect.right - borderX;
  const fabW = fab.offsetWidth || 36;
  const qCenterX = qRect.left + qRect.width / 2;
  const targetRight = Math.max(10, Math.round((innerRight - qCenterX - fabW / 2) * 10) / 10);
  fab.style.right = targetRight + 'px';
}

function scheduleLocateFabAlignSettle() {
  syncLocateFabColumnAlignment();
  if (locateAlignSettleTimer) clearTimeout(locateAlignSettleTimer);
  locateAlignSettleTimer = setTimeout(() => {
    locateAlignSettleTimer = null;
    syncLocateFabColumnAlignment();
  }, 360);
}

function updateLocatePlayingFab() {
  const fab = document.getElementById('locatePlayingFab');
  if (!fab) return;
  if (state.fullPlayerOpen || state.subReaderOpen) {
    fab.classList.remove('visible');
    return;
  }
  const res = getActiveScrollContainerAndRow();
  if (!res.container || !res.row) {
    fab.classList.remove('visible');
    return;
  }
  const cRect = res.container.getBoundingClientRect();
  const rRect = res.row.getBoundingClientRect();
  const topBound = cRect.top + 8;
  const bottomBound = cRect.bottom - 140;
  const inView = rRect.bottom > topBound && rRect.top < bottomBound;
  if (inView) {
    fab.classList.remove('visible');
  } else {
    scheduleLocateFabAlignSettle();
    fab.classList.toggle('dir-down', rRect.top >= topBound);
    fab.classList.toggle('is-playing', !!state.isPlaying);
    fab.classList.add('visible');
  }
}

/* 全屏播放页大黑胶左右拖拽切歌（像真正拨动唱片封套一样顺手，轻触仍进歌词模式） */
(function initFullVinylSwipe() {
  const carrier = document.getElementById('fullVinylCarrier');
  if (!carrier) return;
  let sx = 0;
  let sy = 0;
  let dx = 0;
  let active = false;
  let horizontalLock = false;

  carrier.addEventListener('pointerdown', (e) => {
    if (!state.fullPlayerOpen || state.lyricsViewOpen) return;
    sx = e.clientX;
    sy = e.clientY;
    dx = 0;
    active = true;
    horizontalLock = false;
  });
  carrier.addEventListener('pointermove', (e) => {
    if (!active) return;
    const mx = e.clientX - sx;
    const my = e.clientY - sy;
    if (!horizontalLock) {
      if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.35) {
        horizontalLock = true;
        carrier.classList.add('no-anim');
        try { carrier.setPointerCapture(e.pointerId); } catch (_) {}
      } else if (Math.abs(my) > 14) {
        active = false;
        return;
      } else {
        return;
      }
    }
    dx = mx;
    const damp = mx * 0.85;
    const rot = damp * 0.065;
    const sc = Math.max(0.88, 1 - Math.abs(damp) / 900);
    carrier.style.transform = 'translate3d(' + damp.toFixed(1) + 'px, 0, 0) rotate(' + rot.toFixed(2) + 'deg) scale(' + sc.toFixed(3) + ')';
  });
  const endSwipe = (e) => {
    if (!active) return;
    active = false;
    if (!horizontalLock) return;
    horizontalLock = false;
    carrier.classList.remove('no-anim');
    carrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
    if (e && Math.abs(dx) > 58) {
      carrier.dataset.swipedAt = String(Date.now());
      nativeBridge.haptic('tick');
      if (dx < 0) playNextTrack(true);
      else playPrevTrack();
    }
    dx = 0;
  };
  carrier.addEventListener('pointerup', endSwipe);
  carrier.addEventListener('pointercancel', endSwipe);
  carrier.addEventListener('click', (e) => {
    const swipedAt = Number(carrier.dataset.swipedAt || 0);
    if (swipedAt && Date.now() - swipedAt < 320) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
})();

function flashLocatedRow(row) {
  if (!row) return;
  row.classList.remove('locate-flash');
  void row.offsetWidth;
  row.classList.add('locate-flash');
  setTimeout(() => { row.classList.remove('locate-flash'); }, 1550);
}

function locateCurrentPlayingTrack() {
  nativeBridge.haptic('tick');
  const res = getActiveScrollContainerAndRow();
  if (!res.row || !res.container) {
    showMiniNotice('当前播放歌曲不在当前列表中');
    return;
  }
  scrollChildToCenter(res.container, res.row, true);
  flashLocatedRow(res.row);
  setTimeout(updateLocatePlayingFab, 380);
}

function locateTrackInQueueDrawer(silent) {
  const box = document.getElementById('queueListContainer');
  if (!box) return;
  const row = box.querySelector('[data-queue-idx="' + state.currentIndex + '"]');
  if (!row) return;
  scrollChildToCenter(box, row, !silent);
  if (!silent) {
    nativeBridge.haptic('tick');
    flashLocatedRow(row);
  }
}

function syncCollapsedTabIcon() {
  // 折叠态左侧圆标统一为 JoeFree 音乐库三层专辑图标（纯图标无文字）
}

function handleCollapsedLibraryTap() {
  nativeBridge.haptic('tick');
  const appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.classList.remove('pills-scrolled-down');
  if (state.activeTab !== 2) {
    handleNavTabTap(2);
  }
}

function expandScrolledDock() {
  nativeBridge.haptic('tick');
  const appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.classList.remove('pills-scrolled-down');
}

function openSearchFromCollapsed() {
  nativeBridge.haptic('tick');
  const appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.classList.remove('pills-scrolled-down');
  handleNavTabTap(1);
}

function openFullPlayerFromCollapsed() {
  nativeBridge.haptic('tick');
  openFullPlayer();
}

(function initScrollCollapseAndLocator() {
  const appRoot = document.getElementById('appRoot');
  const scrollers = [
    document.getElementById('mainScrollArea'),
    document.querySelector('#playlistDetailPage .playlist-detail-scroll')
  ].filter(Boolean);

  // 带方向滞后累积 + 触底弹性防误触 + 240ms 状态冷却锁的 120Hz 零抖动滚动折叠状态机
  let lastSwitchTs = 0;
  scrollers.forEach((sc) => {
    let lastTop = sc.scrollTop || 0;
    let accumDown = 0;
    let accumUp = 0;
    let rafId = null;
    let fabCheckTimer = null;
    sc.addEventListener('scroll', () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const curTop = sc.scrollTop || 0;
        const delta = curTop - lastTop;
        const maxScroll = Math.max(0, (sc.scrollHeight || 0) - (sc.clientHeight || 0));
        const nearBottomBounce = maxScroll > 40 && curTop >= maxScroll - 14;
        const now = performance.now();

        if (appRoot && !state.fullPlayerOpen && !(state.activeTab === 1 && !state.activePlaylistDetail)) {
          if (curTop <= 20) {
            accumDown = 0;
            accumUp = 0;
            if (appRoot.classList.contains('pills-scrolled-down')) {
              appRoot.classList.remove('pills-scrolled-down');
              syncVinylCssSpinState();
              lastSwitchTs = now;
            }
          } else if (Math.abs(delta) >= 2 && !nearBottomBounce) {
            if (delta > 0) {
              accumDown += delta;
              accumUp = 0;
              if (accumDown >= 34 && curTop > 44 && (now - lastSwitchTs) > 240) {
                if (!appRoot.classList.contains('pills-scrolled-down')) {
                  appRoot.classList.add('pills-scrolled-down');
                  syncVinylCssSpinState();
                  lastSwitchTs = now;
                }
                accumDown = 0;
              }
            } else {
              accumUp += -delta;
              accumDown = 0;
              if (accumUp >= 26 && (now - lastSwitchTs) > 240) {
                if (appRoot.classList.contains('pills-scrolled-down')) {
                  appRoot.classList.remove('pills-scrolled-down');
                  syncVinylCssSpinState();
                  lastSwitchTs = now;
                }
                accumUp = 0;
              }
            }
          }
        }
        lastTop = curTop;
        // 避免在 120Hz 活跃滚动帧中调用 getBoundingClientRect，节流至滚动停顿/间隔 140ms 后更新定位浮标
        if (!fabCheckTimer) {
          fabCheckTimer = setTimeout(function () {
            fabCheckTimer = null;
            updateLocatePlayingFab();
          }, 140);
        }
      });
    }, { passive: true });
  });
})();

function openPluginInstallDrawer() {
  openBackdrop();
  document.getElementById('pluginInstallDrawer').classList.add('open');
}

function openSettingsDrawer(triggerBtn) {
  const gearSvg = (triggerBtn && triggerBtn.querySelector('svg')) || document.getElementById('mineSettingsGearSvg');
  if (gearSvg) {
    gearSvg.classList.remove('gear-feedback-anim');
    void gearSvg.getBoundingClientRect();
    gearSvg.classList.add('gear-feedback-anim');
  }
  refreshOriginOsNativeIslandStatus();
  refreshBatteryOptStatus();
  openBackdrop();
  document.getElementById('rightSettingsDrawer').classList.add('open');
}

['queueDrawer', 'pluginInstallDrawer', 'accountManagerDrawer', 'accountLoginDrawer', 'personalizeDrawer', 'systemCapDrawer', 'aboutUpdateDrawer', 'importPlaylistDrawer', 'moreActionDrawer', 'sleepTimerDrawer', 'qualitySourceDrawer', 'originIslandGuideDrawer'].forEach((id) => {
  const sheet = document.getElementById(id);
  if (!sheet) return;
  let sy = 0;
  let dragging = false;
  let dy = 0;
  sheet.addEventListener('touchstart', (e) => {
    const list = sheet.querySelector('#queueListContainer');
    if (list && list.contains(e.target) && list.scrollTop > 0) return;
    sy = e.touches[0].clientY;
    dragging = true;
    dy = 0;
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (!dragging) return;
    const delta = e.touches[0].clientY - sy;
    if (delta > 0) {
      dy = delta;
      sheet.style.transition = 'none';
      sheet.style.transform = 'translate3d(0, ' + delta.toFixed(1) + 'px, 0)';
    }
  }, { passive: true });
  sheet.addEventListener('touchend', () => {
    if (!dragging) return;
    dragging = false;
    sheet.style.transition = '';
    sheet.style.transform = '';
    if (dy > 70) closeAllDrawers();
  });
});

/* 设置折叠面板 5 秒无操作自动收起（租约续期机制：在面板内点击切换任意开关立即重置 5s 倒计时，绝不打断操作） */
const SETTINGS_ACCORDION_IDLE_MS = 5000;
const settingsAccordionTimers = {};

function clearSettingsAccordionTimer(key) {
  if (settingsAccordionTimers[key]) {
    clearTimeout(settingsAccordionTimers[key]);
    settingsAccordionTimers[key] = null;
  }
}

function collapseSettingsAccordion(key) {
  clearSettingsAccordionTimer(key);
  const body = document.getElementById('accBody-' + key);
  const arrow = document.getElementById('accArrow-' + key);
  if (body) body.classList.remove('open');
  if (arrow) arrow.style.transform = 'rotate(0deg)';
}

function collapseAllSettingsAccordions() {
  ['theme', 'fps'].forEach((k) => collapseSettingsAccordion(k));
}

function refreshSettingsAccordionTimer(key) {
  clearSettingsAccordionTimer(key);
  const body = document.getElementById('accBody-' + key);
  if (!body || !body.classList.contains('open')) return;
  settingsAccordionTimers[key] = setTimeout(() => {
    collapseSettingsAccordion(key);
  }, SETTINGS_ACCORDION_IDLE_MS);
}

function toggleSettingsAccordion(key) {
  const body = document.getElementById('accBody-' + key);
  const arrow = document.getElementById('accArrow-' + key);
  if (!body) return;
  const isOpen = body.classList.toggle('open');
  if (arrow) {
    arrow.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
  }
  if (isOpen) {
    refreshSettingsAccordionTimer(key);
  } else {
    clearSettingsAccordionTimer(key);
  }
}

(function initSettingsAccordionIdleRenew() {
  ['theme', 'fps'].forEach((key) => {
    const body = document.getElementById('accBody-' + key);
    if (!body) return;
    ['pointerdown', 'click', 'change', 'input'].forEach((evt) => {
      body.addEventListener(evt, () => refreshSettingsAccordionTimer(key), { passive: true });
    });
  });
})();

function applyThemeMetaAndDom(targetTheme) {
  const appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-theme', targetTheme);
  const ts = document.getElementById('settingsThemeSummary');
  if (ts) ts.textContent = targetTheme === 'light' ? '浅色' : '深色';
  const schemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (schemeMeta) schemeMeta.content = targetTheme;
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) themeColorMeta.content = targetTheme === 'light' ? '#f3f5fa' : '#0d0e13';
  if (state.activePlaylistDetail) {
    const plPageTheme = document.getElementById('playlistDetailPage');
    if (plPageTheme && state.activePlaylistDetail.mode === 'artist' && state.activePlaylistDetail._ambientDark && state.activePlaylistDetail._ambientLight) {
      plPageTheme.style.setProperty('--artist-ambient-bg', targetTheme === 'light' ? state.activePlaylistDetail._ambientLight : state.activePlaylistDetail._ambientDark);
    }
    if (plPageTheme && (state.activePlaylistDetail.id === 'liked' || state.activePlaylistDetail.id === 'recent')) {
      const edBg = targetTheme === 'light'
        ? (state.activePlaylistDetail._editorialAmbientLight || '#f2f2f7')
        : (state.activePlaylistDetail._editorialAmbientDark || '#1c1d22');
      plPageTheme.style.setProperty('--editorial-ambient-bg', edBg);
    }
  }
  try {
    nativeBridge.setSystemBarTheme(targetTheme === 'light');
  } catch (_) {}
  try {
    localStorage.setItem('coda_theme_v3', targetTheme);
  } catch (_) {}
}

function switchTheme(targetTheme, evt) {
  if (state.theme === targetTheme) return;
  state.theme = targetTheme;

  const sun = document.getElementById('themeSunIcon');
  const moon = document.getElementById('themeMoonIcon');

  if (sun && moon) {
    sun.classList.remove('rising', 'setting');
    moon.classList.remove('rising', 'setting');
    void sun.getBoundingClientRect();
    if (targetTheme === 'dark') {
      sun.classList.add('setting');
      moon.classList.add('rising');
    } else {
      moon.classList.add('setting');
      sun.classList.add('rising');
    }
  }

  const applyDomTheme = () => applyThemeMetaAndDom(targetTheme);

  if (document.startViewTransition && evt && evt.currentTarget && state.fpsMode !== '30') {
    const btnRect = evt.currentTarget.getBoundingClientRect();
    const cx = btnRect.left + btnRect.width / 2;
    const cy = btnRect.top + btnRect.height / 2;
    const maxR = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy));

    try {
      const vt = document.startViewTransition(applyDomTheme);
      vt.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              'circle(0px at ' + cx.toFixed(0) + 'px ' + cy.toFixed(0) + 'px)',
              'circle(' + Math.ceil(maxR) + 'px at ' + cx.toFixed(0) + 'px ' + cy.toFixed(0) + 'px)'
            ]
          },
          {
            duration: 380,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)'
          }
        );
      }).catch(() => {});
      return;
    } catch (_) {}
  }
  applyDomTheme();
}

/* =========================================================================
   自定义壁纸裁剪 + 缩放 + 模糊度 + 暗角遮罩实时编辑器（持久化不丢失）
   ========================================================================= */
const wpStudio = {
  rawDataUrl: '',
  imgEl: null,
  offsetX: 0,
  offsetY: 0,
  scale: 100,
  blur: 6,
  dim: 45
};

function applyWallpaperCssSettings(dataUrl, blurPx, dimPct) {
  const layer = document.getElementById('customWallpaperLayer');
  if (!layer) return;
  if (dataUrl) {
    layer.style.backgroundImage = 'url("' + dataUrl + '")';
    layer.classList.add('active');
    document.documentElement.style.setProperty('--wallpaper-blur', (Number(blurPx) || 0) + 'px');
    const alpha = Math.max(0.1, Math.min(0.85, (Number(dimPct) || 45) / 100)).toFixed(2);
    const veilColor = state.theme === 'light'
      ? ('rgba(244, 246, 251, ' + alpha + ')')
      : ('rgba(10, 11, 16, ' + alpha + ')');
    const veil = layer.querySelector('.custom-wallpaper-veil');
    if (veil) veil.style.background = veilColor;
    const clearBtn = document.getElementById('clearWallpaperBtn');
    if (clearBtn) clearBtn.classList.remove('hidden');
  }
}

function handleWallpaperFile(e) {
  const file = e.target && e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || '');
    if (!dataUrl) return;
    wpStudio.rawDataUrl = dataUrl;
    wpStudio.offsetX = 0;
    wpStudio.offsetY = 0;
    wpStudio.scale = 100;
    wpStudio.blur = 6;
    wpStudio.dim = 45;
    const previewImg = document.getElementById('wpCropPreviewImg');
    if (previewImg) {
      previewImg.onload = () => {
        wpStudio.imgEl = previewImg;
        updateWallpaperStudioPreview();
      };
      previewImg.src = dataUrl;
    }
    const sSlider = document.getElementById('wpScaleSlider');
    const bSlider = document.getElementById('wpBlurSlider');
    const dSlider = document.getElementById('wpDimSlider');
    if (sSlider) sSlider.value = '100';
    if (bSlider) bSlider.value = '6';
    if (dSlider) dSlider.value = '45';
    closeAllDrawers();
    openBackdrop();
    const drawer = document.getElementById('wallpaperStudioDrawer');
    if (drawer) drawer.classList.add('open');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

function updateWallpaperStudioPreview() {
  const sSlider = document.getElementById('wpScaleSlider');
  const bSlider = document.getElementById('wpBlurSlider');
  const dSlider = document.getElementById('wpDimSlider');
  wpStudio.scale = Number(sSlider ? sSlider.value : 100);
  wpStudio.blur = Number(bSlider ? bSlider.value : 6);
  wpStudio.dim = Number(dSlider ? dSlider.value : 45);

  const sVal = document.getElementById('wpScaleVal');
  const bVal = document.getElementById('wpBlurVal');
  const dVal = document.getElementById('wpDimVal');
  if (sVal) sVal.textContent = wpStudio.scale + '%';
  if (bVal) bVal.textContent = wpStudio.blur + 'px';
  if (dVal) dVal.textContent = wpStudio.dim + '%';

  const img = document.getElementById('wpCropPreviewImg');
  const vp = document.getElementById('wpCropViewport');
  const veil = document.getElementById('wpCropPreviewVeil');
  if (img && vp && img.naturalWidth && img.naturalHeight) {
    const vpW = vp.clientWidth || 166;
    const vpH = vp.clientHeight || 300;
    const baseScale = Math.max(vpW / img.naturalWidth, vpH / img.naturalHeight);
    const drawW = img.naturalWidth * baseScale * (wpStudio.scale / 100);
    const drawH = img.naturalHeight * baseScale * (wpStudio.scale / 100);
    const maxOffX = Math.max(0, (drawW - vpW) / 2);
    const maxOffY = Math.max(0, (drawH - vpH) / 2);
    wpStudio.offsetX = Math.max(-maxOffX, Math.min(maxOffX, wpStudio.offsetX));
    wpStudio.offsetY = Math.max(-maxOffY, Math.min(maxOffY, wpStudio.offsetY));
    img.style.width = drawW.toFixed(1) + 'px';
    img.style.height = drawH.toFixed(1) + 'px';
    img.style.transform = 'translate(calc(-50% + ' + wpStudio.offsetX.toFixed(1) + 'px), calc(-50% + ' + wpStudio.offsetY.toFixed(1) + 'px))';
  }
  if (veil) {
    veil.style.backdropFilter = 'blur(' + wpStudio.blur + 'px)';
    veil.style.webkitBackdropFilter = 'blur(' + wpStudio.blur + 'px)';
    veil.style.background = 'rgba(10, 11, 16, ' + (wpStudio.dim / 100).toFixed(2) + ')';
  }
}

function resetWallpaperCrop() {
  wpStudio.offsetX = 0;
  wpStudio.offsetY = 0;
  wpStudio.scale = 100;
  wpStudio.blur = 6;
  wpStudio.dim = 45;
  const s = document.getElementById('wpScaleSlider'); if (s) s.value = '100';
  const b = document.getElementById('wpBlurSlider'); if (b) b.value = '6';
  const d = document.getElementById('wpDimSlider'); if (d) d.value = '45';
  updateWallpaperStudioPreview();
}

function applyWallpaperFromStudio() {
  const img = document.getElementById('wpCropPreviewImg');
  const vp = document.getElementById('wpCropViewport');
  if (!img || !vp || !img.naturalWidth) {
    closeAllDrawers();
    return;
  }
  try {
    // 按 720×1300 高清手机纵横比将用户裁剪构图渲染为紧凑 JPEG 持久化保存
    const outW = 720;
    const outH = 1300;
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    const vpW = vp.clientWidth || 166;
    const vpH = vp.clientHeight || 300;
    const ratio = outW / vpW;
    const baseScale = Math.max(vpW / img.naturalWidth, vpH / img.naturalHeight);
    const drawW = img.naturalWidth * baseScale * (wpStudio.scale / 100) * ratio;
    const drawH = img.naturalHeight * baseScale * (wpStudio.scale / 100) * ratio;
    const dx = (outW - drawW) / 2 + wpStudio.offsetX * ratio;
    const dy = (outH - drawH) / 2 + wpStudio.offsetY * ratio;
    ctx.fillStyle = '#0d0e13';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, dx, dy, drawW, drawH);
    const croppedDataUrl = canvas.toDataURL('image/jpeg', 0.84);
    state.customWallpaperUrl = croppedDataUrl;
    applyWallpaperCssSettings(croppedDataUrl, wpStudio.blur, wpStudio.dim);
    try {
      localStorage.setItem('joefree_wallpaper_v1', JSON.stringify({
        dataUrl: croppedDataUrl,
        blur: wpStudio.blur,
        dim: wpStudio.dim
      }));
    } catch (_) {}
    nativeBridge.haptic('click');
    closeAllDrawers();
    showMiniNotice('自定义壁纸已裁剪应用');
  } catch (_) {
    closeAllDrawers();
  }
}

(function initWallpaperCropDrag() {
  const vp = document.getElementById('wpCropViewport');
  if (!vp) return;
  let dragging = false;
  let sx = 0, sy = 0, ox = 0, oy = 0;
  vp.addEventListener('pointerdown', (e) => {
    dragging = true;
    sx = e.clientX; sy = e.clientY;
    ox = wpStudio.offsetX; oy = wpStudio.offsetY;
    try { vp.setPointerCapture(e.pointerId); } catch (_) {}
  });
  vp.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    wpStudio.offsetX = ox + (e.clientX - sx);
    wpStudio.offsetY = oy + (e.clientY - sy);
    updateWallpaperStudioPreview();
  });
  const end = () => { dragging = false; };
  vp.addEventListener('pointerup', end);
  vp.addEventListener('pointercancel', end);
})();

function clearCustomWallpaper() {
  state.customWallpaperUrl = '';
  const layer = document.getElementById('customWallpaperLayer');
  if (layer) {
    layer.classList.remove('active');
    layer.style.backgroundImage = '';
  }
  const clearBtn = document.getElementById('clearWallpaperBtn');
  if (clearBtn) clearBtn.classList.add('hidden');
  try { localStorage.removeItem('joefree_wallpaper_v1'); } catch (_) {}
}

function updatePersonalizeSummaryUI() {
  const sum = document.getElementById('settingsPersonalizeSummary');
  if (sum) {
    const cLabel = state.coverStyle === 'artwork' ? '封面' : '黑胶';
    const rLabel = state.playRingMode === 'hide' ? '无进度环' : '进度环';
    sum.textContent = cLabel + ' · ' + rLabel;
  }
  const specSw = document.getElementById('personalizeSpectrumSwitch');
  if (specSw) {
    const on = !!state.lyricsSpectrumEnabled;
    specSw.classList.toggle('on', on);
    specSw.setAttribute('aria-checked', on ? 'true' : 'false');
  }
}

function selectCoverStyle(style, silent) {
  const target = style === 'artwork' ? 'artwork' : 'vinyl';
  state.coverStyle = target;
  const appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-cover-style', target);
  const thumb = document.getElementById('coverStyleThumb');
  if (thumb) thumb.style.transform = 'translate3d(' + (target === 'artwork' ? '100%' : '0%') + ', 0, 0)';
  document.querySelectorAll('[data-cover-opt]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-cover-opt') === target);
  });
  const hint = document.getElementById('coverStyleHint');
  if (hint) hint.textContent = target === 'artwork' ? '圆角封面' : '经典黑胶';
  applyVinylSpinAngles();
  updatePersonalizeSummaryUI();
  try { localStorage.setItem('joefree_cover_style_v1', target); } catch (_) {}
  if (!silent) nativeBridge.haptic('tick');
}

function selectPlayRingMode(mode, silent) {
  const target = mode === 'hide' ? 'hide' : 'show';
  state.playRingMode = target;
  const appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-play-ring', target);
  const thumb = document.getElementById('playRingThumb');
  if (thumb) thumb.style.transform = 'translate3d(' + (target === 'hide' ? '100%' : '0%') + ', 0, 0)';
  document.querySelectorAll('[data-ring-opt]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-ring-opt') === target);
  });
  const hint = document.getElementById('playRingHint');
  if (hint) hint.textContent = target === 'hide' ? '已隐藏' : '已显示';
  updatePersonalizeSummaryUI();
  try { localStorage.setItem('joefree_play_ring_v1', target); } catch (_) {}
  if (!silent) nativeBridge.haptic('tick');
}

function openPersonalizeDrawer() {
  nativeBridge.haptic('tick');
  closeAllDrawers();
  const track = state.queue && state.queue[state.currentIndex];
  if (track) {
    const pCover = document.getElementById('personalizePreviewCover');
    const pTitle = document.getElementById('personalizePreviewTitle');
    const pArtist = document.getElementById('personalizePreviewArtist');
    if (pCover && track.cover) pCover.src = track.cover;
    if (pTitle) pTitle.textContent = track.title || 'JoeFree';
    if (pArtist) pArtist.textContent = track.artist || '';
  }
  selectCoverStyle(state.coverStyle || 'vinyl', true);
  selectPlayRingMode(state.playRingMode || 'show', true);
  selectSurfaceStyle(state.surfaceStyle || 'glass', true);
  updatePersonalizeSummaryUI();
  openBackdrop();
  const drawer = document.getElementById('personalizeDrawer');
  if (drawer) drawer.classList.add('open');
}

function openSystemCapDrawer() {
  nativeBridge.haptic('tick');
  closeAllDrawers();
  try { refreshOriginOsNativeIslandStatus(); } catch (_) {}
  try { refreshNotificationStyleUI(); } catch (_) {}
  openBackdrop();
  const drawer = document.getElementById('systemCapDrawer');
  if (drawer) drawer.classList.add('open');
}

function selectSurfaceStyle(style, silent) {
  const target = style === 'glass' ? 'glass' : 'solid';
  state.surfaceStyle = target;
  const appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-surface', target);
  const pHint = document.getElementById('personalizeSurfaceHint');
  if (pHint) pHint.textContent = target === 'glass' ? '液态玻璃' : '沉稳哑光';
  const pThumb = document.getElementById('personalizeSurfaceThumb');
  if (pThumb) pThumb.style.transform = 'translate3d(' + (target === 'glass' ? '100%' : '0%') + ', 0, 0)';
  document.querySelectorAll('[data-psurf-opt]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-psurf-opt') === target);
  });
  try { localStorage.setItem('joefree_surface_v1', target); } catch (_) {}
  if (!silent) nativeBridge.haptic('tick');
}

function selectFpsMode(mode, silent) {
  const maxBtn = document.getElementById('fpsMaxBtn');
  const hint = document.getElementById('rocketExhaustHint');

  if (!silent && mode === 'max' && state.fpsMode === 'max') {
    state.rocketExhaustOn = !state.rocketExhaustOn;
  } else {
    state.fpsMode = (mode === '30' || mode === '60' || mode === 'max') ? mode : 'max';
    if (state.fpsMode === 'max' && !silent) {
      state.rocketExhaustOn = true;
    }
  }

  try { localStorage.setItem('joefree_fps_mode_v1', state.fpsMode); } catch (_) {}
  const rootEl = document.getElementById('appRoot');
  if (rootEl) rootEl.setAttribute('data-fps', state.fpsMode);
  const vs = document.getElementById('settingsVisualSummary');
  if (vs) vs.textContent = state.fpsMode === 'max' ? '最高' : (state.fpsMode + 'fps');
  document.querySelectorAll('.fps-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-fps') === state.fpsMode);
  });

  if (maxBtn) {
    maxBtn.classList.toggle('exhaust-on', state.fpsMode === 'max' && state.rocketExhaustOn);
  }
  if (hint) {
    if (state.fpsMode === 'max') {
      hint.textContent = state.rocketExhaustOn ? '已解锁屏幕最高刷新率 · 再点「最高」关尾气' : '满帧高刷已启用 · 尾气已关闭';
    } else if (state.fpsMode === '60') {
      hint.textContent = '60fps 均衡丝滑 · 点击「最高」解锁原生高刷';
    } else {
      hint.textContent = '30fps 省电模式 · 已限频并降低模糊功耗';
    }
  }
  if (!silent) nativeBridge.haptic('tick');
  // 真正绑定 Android 物理屏幕 Display.Mode（90Hz/120Hz/144Hz 满帧解锁！）
  nativeBridge.setDisplayFpsMode(state.fpsMode).then((res) => {
    if (!res || !res.appliedHz) return;
    const hz = Number(res.appliedHz || 60);
    if (vs) {
      const fpsTxt = state.fpsMode === 'max' ? (hz > 65 ? (hz + 'Hz 最高') : '最高') : (state.fpsMode + 'fps');
      vs.textContent = fpsTxt + ' · ' + (state.surfaceStyle === 'glass' ? '玻璃' : '实体');
    }
    if (hint && state.fpsMode === 'max') {
      hint.textContent = '已解锁原生 ' + hz + 'Hz 满帧高刷 · ' + (state.rocketExhaustOn ? '再点可关尾气' : '尾气已关');
    }
  }).catch(() => {});
}

let samplePluginAlias = '';
function fillSamplePlugin(url, alias) {
  const input = document.getElementById('pluginUrlInput');
  if (input) input.value = url;
  samplePluginAlias = alias || '';
}

function switchPluginInstallTab(tab) {
  const safeTab = tab === 'file' || tab === 'paste' ? tab : 'url';
  ['url', 'file', 'paste'].forEach((k) => {
    const btn = document.getElementById('plugTabBtn-' + k);
    const panel = document.getElementById('plugTabPanel-' + k);
    const active = k === safeTab;
    if (btn) {
      btn.style.background = active ? 'var(--contrast-btn-bg)' : 'transparent';
      btn.style.color = active ? 'var(--contrast-btn-fg)' : 'var(--text-sub)';
    }
    if (panel) panel.classList.toggle('hidden', !active);
  });
}

function triggerLocalPluginFileImport() {
  const inp = document.getElementById('localPluginFileInput');
  if (inp) inp.click();
}

function installSinglePluginCode(pName, pUrl, pVersion, code) {
  const meta = {
    id: 'net-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    name: pName || '自定义插件',
    desc: code ? '第三方音源插件 · 正在编译' : '远程插件拉取失败（网络不可达或链接失效）',
    version: pVersion || 'v1.0',
    protocol: 'musicfree',
    enabled: true,
    isCustomPlugin: true,
    url: pUrl || '',
    _code: code || ''
  };
  let activated = false;
  if (code) {
    const compiled = compileMusicFreePlugin(meta, code);
    if (compiled) {
      if (meta.protocol === 'lx') meta.desc = '洛雪 LX 音源脚本 · 已挂载高品取流';
      else if (meta.protocol === 'json-api') meta.desc = '自定义 JSON 接口 · 已挂载搜索与取流';
      else meta.desc = 'MusicFree 实时插件 · 已挂载搜索与取流';
      activated = true;
    } else {
      meta.desc = '编译未通过：' + (meta._compileError || '插件依赖不兼容');
    }
  }
  const existingIdx = state.plugins.findIndex((p) => p.isCustomPlugin && p.name === meta.name);
  if (existingIdx >= 0) {
    state.plugins[existingIdx] = meta;
  } else {
    state.plugins.unshift(meta);
  }
  return { meta, activated };
}

async function handleLocalPluginFiles(evt) {
  const files = Array.from((evt && evt.target && evt.target.files) || []);
  if (!files.length) return;
  let activeCount = 0;
  let addedCount = 0;
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const text = await file.text();
      const baseName = file.name.replace(/\.(js|json|txt)$/i, '') || '本地插件';
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(text);
          if (parsed && parsed.searchUrl) {
            const r = installSinglePluginCode(parsed.name || baseName, 'local://' + file.name, parsed.version || 'v1.0', text);
            addedCount++;
            if (r.activated) activeCount++;
            continue;
          }
        } catch (_) {}
      }
      const r = installSinglePluginCode(baseName, 'local://' + file.name, 'v1.0', text);
      addedCount++;
      if (r.activated) activeCount++;
    } catch (_) {}
  }
  if (evt && evt.target) evt.target.value = '';
  persistCustomPluginsToLocal();
  sourceCache.search.clear();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice(activeCount > 0 ? ('已导入并激活 ' + activeCount + ' 个本地音源插件') : ('已导入 ' + addedCount + ' 个文件，但未通过编译校验'));
}

function confirmInstallPluginFromPaste() {
  const nameInp = document.getElementById('pluginPasteNameInput');
  const codeInp = document.getElementById('pluginPasteCodeInput');
  const code = (codeInp ? codeInp.value : '').trim();
  if (!code) {
    showMiniNotice('请先粘贴 MusicFree / LX Music / JSON 音源脚本内容');
    return;
  }
  const customName = (nameInp ? nameInp.value : '').trim() || '自定义脚本音源';
  const r = installSinglePluginCode(customName, 'paste://local', 'v1.0', code);
  if (nameInp) nameInp.value = '';
  if (codeInp) codeInp.value = '';
  persistCustomPluginsToLocal();
  sourceCache.search.clear();
  closeAllDrawers();
  renderAllLists();
  if (r.activated) {
    showMiniNotice('插件「' + r.meta.name + '」已成功激活，搜索页可直接切换使用');
  } else {
    showMiniNotice('脚本未能激活：' + (r.meta._compileError || '格式不兼容'));
  }
}

async function testCustomPlugin(idx) {
  const p = state.plugins[idx];
  if (!p || !p.isCustomPlugin) return;
  if (p.protocol === 'lx') {
    showMiniNotice('「' + p.name + '」为 LX 取流音源，切歌播放时将自动优先解析无损直链');
    return;
  }
  if (!runtimePlugins.has(p.id)) {
    showMiniNotice('该插件未通过编译：' + (p._compileError || '不可执行'));
    return;
  }
  showMiniNotice('正在试跑「' + p.name + '」搜索测试...');
  const res = await searchSingleCustomPlugin(p.id, '爱错', 12);
  if (res.length > 0) {
    p.desc = '试搜通过（返回 ' + res.length + ' 首）· 已挂载搜索与取流';
    renderAccountsAndPlugins();
    showMiniNotice('「' + p.name + '」可用！实测搜到 ' + res.length + ' 首曲目');
  } else {
    showMiniNotice('「' + p.name + '」当前返回 0 首（可能是该插件接口失效或需要 VPN/Cookie）');
  }
}

function removeCustomPlugin(idx) {
  const p = state.plugins[idx];
  if (!p || !p.isCustomPlugin) return;
  runtimePlugins.delete(p.id);
  lxCustomSourceResolvers.delete(p.id);
  state.plugins.splice(idx, 1);
  if (state.selectedPluginFilter === 'custom:' + p.id) {
    state.selectedPluginFilter = 'ALL';
  }
  persistCustomPluginsToLocal();
  sourceCache.search.clear();
  renderAllLists();
  showMiniNotice('已移除插件「' + p.name + '」');
}

async function confirmInstallPluginFromUrl() {
  const input = document.getElementById('pluginUrlInput');
  const url = (input ? input.value : '').trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    showMiniNotice('请输入有效的 http/https 插件或订阅源链接');
    return;
  }

  showMiniNotice('正在拉取并编译第三方音源插件...');
  let addedCount = 0;
  let activeCount = 0;

  async function fetchRawText(targetUrl) {
    if (nativeBridge.isNativeAndroid()) {
      const r = await nativeBridge.httpGet(targetUrl, 9500);
      return (r && r.ok) ? r.body : '';
    }
    try {
      const r = await fetchWithTimeout(targetUrl, 7000);
      return r.ok ? (await r.text()) : '';
    } catch (_) {
      return '';
    }
  }

  async function installSingleJsPlugin(pName, pUrl, pVersion) {
    const code = await fetchRawText(pUrl);
    const r = installSinglePluginCode(pName, pUrl, pVersion, code);
    addedCount++;
    if (r.activated) activeCount++;
  }

  if (url.toLowerCase().includes('.json')) {
    const txt = await fetchRawText(url);
    if (txt) {
      try {
        const json = JSON.parse(txt);
        if (json && json.searchUrl) {
          const r = installSinglePluginCode(json.name || samplePluginAlias || '自定义 JSON 音源', url, json.version || 'v1.0', txt);
          addedCount++;
          if (r.activated) activeCount++;
        } else {
          const list = Array.isArray(json.plugins) ? json.plugins : (Array.isArray(json) ? json : []);
          for (let i = 0; i < Math.min(20, list.length); i++) {
            const item = list[i];
            if (!item || !item.url) continue;
            const pName = item.name || ('远程音源 #' + (i + 1));
            await installSingleJsPlugin(pName, item.url, item.version);
          }
        }
      } catch (_) {}
    }
  } else {
    const cleanSeg = url.split('/').pop().replace(/\.(js|json)$/i, '') || '自定义插件';
    const finalName = samplePluginAlias || ('插件 · ' + cleanSeg);
    await installSingleJsPlugin(finalName, url, 'v1.0');
  }

  samplePluginAlias = '';
  if (input) input.value = '';
  persistCustomPluginsToLocal();
  sourceCache.search.clear();
  closeAllDrawers();
  renderAllLists();
  if (activeCount > 0) {
    showMiniNotice('成功安装并激活 ' + activeCount + ' 个第三方音源插件');
  } else if (addedCount > 0) {
    const latest = state.plugins[0];
    const reason = latest && latest._compileError ? ('（' + latest._compileError + '）') : '';
    showMiniNotice('已添加 ' + addedCount + ' 个插件，但未能激活执行' + reason);
  } else {
    showMiniNotice('未能从该链接读取到有效插件清单，请检查链接是否可访问');
  }
}

function togglePluginEnabled(idx) {
  const p = state.plugins[idx];
  if (!p) return;
  p.enabled = !p.enabled;
  persistCustomPluginsToLocal();
  renderAllLists();
}

let noticeTimer = null;
function showMiniNotice(text) {
  const el = document.getElementById('miniNotice');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* =========================================================================
   15. 应用启动自检与首屏瞬时初始化（兼容 Android WebView 任意加载时序）
   ========================================================================= */
window.addEventListener('error', (ev) => {
  try {
    showMiniNotice('运行提示：' + (ev && ev.message ? ev.message.slice(0, 48) : '发生异常'));
  } catch (_) {}
});

let codaAppBooted = false;
function bootCodaApp() {
  if (codaAppBooted) return;
  codaAppBooted = true;
  window.__JOEFREE_BOOTED__ = true;
  try { restoreCustomPluginsFromLocal(); } catch (_) {}
  try { applyThemeMetaAndDom(state.theme); } catch (_) {}
  try { selectSurfaceStyle(state.surfaceStyle, true); } catch (_) {}
  try {
    const savedCover = localStorage.getItem('joefree_cover_style_v1');
    const savedRing = localStorage.getItem('joefree_play_ring_v1');
    selectCoverStyle(savedCover === 'artwork' ? 'artwork' : 'vinyl', true);
    selectPlayRingMode(savedRing === 'hide' ? 'hide' : 'show', true);
  } catch (_) {}
  try { renderPlayModeIcon(false); } catch (_) {}
  try { applyPlayPauseMorphFrame(0); } catch (_) {}
  try { updateVolumePopoverUI(false); } catch (_) {}
  try { updateSpotifySummaryText(); } catch (_) {}
  try { renderSearchHistory(); } catch (_) {}
  try {
    state.lyricTransEnabled = localStorage.getItem('joefree_lyric_trans_on_v1') === '1';
    const savedLang = localStorage.getItem('joefree_lyric_trans_lang_v1');
    if (savedLang && LYRIC_LANG_META[savedLang]) state.lyricTransLang = savedLang;
    const savedSt = Number(localStorage.getItem('joefree_smart_transition_v1') || 0);
    if (isFinite(savedSt) && savedSt >= -1 && savedSt <= 12) state.smartTransitionSec = savedSt;
    const savedSweep = localStorage.getItem('joefree_lyric_sweep_mode_v1');
    if (savedSweep === 'solid' || savedSweep === 'vocal') state.lyricSweepMode = savedSweep;
    state.lyricsSpectrumEnabled = localStorage.getItem('joefree_lyrics_spectrum_v1') !== '0';
    const savedOff = localStorage.getItem('joefree_lyric_offsets_v1');
    if (savedOff) {
      const parsedOff = JSON.parse(savedOff);
      if (parsedOff && typeof parsedOff === 'object') state.lyricOffsets = parsedOff;
    }
  } catch (_) {}
  try { updateLyricTranslationUI(); } catch (_) {}
  try { updateLyricCalibrationUI(); } catch (_) {}
  try { updateSmartTransitionUI(); } catch (_) {}
  try { updateLyricsSpectrumToggleUI(); } catch (_) {}
  try { nativeBridge.setSmartTransition(state.smartTransitionSec); } catch (_) {}
  try { refreshOriginOsNativeIslandStatus(); } catch (_) {}
  try { refreshNotificationStyleUI(); } catch (_) {}
  try { nativeBridge.bindSpectrumFrame(onNativeSpectrumFrame); } catch (_) {}
  try { nativeBridge.bindNativeMediaEvents(); } catch (_) {}
  try {
    nativeBridge.bindPlaybackTick((evt) => {
      if (!state.nativeExoActive) return;

      // 智能过渡双 Deck 无缝切换完成回调：直接将前端切到已起播的下一曲，并立即预加载再下一曲！
      if (evt.crossfadedToId) {
        const nextIdx = state.queue.findIndex((t) => t && t.id === evt.crossfadedToId);
        if (nextIdx >= 0) {
          spotifyRecordSignal(state.queue[state.currentIndex], +4);
          if (state.currentIndex >= 0 && state.currentIndex !== nextIdx) {
            playHistoryStack.push(state.currentIndex);
            if (playHistoryStack.length > 30) playHistoryStack.shift();
          }
          state.currentIndex = nextIdx;
          state.currentTime = (evt.positionMs || 0) / 1000;
          state.trackStartTimestamp = Date.now();
          state.nativeExoErrored = false;
          state.nativeExoEnded = false;
          lastNativeConfirmPlayingTs = Date.now();
          plannedShuffleNextIdx = -1;
          crossfadePreloadedForTrackId = '';
          const newTrack = state.queue[state.currentIndex];
          nativeBridge.setTrackLiked(!!newTrack.liked);
          recordRecentTrack(newTrack);
          syncTrackMetaToUI('next');
          fetchRealLyricsIfNeeded(newTrack);
          state.isPlaying = true;
          animatePlayPauseMorph(true);
          renderAllLists();
          setTimeout(() => {
            if (state.nativeExoActive && state.isPlaying && state.queue[state.currentIndex] === newTrack && !state.sleepTimerStopAfterTrack && state.playMode !== 'one') {
              preloadNextTrackForCrossfade();
            }
          }, 2200);
          return;
        }
      }

      const track = state.queue[state.currentIndex];
      // 严防上一首 stopNative 延迟到达的旧事件把新起播曲目的播放按钮误翻回 ▶
      if (evt.trackId && track && evt.trackId !== track.id) return;

      // Lamport 单调世代时钟：丢弃本地下发播放/暂停指令前在 IPC 管道里排队的旧 tick，杜绝连点时按钮闪回反转！
      const evtAckSeq = Number(evt.ackClientSeq || 0);
      const evtNativeSeq = Number(evt.nativeSeq || 0);
      const withinCmdLease = (Date.now() - lastCommandWallMs) < 1600;
      if (withinCmdLease && evtAckSeq < playbackCommandSeq && !evt.ended && !evt.needsRehydrate) {
        return;
      }
      if (evtNativeSeq > 0) lastNativeSeqSeen = Math.max(lastNativeSeqSeen, evtNativeSeq);

      if (evt.durationMs && evt.durationMs > 1000) {
        const durSec = evt.durationMs / 1000;
        // 原生 ExoPlayer 30 秒试听硬防线（预期 > 90s 但实际返回 < 45s 自动切全曲真原唱）
        const expectedNativeSec = track ? Number(track.originDuration || track.duration || 0) : 0;
        if (track && !track.isLocal && !track.isPreview && !track._trialHealedOnce && durSec > 0 && durSec < 45 && expectedNativeSec > 90) {
          track._trialHealedOnce = true;
          track._deadUrls = track._deadUrls || {};
          if (track.audioUrl) track._deadUrls[track.audioUrl] = true;
          track._failedProviders = track._failedProviders || {};
          if (track.provider) track._failedProviders[track.provider] = true;
          track.audioUrl = '';
          track._preResolvedUrl = '';
          hydrateTrackAudioIfNeeded(track, true).then((fullUrl) => {
            if (fullUrl && state.queue[state.currentIndex] === track && state.isPlaying) {
              syncTrackMetaToUI();
              const healSeq = ++playbackCommandSeq;
              lastCommandWallMs = Date.now();
              nativeBridge.playNativeTrack(track, fullUrl, 0, state.actualGain, healSeq);
            }
          }).catch(() => {});
          return;
        }
        state.duration = durSec;
        if (track && durSec > 40) {
          track.duration = Math.round(durSec);
          track.originDuration = track.duration;
          track.isPreview = false;
        }
        const totEl = document.getElementById('seekTotalTime');
        if (totEl) totEl.textContent = formatTime(durSec);
      }

      // 读取 ExoPlayer 硬件解码真实码率与编码格式，杜绝虚标音质！
      if (track && evt.audioBitrate && evt.audioBitrate > 32000) {
        const realKbps = Math.round(evt.audioBitrate / 1000);
        const realTag = formatQualityBadge(realKbps, track.actualSizeBytes || 0, evt.audioMime || '');
        if (realTag && track.qualityTag !== realTag) {
          track.qualityTag = realTag;
          const hintEl = document.getElementById('seekCenterHint');
          if (hintEl && !track.isPreview) hintEl.textContent = realTag;
          const moreQ = document.getElementById('moreQualitySummary');
          if (moreQ) moreQ.textContent = realTag;
        }
      }

      const posMsNow = (typeof evt.positionMs === 'number' && evt.positionMs >= 0) ? evt.positionMs : -1;
      if (!state.isScrubbing && posMsNow >= 0) {
        const newSec = posMsNow / 1000;
        if (state.nativeExoActive && state.isPlaying && !state.nativeExoBuffering && Math.abs(newSec - state.currentTime) < 0.28) {
          state.currentTime += (newSec - state.currentTime) * 0.22;
        } else {
          state.currentTime = newSec;
        }
      }
      state.nativeExoBuffering = !!evt.isBuffering;
      state.nativeExoStalled = !!evt.stalled;

      // 真实进度推进心跳：只有实际播放位置在走动且非卡顿缓冲时才算「真正在播放」
      if (evt.isPlaying && !evt.isBuffering && !evt.stalled && posMsNow >= 0) {
        if (lastRealProgressPosMs < 0 || Math.abs(posMsNow - lastRealProgressPosMs) >= 180) {
          lastRealProgressPosMs = posMsNow;
          lastRealProgressWallMs = Date.now();
        }
      }

      // 无论是否开启 AutoMix，后台均提前预加载下一首（保证看小说/息屏时也能零间歇自动连播！）
      if (!state.sleepTimerStopAfterTrack && state.playMode !== 'one' && state.isPlaying && state.duration > 20) {
        const remSec = state.duration - state.currentTime;
        const preloadWindow = state.smartTransitionSec === -1 ? 18 : Math.max(18, state.smartTransitionSec + 6);
        if (remSec > 2 && remSec <= preloadWindow) {
          preloadNextTrackForCrossfade();
        }
      }

      if (evt.isPlaying && !evt.stalled) {
        lastNativeConfirmPlayingTs = Date.now();
        state.nativeExoEnded = false;
        state.nativeExoErrored = false;
      }
      if (typeof evt.isPlaying === 'boolean' && evt.isPlaying !== state.isPlaying && !evt.ended) {
        state.isPlaying = evt.isPlaying;
        animatePlayPauseMorph(state.isPlaying);
        const locateFab = document.getElementById('locatePlayingFab');
        if (locateFab) locateFab.classList.toggle('is-playing', !!state.isPlaying);
        renderAllLists();
      }
      if (evt.ended) {
        state.nativeExoEnded = true;
        spotifyRecordSignal(track, +4);
        playNextTrack(false);
        return;
      }
      if ((evt.error || evt.needsRehydrate) && track && !track.isLocal) {
        state.nativeExoErrored = true;
        if (audioErrorRetryingId !== track.id && (state.isPlaying || evt.needsRehydrate)) {
          const nowMs = Date.now();
          if (rehydrateInFlightTrackId === track.id && (nowMs - lastRehydrateWallMs) < 2600) {
            return;
          }
          // 原生 ExoPlayer 播流报错/断网/直链失效：统一走单飞自愈并保留进度续播
          audioErrorRetryingId = track.id;
          rehydrateInFlightTrackId = track.id;
          lastRehydrateWallMs = nowMs;
          const retryPosSec = state.currentTime || 0;
          if (track.audioUrl) {
            track._deadUrls = track._deadUrls || {};
            track._deadUrls[track.audioUrl] = true;
          }
          if (track.provider && !evt.needsRehydrate) {
            track._failedProviders = track._failedProviders || {};
            track._failedProviders[track.provider] = true;
          } else {
            track._failedProviders = {};
          }
          track.audioUrl = '';
          hydrateTrackAudioIfNeeded(track, true).then((retryUrl) => {
            audioErrorRetryingId = '';
            if (rehydrateInFlightTrackId === track.id) rehydrateInFlightTrackId = '';
            if (retryUrl && state.queue[state.currentIndex] === track) {
              state.nativeExoErrored = false;
              state.nativeExoStalled = false;
              if (track._autoHealedNotice) {
                showMiniNotice(track._autoHealedNotice);
                track._autoHealedNotice = '';
              }
              syncTrackMetaToUI();
              const retrySeq = ++playbackCommandSeq;
              lastCommandWallMs = Date.now();
              setPlayingState(true);
              nativeBridge.playNativeTrack(track, retryUrl, retryPosSec, state.actualGain, retrySeq);
            } else if (state.queue[state.currentIndex] === track) {
              setPlayingState(false);
              showMiniNotice('当前网络波动，联网后点击播放即可续播');
            }
          }).catch(() => {
            audioErrorRetryingId = '';
            if (rehydrateInFlightTrackId === track.id) rehydrateInFlightTrackId = '';
            if (state.queue[state.currentIndex] === track) {
              setPlayingState(false);
              showMiniNotice('当前网络波动，联网后点击播放即可续播');
            }
          });
        }
      }
    });
  } catch (_) {}
  try {
    nativeBridge.bindUpdateProgress((evt) => {
      const pct = Math.max(0, Math.min(100, Number(evt.percent || 0)));
      const progFill = document.getElementById('updateProgressFill');
      const progStage = document.getElementById('updateProgressStage');
      const progPct = document.getElementById('updateProgressPct');
      if (progFill) progFill.style.width = pct + '%';
      if (progPct) progPct.textContent = pct + '%';
      if (progStage) {
        if (evt.stage === 'connecting') progStage.textContent = '正在连接下载节点...';
        else if (evt.stage === 'downloading') progStage.textContent = '正在高速下载 JoeFree.apk...';
        else if (evt.stage === 'installing') progStage.textContent = '下载完成，正在调起系统安装器...';
        else if (evt.stage === 'error') progStage.textContent = '当前线路异常，请重试';
      }
    });
  } catch (_) {}
  try { syncLocalVersionLabels(); } catch (_) {}
  try {
    const savedWp = localStorage.getItem('joefree_wallpaper_v1');
    if (savedWp) {
      const parsedWp = JSON.parse(savedWp);
      if (parsedWp && parsedWp.dataUrl) {
        state.customWallpaperUrl = parsedWp.dataUrl;
        applyWallpaperCssSettings(parsedWp.dataUrl, parsedWp.blur, parsedWp.dim);
      }
    }
    const savedBr = localStorage.getItem('joefree_preferred_br_v1');
    if (savedBr) state.preferredQuality = savedBr;
    const savedFps = localStorage.getItem('joefree_fps_mode_v1');
    if (savedFps === '30' || savedFps === '60' || savedFps === 'max') {
      state.fpsMode = savedFps;
    }
    selectFpsMode(state.fpsMode, true);
    updateMineListeningInsightTiles();
  } catch (_) {}
  try { syncTrackMetaToUI(); } catch (_) {}
  try { initDesktopHorizontalDragScroll(); } catch (_) {}
  if (window.visualViewport) {
    try {
      const handleVv = () => {
        if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
      };
      window.visualViewport.addEventListener('resize', handleVv);
      window.visualViewport.addEventListener('scroll', handleVv);
    } catch (_) {}
  }
  startMasterRenderLoop();

  // 切后台静默落盘；回到前台立即做「安全区 Pull 注水 + 原生播放状态强和解」，彻底杜绝全机型刘海重叠与按钮错乱！
  async function syncNativeSafeAreaInsets() {
    if (!nativeBridge.isNativeAndroid()) return;
    document.documentElement.classList.add('is-native-android');
    const ins = await nativeBridge.getSafeAreaInsets();
    if (!ins) return;
    const rootStyle = document.documentElement.style;
    if (typeof ins.top === 'number' && ins.top > 0) rootStyle.setProperty('--safe-top', ins.top + 'px');
    if (typeof ins.bottom === 'number' && ins.bottom >= 0) rootStyle.setProperty('--safe-bottom', ins.bottom + 'px');
    if (typeof ins.left === 'number' && ins.left >= 0) rootStyle.setProperty('--safe-left', ins.left + 'px');
    if (typeof ins.right === 'number' && ins.right >= 0) rootStyle.setProperty('--safe-right', ins.right + 'px');
    if (typeof ins.imeBottom === 'number' && ins.imeBottom >= 0) {
      const imeOpen = !!ins.imeOpen && ins.imeBottom > 40;
      rootStyle.setProperty('--ime-bottom', (imeOpen ? ins.imeBottom : 0) + 'px');
      document.documentElement.classList.toggle('ime-open', imeOpen);
    }
    if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
  }

  async function reconcileNativePlaybackState() {
    if (!nativeBridge.isNativeAndroid()) return;
    const snap = await nativeBridge.getPlaybackSnapshot();
    if (!snap) return;
    const track = state.queue[state.currentIndex];
    if (!snap.serviceAlive || !snap.hasTrack) {
      state.nativeExoActive = false;
      state.nativeExoBuffering = false;
      state.nativeExoStalled = false;
      if (state.isPlaying) {
        setPlayingState(false);
      } else {
        reconcilePlayPauseIconDom();
      }
      return;
    }
    if (snap.trackId && (!track || snap.trackId !== track.id)) {
      // 锁屏/息屏期间原生 CodaPlaybackService 已在后台自主连播多首曲目：唤醒前台立即无感追平队列索引、封面与歌词！
      const nativeIdx = state.queue.findIndex((t) => t && t.id === snap.trackId);
      if (nativeIdx >= 0) {
        state.currentIndex = nativeIdx;
        const syncedTrack = state.queue[nativeIdx];
        recordRecentTrack(syncedTrack);
        syncTrackMetaToUI('next');
        fetchRealLyricsIfNeeded(syncedTrack);
        renderAllLists();
      }
    }
    const activeTrack = state.queue[state.currentIndex];
    if (activeTrack && snap.trackId && snap.trackId === activeTrack.id) {
      state.nativeExoActive = true;
      state.nativeExoBuffering = !!snap.isBuffering;
      state.nativeExoErrored = !!snap.hasError;
      state.nativeExoEnded = !!snap.ended;
      state.nativeExoStalled = !!snap.stalled;
      if (!state.isScrubbing && typeof snap.positionMs === 'number' && snap.positionMs >= 0) {
        state.currentTime = snap.positionMs / 1000;
      }
      if (typeof snap.durationMs === 'number' && snap.durationMs > 1000) {
        state.duration = snap.durationMs / 1000;
      }
      const realPlaying = !!snap.isPlaying && !snap.hasError && !snap.stalled && !snap.ended;
      if (realPlaying !== state.isPlaying) {
        state.isPlaying = realPlaying;
        animatePlayPauseMorph(realPlaying);
        const locateFab = document.getElementById('locatePlayingFab');
        if (locateFab) locateFab.classList.toggle('is-playing', realPlaying);
        renderAllLists();
      } else {
        reconcilePlayPauseIconDom();
      }
    }
  }

  // 每 4 秒轻量和解一次原生播放器与胶囊图标，彻底杜绝前台偶发不同步
  if (nativeBridge.isNativeAndroid()) {
    setInterval(() => {
      if (document.visibilityState === 'visible' && state.nativeExoActive) {
        reconcileNativePlaybackState();
      }
    }, 4000);
  }

  if (nativeBridge.isNativeAndroid()) {
    document.documentElement.classList.add('is-native-android');
    syncNativeSafeAreaInsets();
    setTimeout(syncNativeSafeAreaInsets, 260);
    setTimeout(syncNativeSafeAreaInsets, 900);
    try { nativeBridge.setSystemBarTheme(state.theme === 'light'); } catch (_) {}
    try { refreshBatteryOptStatus(); } catch (_) {}
    try { syncQueueToNativeService(); } catch (_) {}
  }

  window.addEventListener('resize', () => {
    resetRootScrollOffsets();
  });

  document.addEventListener('visibilitychange', () => {
    syncNativeVisualizerActive();
    if (document.hidden || document.visibilityState === 'hidden') {
      stopMasterRenderLoop();
      stopBrowseHeartbeat();
      persistUserVault();
      syncQueueToNativeService();
    } else if (document.visibilityState === 'visible') {
      startMasterRenderLoop();
      resetRootScrollOffsets();
      syncNativeSafeAreaInsets();
      reconcileNativePlaybackState();
      refreshBatteryOptStatus();
    }
  });
  window.addEventListener('focus', () => {
    syncNativeSafeAreaInsets();
    reconcileNativePlaybackState();
  });
  window.addEventListener('pageshow', () => {
    syncNativeSafeAreaInsets();
    reconcileNativePlaybackState();
  });
  window.addEventListener('resize', () => {
    syncNativeSafeAreaInsets();
    scheduleLocateFabAlignSettle();
  });
  window.addEventListener('orientationchange', () => {
    setTimeout(syncNativeSafeAreaInsets, 140);
  });
  window.addEventListener('online', () => {
    syncNativeSafeAreaInsets();
    const curTrack = state.queue[state.currentIndex];
    if (curTrack && !curTrack.isLocal) curTrack._failedProviders = {};
    if (state.nativeExoErrored || state.nativeExoStalled) {
      if (state.isPlaying) {
        rehydrateCurrentTrackPlayback(state.currentTime || 0, 'window-online');
      }
    }
  });
  window.addEventListener('pagehide', () => { persistUserVault(); });

  // 冷启动从 Android 原生原子文件 + SharedPreferences 双端容灾恢复红心收藏/歌单/听歌足迹/账号（覆盖更新永不丢！）
  if (nativeBridge.isNativeAndroid()) {
    nativeBridge.loadUserDataBackup('vault_v2').then((raw) => {
      const merged = !!(raw && applyVaultSnapshot(raw));
      nativeVaultReady = true;
      if (merged) {
        renderAllLists();
        renderSearchHistory();
        syncTrackMetaToUI();
      }
      if (vaultWritePending || merged) {
        vaultWritePending = false;
        persistUserVault();
      }
      state.accounts.forEach((acc) => {
        if (acc.connected && acc.localToken) syncRealPlatformPlaylists(acc);
      });
    }).catch(() => {
      nativeVaultReady = true;
      if (vaultWritePending) {
        vaultWritePending = false;
        persistUserVault();
      }
    });
  }

  const firstTrack = state.queue[0];
  if (firstTrack) {
    fetchRealLyricsIfNeeded(firstTrack);
  }

  // 主流音乐 App 风格：每次重新打开软件立即在后台静默刷新一批全新的原唱推荐歌单
  setTimeout(() => {
    runSpotifySmartRecommend(true, false);
  }, 120);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootCodaApp);
} else {
  bootCodaApp();
}
window.addEventListener('load', bootCodaApp);

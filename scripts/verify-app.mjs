import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'www/styles.css'), 'utf8');
const twCss = fs.readFileSync(path.join(root, 'www/tailwind.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'www/app.js'), 'utf8');
const srcJs = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');
const manifest = fs.readFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8');

const errors = [];
function assert(cond, msg) {
  if (!cond) errors.push(msg);
}

// 1. JS syntax check via Node
try {
  execFileSync(process.execPath, ['--check', path.join(root, 'www/app.js')], { stdio: 'pipe' });
} catch (err) {
  errors.push('JS syntax error in www/app.js: ' + (err.stderr ? err.stderr.toString() : err.message));
}

// 2. Brace balance in CSS & JS & Java
function checkBraces(content, label) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];
    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inSingle) {
      if (ch === '\\') { i++; continue; }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') { i++; continue; }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
    if (!label.endsWith('.css') && ch === '/' && next === '/') { inLineComment = true; i++; continue; }
    if (ch === "'") { inSingle = true; continue; }
    if (ch === '"') { inDouble = true; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    if (depth < 0) {
      errors.push(`${label}: unexpected closing brace at index ${i}`);
      return;
    }
  }
  assert(depth === 0, `${label}: unbalanced braces (final depth=${depth})`);
}

checkBraces(css, 'www/styles.css');
checkBraces(twCss, 'www/tailwind.css');

const javaDir = path.join(root, 'android/app/src/main/java/com/coda/musicplayer');
for (const file of fs.readdirSync(javaDir)) {
  if (file.endsWith('.java')) {
    const src = fs.readFileSync(path.join(javaDir, file), 'utf8');
    checkBraces(src, file);
    assert(src.includes('package com.coda.musicplayer;'), `${file}: missing package declaration`);
  }
}

// 3. HTML structural balance & zero external blocking resources
const voidTags = new Set(['meta', 'link', 'img', 'input', 'br', 'hr', 'source', 'area', 'base', 'col', 'embed', 'param', 'track', 'wbr']);
const tagRegex = /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*>/g;
const htmlWithoutScripts = html.replace(/<script[\s\S]*?<\/script>/g, '');
const stack = [];
let m;
while ((m = tagRegex.exec(htmlWithoutScripts)) !== null) {
  const full = m[0];
  const tag = m[1].toLowerCase();
  if (full.endsWith('/>') || voidTags.has(tag)) continue;
  if (full.startsWith('</')) {
    const top = stack.pop();
    if (top !== tag) {
      errors.push(`HTML mismatch: expected </${top}>, found </${tag}>`);
      break;
    }
  } else {
    stack.push(tag);
  }
}
assert(stack.length === 0, `HTML unclosed tags remaining: ${stack.join(', ')}`);
assert(!html.includes('cdn.tailwindcss.com'), 'External Tailwind CDN must be removed for offline APK');
assert(!html.includes('fonts.googleapis.com'), 'External Google Fonts must be removed for offline APK');

// 4. Verify all 4 tab sections exist & all HTML inline handlers exist in app.js
for (const tabId of ['tabPage-discover', 'tabPage-search', 'tabPage-library', 'tabPage-mine']) {
  assert(html.includes(`id="${tabId}"`), `Missing tab section: ${tabId}`);
}

const handlerMatches = [...html.matchAll(/on(?:click|change|submit)="([^"]+)"/g)];
const fnDefs = new Set([...js.matchAll(/function\s+([a-zA-Z0-9_]+)\s*\(/g)].map((x) => x[1]));
for (const hm of handlerMatches) {
  const expr = hm[1];
  const calls = [...expr.matchAll(/\b([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g)].map((x) => x[1]);
  for (const fn of calls) {
    if (['stopPropagation', 'preventDefault', 'getElementById', 'click'].includes(fn)) continue;
    assert(fnDefs.has(fn), `HTML handler calls undefined JS function: ${fn}`);
  }
}

// 5. Verify all getElementById references in app.js exist in index.html
const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((x) => x[1]));
const jsIdRefs = [...js.matchAll(/getElementById\(\s*'([^']+)'\s*\)/g)].map((x) => x[1]);
for (const id of jsIdRefs) {
  assert(htmlIds.has(id), `app.js references missing HTML id: #${id}`);
}

// 6. Feature-specific requirement checks
const varsGradle = fs.readFileSync(path.join(root, 'android/variables.gradle'), 'utf8');
const playbackSvc = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/coda/musicplayer/CodaPlaybackService.java'), 'utf8');
const mediaPlugin = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/coda/musicplayer/CodaMediaPlugin.java'), 'utf8');
const mainAct = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/coda/musicplayer/MainActivity.java'), 'utf8');

assert(varsGradle.includes('minSdkVersion = 29'), 'Android minSdkVersion must target Android 10+ (API 29)');
assert(!/\?\./.test(js) && !/\?\?/.test(js), 'Compiled www/app.js must remain compatible with Android 10 WebView (Chrome 74+, no ?. or ??)');
assert(!playbackSvc.includes('requestAudioFocus'), 'CodaPlaybackService must NOT steal AudioFocus from WebView audio');
assert(mediaPlugin.includes('public void httpGet('), 'CodaMediaPlugin missing native httpGet for CORS-free music sources');
assert(html.includes('viewport-fit=cover'), 'Missing viewport-fit=cover');
assert(css.includes('safe-area-inset-top') && css.includes('safe-area-inset-bottom'), 'Missing safe-area-inset-* CSS');
assert(css.includes('border-radius: 9999px'), 'Missing 9999px floating capsule bottom nav');
assert(srcJs.includes('首先感谢coda和MusicFree开发者给的开源项目，这个项目是基于这两位开发者项目整合到一起的一款安卓软件。'), 'Updated developer notes text missing');
assert(html.includes('id="subReaderPage"'), 'Missing Plan B full-screen sub-reader page');
assert(html.includes('id="playlistDetailPage"'), 'Missing playlist detail page');
assert(!html.includes('id="dynamicIslandCapsule"'), 'In-app floating Dynamic Island capsule must be removed');
assert(!html.includes('id="nativeIslandPermBtn"') && !manifest.includes('SYSTEM_ALERT_WINDOW'), 'Useless SYSTEM_ALERT_WINDOW overlay permission and button must be removed');
assert(!fs.existsSync(path.join(root, 'android/app/src/main/java/com/coda/musicplayer/FloatingIslandOverlayService.java')), 'FloatingIslandOverlayService.java must be deleted');
assert(html.includes('我喜欢的音乐') && html.includes('最近播放') && html.includes('本地与已下载') && html.includes('导入本地音频'), 'Missing 2x2 library cards');
assert(html.includes('关于软件') && html.includes('id="aboutUpdateDrawer"'), 'Missing About & GitHub Auto-Update drawer');
assert(html.includes('floating-settings-btn') && html.includes('>JoeFree<'), 'Missing fixed top-right settings button or JoeFree brand title');
assert(playbackSvc.includes('extends MediaSessionService') && playbackSvc.includes('addSession(mediaSession)') && playbackSvc.includes('onUpdateNotification(mediaSession') && playbackSvc.includes('DefaultMediaNotificationProvider') && playbackSvc.includes('ExoPlayer'), 'CodaPlaybackService must call addSession() + onUpdateNotification() so Media3 posts lock-screen & Origin Island media card');
assert(mainAct.includes('MediaController.Builder'), 'MainActivity must bind MediaController to CodaPlaybackService');
assert(html.includes('id="accBody-theme" class="accordion-body"') && html.includes('id="accBody-fps" class="accordion-body"'), 'Settings accordions must default to collapsed on boot');
assert(srcJs.includes('fetchKugouCodePlaylist') && !srcJs.includes('个人曲库'), 'Must use real Kugou Code playlist parser and never inject fake filler playlists');
assert(mediaPlugin.includes('public void nativePlayTrack(') && mediaPlugin.includes('dispatchPlaybackTick('), 'CodaMediaPlugin missing native ExoPlayer playback bridge');
assert(/compileSdkVersion\s*=\s*(3[6-9]|[4-9]\d)/.test(varsGradle) && /targetSdkVersion\s*=\s*(3[6-9]|[4-9]\d)/.test(varsGradle), 'Android SDK must target API 36+ for Android 10-17 compatibility');
assert(srcJs.includes('searchKugouDirect') && srcJs.includes('resolveKugouTrackUrl') && css.includes('.android-frame.pills-scrolled-down .locate-playing-fab'), 'Missing Kugou direct source or scroll-collapsed locate FAB alignment');
assert(css.includes('.mini-progress-ring-svg') && css.includes('data-surface="glass"') && html.includes('selectSurfaceStyle('), 'Missing decoupled mini progress ring or solid/glass surface style switcher');
assert(srcJs.includes('syncRealPlatformPlaylists') && srcJs.includes('fetchKugouSharePlaylist') && srcJs.includes('canUseNativeExoPlayer'), 'Missing multi-platform playlist sync, Kugou link importer, or native ExoPlayer integration');
assert(mediaPlugin.includes('public void downloadAndInstallApk(') && mediaPlugin.includes('public void getAppVersion(') && mediaPlugin.includes('public void saveQrAndLaunchApp('), 'Missing native APK auto-updater or native app launch methods');
assert(css.includes('.full-play-main-btn') && css.includes('background: transparent !important;'), 'Missing pure transparent Apple Music play/pause button');
assert(css.includes('.floating-nav-wrap.search-morphed') && html.includes('id="bottomSearchMorphBar"') && srcJs.includes('initLiquidNavDrag'), 'Missing morphing bottom search bar or liquid glass drag glider');
assert(srcJs.includes('searchNeteaseDirect') && srcJs.includes('searchDeezerGlobal') && srcJs.includes('compileMusicFreePlugin'), 'Missing expanded global catalogs or real MusicFree plugin runner');
assert(srcJs.includes('type=3') && srcJs.includes('launchNativeAppQrAuth'), 'Missing Netease type=3 QR fix or direct app launch auth');
assert(html.includes('am-lib-list') && css.includes('.am-lib-row'), 'Missing Apple Music minimalist library layout');
assert(mediaPlugin.includes('public void saveUserDataBackup(') && srcJs.includes('persistUserVault'), 'Missing dual-write persistent user data vault');
assert(!srcJs.slice(srcJs.indexOf('const DEFAULT_TRACKS = ['), srcJs.indexOf('const DEFAULT_ACCOUNTS = [')).includes('liked: true'), 'DEFAULT_TRACKS must not ship with fake pre-liked songs');
assert(srcJs.includes('AI_SING_PATTERN') && srcJs.includes('loadMoreSpotifyRecommendations') && srcJs.includes('syncRealNeteaseUserPlaylists'), 'Missing AI/cover filter, 50-track infinite Spotify feed, or real Netease playlist sync');
assert(!css.includes('.capsule-ctrl-btn::after'), 'Mini capsule button white glow ring ::after must be removed');
assert(html.includes('id="importPlaylistDrawer"') && html.includes('id="searchClearBtn"') && html.includes('id="discoverFooterArea"'), 'Missing external playlist importer, search clear button, or 50-track footer area');
assert(html.includes('id="moreActionDrawer"') && html.includes('id="qualitySourceDrawer"') && html.includes('id="libraryPlaylistSegments"') && html.includes('id="volumeRangeSlider"'), 'Missing sleep timer drawer, quality selector drawer, library segments, or volume slider');
assert(srcJs.includes('setSleepTimer') && srcJs.includes('selectAudioQuality') && srcJs.includes('resolveNeteaseAuthenticatedUrl') && srcJs.includes('pinResolvedSourceToTrack') && srcJs.includes('pollQqQrStatus'), 'Missing sleep timer, quality switcher, Netease auth player, source pinning, or QQ QR polling');
assert(css.includes('.am-platform-glyph') && css.includes('.am-editorial-card'), 'Missing Apple monochrome platform glyphs or editorial chart cards');
assert(mediaPlugin.includes('public void pickAndInstallLocalApk(') && mediaPlugin.includes('public void hapticFeedback(') && mediaPlugin.includes('public void openExternalUrl('), 'Missing local APK updater, native haptics, or GitHub feedback browser launcher');
assert(manifest.includes('android.permission.VIBRATE'), 'Missing VIBRATE permission for Android haptics');
assert(html.includes('id="wallpaperStudioDrawer"') && html.includes('id="plDetailSearchInput"') && html.includes('startLocalApkUpdate()') && html.includes('openGithubFeedback()'), 'Missing wallpaper studio, in-playlist search, local APK update, or GitHub feedback button');
assert(srcJs.includes('设计这款软件主页是开发者本人的平时操作和使用习惯。参考设计有Apple Music的方案。') && srcJs.includes('lastQueue:') && srcJs.includes('makeAppleSystemCover') && srcJs.includes('fetchQqPlaylistById'), 'Missing updated dev notes, last-played persistence, Apple system covers, or QQ playlist importer');
assert(css.includes('touch-action: pan-y;') && css.includes('.floating-settings-btn.hidden-overlay') && css.includes('.lyric-sweep-active'), 'Missing capsule swipe fix, floating gear auto-hide, or karaoke lyric sweep');
assert(manifest.includes('<queries>') && manifest.includes('com.kugou.android.lite') && manifest.includes('androidx.media3.session.MediaSessionService'), 'Missing Android 11+ <queries> package visibility or MediaSessionService declaration');
assert(srcJs.includes('runSmoothGpuVinylFlight') && srcJs.includes('openCurrentArtistPage') && srcJs.includes('updateLyricSweepProgress') && srcJs.includes('https://m.kugou.com/'), 'Missing smooth GPU vinyl flight, artist discography page, karaoke lyric sweep, or valid Kugou mobile URL');
assert(!html.includes('免 VPN'), 'Local APK update label must not contain 免 VPN');
assert(mainAct.includes('OnBackPressedCallback') && srcJs.includes('window.__handleHardwareBack'), 'Missing Android hardware back hierarchical navigation stack');
assert(mediaPlugin.includes('public void openWebAuth('), 'Missing native openWebAuth for official login cookie extraction');
assert(srcJs.includes("qrcode(0, 'H')") && js.includes('var qrcode = function()'), 'Missing ISO/IEC 18004 standard QR encoder');
assert(srcJs.includes('scoreTrackOriginality') && srcJs.includes('buildJooxDirectCover'), 'Missing original-artist re-ranking or direct JOOX cover formula');
assert(html.includes('id="searchHistorySection"') && !html.includes("quickSearch('G-DRAGON')"), 'Search tab must not ship with hardcoded fake search history');
assert(srcJs.includes('lyric-line-text'), 'Lyrics right-side blank area tap-to-return missing');
assert(srcJs.includes('music-api.gdstudio.xyz') && srcJs.includes('api.vkeys.cn') && srcJs.includes('discoveryprovider.audius.co'), 'Missing updated global/Chinese/JP/US full-track music sources');

const accBlock = srcJs.slice(srcJs.indexOf('const DEFAULT_ACCOUNTS = ['), srcJs.indexOf('];', srcJs.indexOf('const DEFAULT_ACCOUNTS = [')));
for (const id of ['kugou_concept', 'netease', 'qqmusic', 'kugou', 'soda', 'spotify']) {
  assert(accBlock.includes(`id: '${id}'`), `Missing account platform: ${id}`);
}
assert(!accBlock.includes('connected: true'), 'All 6 accounts must default to connected: false');

assert(srcJs.includes('setPositionState') && srcJs.includes("'seekto'") && srcJs.includes('artwork:'), 'Incomplete MediaSession implementation');
assert(manifest.includes('FOREGROUND_SERVICE_MEDIA_PLAYBACK') && manifest.includes('WAKE_LOCK') && manifest.includes('CodaPlaybackService'), 'AndroidManifest missing playback service or permissions');
assert(playbackSvc.includes('buildCenteredCustomNotification') && playbackSvc.includes('DecoratedCustomViewStyle') && playbackSvc.includes('isVivoOrIqooDevice'), 'Missing vivo/OriginOS centered progress bar notification card');
assert(mediaPlugin.includes('ret.put("finalUrl"') && mediaPlugin.includes('public void setNotificationStyle('), 'CodaMediaPlugin missing finalUrl redirect tracking or notification style switcher');
assert(srcJs.includes('LYRICS_IMMERSIVE_DELAY_MS = 1000') && srcJs.includes('wakeLyricsControls') && css.includes('.lyrics-mode.lyrics-immersive'), 'Missing 1s auto-hide immersive lyrics controls');
assert(srcJs.includes('ensureTrackLyricTranslation') && srcJs.includes('translateLinesViaYoudao') && html.includes('id="lyricTranslateBtn"') && html.includes('id="lyricLangPopover"'), 'Missing Apple Music multi-language lyric translation');
assert(srcJs.includes('joefreeMd5') && srcJs.includes('pollKugouQrStatus') && srcJs.includes('syncRealKugouUserPlaylists') && srcJs.includes('fetchKugouByGlobalCollectionId'), 'Missing Kugou Concept official QR login or 6-path playlist importer');
assert(srcJs.includes('fetchNeteaseSimilarGraphTracks') && srcJs.includes('fetchDeezerRelatedGraphTracks') && srcJs.includes('sampleBanditScore') && srcJs.includes('dislikeDiscoverTrack'), 'Missing JoeRec V2 collaborative graph & Thompson Bandit recommendation engine');
assert(playbackSvc.includes('completeCrossfadeSwap') && playbackSvc.includes('isPlayerEffectivelyPlaying') && playbackSvc.includes('exoPlayer.getAudioFormat()'), 'Missing V1.0.15 crossfade smart transition, play-state fix, or real hardware bitrate reporting');
assert(srcJs.includes('setSmartTransition') && srcJs.includes('openCreatePlaylistDrawer') && srcJs.includes('openAddToPlaylistDrawer') && srcJs.includes('openPlaylistManageDrawer') && srcJs.includes('detectLineLangCode') && srcJs.includes('tryHydrateOfficialNeteaseTlyric') && srcJs.includes('trackNeedsRealCover'), 'Missing V1.0.15 smart transition, custom playlists, long-press pin/reorder, smart same-lang skip translation, or cover hydration fix');
assert(html.includes('id="createPlaylistDrawer"') && html.includes('id="addToPlaylistDrawer"') && html.includes('id="playlistManageDrawer"') && html.includes('智能过渡'), 'Missing V1.0.15 custom playlist, add-to-playlist, playlist manage drawers, or smart transition UI');
assert(fs.existsSync(path.join(root, 'android/app/src/main/java/com/coda/musicplayer/OriginOsNativeIsland.java')) && fs.existsSync(path.join(root, 'android/app/src/main/java/com/coda/musicplayer/OriginIslandShizukuService.java')) && fs.existsSync(path.join(root, 'android/app/src/main/aidl/com/coda/musicplayer/IOriginIslandService.aidl')), 'Missing V1.0.16 real OriginOS 6 SuperX + Shizuku native island files');
assert(srcJs.includes('estimateVocalDurationSec') && srcJs.includes('adjustLyricOffset') && srcJs.includes('fetchAppleMusicLiveChart') && srcJs.includes('fetchDeezerLiveChart') && srcJs.includes('resolveBilibiliDirectAudio') && srcJs.includes('handleOriginOsNativeIslandToggle'), 'Missing V1.0.16 vocal-duration lyric sweep, real-time global charts, Bilibili DASH fallback, or native Origin Island toggle');
assert(html.includes('id="originIslandNativeBtn"') && html.includes('id="lyricOffsetLabel"') && html.includes('id="lyricSweepModeLabel"'), 'Missing V1.0.16 Origin Island native button or lyric calibration UI');

// V1.0.17 assertions: 1024-pt FFT spectrum, AutoMix loudness matching, per-track HTTP headers, Bilibili direct + plugin persistence, Shizuku guide & auto-close
const specProcPath = path.join(root, 'android/app/src/main/java/com/coda/musicplayer/SpectrumAudioProcessor.java');
assert(fs.existsSync(specProcPath), 'Missing V1.0.17 SpectrumAudioProcessor.java');
const specProc = fs.readFileSync(specProcPath, 'utf8');
const aidlSrc = fs.readFileSync(path.join(root, 'android/app/src/main/aidl/com/coda/musicplayer/IOriginIslandService.aidl'), 'utf8');
const shizukuSvc = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/coda/musicplayer/OriginIslandShizukuService.java'), 'utf8');
const originJava = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/coda/musicplayer/OriginOsNativeIsland.java'), 'utf8');

assert(specProc.includes('FFT_SIZE = 1024') && specProc.includes('getIntegratedRmsDb') && specProc.includes('setHpfCutoffHz') && specProc.includes('getEstimatedBpm'), 'SpectrumAudioProcessor must use 1024-pt FFT ring buffer, gated integrated RMS, Biquad HPF, and BPM estimator');
assert(playbackSvc.includes('buildHeaderedMediaSource') && playbackSvc.includes('computeLoudnessMatchGain') && playbackSvc.includes('beat_match') && playbackSvc.includes('vocal_handoff') && playbackSvc.includes('setHpfCutoffHz'), 'CodaPlaybackService missing per-track headers or AutoMix 2.0 dual-strategy Bass-Swap EQ');
assert(mediaPlugin.includes('dispatchSpectrumFrame') && mediaPlugin.includes('finishShizukuSession') && !mediaPlugin.includes('syncOverlayIfNeeded'), 'CodaMediaPlugin missing spectrum/Shizuku session or has leftover overlay stub');
assert(aidlSrc.includes('restoreDeveloperState') && shizukuSvc.includes('restoreDeveloperState') && originJava.includes('restoreDeveloperStateViaShizuku'), 'Missing Shizuku restoreDeveloperState auto-close bridge');
assert(html.includes('id="originIslandGuideDrawer"') && html.includes('id="oiCheckDevStatus"') && html.includes('id="oiFinishCloseBtn"') && html.includes('id="lyricsSpectrumCanvas"') && html.includes('data-st-sec="-1"'), 'Missing V1.0.17 Origin Island guide drawer, spectrum canvas, or AutoMix button');
assert(srcJs.includes('async function resolveBilibiliAudioByBvid') && srcJs.includes('async function getBilibiliHeaders') && srcJs.includes('bindSpectrumFrame(onNativeSpectrumFrame)') && (srcJs.includes('savedSt >= -1') || srcJs.includes('savedSt === -1')) && srcJs.includes('setTransitionLyricHints') && srcJs.includes('OFFICIAL_CONSENSUS_PROVIDERS') && srcJs.includes('restoreCustomPluginsFromLocal()') && srcJs.includes('persistCustomPluginsToLocal()') && srcJs.includes('function openOriginIslandGuideDrawer') && srcJs.includes('function finishShizukuFromGuide'), 'Missing V1.0.17 JS wiring for Bilibili, spectrum, AutoMix, consensus ranking, plugin persistence, or Shizuku guide');
assert(srcJs.includes('searchBilibiliDirect(q, 24, reasonTag)'), 'fetchMultiSourceTracks must invoke searchBilibiliDirect(24) for full B站音乐 results');
assert(playbackSvc.includes('ACTION_SET_PLAY_MODE') && playbackSvc.includes('PARTIAL_WAKE_LOCK') && playbackSvc.includes('rebuildAndPlayCurrentTrack') && playbackSvc.includes('silenceTailSinceMs'), 'Missing background WakeLock, auto-advance/play-mode, resume recovery, or AutoMix silence-trim');
assert(mediaPlugin.includes('public void nativeSetPlayMode(') && mediaPlugin.includes('public void nativeClearPreload('), 'CodaMediaPlugin missing nativeSetPlayMode or nativeClearPreload');
assert(srcJs.includes('function toSimplifiedMusicText') && srcJs.includes('playResumeWatchdog') && srcJs.includes('playHistoryStack') && !srcJs.includes('if (state.currentTime > 4)'), 'Missing trad/simp folding, play-button resume watchdog, or true previous track fix');
assert(srcJs.includes('switchingSourceBusy') && srcJs.includes('spectrumPeakDots'), 'Missing real source switcher or refined 48-bar spectrum meter');
assert(srcJs.includes('spectrumAgcPeak') && srcJs.includes('function toggleLyricsSpectrum') && html.includes('id="lyricsSpectrumToggleLabel"'), 'Missing AGC dynamic spectrum or More Actions spectrum toggle');
assert(originJava.includes('buildSuperXExtras') && playbackSvc.includes('ACTION_NOTIF_LIKE') && mediaPlugin.includes('public void nativeSetLiked('), 'Missing unified single-notification SuperX injection or heart like action');
assert(srcJs.includes('PLAY_SINGLE_SOLID_PATH') && html.includes('id="lyricsSpectrumSwitch"') && html.includes('id="smartTransitionThumb"') && css.includes('.ios-switch') && css.includes('.ios-seg-control') && srcJs.includes('capInset'), 'Missing seamless Play triangle fix, Apple iOS switch/segmented control, or capsule clip-path hero expansion');
assert(html.includes('id="locatePlayingFab"') && srcJs.includes('function locateCurrentPlayingTrack') && srcJs.includes('function locateTrackInQueueDrawer') && css.includes('pills-scrolled-down') && srcJs.includes('full-player-open-state'), 'Missing smart ↑/↓ locate capsule, queue auto-locate, scroll-collapse, or capsule lift transition');
assert(html.includes('id="sleepTimerDrawer"') && html.includes('id="sleepMasterSwitch"') && html.includes('id="sleepFinishTrackCheck"') && html.includes('id="mineTotalDurationNum"') && html.includes('id="subReaderSubtitle"') && html.includes('id="sourcesManagerDrawer"') && srcJs.includes("FOOTPRINT_EPOCH_KEY = '2026-12-19'") && srcJs.includes('function openSourcesManagerDrawer') && srcJs.includes('function switchSourcesDrawerTab') && srcJs.includes('function shouldKeepMasterLoopRunning') && srcJs.includes('_strictSingleProvider') && srcJs.includes('refreshOpenFootprintLive') && mainAct.includes('applyDisplayRefreshRate'), 'Missing Round 2 clean sleep timer drawer, segmented global sources drawer, idle 0Hz master loop sleep, strict multi-source cascade switcher, real-time 2026-12-19 listening footprint, or native display FPS rate binding');
assert(mainAct.includes('SOFT_INPUT_ADJUST_NOTHING') && mainAct.includes('WindowInsetsCompat.Type.ime()') && mediaPlugin.includes('VAULT_IO_EXECUTOR') && playbackSvc.includes('isBiliCdn') && css.includes('html.ime-open') && srcJs.includes('getCanonicalChannelInfo') && srcJs.includes('probeBiliStreamReachable') && srcJs.includes('reconcilePlayPauseIconDom') && srcJs.includes('initDesktopHorizontalDragScroll') && srcJs.includes('nativeVaultReady'), 'Missing v1.0.21 IME layout lock, atomic upgrade vault, canonical source grouping, Bilibili mirror probe, play-icon reconciler, or desktop horizontal drag scroll');

if (errors.length > 0) {
  console.error('Verification FAILED with', errors.length, 'error(s):');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log('ALL VERIFICATION CHECKS PASSED (HTML/CSS/JS/Android/Requirements).');

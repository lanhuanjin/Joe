package com.coda.musicplayer;

import android.app.ForegroundServiceStartNotAllowedException;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.content.pm.ServiceInfo;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.audiofx.LoudnessEnhancer;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import androidx.annotation.DrawableRes;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.drawable.DrawableCompat;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.ForwardingPlayer;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.PlaybackParameters;
import androidx.media3.common.Player;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.database.StandaloneDatabaseProvider;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.cache.CacheDataSource;
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor;
import androidx.media3.datasource.cache.SimpleCache;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.audio.AudioSink;
import androidx.media3.exoplayer.audio.DefaultAudioSink;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.exoplayer.source.MediaSource;
import androidx.media3.session.CommandButton;
import androidx.media3.session.DefaultMediaNotificationProvider;
import androidx.media3.session.MediaNotification;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;
import androidx.media3.session.MediaStyleNotificationHelper;

import com.google.common.collect.ImmutableList;

import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Android 10–16 原生 Media3 ExoPlayer + MediaSessionService 音频播放引擎（V1.0.15）：
 * - 修复切歌瞬态 isPlaying 误报 false 导致的播放键图标倒挂问题
 * - 实时回传 ExoPlayer 硬件解码真实码率 / 采样率 / 音频格式（杜绝虚标音质）
 * - 支持 Apple Music 同款双声道等功率余弦/正弦淡入淡出「智能过渡（Crossfade）」
 * - 双模通知栏卡片：vivo/iQOO 默认居中进度条自定义卡片，其他机型默认 Media3 原生 MediaStyle
 */
@OptIn(markerClass = UnstableApi.class)
public class CodaPlaybackService extends MediaSessionService {
    public static final String CHANNEL_ID = "joefree_media3_playback_channel";
    public static final int NOTIF_ID = 1001;
    public static final String PREFS_NAME = "joefree_notif_prefs";
    public static final String KEY_NOTIF_STYLE = "notif_style";

    public static final String ACTION_PLAY_URL = "com.coda.musicplayer.ACTION_PLAY_URL";
    public static final String ACTION_PRELOAD_NEXT = "com.coda.musicplayer.ACTION_PRELOAD_NEXT";
    public static final String ACTION_SET_SMART_TRANSITION = "com.coda.musicplayer.ACTION_SET_SMART_TRANSITION";
    public static final String ACTION_SET_TRANSITION_LYRIC_HINTS = "com.coda.musicplayer.ACTION_SET_TRANSITION_LYRIC_HINTS";
    public static final String ACTION_SET_PLAYING = "com.coda.musicplayer.ACTION_SET_PLAYING";
    public static final String ACTION_SEEK_TO = "com.coda.musicplayer.ACTION_SEEK_TO";
    public static final String ACTION_SET_VOLUME = "com.coda.musicplayer.ACTION_SET_VOLUME";
    public static final String ACTION_STOP = "com.coda.musicplayer.ACTION_STOP";
    public static final String ACTION_NOTIF_PREV = "com.coda.musicplayer.ACTION_NOTIF_PREV";
    public static final String ACTION_NOTIF_TOGGLE = "com.coda.musicplayer.ACTION_NOTIF_TOGGLE";
    public static final String ACTION_NOTIF_NEXT = "com.coda.musicplayer.ACTION_NOTIF_NEXT";
    public static final String ACTION_NOTIF_LIKE = "com.coda.musicplayer.ACTION_NOTIF_LIKE";
    public static final String ACTION_REFRESH_NOTIF = "com.coda.musicplayer.ACTION_REFRESH_NOTIF";
    public static final String ACTION_UPDATE_LYRIC = "com.coda.musicplayer.ACTION_UPDATE_LYRIC";
    public static final String ACTION_SET_PLAY_MODE = "com.coda.musicplayer.ACTION_SET_PLAY_MODE";
    public static final String ACTION_CLEAR_PRELOAD = "com.coda.musicplayer.ACTION_CLEAR_PRELOAD";
    public static final String ACTION_SET_LIKED = "com.coda.musicplayer.ACTION_SET_LIKED";
    public static final String ACTION_SYNC_QUEUE = "com.coda.musicplayer.ACTION_SYNC_QUEUE";
    public static final String ACTION_SET_APP_FOREGROUND = "com.coda.musicplayer.ACTION_SET_APP_FOREGROUND";
    public static final String ACTION_SET_VISUALIZER_ACTIVE = "com.coda.musicplayer.ACTION_SET_VISUALIZER_ACTIVE";
    public static final String ACTION_SET_LOUDNESS_NORM = "com.coda.musicplayer.ACTION_SET_LOUDNESS_NORM";

    public static final String CACHE_PREFS_NAME = "joefree_audio_cache_prefs";
    public static final String KEY_CACHE_LIMIT_MB = "cache_limit_mb";
    public static final String KEY_LOUDNESS_NORM = "loudness_norm_enabled";
    private static final Object CACHE_LOCK = new Object();
    private static volatile SimpleCache sAudioCache = null;
    private static volatile StandaloneDatabaseProvider sCacheDbProvider = null;
    private static volatile int sAudioCacheLimitMb = 1024;

    public static int getAudioCacheLimitMb(Context ctx) {
        try {
            int saved = ctx.getApplicationContext()
                    .getSharedPreferences(CACHE_PREFS_NAME, Context.MODE_PRIVATE)
                    .getInt(KEY_CACHE_LIMIT_MB, 1024);
            return Math.max(256, Math.min(4096, saved));
        } catch (Throwable ignored) {
            return 1024;
        }
    }

    public static void setAudioCacheLimitMb(Context ctx, int limitMb) {
        int safeMb = Math.max(256, Math.min(4096, limitMb));
        try {
            ctx.getApplicationContext()
                    .getSharedPreferences(CACHE_PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putInt(KEY_CACHE_LIMIT_MB, safeMb)
                    .apply();
        } catch (Throwable ignored) {
        }
        synchronized (CACHE_LOCK) {
            if (sAudioCache != null && sAudioCacheLimitMb != safeMb) {
                try {
                    sAudioCache.release();
                } catch (Throwable ignored) {
                }
                sAudioCache = null;
            }
            sAudioCacheLimitMb = safeMb;
        }
    }

    public static boolean getLoudnessNormPref(Context ctx) {
        try {
            return ctx.getApplicationContext()
                    .getSharedPreferences(CACHE_PREFS_NAME, Context.MODE_PRIVATE)
                    .getBoolean(KEY_LOUDNESS_NORM, false);
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static void setLoudnessNormPref(Context ctx, boolean enabled) {
        try {
            ctx.getApplicationContext()
                    .getSharedPreferences(CACHE_PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putBoolean(KEY_LOUDNESS_NORM, enabled)
                    .apply();
        } catch (Throwable ignored) {
        }
    }

    private static File getAudioCacheDir(Context ctx) {
        return new File(ctx.getApplicationContext().getCacheDir(), "joefree_audio_cache");
    }

    @Nullable
    private static SimpleCache getOrCreateAudioCache(Context ctx) {
        synchronized (CACHE_LOCK) {
            if (sAudioCache != null) return sAudioCache;
            try {
                Context appCtx = ctx.getApplicationContext();
                File dir = getAudioCacheDir(appCtx);
                if (!dir.exists()) dir.mkdirs();
                int limitMb = getAudioCacheLimitMb(appCtx);
                sAudioCacheLimitMb = limitMb;
                long maxBytes = ((long) limitMb) * 1024L * 1024L;
                if (sCacheDbProvider == null) {
                    sCacheDbProvider = new StandaloneDatabaseProvider(appCtx);
                }
                sAudioCache = new SimpleCache(dir, new LeastRecentlyUsedCacheEvictor(maxBytes), sCacheDbProvider);
                return sAudioCache;
            } catch (Throwable ignored) {
                return null;
            }
        }
    }

    public static long getAudioCacheUsedBytes(Context ctx) {
        synchronized (CACHE_LOCK) {
            if (sAudioCache != null) {
                try {
                    return Math.max(0L, sAudioCache.getCacheSpace());
                } catch (Throwable ignored) {
                }
            }
            return dirSizeBytes(getAudioCacheDir(ctx));
        }
    }

    public static boolean clearAudioCache(Context ctx) {
        synchronized (CACHE_LOCK) {
            if (sAudioCache != null) {
                try {
                    sAudioCache.release();
                } catch (Throwable ignored) {
                }
                sAudioCache = null;
            }
            try {
                deleteDirRecursive(getAudioCacheDir(ctx));
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }
    }

    private static long dirSizeBytes(@Nullable File f) {
        if (f == null || !f.exists()) return 0L;
        if (f.isFile()) return f.length();
        File[] children = f.listFiles();
        if (children == null) return 0L;
        long total = 0L;
        for (File c : children) {
            total += dirSizeBytes(c);
        }
        return total;
    }

    private static void deleteDirRecursive(@Nullable File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) {
                    deleteDirRecursive(c);
                }
            }
        }
        try {
            f.delete();
        } catch (Throwable ignored) {
        }
    }

    private static final ExecutorService ART_EXECUTOR = Executors.newSingleThreadExecutor();
    private static final ExecutorService RESOLVE_EXECUTOR = Executors.newSingleThreadExecutor();
    private static volatile String sPendingQueuePayload = "";
    private static volatile CodaPlaybackService sActiveService = null;
    private static volatile boolean sAppInForeground = true;
    private static volatile boolean sVisualizerRequested = false;

    public static void setPendingQueuePayload(String jsonPayload) {
        sPendingQueuePayload = jsonPayload != null ? jsonPayload : "";
    }

    public static boolean isAppForegroundStatic() {
        return sAppInForeground;
    }

    public static void setAppForeground(boolean visible) {
        sAppInForeground = visible;
        final CodaPlaybackService svc = sActiveService;
        if (svc != null) {
            svc.mainHandler.post(() -> svc.applyAppForegroundInternal(visible));
        }
    }

    public static void setVisualizerActive(boolean active) {
        sVisualizerRequested = active;
        final CodaPlaybackService svc = sActiveService;
        if (svc != null) {
            svc.mainHandler.post(() -> svc.applyVisualizerRequestedInternal(active));
        }
    }

    private volatile boolean appInForeground = true;
    private volatile boolean visualizerRequested = false;

    private ExoPlayer exoPlayer;
    private ExoPlayer nextDeckPlayer;
    private Player.Listener nextDeckListener;
    private DefaultHttpDataSource.Factory sharedHttpFactory;
    private AudioAttributes sharedAudioAttributes;
    private MediaSession mediaSession;
    private DefaultMediaNotificationProvider systemMediaProvider;
    private OriginOsNativeIsland originOsNativeIsland;
    private SpectrumAudioProcessor mainSpectrumProcessor;
    private SpectrumAudioProcessor nextSpectrumProcessor;
    private LoudnessEnhancer loudnessEnhancer;
    private int loudnessSessionId = C.AUDIO_SESSION_ID_UNSET;
    private boolean loudnessNormEnabled = false;
    private boolean currentTrackIsBilibili = false;
    private float currentSourceGainDb = 0f;
    private long lastLoudnessCheckMs = 0L;
    private static final float SOURCE_LOUDNESS_TARGET_DB = -13.5f;
    private static final float SOURCE_BILI_INIT_GAIN_DB = 3.0f;
    private static final float SOURCE_GAIN_MIN_DB = -4.5f;
    private static final float SOURCE_GAIN_MAX_DB = 7.5f;
    private PowerManager.WakeLock playbackWakeLock;
    private WifiManager.WifiLock playbackWifiLock;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private int playbackErrorRetryCount = 0;
    private int consecutiveBackgroundSkipCount = 0;
    private volatile boolean wantResumeOnNetwork = false;
    private volatile boolean stoppedByNetworkError = false;
    private long lastWakeLockAcquireWallMs = 0L;
    private String lastPushedNotifSig = "";
    private Runnable pendingErrorRetryRunnable = null;

    // 纯原生后台播放队列：即使息屏/锁屏/看小说导致 WebView JS 完全冻结，Service 也能自主连续播放整张歌单！
    private final List<NativeStreamResolver.NativeTrackInfo> nativeQueue = new ArrayList<>();
    private final List<Integer> nativeShuffleBag = new ArrayList<>();
    private int nativeQueueIndex = -1;
    private int plannedNativeNextIndex = -1;
    private String nativePlayMode = "loop";
    private String nativeNeteaseCookie = "";
    private String nativeQqCookie = "";
    private String nativeKugouAuth = "";
    private String nativePreferredQuality = "320";
    private volatile long nativePreloadGeneration = 0L;
    private volatile long nativeAdvanceGeneration = 0L;
    private boolean foregroundPromoted = false;

    private String currentTrackId = "";
    private String currentTitle = "JoeFree";
    private String currentArtist = "";
    private String currentAlbum = "JoeFree Music";
    private String currentAudioUrl = "";
    private String currentReferer = "";
    private String currentUserAgent = "";
    private String currentArtworkUrl = "";
    private String currentLiveLyric = "";
    private long expectedDurationMs = 210000L;
    private long lastKnownPosMs = 0L;
    private float targetUserVolume = 1.0f;
    private boolean repeatOneMode = false;
    private boolean currentTrackLiked = false;

    // AutoMix 2.0 双策略智能过渡（吸取实测结论：快歌 BPM 不变调对拍 + 慢歌「上一句收住再开口」人声柔切 + Bass Swap EQ 防打架）
    private int smartTransitionSec = 0;
    private long quietOutroSinceMs = 0L;
    private long silenceTailSinceMs = 0L;
    private boolean crossfading = false;
    private long crossfadeStartMs = 0L;
    private long crossfadeDurationMs = 0L;
    private String autoMixStrategy = "vocal_handoff"; // "beat_match" | "vocal_handoff" | "silence_trim" | "fixed"
    private float outTargetSpeed = 1.0f;
    private float inStartSpeed = 1.0f;
    private boolean inRecoveryActive = false;
    private long inRecoveryStartMs = 0L;
    private float inRecoveryFromSpeed = 1.0f;
    private static final long IN_SPEED_RECOVERY_MS = 2200L;
    private String preloadedTrackId = "";
    private String preloadedTitle = "";
    private String preloadedArtist = "";
    private String preloadedAlbum = "";
    private String preloadedAudioUrl = "";
    private String preloadedReferer = "";
    private String preloadedUserAgent = "";
    private String preloadedArtworkUrl = "";
    private long preloadedDurationMs = 210000L;
    private volatile float preloadedBpm = 0f;
    private volatile float preloadedBpmConf = 0f;
    private volatile long preloadedIntroOffsetMs = 0L;
    private volatile long preloadedFirstBeatMs = 0L;
    private volatile long preloadedVocalStartMs = 0L;
    private volatile float preloadedIntroRmsDb = -60f;
    private volatile float preloadedIntroOpenRmsDb = -60f;
    private volatile long preloadedIntroAudibleMs = 0L;
    private volatile float preloadedIntroFirst1sDb = -60f;
    private volatile long preloadedIntroRiseMs = 0L;
    private volatile float[] preloadedIntroChroma = null;
    private volatile Runnable pendingBeatLaunchRunnable = null;
    private volatile long preScanGeneration = 0L;
    private volatile AtomicBoolean activePreScanCancel = new AtomicBoolean(false);
    private volatile long currentOutroVocalEndMs = 0L;
    private volatile long currentOutroTailSilenceMs = 0L;
    private volatile float currentOutroRmsDb = -60f;
    private volatile float[] currentOutroChroma = null;
    private volatile boolean currentOutroContinuous = false;
    private volatile long currentOutroFadeStartMs = 0L;
    private volatile long currentOutroCriticalFadeMs = 0L;
    private volatile float currentOutroRefDb = -60f;
    private volatile float currentOutroLast2sDb = -60f;
    private volatile long currentOutroActualEndMs = 0L;
    private volatile boolean outroScanCompleted = false;
    private volatile boolean preloadedScanCompleted = false;
    private volatile String outroScanTrackId = "";
    private volatile long outroScanGeneration = 0L;
    private volatile AtomicBoolean activeOutroScanCancel = new AtomicBoolean(false);
    // AutoMix 4.0：母带级 Gapless 队列直连快照（独立于 preloaded*，避免相互覆盖）
    private volatile String gaplessEnqueuedTrackId = "";
    private String gaplessTitle = "";
    private String gaplessArtist = "";
    private String gaplessAlbum = "";
    private String gaplessAudioUrl = "";
    private String gaplessReferer = "";
    private String gaplessUserAgent = "";
    private String gaplessArtworkUrl = "";
    private long gaplessDurationMs = 210000L;
    private volatile String currentLyricLastEndTrackId = "";
    private volatile long currentLyricLastEndMs = 0L;
    private volatile String preloadedLyricFirstStartTrackId = "";
    private volatile long preloadedLyricFirstStartMs = 0L;
    private volatile long preloadedParkedPosMs = -1L;
    private volatile boolean crossfadeAwaitNextReady = false;
    private volatile long crossfadeAwaitStartWallMs = 0L;
    private volatile long crossfadeNextAnchorPosMs = 0L;
    private volatile boolean crossfadeDyingHandoff = false;
    private long crossfadeInRampMs = 260L;
    private static final ExecutorService AUTOMIX_SCAN_EXECUTOR = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "joefree-automix-scan");
        t.setDaemon(true);
        t.setPriority(Math.max(Thread.MIN_PRIORITY, Thread.NORM_PRIORITY - 2));
        return t;
    });
    private boolean preloadedReady = false;

    // AutoMix 4.4 · 前奏专有动态托举（PCM 软限幅预增益 +0..+4.5dB，起播后 3.0s 平滑归零）+ 最近 1 次切歌诊断
    private boolean introLiftActive = false;
    private long introLiftStartMs = 0L;
    private float introLiftFromDb = 0f;
    private static final long INTRO_LIFT_HOLD_MS = 2000L;
    private static final long INTRO_LIFT_DECAY_MS = 2600L;
    private float gaplessIntroLiftDb = 0f;
    private float gaplessOutroDbSnap = -60f;
    private float gaplessIntroDbSnap = -60f;
    private long lastAwaitWaitMs = 0L;
    private static volatile String sLastTransitionDiag = "";

    public static String getLastTransitionDiag() {
        return sLastTransitionDiag != null ? sLastTransitionDiag : "";
    }

    private static float computeIntroLiftDb(float openRmsDb) {
        if (openRmsDb <= -55f || openRmsDb >= -17.5f) return 0f;
        return Math.max(0f, Math.min(5.5f, (-15.5f - openRmsDb) * 0.65f));
    }

    /** AutoMix 5.2：兼顾首秒响度（first1s）与前 4.5s 主体响度（open），让“首秒轻、后半响”的前奏开头也同样清晰饱含灵魂且绝不削波 */
    private static float computeIntroLiftDb(float openRmsDb, float first1sRmsDb) {
        float baseLift = computeIntroLiftDb(openRmsDb);
        if (first1sRmsDb <= -55f || first1sRmsDb >= -17.5f) return baseLift;
        float first1sLift = Math.max(0f, Math.min(5.5f, (-15.5f - first1sRmsDb) * 0.65f));
        float safeHeadroom = (openRmsDb > -55f) ? Math.max(0f, -10.5f - openRmsDb) : 5.5f;
        return Math.max(baseLift, Math.min(first1sLift, safeHeadroom));
    }

    private void recordTransitionDiag(
            String fromTitle,
            String toTitle,
            String lane,
            long remMs,
            float curDb,
            float tailDb,
            float openDb,
            float bodyDb,
            float liftDb,
            long trimMs,
            long waitMs
    ) {
        String a = fromTitle != null ? fromTitle : "?";
        String b = toTitle != null ? toTitle : "?";
        if (a.length() > 10) a = a.substring(0, 10);
        if (b.length() > 10) b = b.substring(0, 10);
        long durDiag = getEffectiveDurationMs();
        float fsRem = currentOutroFadeStartMs > 0L ? (durDiag - currentOutroFadeStartMs) / 1000f : -1f;
        float cfRem = currentOutroCriticalFadeMs > 0L ? (durDiag - currentOutroCriticalFadeMs) / 1000f : -1f;
        float tsRem = currentOutroTailSilenceMs > 0L ? (durDiag - currentOutroTailSilenceMs) / 1000f : -1f;
        float aeDiff = currentOutroActualEndMs > 0L ? (durDiag - currentOutroActualEndMs) / 1000f : -1f;
        long nextPosDiag = -1L;
        if (nextDeckPlayer != null) {
            try {
                nextPosDiag = Math.max(0L, nextDeckPlayer.getCurrentPosition());
            } catch (Exception ignored) {
            }
        }
        sLastTransitionDiag = String.format(
                Locale.US,
                "%s→%s | %s | rem=%.1fs fs=%.1f cf=%.1f ts=%.1f ae=%.1f | cur=%.0f | tail=%.0f | f1=%.0f/r=%d open=%.0f/body=%.0f | lift=+%.1f | trim=%d/aud=%d/np=%d | w=%d | s=%s",
                a, b, lane, Math.max(0L, remMs) / 1000f, fsRem, cfRem, tsRem, aeDiff, curDb, tailDb,
                preloadedIntroFirst1sDb, Math.max(0L, preloadedIntroRiseMs), openDb, bodyDb, liftDb,
                Math.max(0L, trimMs), Math.max(0L, preloadedIntroAudibleMs), nextPosDiag, Math.max(0L, waitMs),
                preloadedScanCompleted ? "ok" : "none"
        );
    }

    private final Runnable introLiftDecayRunnable = new Runnable() {
        @Override
        public void run() {
            if (!introLiftActive || mainSpectrumProcessor == null) return;
            long elapsed = System.currentTimeMillis() - introLiftStartMs;
            if (elapsed <= INTRO_LIFT_HOLD_MS) {
                mainSpectrumProcessor.setExtraGainDb(introLiftFromDb);
                mainHandler.postDelayed(this, 80L);
                return;
            }
            float p = Math.max(0f, Math.min(1f, (float) (elapsed - INTRO_LIFT_HOLD_MS) / INTRO_LIFT_DECAY_MS));
            float smooth = p * p * (3f - 2f * p);
            float curDb = introLiftFromDb * (1f - smooth);
            if (curDb <= 0.08f || p >= 1f) {
                introLiftActive = false;
                introLiftFromDb = 0f;
                mainSpectrumProcessor.setExtraGainDb(0f);
            } else {
                mainSpectrumProcessor.setExtraGainDb(curDb);
                mainHandler.postDelayed(this, 50L);
            }
        }
    };

    // 切歌丝滑淡入斜坡（智能过渡开启时手动切歌也丝滑无爆音）
    private boolean softFadeInActive = false;
    private long softFadeInStartMs = 0L;
    private static final long SOFT_FADE_IN_MS = 420L;

    private volatile Bitmap cachedRoundedArt = null;
    private volatile String cachedArtUrl = "";
    private boolean tickRunning = false;
    private long lastNotifProgressMs = 0L;

    // 线程安全的状态机快照 + Lamport 单调世代时钟 + 断网/卡死自愈监测（全机型一致可靠）
    private static volatile boolean sServiceRunning = false;
    private static volatile boolean sHasTrack = false;
    private static volatile String sTrackId = "";
    private static volatile boolean sIsPlaying = false;
    private static volatile boolean sIsBuffering = false;
    private static volatile boolean sHasError = false;
    private static volatile boolean sEnded = false;
    private static volatile boolean sStalled = false;
    private static volatile long sPositionMs = 0L;
    private static volatile long sDurationMs = 210000L;
    private static volatile long sNativeSeq = 0L;
    private static volatile long sAckClientSeq = 0L;

    private volatile long nativeSeq = 0L;
    private volatile long ackClientSeq = 0L;
    private volatile boolean currentUrlErrored = false;
    private volatile boolean currentUrlRetriedOnce = false;
    private volatile boolean playbackStalled = false;
    private long lastNotifToggleWallMs = 0L;
    private long lastAdvancingPosMs = -1L;
    private long lastAdvanceWallMs = 0L;
    private boolean stallRehydrateSent = false;
    private ConnectivityManager connectivityManager;
    private ConnectivityManager.NetworkCallback networkCallback;
    private long lastNetworkRestoreWallMs = 0L;

    public static boolean isServiceAlive() {
        return sServiceRunning;
    }

    public static Bundle getLiveSnapshot() {
        Bundle b = new Bundle();
        b.putBoolean("serviceAlive", sServiceRunning);
        b.putBoolean("hasTrack", sHasTrack);
        b.putString("trackId", sTrackId != null ? sTrackId : "");
        b.putBoolean("isPlaying", sIsPlaying);
        b.putBoolean("isBuffering", sIsBuffering);
        b.putBoolean("hasError", sHasError);
        b.putBoolean("ended", sEnded);
        b.putBoolean("stalled", sStalled);
        b.putLong("positionMs", sPositionMs);
        b.putLong("durationMs", sDurationMs);
        b.putLong("nativeSeq", sNativeSeq);
        b.putLong("ackClientSeq", sAckClientSeq);
        return b;
    }

    private void updateSnapshotState() {
        long pos = 0L;
        boolean playing = false;
        boolean buffering = false;
        boolean ended = false;
        boolean hasErr = currentUrlErrored;
        if (exoPlayer != null) {
            try {
                pos = Math.max(0L, exoPlayer.getCurrentPosition());
                if (pos > 0L) lastKnownPosMs = pos;
                int st = exoPlayer.getPlaybackState();
                buffering = st == Player.STATE_BUFFERING;
                ended = st == Player.STATE_ENDED;
                if (exoPlayer.getPlayerError() != null) hasErr = true;
                playing = isPlayerEffectivelyPlaying(exoPlayer);
            } catch (Throwable ignored) {
            }
        }
        sHasTrack = currentTrackId != null && !currentTrackId.isEmpty();
        sTrackId = currentTrackId != null ? currentTrackId : "";
        sIsPlaying = playing;
        sIsBuffering = buffering;
        sHasError = hasErr;
        sEnded = ended;
        sStalled = playbackStalled;
        sPositionMs = pos > 0L ? pos : lastKnownPosMs;
        sDurationMs = getEffectiveDurationMs();
        sNativeSeq = nativeSeq;
        sAckClientSeq = ackClientSeq;
    }

    public static boolean isVivoOrIqooDevice() {
        String combined = ((Build.MANUFACTURER != null ? Build.MANUFACTURER : "") + " " +
                (Build.BRAND != null ? Build.BRAND : "") + " " +
                (Build.PRODUCT != null ? Build.PRODUCT : "")).toLowerCase(Locale.ROOT);
        return combined.contains("vivo") || combined.contains("iqoo");
    }

    public static String getNotifStylePref(Context ctx) {
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            return sp.getString(KEY_NOTIF_STYLE, "auto");
        } catch (Exception e) {
            return "auto";
        }
    }

    public static void setNotifStylePref(Context ctx, String style) {
        try {
            String safe = ("custom_centered".equals(style) || "system_media".equals(style)) ? style : "auto";
            ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_NOTIF_STYLE, safe)
                    .apply();
        } catch (Exception ignored) {
        }
    }

    private boolean shouldUseCenteredCustomNotification() {
        String pref = getNotifStylePref(this);
        if ("custom_centered".equals(pref)) return true;
        if ("system_media".equals(pref)) return false;
        // OriginOS 5/6/7 默认仅在已激活 SuperX 原子岛时走定制 MediaStyle+SuperX 卡片；
        // 未激活 Shizuku 时默认走标准 Media3 MediaStyle，确保 vivo 控制中心媒体卡片 100% 识别并可选中 JoeFree！
        return isVivoOrIqooDevice() && OriginOsNativeIsland.isEnabled(this);
    }

    private boolean isPlayerEffectivelyPlaying(@Nullable ExoPlayer p) {
        if (p == null) return false;
        if (p.getPlayerError() != null || currentUrlErrored) return false;
        if (p.getPlaybackSuppressionReason() != Player.PLAYBACK_SUPPRESSION_REASON_NONE) return false;
        int st = p.getPlaybackState();
        if (p.isPlaying()) return true;
        // 锁定用户播放意图：起播/切歌瞬态 STATE_IDLE->STATE_BUFFERING 也稳住播放图标，绝不先闪 ▶ 再翻 ⏸！
        return p.getPlayWhenReady() && st != Player.STATE_ENDED;
    }

    /**
     * 统一播放/暂停状态机收口（服务于 App 内底栏/播放页、vivo 原子岛/通知、全品牌系统锁屏卡片与蓝牙耳机）。
     * 避免多入口状态错乱；遇到断网/关 VPN/直链失效时主动触发前端 rehydrate 重新解析直链！
     */
    private void handlePlayPauseCommand(boolean wantPlay, long clientSeq, String source) {
        if (exoPlayer == null) return;
        if (clientSeq > ackClientSeq) {
            ackClientSeq = clientSeq;
        }
        nativeSeq++;

        if (wantPlay) {
            long nowWall = System.currentTimeMillis();
            long curPos = Math.max(0L, exoPlayer.getCurrentPosition());
            if (curPos > 0L) lastKnownPosMs = curPos;
            lastAdvancingPosMs = lastKnownPosMs;
            lastAdvanceWallMs = nowWall;
            stallRehydrateSent = false;

            int st = exoPlayer.getPlaybackState();
            boolean hasValidUrl = currentAudioUrl != null && currentAudioUrl.startsWith("http");
            boolean alreadyDeadUrl = !hasValidUrl || (currentUrlErrored && currentUrlRetriedOnce);

            if (alreadyDeadUrl) {
                playbackStalled = false;
                currentUrlErrored = true;
                wantResumeOnNetwork = true;
                stoppedByNetworkError = false;
                updateSnapshotState();
                syncOriginOsNativeIsland();
                CodaMediaPlugin.dispatchMediaAction("rehydrate", lastKnownPosMs);
                pushTickToFrontend(false, "Stream requires refresh", true, false);
                return;
            }

            wantResumeOnNetwork = true;
            stoppedByNetworkError = false;
            consecutiveBackgroundSkipCount = 0;
            // Android 17 (API 37) Background Audio Hardening：在请求 AudioFocus 与启动 ExoPlayer 之前先激活 WIU mediaPlayback 前台服务，杜绝后台静默无声！
            promoteToForegroundSafely();
            if (exoPlayer.getPlayerError() != null || currentUrlErrored || st == Player.STATE_IDLE || playbackStalled) {
                currentUrlRetriedOnce = true;
                currentUrlErrored = false;
                playbackStalled = false;
                rebuildAndPlayCurrentTrack(lastKnownPosMs);
            } else if (st == Player.STATE_ENDED) {
                currentUrlErrored = false;
                playbackStalled = false;
                exoPlayer.seekTo(0L);
                exoPlayer.prepare();
                exoPlayer.setPlayWhenReady(true);
                acquireWakeLockSafely();
                ensureTickRunning();
            } else {
                playbackStalled = false;
                exoPlayer.setPlayWhenReady(true);
                acquireWakeLockSafely();
                ensureTickRunning();
            }
        } else {
            long curPos = Math.max(0L, exoPlayer.getCurrentPosition());
            if (curPos > 0L) lastKnownPosMs = curPos;
            playbackStalled = false;
            stallRehydrateSent = false;
            wantResumeOnNetwork = false;
            stoppedByNetworkError = false;
            consecutiveBackgroundSkipCount = 0;
            cancelPendingErrorRetry();
            exoPlayer.setPlayWhenReady(false);
            releaseWakeLockSafely();
        }
        updateSnapshotState();
        syncOriginOsNativeIsland();
        pushTickToFrontend(false, "", false, playbackStalled);
    }

    /**
     * 响度匹配（借鉴广播自动化 / ReplayGain）：新歌比旧歌响时，淡入开头先压到与旧歌同响度，
     * 再随进度平滑回到原始音量，避免「过渡一半突然炸耳」。只衰减不提升，绝不削波。
     */
    private float computeLoudnessMatchGain() {
        if (mainSpectrumProcessor == null || nextSpectrumProcessor == null) return 1f;
        float outgoing = mainSpectrumProcessor.getIntegratedRmsDb();
        float incoming = nextSpectrumProcessor.getCurrentRmsDb();
        if (incoming <= -55f) return 1f;
        float diffDb = outgoing - incoming;
        if (diffDb >= 0f) return 1f;
        float g = (float) Math.pow(10.0, Math.max(-6.0, diffDb) / 20.0);
        return Math.max(0.5f, Math.min(1f, g));
    }

    private float crossfadeMatchGain = 1f;
    private volatile int cachedAudioOutputDelayMs = 850;
    private volatile long lastAudioRouteCheckMs = 0L;

    /**
     * 线程安全估算当前硬件音频管线输出延迟（供前端 A/V 延迟对齐环形缓冲将频谱与歌词能量精准对准耳朵出声毫秒）：
     * - 本机扬声器 / 有线耳机：DefaultAudioSink 入口超前实测约 850ms
     * - 蓝牙 A2DP / BLE Audio：额外编码缓冲，约 1020ms
     */
    private int estimateAudioOutputDelayMs() {
        long now = System.currentTimeMillis();
        if (now - lastAudioRouteCheckMs < 2500L) {
            return cachedAudioOutputDelayMs;
        }
        lastAudioRouteCheckMs = now;
        int delay = 850;
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                AudioDeviceInfo[] outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
                if (outputs != null) {
                    for (AudioDeviceInfo dev : outputs) {
                        if (dev == null) continue;
                        int t = dev.getType();
                        boolean isBt = (t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
                                || t == AudioDeviceInfo.TYPE_BLUETOOTH_SCO);
                        if (!isBt && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                            isBt = (t == AudioDeviceInfo.TYPE_BLE_HEADSET
                                    || t == AudioDeviceInfo.TYPE_BLE_SPEAKER);
                        }
                        if (isBt) {
                            delay = 1020;
                            break;
                        }
                    }
                }
            }
        } catch (Throwable ignored) {
        }
        cachedAudioOutputDelayMs = delay;
        return delay;
    }

    private static boolean isBilibiliStreamUrl(@Nullable String url, @Nullable String referer) {
        String u = url != null ? url.toLowerCase() : "";
        String r = referer != null ? referer.toLowerCase() : "";
        return u.contains("bilivideo.") || u.contains("hdslb.com") || u.contains("biliapi.")
                || u.contains("bilibili.com") || r.contains("bilibili.com");
    }

    /** 切歌瞬间按音源类型重置温和响度补偿：B 站音轨默认给 +3.0dB 柔起并开启实时自适应对齐，避免从商业流媒体切过去突然变轻一半。 */
    private void applyInitialSourceLoudness(@Nullable String url, @Nullable String referer) {
        currentTrackIsBilibili = isBilibiliStreamUrl(url, referer);
        currentSourceGainDb = currentTrackIsBilibili ? SOURCE_BILI_INIT_GAIN_DB : 0f;
        lastLoudnessCheckMs = 0L;
        if (mainSpectrumProcessor != null) {
            mainSpectrumProcessor.resetSourceGain(currentSourceGainDb);
        }
    }

    /** 基于真 PCM 长期积分响度（~EBU R128 近似）动态微调跨音源响度均衡（软限幅保护，零爆音）。 */
    private void updateAdaptiveSourceLoudness() {
        if (mainSpectrumProcessor == null) return;
        if (!loudnessNormEnabled && !currentTrackIsBilibili) {
            if (Math.abs(currentSourceGainDb) > 0.08f) {
                currentSourceGainDb = 0f;
                mainSpectrumProcessor.setSourceGainDb(0f);
            }
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastLoudnessCheckMs < 550L) return;
        lastLoudnessCheckMs = now;
        if (!mainSpectrumProcessor.isActiveStreaming()) return;
        if (mainSpectrumProcessor.getIntegratedSeconds() < 1.5f) return;
        // PCM16 已由 SpectrumAudioProcessor 精确均衡，关掉固定 +2.2dB 的系统 LoudnessEnhancer 避免双重叠加！
        if (loudnessEnhancer != null) {
            releaseLoudnessEnhancer();
        }
        float integratedDb = mainSpectrumProcessor.getIntegratedRmsDb();
        if (integratedDb <= -48f) return;
        float desiredDb = SOURCE_LOUDNESS_TARGET_DB - integratedDb;
        float minDb = loudnessNormEnabled ? SOURCE_GAIN_MIN_DB : 0f;
        desiredDb = Math.max(minDb, Math.min(SOURCE_GAIN_MAX_DB, desiredDb));
        float blended = currentSourceGainDb * 0.65f + desiredDb * 0.35f;
        if (Math.abs(blended - currentSourceGainDb) >= 0.22f) {
            currentSourceGainDb = blended;
            mainSpectrumProcessor.setSourceGainDb(currentSourceGainDb);
        }
    }

    private void syncSpectrumProcessorState() {
        boolean isPlayingNow = exoPlayer != null && isPlayerEffectivelyPlaying(exoPlayer);
        boolean fftOn = isPlayingNow && appInForeground && visualizerRequested;
        boolean rmsOn = isPlayingNow && (fftOn || (smartTransitionSec == -1) || loudnessNormEnabled || currentTrackIsBilibili);
        if (mainSpectrumProcessor != null) {
            mainSpectrumProcessor.setFftEnabled(fftOn);
            mainSpectrumProcessor.setRmsEnabled(rmsOn);
        }
        if (nextSpectrumProcessor != null) {
            nextSpectrumProcessor.setFftEnabled(false);
            nextSpectrumProcessor.setRmsEnabled(isPlayingNow && smartTransitionSec == -1);
        }
    }

    /** 暂停时立即终止在途的后台 PCM 预扫描线程，零后台耗电；保留已算好的 BPM/Chroma 供恢复后直接复用。 */
    private void abortInFlightScansOnly() {
        preScanGeneration++;
        AtomicBoolean oldPre = activePreScanCancel;
        if (oldPre != null) oldPre.set(true);
        outroScanGeneration++;
        AtomicBoolean oldOut = activeOutroScanCancel;
        if (oldOut != null) oldOut.set(true);
        if (!outroScanCompleted && currentOutroVocalEndMs == 0L && currentOutroTailSilenceMs == 0L && !currentOutroContinuous) {
            outroScanTrackId = "";
        }
    }

    private void applyAppForegroundInternal(boolean visible) {
        boolean changed = (appInForeground != visible);
        appInForeground = visible;
        syncSpectrumProcessorState();
        if (visible && changed && exoPlayer != null) {
            pushTickToFrontend(false, "");
            if (isPlayerEffectivelyPlaying(exoPlayer)) {
                mainHandler.removeCallbacks(tickRunnable);
                tickRunning = true;
                mainHandler.post(tickRunnable);
            }
        }
    }

    private void applyVisualizerRequestedInternal(boolean active) {
        visualizerRequested = active;
        syncSpectrumProcessorState();
    }

    private void cancelPendingErrorRetry() {
        if (pendingErrorRetryRunnable != null) {
            mainHandler.removeCallbacks(pendingErrorRetryRunnable);
            pendingErrorRetryRunnable = null;
        }
    }

    private void acquireWakeLockSafely() {
        try {
            if (playbackWakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    playbackWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "JoeFree:PlaybackWakeLock");
                    playbackWakeLock.setReferenceCounted(false);
                }
            }
            if (playbackWakeLock != null) {
                playbackWakeLock.acquire(120 * 60 * 1000L);
                lastWakeLockAcquireWallMs = System.currentTimeMillis();
            }
        } catch (Exception ignored) {
        }
        try {
            if (playbackWifiLock == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    int lockMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                            ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                            : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
                    playbackWifiLock = wm.createWifiLock(lockMode, "JoeFree:PlaybackWifiLock");
                    playbackWifiLock.setReferenceCounted(false);
                }
            }
            if (playbackWifiLock != null && !playbackWifiLock.isHeld()) {
                playbackWifiLock.acquire();
            }
        } catch (Exception ignored) {
        }
    }

    private void releaseWakeLockSafely() {
        cancelPendingErrorRetry();
        try {
            if (playbackWakeLock != null && playbackWakeLock.isHeld()) {
                playbackWakeLock.release();
            }
        } catch (Exception ignored) {
        }
        try {
            if (playbackWifiLock != null && playbackWifiLock.isHeld()) {
                playbackWifiLock.release();
            }
        } catch (Exception ignored) {
        }
    }

    private void promoteToForegroundSafely() {
        if (mediaSession == null) return;
        try {
            // 统一交由 MediaSessionService 的 onUpdateNotification(mediaSession, true) 维护唯一 MediaStyle 通知 (NOTIF_ID=1001)，
            // 杜绝额外 startForeground 未绑定 MediaStyle 通知导致 vivo OriginOS 锁屏出现双卡片！
            onUpdateNotification(mediaSession, true);
            foregroundPromoted = true;
        } catch (Throwable ignored) {
            try {
                Notification notif = buildCenteredCustomNotification(mediaSession);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                } else {
                    startForeground(NOTIF_ID, notif);
                }
                foregroundPromoted = true;
            } catch (SecurityException secEx) {
                foregroundPromoted = false;
            } catch (Throwable t) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && t instanceof ForegroundServiceStartNotAllowedException) {
                    foregroundPromoted = false;
                }
            }
        }
    }

    private void syncNativeQueueFromJson(String jsonStr) {
        if (jsonStr == null || jsonStr.isEmpty()) return;
        try {
            JSONObject obj = new JSONObject(jsonStr);
            JSONArray arr = obj.optJSONArray("tracks");
            if (arr != null && arr.length() > 0) {
                List<NativeStreamResolver.NativeTrackInfo> nextList = new ArrayList<>(arr.length());
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject item = arr.optJSONObject(i);
                    if (item != null && !item.optString("id", "").isEmpty()) {
                        nextList.add(NativeStreamResolver.NativeTrackInfo.fromJson(item));
                    }
                }
                if (!nextList.isEmpty()) {
                    nativeQueue.clear();
                    nativeQueue.addAll(nextList);
                    nativeShuffleBag.clear();
                    plannedNativeNextIndex = -1;
                }
            }
            int passedIdx = obj.optInt("currentIndex", -1);
            if (passedIdx >= 0 && passedIdx < nativeQueue.size()) {
                nativeQueueIndex = passedIdx;
            } else {
                realignNativeQueueIndexById(currentTrackId);
            }
            String mode = obj.optString("playMode", "");
            if (!mode.isEmpty()) {
                nativePlayMode = mode;
                repeatOneMode = "one".equals(mode);
            }
            if (obj.has("neteaseCookie")) nativeNeteaseCookie = obj.optString("neteaseCookie", "");
            if (obj.has("qqCookie")) nativeQqCookie = obj.optString("qqCookie", "");
            if (obj.has("kugouAuth")) nativeKugouAuth = obj.optString("kugouAuth", "");
            if (obj.has("preferredQuality")) {
                String q = obj.optString("preferredQuality", "320");
                if (!q.isEmpty()) nativePreferredQuality = q;
            }
            if (isPlayerEffectivelyPlaying(exoPlayer) && !repeatOneMode && !preloadedReady) {
                scheduleNativePreloadNext(1200L);
            }
        } catch (Throwable ignored) {
        }
    }

    private void realignNativeQueueIndexById(@Nullable String trackId) {
        if (trackId == null || trackId.isEmpty() || nativeQueue.isEmpty()) return;
        for (int i = 0; i < nativeQueue.size(); i++) {
            if (trackId.equals(nativeQueue.get(i).id)) {
                nativeQueueIndex = i;
                return;
            }
        }
    }

    private void refillNativeShuffleBag() {
        nativeShuffleBag.clear();
        int n = nativeQueue.size();
        if (n <= 1) return;
        for (int i = 0; i < n; i++) {
            if (i != nativeQueueIndex) nativeShuffleBag.add(i);
        }
        Collections.shuffle(nativeShuffleBag);
    }

    private int peekNextNativeQueueIndex(int delta) {
        int n = nativeQueue.size();
        if (n <= 0) return -1;
        if (n == 1) return 0;
        realignNativeQueueIndexById(currentTrackId);
        int base = (nativeQueueIndex >= 0 && nativeQueueIndex < n) ? nativeQueueIndex : 0;
        if ("shuffle".equals(nativePlayMode) && delta > 0) {
            if (plannedNativeNextIndex >= 0 && plannedNativeNextIndex < n && plannedNativeNextIndex != base) {
                return plannedNativeNextIndex;
            }
            if (nativeShuffleBag.isEmpty()) refillNativeShuffleBag();
            while (!nativeShuffleBag.isEmpty()) {
                int cand = nativeShuffleBag.remove(nativeShuffleBag.size() - 1);
                if (cand >= 0 && cand < n && cand != base) {
                    plannedNativeNextIndex = cand;
                    return cand;
                }
            }
            plannedNativeNextIndex = (base + 1) % n;
            return plannedNativeNextIndex;
        }
        int idx = (base + delta) % n;
        if (idx < 0) idx += n;
        return idx;
    }

    private final Runnable nativePreloadTriggerRunnable = new Runnable() {
        @Override
        public void run() {
            preloadNextFromNativeQueue();
        }
    };

    private void scheduleNativePreloadNext(long delayMs) {
        mainHandler.removeCallbacks(nativePreloadTriggerRunnable);
        if (repeatOneMode || nativeQueue.size() <= 1) return;
        mainHandler.postDelayed(nativePreloadTriggerRunnable, Math.max(300L, delayMs));
    }

    private void preloadNextFromNativeQueue() {
        if (repeatOneMode || nativeQueue.size() <= 1 || exoPlayer == null || !isPlayerEffectivelyPlaying(exoPlayer)) return;
        final int nextIdx = peekNextNativeQueueIndex(1);
        if (nextIdx < 0 || nextIdx >= nativeQueue.size()) return;
        final NativeStreamResolver.NativeTrackInfo target = nativeQueue.get(nextIdx);
        if (target == null || target.isLocal || target.id.isEmpty()) return;
        if (target.id.equals(gaplessEnqueuedTrackId) || (target.id.equals(preloadedTrackId) && (preloadedReady || nextDeckPlayer != null))) return;

        final long gen = ++nativePreloadGeneration;
        final String anchorId = currentTrackId;
        final String neCk = nativeNeteaseCookie;
        final String qqCk = nativeQqCookie;
        final String kgAuth = nativeKugouAuth;
        final String prefQ = nativePreferredQuality;

        RESOLVE_EXECUTOR.execute(() -> {
            NativeStreamResolver.ResolvedStream rs = NativeStreamResolver.resolve(target, neCk, qqCk, kgAuth, prefQ, false);
            if (rs == null || rs.url == null || !rs.url.startsWith("http")) return;
            mainHandler.post(() -> {
                if (gen != nativePreloadGeneration || !anchorId.equals(currentTrackId) || exoPlayer == null || repeatOneMode || !isPlayerEffectivelyPlaying(exoPlayer)) {
                    return;
                }
                preparePreloadedDeckInternal(
                        target.id,
                        target.title,
                        target.artist,
                        target.album,
                        rs.url,
                        rs.referer,
                        rs.userAgent,
                        target.artwork,
                        target.durationMs
                );
            });
        });
    }

    private void preparePreloadedDeckInternal(
            String nextId,
            String title,
            String artist,
            String album,
            String nextUrl,
            String referer,
            String userAgent,
            String artwork,
            long durMs
    ) {
        if (nextUrl == null || !nextUrl.startsWith("http") || nextId == null || nextId.isEmpty()) return;
        if (nextId.equals(preloadedTrackId) && nextDeckPlayer != null) return;
        releaseNextDeck();
        preloadedTrackId = nextId;
        preloadedTitle = safeStr(title, "JoeFree");
        preloadedArtist = safeStr(artist, "");
        preloadedAlbum = safeStr(album, "JoeFree Music");
        preloadedAudioUrl = nextUrl;
        preloadedReferer = safeStr(referer, "");
        preloadedUserAgent = safeStr(userAgent, "");
        preloadedArtworkUrl = safeStr(artwork, "");
        preloadedDurationMs = durMs > 1000L ? durMs : 210000L;

        try {
            nextSpectrumProcessor = new SpectrumAudioProcessor();
            nextSpectrumProcessor.setFftEnabled(false);
            nextSpectrumProcessor.setRmsEnabled(smartTransitionSec == -1);
            nextDeckPlayer = createExoDeck(false, nextSpectrumProcessor);
            nextDeckPlayer.setVolume(0f);
            MediaMetadata.Builder mb = new MediaMetadata.Builder()
                    .setTitle(preloadedTitle)
                    .setArtist(preloadedArtist)
                    .setAlbumTitle(preloadedAlbum)
                    .setDisplayTitle(preloadedTitle);
            if (preloadedArtworkUrl.startsWith("http")) {
                mb.setArtworkUri(Uri.parse(preloadedArtworkUrl));
            }
            MediaItem nextItem = new MediaItem.Builder()
                    .setMediaId(preloadedTrackId)
                    .setUri(Uri.parse(nextUrl))
                    .setMediaMetadata(mb.build())
                    .build();
            final ExoPlayer deckRef = nextDeckPlayer;
            nextDeckListener = new Player.Listener() {
                @Override
                public void onPlaybackStateChanged(int playbackState) {
                    if (deckRef != nextDeckPlayer) return;
                    if (playbackState == Player.STATE_READY) {
                        preloadedReady = true;
                    } else if (playbackState == Player.STATE_IDLE || playbackState == Player.STATE_ENDED) {
                        preloadedReady = false;
                    }
                }

                @Override
                public void onPlayerError(@NonNull PlaybackException error) {
                    // 预加载副 Deck 失效时仅清理自身；若正在交叉淡化中，立刻恢复主 Deck 音量并安全取消，绝不静音死锁！
                    mainHandler.post(() -> {
                        if (deckRef != nextDeckPlayer) return;
                        if (crossfading) {
                            cancelCrossfade(true);
                            if (exoPlayer != null) {
                                try {
                                    exoPlayer.setVolume(targetUserVolume);
                                } catch (Exception ignored) {
                                }
                            }
                            if (isPlayerEffectivelyPlaying(exoPlayer)) {
                                scheduleNativePreloadNext(600L);
                            }
                        } else {
                            releaseNextDeck();
                        }
                    });
                }
            };
            nextDeckPlayer.addListener(nextDeckListener);
            nextDeckPlayer.setMediaSource(buildHeaderedMediaSource(nextItem, preloadedReferer, preloadedUserAgent));
            nextDeckPlayer.prepare();
            nextDeckPlayer.setPlayWhenReady(false);
            if (smartTransitionSec == -1) {
                scheduleNextDeckBeatScan(preloadedTrackId, preloadedAudioUrl, preloadedReferer, preloadedUserAgent, preloadedDurationMs);
            }
        } catch (Exception ignored) {
            releaseNextDeck();
        }
    }

    private void cancelActivePreScan() {
        preScanGeneration++;
        AtomicBoolean old = activePreScanCancel;
        if (old != null) old.set(true);
        preloadedBpm = 0f;
        preloadedBpmConf = 0f;
        preloadedIntroOffsetMs = 0L;
        preloadedFirstBeatMs = 0L;
        preloadedVocalStartMs = 0L;
        preloadedIntroRmsDb = -60f;
        preloadedIntroOpenRmsDb = -60f;
        preloadedIntroAudibleMs = 0L;
        preloadedIntroFirst1sDb = -60f;
        preloadedIntroRiseMs = 0L;
        preloadedIntroChroma = null;
        preloadedParkedPosMs = -1L;
        preloadedScanCompleted = false;
        if (pendingBeatLaunchRunnable != null) {
            mainHandler.removeCallbacks(pendingBeatLaunchRunnable);
            pendingBeatLaunchRunnable = null;
        }
    }

    private void cancelActiveOutroScan() {
        outroScanGeneration++;
        AtomicBoolean old = activeOutroScanCancel;
        if (old != null) old.set(true);
        currentOutroVocalEndMs = 0L;
        currentOutroTailSilenceMs = 0L;
        currentOutroRmsDb = -60f;
        currentOutroChroma = null;
        currentOutroContinuous = false;
        currentOutroFadeStartMs = 0L;
        currentOutroCriticalFadeMs = 0L;
        currentOutroRefDb = -60f;
        currentOutroLast2sDb = -60f;
        currentOutroActualEndMs = 0L;
        outroScanCompleted = false;
        outroScanTrackId = "";
    }

    private void clearGaplessMetadataOnly() {
        gaplessEnqueuedTrackId = "";
        gaplessTitle = "";
        gaplessArtist = "";
        gaplessAlbum = "";
        gaplessAudioUrl = "";
        gaplessReferer = "";
        gaplessUserAgent = "";
        gaplessArtworkUrl = "";
        gaplessDurationMs = 210000L;
        gaplessIntroLiftDb = 0f;
        gaplessOutroDbSnap = -60f;
        gaplessIntroDbSnap = -60f;
    }

    private void clearGaplessQueuedItem() {
        clearGaplessMetadataOnly();
        if (exoPlayer != null) {
            try {
                int curIdx = exoPlayer.getCurrentMediaItemIndex();
                int count = exoPlayer.getMediaItemCount();
                if (count > curIdx + 1) {
                    exoPlayer.removeMediaItems(curIdx + 1, count);
                }
            } catch (Exception ignored) {
            }
        }
    }

    private static String normalizeAlbumKey(@Nullable String raw) {
        if (raw == null) return "";
        String s = raw.toLowerCase(Locale.ROOT).trim();
        s = s.replaceAll("\\s*[\\(\\[（【][^\\)\\]）】]*(deluxe|explicit|clean|remaster|bonus|edition|version|live|专辑|典藏|豪华)[^\\)\\]）】]*[\\)\\]）】]\\s*", " ");
        s = s.replaceAll("\\s+", " ").trim();
        if (s.isEmpty() || "joefree music".equals(s) || "unknown".equals(s) || "未知专辑".equals(s)) {
            return "";
        }
        return s;
    }

    private static String normalizePrimaryArtistKey(@Nullable String raw) {
        if (raw == null) return "";
        String s = raw.toLowerCase(Locale.ROOT).trim();
        String[] parts = s.split("(?:\\s*(?:/|&|,|，|、)\\s*|\\s+(?:feat\\.?|ft\\.?|x)\\s+)");
        String first = parts.length > 0 ? parts[0].trim() : s;
        if (first.isEmpty() || "unknown".equals(first) || "未知歌手".equals(first)) {
            return "";
        }
        return first;
    }

    private boolean tryEnqueueGaplessIfReady() {
        if (smartTransitionSec != -1 || repeatOneMode || crossfading) return false;
        if (!gaplessEnqueuedTrackId.isEmpty() || exoPlayer == null || !isPlayerEffectivelyPlaying(exoPlayer)) return false;
        if (!outroScanCompleted || !currentTrackId.equals(outroScanTrackId)) return false;
        if (!preloadedScanCompleted || preloadedTrackId.isEmpty() || preloadedTrackId.equals(currentTrackId)) return false;
        if (!preloadedAudioUrl.startsWith("http")) return false;

        // AutoMix 4.2：任何无尾静音且无衰落的曲目（含母带连续专辑、以及末尾自然收住的曲目），只要下一首开头无明显死寂空白，
        // 统一走单 ExoPlayer 原生 addMediaSource 0ms 采样级无隙直连，彻底消除双 Deck 冷启动导致的 ~1 秒空档！
        String curAlb = normalizeAlbumKey(currentAlbum);
        String nextAlb = normalizeAlbumKey(preloadedAlbum);
        boolean sameAlbum = !curAlb.isEmpty() && curAlb.equals(nextAlb);
        boolean noDecayOrSilenceTail = currentOutroContinuous
                || (currentOutroCriticalFadeMs == 0L && currentOutroTailSilenceMs == 0L);
        boolean nextNoLongDeadHead = preloadedIntroOffsetMs < 200L;
        if (!noDecayOrSilenceTail || (!sameAlbum && !nextNoLongDeadHead)) {
            return false;
        }

        // AutoMix 4.0：尾奏直到最后一毫秒仍稳态连响 -> 禁用 Crossfade 和跳过前奏，追加到同一 ExoPlayer 做 0ms 采样级无缝直连！
        try {
            String nextId = preloadedTrackId;
            MediaMetadata.Builder mb = new MediaMetadata.Builder()
                    .setTitle(preloadedTitle)
                    .setArtist(preloadedArtist)
                    .setAlbumTitle(preloadedAlbum)
                    .setDisplayTitle(preloadedTitle);
            if (preloadedArtworkUrl.startsWith("http")) {
                mb.setArtworkUri(Uri.parse(preloadedArtworkUrl));
            }
            MediaItem nextItem = new MediaItem.Builder()
                    .setMediaId(nextId)
                    .setUri(Uri.parse(preloadedAudioUrl))
                    .setMediaMetadata(mb.build())
                    .build();
            int curIdx = exoPlayer.getCurrentMediaItemIndex();
            int count = exoPlayer.getMediaItemCount();
            if (count > curIdx + 1) {
                exoPlayer.removeMediaItems(curIdx + 1, count);
            }
            exoPlayer.addMediaSource(buildHeaderedMediaSource(nextItem, preloadedReferer, preloadedUserAgent));

            gaplessEnqueuedTrackId = nextId;
            gaplessTitle = preloadedTitle;
            gaplessArtist = preloadedArtist;
            gaplessAlbum = preloadedAlbum;
            gaplessAudioUrl = preloadedAudioUrl;
            gaplessReferer = preloadedReferer;
            gaplessUserAgent = preloadedUserAgent;
            gaplessArtworkUrl = preloadedArtworkUrl;
            gaplessDurationMs = preloadedDurationMs > 1000L ? preloadedDurationMs : 210000L;
            gaplessIntroLiftDb = computeIntroLiftDb(preloadedIntroOpenRmsDb > -55f ? preloadedIntroOpenRmsDb : preloadedIntroRmsDb, preloadedIntroFirst1sDb);
            gaplessOutroDbSnap = currentOutroLast2sDb > -55f ? currentOutroLast2sDb : currentOutroRmsDb;
            gaplessIntroDbSnap = preloadedIntroOpenRmsDb > -55f ? preloadedIntroOpenRmsDb : preloadedIntroRmsDb;
            releaseNextDeck();
            return true;
        } catch (Exception ignored) {
            clearGaplessMetadataOnly();
            return false;
        }
    }

    private void promoteGaplessTransition(String swappedId) {
        if (exoPlayer == null) return;
        String nextTitle = gaplessTitle;
        String nextArtist = gaplessArtist;
        String nextAlbum = gaplessAlbum;
        String nextUrl = gaplessAudioUrl;
        String nextReferer = gaplessReferer;
        String nextUa = gaplessUserAgent;
        String nextArt = gaplessArtworkUrl;
        long nextDur = gaplessDurationMs;
        float liftDb = gaplessIntroLiftDb;
        float snapTailDb = gaplessOutroDbSnap;
        float snapIntroDb = gaplessIntroDbSnap;
        String prevTitle = currentTitle;
        clearGaplessMetadataOnly();
        try {
            int curIdx = exoPlayer.getCurrentMediaItemIndex();
            if (curIdx > 0) {
                exoPlayer.removeMediaItems(0, curIdx);
            }
        } catch (Exception ignored) {
        }

        crossfading = false;
        crossfadeAwaitNextReady = false;
        quietOutroSinceMs = 0L;
        silenceTailSinceMs = 0L;
        cancelActivePreScan();
        cancelActiveOutroScan();
        introLiftActive = false;
        mainHandler.removeCallbacks(introLiftDecayRunnable);
        if (mainSpectrumProcessor != null) {
            mainSpectrumProcessor.resetEnergy();
            mainSpectrumProcessor.setHpfCutoffHz(0f);
            mainSpectrumProcessor.setLpfCutoffHz(0f);
            mainSpectrumProcessor.setMidDuckDb(0f);
            if (liftDb > 0.08f) {
                introLiftFromDb = liftDb;
                introLiftStartMs = System.currentTimeMillis();
                introLiftActive = true;
                mainSpectrumProcessor.setExtraGainDb(liftDb);
                mainHandler.postDelayed(introLiftDecayRunnable, 80L);
            } else {
                mainSpectrumProcessor.setExtraGainDb(0f);
            }
        }
        recordTransitionDiag(prevTitle, nextTitle, "gapless", 0L, snapTailDb, snapTailDb, snapIntroDb, snapIntroDb, liftDb, 0L, 0L);
        applyInitialSourceLoudness(nextUrl, nextReferer);
        syncSpectrumProcessorState();

        currentTrackId = swappedId;
        realignNativeQueueIndexById(swappedId);
        plannedNativeNextIndex = -1;
        currentTitle = safeStr(nextTitle, "JoeFree");
        currentArtist = safeStr(nextArtist, "");
        currentAlbum = safeStr(nextAlbum, "JoeFree Music");
        currentAudioUrl = nextUrl;
        currentReferer = nextReferer;
        currentUserAgent = nextUa;
        currentArtworkUrl = safeStr(nextArt, "");
        currentLiveLyric = "";
        currentTrackLiked = (nativeQueueIndex >= 0 && nativeQueueIndex < nativeQueue.size()) && nativeQueue.get(nativeQueueIndex).liked;
        expectedDurationMs = nextDur > 1000L ? nextDur : 210000L;
        lastKnownPosMs = 0L;
        lastAdvancingPosMs = 0L;
        lastAdvanceWallMs = System.currentTimeMillis();
        currentUrlErrored = false;
        currentUrlRetriedOnce = false;
        playbackStalled = false;
        stallRehydrateSent = false;
        nativeSeq++;

        loadArtworkAsync(currentArtworkUrl);
        if (originOsNativeIsland != null) originOsNativeIsland.cancelLegacyNotification();
        promoteToForegroundSafely();
        acquireWakeLockSafely();
        updateSnapshotState();
        CodaMediaPlugin.dispatchPlaybackTick(
                currentTrackId,
                true,
                false,
                Math.max(0L, exoPlayer.getCurrentPosition()),
                getEffectiveDurationMs(),
                false,
                "",
                0,
                0,
                "",
                swappedId,
                ackClientSeq,
                nativeSeq,
                false,
                false
        );
        pushNotifUpdateDeduped(true);
        ensureTickRunning();
        scheduleNativePreloadNext(1600L);
    }

    private void scheduleCurrentOutroScan(
            final String trackId,
            final String url,
            final String referer,
            final String userAgent,
            final long durMs
    ) {
        if (exoPlayer == null || !isPlayerEffectivelyPlaying(exoPlayer)) return;
        if (trackId == null || trackId.isEmpty() || url == null || !url.startsWith("http")) return;
        if (durMs < 18000L || trackId.equals(outroScanTrackId)) return;
        cancelActiveOutroScan();
        outroScanTrackId = trackId;
        final long gen = outroScanGeneration;
        final AtomicBoolean cancelFlag = new AtomicBoolean(false);
        activeOutroScanCancel = cancelFlag;
        AUTOMIX_SCAN_EXECUTOR.execute(() -> {
            final AutoMixPreScanner.OutroResult res = AutoMixPreScanner.scanOutroTail(
                    url, referer, userAgent, durMs, cancelFlag
            );
            if (cancelFlag.get() || gen != outroScanGeneration) return;
            mainHandler.post(() -> {
                if (cancelFlag.get() || gen != outroScanGeneration || !trackId.equals(currentTrackId)) return;
                currentOutroVocalEndMs = res.vocalEndMs;
                currentOutroTailSilenceMs = res.tailSilenceStartMs;
                currentOutroRmsDb = res.outroRmsDb;
                currentOutroChroma = res.outroChroma;
                currentOutroContinuous = res.continuousTail;
                currentOutroFadeStartMs = res.fadeStartMs;
                currentOutroCriticalFadeMs = res.criticalFadeMs;
                currentOutroRefDb = res.outroRefDb;
                currentOutroLast2sDb = res.last2sDb;
                currentOutroActualEndMs = res.actualEndMs;
                outroScanCompleted = true;
                tryEnqueueGaplessIfReady();
            });
        });
    }

    private void scheduleNextDeckBeatScan(
            final String trackId,
            final String url,
            final String referer,
            final String userAgent,
            final long durMs
    ) {
        if (exoPlayer == null || !isPlayerEffectivelyPlaying(exoPlayer)) return;
        if (trackId == null || trackId.isEmpty() || url == null || !url.startsWith("http")) return;
        cancelActivePreScan();
        final long gen = preScanGeneration;
        final AtomicBoolean cancelFlag = new AtomicBoolean(false);
        activePreScanCancel = cancelFlag;
        AUTOMIX_SCAN_EXECUTOR.execute(() -> {
            final AutoMixPreScanner.ScanResult res = AutoMixPreScanner.scanIntroBpmAndSilence(
                    url, referer, userAgent, durMs, cancelFlag
            );
            if (cancelFlag.get() || gen != preScanGeneration) return;
            mainHandler.post(() -> {
                if (cancelFlag.get() || gen != preScanGeneration || !trackId.equals(preloadedTrackId)) return;
                preloadedBpm = res.bpm;
                preloadedBpmConf = res.confidence;
                preloadedIntroOffsetMs = res.introSilenceMs;
                preloadedFirstBeatMs = res.firstBeatMs;
                preloadedVocalStartMs = res.introVocalStartMs;
                preloadedIntroRmsDb = res.introRmsDb;
                preloadedIntroOpenRmsDb = res.introOpenRmsDb;
                preloadedIntroAudibleMs = res.introAudibleMs;
                preloadedIntroFirst1sDb = res.introFirst1sDb;
                preloadedIntroRiseMs = res.introRiseMs;
                preloadedIntroChroma = res.introChroma;
                preloadedScanCompleted = true;
                // 若当前曲目已被识别为母带级连续尾奏，立即走单 ExoPlayer 0ms 无缝直连，不再做副 Deck 偏移预停靠
                if (tryEnqueueGaplessIfReady()) {
                    return;
                }
                // AutoMix 4.7：仅跳过 >=150ms 的 -76dBFS 纯数字零/编码器填充（上限 4.0s，留 30ms 边缘），不误切极轻前奏同时彻底清零老音源长空白头
                if (nextDeckPlayer != null && !crossfading && preloadedDurationMs > 25000L) {
                    long parkMs = (res.introSilenceMs >= 120L && res.introSilenceMs <= 4000L) ? res.introSilenceMs : 0L;
                    if (parkMs > 0L && Math.abs(parkMs - preloadedParkedPosMs) > 120L) {
                        try {
                            preloadedReady = false;
                            preloadedParkedPosMs = parkMs;
                            nextDeckPlayer.seekTo(parkMs);
                        } catch (Exception ignored) {
                            preloadedParkedPosMs = -1L;
                        }
                    } else if (preloadedParkedPosMs < 0L) {
                        preloadedParkedPosMs = 0L;
                    }
                }
            });
        });
    }

    /**
     * 纯原生后台自主切歌（锁屏/熄屏/切应用/蓝牙耳机按键完全不依赖 WebView JS 存活！）
     */
    private boolean advanceNativeQueue(final int delta, final boolean fromAutoEnd) {
        if (nativeQueue.isEmpty() || exoPlayer == null) return false;
        if (delta > 0 && nextDeckPlayer != null && preloadedReady) {
            completeCrossfadeSwap();
            return true;
        }
        acquireWakeLockSafely();
        promoteToForegroundSafely();
        final long advGen = ++nativeAdvanceGeneration;
        final String neCk = nativeNeteaseCookie;
        final String qqCk = nativeQqCookie;
        final String kgAuth = nativeKugouAuth;
        final String prefQ = nativePreferredQuality;
        final int maxTries = Math.min(4, Math.max(1, nativeQueue.size()));

        RESOLVE_EXECUTOR.execute(() -> {
            int attempts = 0;
            int stepDelta = delta >= 0 ? 1 : -1;
            int candidateIdx = -1;
            NativeStreamResolver.NativeTrackInfo chosenTrack = null;
            NativeStreamResolver.ResolvedStream chosenStream = null;

            int baseIdx = nativeQueueIndex >= 0 && nativeQueueIndex < nativeQueue.size() ? nativeQueueIndex : 0;
            while (attempts < maxTries) {
                if (advGen != nativeAdvanceGeneration) return;
                if (attempts == 0) {
                    candidateIdx = peekNextNativeQueueIndex(stepDelta);
                } else {
                    candidateIdx = (baseIdx + (attempts + 1) * stepDelta) % nativeQueue.size();
                    if (candidateIdx < 0) candidateIdx += nativeQueue.size();
                }
                if (candidateIdx < 0 || candidateIdx >= nativeQueue.size()) break;
                NativeStreamResolver.NativeTrackInfo t = nativeQueue.get(candidateIdx);
                if (t != null && !t.isLocal) {
                    NativeStreamResolver.ResolvedStream rs = NativeStreamResolver.resolve(t, neCk, qqCk, kgAuth, prefQ, false);
                    if (rs != null && rs.url != null && rs.url.startsWith("http")) {
                        chosenTrack = t;
                        chosenStream = rs;
                        break;
                    }
                }
                attempts++;
            }

            final int finalIdx = candidateIdx;
            final NativeStreamResolver.NativeTrackInfo finalTrack = chosenTrack;
            final NativeStreamResolver.ResolvedStream finalStream = chosenStream;
            mainHandler.post(() -> {
                if (advGen != nativeAdvanceGeneration || exoPlayer == null) return;
                if (finalTrack != null && finalStream != null) {
                    playNativeTrackDirectly(finalTrack, finalStream, finalIdx);
                } else if (fromAutoEnd) {
                    tickRunning = false;
                    stoppedByNetworkError = true;
                    releaseWakeLockSafely();
                    pushTickToFrontend(true, "");
                } else {
                    CodaMediaPlugin.dispatchMediaAction(delta >= 0 ? "next" : "prev", -1);
                }
            });
        });
        return true;
    }

    private void playNativeTrackDirectly(
            NativeStreamResolver.NativeTrackInfo track,
            NativeStreamResolver.ResolvedStream stream,
            int queueIdx
    ) {
        if (exoPlayer == null || track == null || stream == null) return;
        cancelCrossfade(true);
        cancelActiveOutroScan();
        nativeQueueIndex = queueIdx;
        plannedNativeNextIndex = -1;
        currentTrackId = safeStr(track.id, "joefree-track");
        currentTitle = safeStr(track.title, "JoeFree");
        currentArtist = safeStr(track.artist, "");
        currentAlbum = safeStr(track.album, "JoeFree Music");
        currentAudioUrl = stream.url;
        currentReferer = stream.referer;
        currentUserAgent = stream.userAgent;
        currentArtworkUrl = safeStr(track.artwork, "");
        currentTrackLiked = track.liked;
        currentLiveLyric = "";
        expectedDurationMs = track.durationMs > 1000L ? track.durationMs : 210000L;
        lastKnownPosMs = 0L;
        lastAdvancingPosMs = 0L;
        lastAdvanceWallMs = System.currentTimeMillis();
        currentUrlErrored = false;
        currentUrlRetriedOnce = false;
        playbackStalled = false;
        stallRehydrateSent = false;
        quietOutroSinceMs = 0L;
        silenceTailSinceMs = 0L;
        nativeSeq++;
        if (mainSpectrumProcessor != null) mainSpectrumProcessor.resetEnergy();
        applyInitialSourceLoudness(currentAudioUrl, currentReferer);
        syncSpectrumProcessorState();

        loadArtworkAsync(currentArtworkUrl);
        MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                .setTitle(currentTitle)
                .setArtist(currentArtist)
                .setAlbumTitle(currentAlbum)
                .setDisplayTitle(currentTitle);
        if (currentArtworkUrl.startsWith("http")) {
            metaBuilder.setArtworkUri(Uri.parse(currentArtworkUrl));
        }
        MediaItem item = new MediaItem.Builder()
                .setMediaId(currentTrackId)
                .setUri(Uri.parse(currentAudioUrl))
                .setMediaMetadata(metaBuilder.build())
                .build();

        // Android 17 (API 37) Background Audio Hardening：后台原生自动切下一首前先保活 WIU mediaPlayback 前台服务
        if (originOsNativeIsland != null) originOsNativeIsland.cancelLegacyNotification();
        promoteToForegroundSafely();
        acquireWakeLockSafely();
        exoPlayer.setVolume(targetUserVolume);
        exoPlayer.setMediaSource(buildHeaderedMediaSource(item, currentReferer, currentUserAgent), 0L);
        exoPlayer.prepare();
        exoPlayer.setPlayWhenReady(true);
        lastNotifProgressMs = 0L;
        ensureTickRunning();
        updateSnapshotState();
        syncOriginOsNativeIsland();
        // 通知前端（若亮屏/苏醒立即同步歌名封面歌词），并立即在 Java 后台预加载再下一曲！
        CodaMediaPlugin.dispatchPlaybackTick(
                currentTrackId,
                true,
                false,
                0L,
                expectedDurationMs,
                false,
                "",
                0,
                0,
                "",
                currentTrackId,
                ackClientSeq,
                nativeSeq,
                false,
                false
        );
        scheduleNativePreloadNext(1600L);
    }

    private void triggerNativeBackgroundRecovery(final long resumePos, final boolean allowSkipOnFail) {
        if (exoPlayer == null) return;
        final String failedId = currentTrackId;
        if (failedId == null || failedId.isEmpty()) return;
        if (nativeQueue.isEmpty()) {
            if (!appInForeground && currentAudioUrl != null && currentAudioUrl.startsWith("http")) {
                promoteToForegroundSafely();
                rebuildAndPlayCurrentTrack(resumePos);
            }
            return;
        }
        realignNativeQueueIndexById(failedId);
        final int idx = nativeQueueIndex;
        final String neCk = nativeNeteaseCookie;
        final String qqCk = nativeQqCookie;
        final String kgAuth = nativeKugouAuth;
        final String prefQ = nativePreferredQuality;
        if (idx < 0 || idx >= nativeQueue.size()) {
            if (allowSkipOnFail && consecutiveBackgroundSkipCount < Math.min(5, nativeQueue.size())) {
                consecutiveBackgroundSkipCount++;
                advanceNativeQueue(1, true);
            } else {
                tickRunning = false;
                stoppedByNetworkError = true;
                releaseWakeLockSafely();
            }
            return;
        }
        final NativeStreamResolver.NativeTrackInfo t = nativeQueue.get(idx);
        acquireWakeLockSafely();
        promoteToForegroundSafely();
        RESOLVE_EXECUTOR.execute(() -> {
            NativeStreamResolver.ResolvedStream rs = NativeStreamResolver.resolve(t, neCk, qqCk, kgAuth, prefQ, true);
            mainHandler.post(() -> {
                if (!failedId.equals(currentTrackId) || exoPlayer == null) return;
                if (!wantResumeOnNetwork) return;
                if (rs != null && rs.url != null && rs.url.startsWith("http")) {
                    currentAudioUrl = rs.url;
                    currentReferer = rs.referer;
                    currentUserAgent = rs.userAgent;
                    applyInitialSourceLoudness(currentAudioUrl, currentReferer);
                    syncSpectrumProcessorState();
                    currentUrlErrored = false;
                    playbackStalled = false;
                    stallRehydrateSent = false;
                    stoppedByNetworkError = false;
                    playbackErrorRetryCount = 0;
                    rebuildAndPlayCurrentTrack(resumePos);
                } else if (allowSkipOnFail && consecutiveBackgroundSkipCount < Math.min(5, nativeQueue.size())) {
                    // 后台单曲重解析失败（如插件源/过期直链）：自动顺延下一曲，不静音躺平！
                    consecutiveBackgroundSkipCount++;
                    advanceNativeQueue(1, true);
                } else {
                    tickRunning = false;
                    stoppedByNetworkError = true;
                    releaseWakeLockSafely();
                }
            });
        });
    }

    private void rebuildAndPlayCurrentTrack(long seekMs) {
        if (exoPlayer == null || currentAudioUrl == null || !currentAudioUrl.startsWith("http")) return;
        try {
            // Android 17 (API 37) Background Audio Hardening：重连前确保前台服务在线再 prepare
            promoteToForegroundSafely();
            acquireWakeLockSafely();
            clearGaplessMetadataOnly();
            MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                    .setTitle(currentTitle)
                    .setArtist(currentArtist)
                    .setAlbumTitle(currentAlbum)
                    .setDisplayTitle(currentTitle);
            if (currentArtworkUrl != null && currentArtworkUrl.startsWith("http")) {
                metaBuilder.setArtworkUri(Uri.parse(currentArtworkUrl));
            }
            MediaItem item = new MediaItem.Builder()
                    .setMediaId(currentTrackId)
                    .setUri(Uri.parse(currentAudioUrl))
                    .setMediaMetadata(metaBuilder.build())
                    .build();
            exoPlayer.setVolume(targetUserVolume);
            exoPlayer.setMediaSource(buildHeaderedMediaSource(item, currentReferer, currentUserAgent), Math.max(0L, seekMs));
            exoPlayer.prepare();
            exoPlayer.setPlayWhenReady(true);
            ensureTickRunning();
        } catch (Exception e) {
            currentUrlErrored = true;
            updateSnapshotState();
            syncOriginOsNativeIsland();
            pushTickToFrontend(false, e.getMessage() != null ? e.getMessage() : "Resume failed", true, false);
        }
    }

    private final Runnable inSpeedRecoveryRunnable = new Runnable() {
        @Override
        public void run() {
            if (!inRecoveryActive || exoPlayer == null || crossfading) return;
            long elapsed = System.currentTimeMillis() - inRecoveryStartMs;
            float p = Math.max(0f, Math.min(1f, (float) elapsed / IN_SPEED_RECOVERY_MS));
            float smooth = p * p * (3f - 2f * p);
            float spd = inRecoveryFromSpeed + (1.0f - inRecoveryFromSpeed) * smooth;
            try {
                exoPlayer.setPlaybackParameters(new PlaybackParameters(spd, 1.0f));
            } catch (Exception ignored) {
            }
            if (p < 1f) {
                mainHandler.postDelayed(this, 60L);
            } else {
                inRecoveryActive = false;
                inRecoveryFromSpeed = 1.0f;
                try {
                    exoPlayer.setPlaybackParameters(PlaybackParameters.DEFAULT);
                } catch (Exception ignored) {
                }
            }
        }
    };

    private final Runnable crossfadeStepRunnable = new Runnable() {
        @Override
        public void run() {
            if (!crossfading || exoPlayer == null || nextDeckPlayer == null) return;
            // AutoMix 5.0 硬件游标实测门控：ExoPlayer.isPlaying() 在 setPlayWhenReady(true) 后 1–2ms 即变 true，
            // 但底层 AudioTrack / AudioFlinger 冷启动真正推进采样游标需 ~120–280ms！必须等 getCurrentPosition() 真正前进 >=10ms（上限 360ms）再开始淡出主 Deck！
            if (crossfadeAwaitNextReady) {
                long curNextPos = Math.max(0L, nextDeckPlayer.getCurrentPosition());
                boolean nextStateReady = nextDeckPlayer.getPlaybackState() == Player.STATE_READY && nextDeckPlayer.isPlaying();
                boolean playheadMoved = nextStateReady && (curNextPos >= crossfadeNextAnchorPosMs + 10L);
                long waitMs = System.currentTimeMillis() - crossfadeAwaitStartWallMs;
                long mainRem = Math.max(0L, getEffectiveDurationMs() - Math.max(0L, exoPlayer.getCurrentPosition()));
                if (!playheadMoved && waitMs < 360L && mainRem > 240L) {
                    lastAwaitWaitMs = waitMs;
                    try {
                        exoPlayer.setVolume(targetUserVolume);
                        nextDeckPlayer.setVolume(0.002f);
                    } catch (Exception ignored) {
                    }
                    crossfadeStartMs = System.currentTimeMillis();
                    mainHandler.postDelayed(this, 15L);
                    return;
                }
                lastAwaitWaitMs = waitMs;
                crossfadeAwaitNextReady = false;
                crossfadeStartMs = System.currentTimeMillis();
                if (crossfadeDyingHandoff && waitMs > 30L) {
                    crossfadeDurationMs = Math.max(420L, crossfadeDurationMs - Math.min(waitMs, 360L));
                }
                if (waitMs > 0L && sLastTransitionDiag != null && sLastTransitionDiag.contains("| w=0 |")) {
                    sLastTransitionDiag = sLastTransitionDiag.replace("| w=0 |", "| w=" + waitMs + " |");
                }
            }
            long elapsed = System.currentTimeMillis() - crossfadeStartMs;
            float progress = Math.max(0f, Math.min(1f, (float) elapsed / Math.max(160L, crossfadeDurationMs)));
            // S 型 Smoothstep 映射 + 更柔缓的前段切入坡度，新歌轻盈滑入不抢拍不突兀
            float smooth = progress * progress * (3f - 2f * progress);
            // AutoMix 4.4：彻底删除压低新歌前奏的 0.75x 衰减！新歌满度 1.0 透明进入，偏轻前奏另由 PCM 软限幅托举
            float volOut;
            float volIn;
            if ("fixed".equals(autoMixStrategy)) {
                // 手动固定 4s/6s/8s 档位：维持经典对称等功率 S 曲线
                volOut = targetUserVolume * (float) Math.cos(smooth * Math.PI * 0.5);
                volIn = targetUserVolume * (float) Math.sin(smooth * Math.PI * 0.5);
            } else if ("silence_trim".equals(autoMixStrategy)) {
                // 死寂尾极速柔启（~120-180ms 防爆音）：前奏第 1 个音符满度直出，零空白零吞音
                float inProg = Math.max(0f, Math.min(1f, (float) elapsed / Math.max(120L, Math.min(crossfadeDurationMs, crossfadeInRampMs))));
                volOut = targetUserVolume * (float) Math.cos(smooth * Math.PI * 0.5);
                volIn = targetUserVolume * (float) Math.sin(inProg * Math.PI * 0.5);
            } else if (crossfadeDyingHandoff) {
                // AutoMix 5.2 · 解耦双通道零损衔接曲线：
                // - 旧歌 volOut 严格跟随真实剩余余音（outShape^1.50），前半程几乎满度保留尾音自然落尽到 ts；
                // - 新歌 volIn 独立在 crossfadeInRampMs（150-320ms）内直达 100% 满音量，绝不再跟着 1.5s 尾奏把新歌前奏压小或吞掉！
                float outShape = (float) Math.pow(progress, 1.50);
                float inProg = Math.max(0f, Math.min(1f, (float) elapsed / Math.max(120L, crossfadeInRampMs)));
                volOut = targetUserVolume * (float) Math.cos(outShape * Math.PI * 0.5);
                volIn = targetUserVolume * (float) Math.sin(inProg * Math.PI * 0.5);
            } else {
                // AutoMix 4.4 · 零损完整前奏（Full-Intro Seamless）混音曲线：
                float inShape = (float) (1.0 - Math.pow(1.0 - progress, 2.6));
                float outShape = (float) Math.pow(progress, 0.90);
                volOut = targetUserVolume * (float) Math.cos(outShape * Math.PI * 0.5);
                volIn = targetUserVolume * (float) Math.sin(inShape * Math.PI * 0.5);
            }

            // 分频 EQ 避让：AutoMix 所有模式下对新歌前奏 100% 零滤波全频直通（不削一赫兹低音/高音），仅温和让开退场旧歌！
            if (mainSpectrumProcessor != null && nextSpectrumProcessor != null) {
                nextSpectrumProcessor.setHpfCutoffHz(0f);
                nextSpectrumProcessor.setLpfCutoffHz(0f);
                nextSpectrumProcessor.setMidDuckDb(0f);
                if (crossfadeDyingHandoff) {
                    // 尾音自身已很轻（<-25dB），禁用低通闷音以完整保留钢琴/古筝高频泛音，仅做 -2.8dB 极轻中频让位
                    mainSpectrumProcessor.setHpfCutoffHz(0f);
                    mainSpectrumProcessor.setLpfCutoffHz(0f);
                    float duckCurve = (float) Math.sin(Math.max(0f, Math.min(1f, progress / 0.90f)) * Math.PI);
                    mainSpectrumProcessor.setMidDuckDb(-2.8f * duckCurve);
                } else if ("beat_match".equals(autoMixStrategy) || "vocal_handoff".equals(autoMixStrategy)) {
                    float outP = Math.max(0f, Math.min(1f, (progress - 0.12f) / 0.70f));
                    mainSpectrumProcessor.setHpfCutoffHz(outP <= 0.04f ? 0f : (30f + outP * 180f));
                    float lpfP = Math.max(0f, Math.min(1f, (progress - 0.34f) / 0.66f));
                    mainSpectrumProcessor.setLpfCutoffHz(lpfP <= 0.02f ? 0f : (18000f - lpfP * 13600f));
                    float duckCurve = (float) Math.sin(Math.max(0f, Math.min(1f, progress / 0.88f)) * Math.PI);
                    mainSpectrumProcessor.setMidDuckDb(-5.4f * duckCurve);
                } else {
                    mainSpectrumProcessor.setHpfCutoffHz(0f);
                    mainSpectrumProcessor.setLpfCutoffHz(0f);
                    mainSpectrumProcessor.setMidDuckDb(0f);
                }
            }

            try {
                exoPlayer.setVolume(Math.max(0f, Math.min(1f, volOut)));
                nextDeckPlayer.setVolume(Math.max(0f, Math.min(1f, volIn)));
                // Apple Music 式「慢慢变速靠拢对拍」：保持 pitch = 1.0f 不变调，平滑逼近共享节拍速度
                if ("beat_match".equals(autoMixStrategy) && Math.abs(outTargetSpeed - 1.0f) > 0.005f) {
                    float outSpd = 1.0f + (outTargetSpeed - 1.0f) * smooth;
                    exoPlayer.setPlaybackParameters(new PlaybackParameters(outSpd, 1.0f));
                }
            } catch (Exception ignored) {
            }
            if (progress < 1f) {
                mainHandler.postDelayed(this, 20L);
            } else {
                completeCrossfadeSwap();
            }
        }
    };

    private final Runnable softFadeInRunnable = new Runnable() {
        @Override
        public void run() {
            if (!softFadeInActive || exoPlayer == null || crossfading) return;
            long elapsed = System.currentTimeMillis() - softFadeInStartMs;
            float p = Math.max(0f, Math.min(1f, (float) elapsed / SOFT_FADE_IN_MS));
            float eased = (float) Math.sin(p * Math.PI * 0.5);
            try {
                exoPlayer.setVolume(Math.max(0f, Math.min(1f, targetUserVolume * eased)));
            } catch (Exception ignored) {
            }
            if (p < 1f) {
                mainHandler.postDelayed(this, 35L);
            } else {
                softFadeInActive = false;
            }
        }
    };

    private void cancelCrossfade(boolean releaseNext) {
        crossfading = false;
        crossfadeAwaitNextReady = false;
        crossfadeDyingHandoff = false;
        crossfadeNextAnchorPosMs = 0L;
        crossfadeInRampMs = 260L;
        mainHandler.removeCallbacks(crossfadeStepRunnable);
        inRecoveryActive = false;
        mainHandler.removeCallbacks(inSpeedRecoveryRunnable);
        introLiftActive = false;
        introLiftFromDb = 0f;
        mainHandler.removeCallbacks(introLiftDecayRunnable);
        if (mainSpectrumProcessor != null) {
            mainSpectrumProcessor.setHpfCutoffHz(0f);
            mainSpectrumProcessor.setLpfCutoffHz(0f);
            mainSpectrumProcessor.setMidDuckDb(0f);
            mainSpectrumProcessor.setExtraGainDb(0f);
        }
        if (nextSpectrumProcessor != null) {
            nextSpectrumProcessor.setHpfCutoffHz(0f);
            nextSpectrumProcessor.setLpfCutoffHz(0f);
            nextSpectrumProcessor.setMidDuckDb(0f);
            nextSpectrumProcessor.setExtraGainDb(0f);
        }
        if (pendingBeatLaunchRunnable != null) {
            mainHandler.removeCallbacks(pendingBeatLaunchRunnable);
            pendingBeatLaunchRunnable = null;
        }
        if (exoPlayer != null) {
            try {
                exoPlayer.setPlaybackParameters(PlaybackParameters.DEFAULT);
            } catch (Exception ignored) {
            }
        }
        outTargetSpeed = 1.0f;
        inStartSpeed = 1.0f;
        if (releaseNext) {
            clearGaplessQueuedItem();
            releaseNextDeck();
        }
    }

    private void releaseNextDeck() {
        cancelActivePreScan();
        preloadedReady = false;
        preloadedTrackId = "";
        preloadedAudioUrl = "";
        preloadedReferer = "";
        preloadedUserAgent = "";
        nextSpectrumProcessor = null;
        if (nextDeckPlayer != null) {
            if (nextDeckListener != null) {
                try {
                    nextDeckPlayer.removeListener(nextDeckListener);
                } catch (Exception ignored) {
                }
                nextDeckListener = null;
            }
            try {
                nextDeckPlayer.stop();
                nextDeckPlayer.release();
            } catch (Exception ignored) {
            }
            nextDeckPlayer = null;
        }
    }

    private void startCrossfadeToPreloaded(long customFadeMs) {
        startCrossfadeToPreloaded(customFadeMs, smartTransitionSec == -1 ? "vocal_handoff" : "fixed");
    }

    private void startCrossfadeToPreloaded(long customFadeMs, String requestedStrategy) {
        startCrossfadeToPreloaded(customFadeMs, requestedStrategy, false);
    }

    private void startCrossfadeToPreloaded(long customFadeMs, String requestedStrategy, boolean dyingHandoff) {
        startCrossfadeToPreloaded(customFadeMs, requestedStrategy, dyingHandoff, 260L);
    }

    private void startCrossfadeToPreloaded(long customFadeMs, String requestedStrategy, boolean dyingHandoff, long customInRampMs) {
        if (crossfading || nextDeckPlayer == null || !preloadedReady || exoPlayer == null) return;
        crossfading = true;
        crossfadeDyingHandoff = dyingHandoff;
        crossfadeInRampMs = customInRampMs > 0L ? customInRampMs : 260L;
        crossfadeAwaitNextReady = true;
        crossfadeAwaitStartWallMs = System.currentTimeMillis();
        // AutoMix 5.2：同时结合首秒响度与 0–4.5s 响度计算柔和 PCM 托举（0..+5.5dB），兼顾渐进型与轻柔型前奏清晰度
        crossfadeMatchGain = 1f;
        final float openDbForLift = preloadedIntroOpenRmsDb > -55f ? preloadedIntroOpenRmsDb : preloadedIntroRmsDb;
        final float computedLiftDb = (smartTransitionSec == -1) ? computeIntroLiftDb(openDbForLift, preloadedIntroFirst1sDb) : 0f;
        introLiftFromDb = computedLiftDb;
        introLiftActive = false;
        lastAwaitWaitMs = 0L;
        mainHandler.removeCallbacks(introLiftDecayRunnable);
        softFadeInActive = false;
        inRecoveryActive = false;
        quietOutroSinceMs = 0L;
        silenceTailSinceMs = 0L;
        mainHandler.removeCallbacks(softFadeInRunnable);
        mainHandler.removeCallbacks(inSpeedRecoveryRunnable);
        crossfadeStartMs = System.currentTimeMillis();

        autoMixStrategy = requestedStrategy != null ? requestedStrategy : "fixed";
        outTargetSpeed = 1.0f;
        inStartSpeed = 1.0f;

        // AutoMix 2.0 双策略参数核算：
        // 1) beat_match（Apple Music 式慢慢变速对拍）：优先使用后台 MediaCodec 预扫得到的真实 inBpm + 半/倍速对齐，安全钳位 ±6% 不变调
        // 2) vocal_handoff（网易云式上一句收住再开口）：保持 1.0x 原速 + 轻 EQ 避让，保护新歌开场完整性
        final long introTrimMs = (smartTransitionSec == -1 && preloadedDurationMs > 25000L && preloadedIntroOffsetMs >= 120L && preloadedIntroOffsetMs <= 4000L)
                ? preloadedIntroOffsetMs : 0L;
        boolean tempoDivergedHard = false;
        boolean tempoDivergedMild = false;
        if ("beat_match".equals(autoMixStrategy) && mainSpectrumProcessor != null) {
            float outBpm = mainSpectrumProcessor.getEstimatedBpm();
            float outConf = mainSpectrumProcessor.getBpmConfidence();
            float procInBpm = nextSpectrumProcessor != null ? nextSpectrumProcessor.getEstimatedBpm() : 0f;
            float procInConf = nextSpectrumProcessor != null ? nextSpectrumProcessor.getBpmConfidence() : 0f;
            float inBpm = preloadedBpmConf >= procInConf ? preloadedBpm : procInBpm;
            float inConf = Math.max(preloadedBpmConf, procInConf);
            if (outConf >= 0.35f && outBpm >= 72f && inConf >= 0.30f && inBpm >= 72f) {
                // 处理倍速/半速误判（如 70 BPM vs 140 BPM），挑选最贴近 outBpm 的八度倍率
                float bestInBpm = inBpm;
                float bestDiff = Math.abs(inBpm - outBpm);
                if (inBpm * 2f <= 185f && Math.abs(inBpm * 2f - outBpm) < bestDiff) {
                    bestInBpm = inBpm * 2f;
                    bestDiff = Math.abs(bestInBpm - outBpm);
                }
                if (inBpm * 0.5f >= 68f && Math.abs(inBpm * 0.5f - outBpm) < bestDiff) {
                    bestInBpm = inBpm * 0.5f;
                    bestDiff = Math.abs(bestInBpm - outBpm);
                }
                float ratio = bestDiff / Math.max(outBpm, bestInBpm);
                if (ratio <= 0.16f) {
                    float midBpm = (outBpm + bestInBpm) * 0.5f;
                    outTargetSpeed = Math.max(0.94f, Math.min(1.06f, midBpm / outBpm));
                    inStartSpeed = Math.max(0.94f, Math.min(1.06f, midBpm / bestInBpm));
                } else {
                    // 速度差距过大时退回短促人声柔切，避免慢歌硬叠快歌发浑
                    autoMixStrategy = "vocal_handoff";
                    tempoDivergedHard = ratio > 0.24f;
                    tempoDivergedMild = !tempoDivergedHard;
                }
            } else if (outConf >= 0.38f && outBpm >= 84f && preloadedBpmConf >= 0.25f) {
                // 双方均有可靠 BPM 但置信度一般时，保留节奏感不变调
                outTargetSpeed = 1.0f;
                inStartSpeed = 1.0f;
            } else {
                // 下一首无可靠 BPM（如超时/慢歌前奏）时退回干脆轻柔交接，绝不硬套 4.8s 慢拉！
                autoMixStrategy = "vocal_handoff";
            }
        }

        long rem = Math.max(250L, getEffectiveDurationMs() - Math.max(0L, exoPlayer.getCurrentPosition()));
        // AutoMix 3.0：12 音 Chroma 调性兼容度决策（和谐允许 7.2s/4.8s 长叠；调性打架主动改为 2.4s 干脆快切）
        float chromaSim = (smartTransitionSec == -1)
                ? AutoMixPreScanner.chromaSimilarity(currentOutroChroma, preloadedIntroChroma)
                : -1f;
        long autoWanted;
        if (chromaSim >= 0f && chromaSim < 0.42f) {
            autoWanted = 2600L;
        } else if ("beat_match".equals(autoMixStrategy)) {
            autoWanted = (chromaSim >= 0.72f) ? 6200L : 5200L;
        } else if (tempoDivergedHard) {
            autoWanted = 3200L;
        } else if (tempoDivergedMild) {
            autoWanted = 3800L;
        } else {
            autoWanted = (chromaSim >= 0.72f) ? 4600L : 3800L;
        }
        long wanted = customFadeMs > 0L
                ? ((chromaSim >= 0f && chromaSim < 0.42f)
                    ? Math.min(customFadeMs, 2800L)
                    : (tempoDivergedHard ? Math.min(customFadeMs, 3400L) : customFadeMs))
                : (smartTransitionSec > 0 ? smartTransitionSec * 1000L : autoWanted);
        long fadeMinFloor = "silence_trim".equals(autoMixStrategy) ? 160L : (crossfadeDyingHandoff ? 450L : (smartTransitionSec == -1 ? 650L : 1500L));
        crossfadeDurationMs = Math.min(Math.max(120L, rem - 60L), Math.max(fadeMinFloor, wanted));
        // AutoMix 3.1：不再在淡出瞬间强制 seekTo 几秒外的新歌（会打断预缓冲造成静音断档），直接沿用预停靠位置起播
        long startSeekMs = (preloadedParkedPosMs >= 0L) ? preloadedParkedPosMs : introTrimMs;
        long phaseDelayMs = 0L; // AutoMix 4.3：零等待直进，不因踩拍延迟拖慢下一首前奏或造成冷场
        try {
            // 若副 Deck 尚未预停靠且确需跳静音头，仅此时 seek 一次（淡出会被 crossfadeAwaitNextReady 安全挂起等真出声）
            if (preloadedParkedPosMs < 0L && startSeekMs > 0L) {
                preloadedParkedPosMs = startSeekMs;
                nextDeckPlayer.seekTo(startSeekMs);
            }
            long curParkedPos = Math.max(0L, nextDeckPlayer.getCurrentPosition());
            crossfadeNextAnchorPosMs = (preloadedParkedPosMs >= 0L) ? curParkedPos : Math.max(0L, startSeekMs);
            // AutoMix 5.0：以 -54dB 极微非零音量唤醒副 Deck，防止 OEM AudioFlinger 对 vol=0.0f 音轨做零混音休眠导致首音延迟
            nextDeckPlayer.setVolume(0.002f);
            if ("beat_match".equals(autoMixStrategy) && Math.abs(inStartSpeed - 1.0f) > 0.005f) {
                nextDeckPlayer.setPlaybackParameters(new PlaybackParameters(inStartSpeed, 1.0f));
            } else {
                nextDeckPlayer.setPlaybackParameters(PlaybackParameters.DEFAULT);
            }
            if (nextSpectrumProcessor != null) {
                // AutoMix 4.4：新歌前奏全频零滤波直通，仅对偏轻前奏施加柔和 PCM 托举（+0..+4.5dB）
                nextSpectrumProcessor.setMidDuckDb(0f);
                nextSpectrumProcessor.setHpfCutoffHz(0f);
                nextSpectrumProcessor.setLpfCutoffHz(0f);
                nextSpectrumProcessor.setExtraGainDb(computedLiftDb);
            }
            float curDbNow = mainSpectrumProcessor != null ? mainSpectrumProcessor.getCurrentRmsDb() : -60f;
            recordTransitionDiag(
                    currentTitle,
                    preloadedTitle,
                    autoMixStrategy,
                    rem,
                    curDbNow,
                    currentOutroLast2sDb > -55f ? currentOutroLast2sDb : curDbNow,
                    openDbForLift,
                    preloadedIntroRmsDb,
                    computedLiftDb,
                    startSeekMs,
                    lastAwaitWaitMs
            );
            if (phaseDelayMs > 0L) {
                // AutoMix 4.1：严禁在 vol=0 下提前静音空播前奏，等到踩拍时刻再完整从头起播
                final Runnable launch = () -> {
                    pendingBeatLaunchRunnable = null;
                    if (!crossfading || nextDeckPlayer == null || exoPlayer == null) return;
                    crossfadeAwaitStartWallMs = System.currentTimeMillis();
                    crossfadeStartMs = crossfadeAwaitStartWallMs;
                    try {
                        nextDeckPlayer.setPlayWhenReady(true);
                        mainHandler.post(crossfadeStepRunnable);
                    } catch (Exception e) {
                        cancelCrossfade(true);
                    }
                };
                pendingBeatLaunchRunnable = launch;
                mainHandler.postDelayed(launch, phaseDelayMs);
            } else {
                nextDeckPlayer.setPlayWhenReady(true);
                mainHandler.post(crossfadeStepRunnable);
            }
        } catch (Exception e) {
            cancelCrossfade(true);
        }
    }

    private void completeCrossfadeSwap() {
        if (exoPlayer == null || nextDeckPlayer == null) {
            cancelCrossfade(true);
            return;
        }
        // AutoMix 4.1：晋升前核验副 Deck 健康，绝不把已报错或已播完的播放器晋升为主播放器导致静音断播！
        if (nextDeckPlayer.getPlayerError() != null || nextDeckPlayer.getPlaybackState() == Player.STATE_ENDED) {
            cancelCrossfade(true);
            if (exoPlayer != null) {
                try {
                    exoPlayer.setVolume(targetUserVolume);
                } catch (Exception ignored) {
                }
            }
            if (!nativeQueue.isEmpty()) {
                advanceNativeQueue(1, true);
            }
            return;
        }
        crossfading = false;
        crossfadeAwaitNextReady = false;
        crossfadeDyingHandoff = false;
        crossfadeNextAnchorPosMs = 0L;
        crossfadeInRampMs = 260L;
        quietOutroSinceMs = 0L;
        silenceTailSinceMs = 0L;
        clearGaplessMetadataOnly();
        mainHandler.removeCallbacks(crossfadeStepRunnable);

        ExoPlayer oldDeck = exoPlayer;
        ExoPlayer promotedDeck = nextDeckPlayer;
        Player.Listener oldNextListener = nextDeckListener;
        nextDeckListener = null;
        nextDeckPlayer = null;
        if (oldNextListener != null) {
            try {
                promotedDeck.removeListener(oldNextListener);
            } catch (Exception ignored) {
            }
        }
        cancelActivePreScan();
        cancelActiveOutroScan();
        if (mainSpectrumProcessor != null) {
            mainSpectrumProcessor.setListener(null);
        }
        mainSpectrumProcessor = nextSpectrumProcessor;
        nextSpectrumProcessor = null;
        if (mainSpectrumProcessor != null) {
            mainSpectrumProcessor.setListener((bands, rmsDb) ->
                    CodaMediaPlugin.dispatchSpectrumFrame(bands, rmsDb, estimateAudioOutputDelayMs()));
        }
        applyInitialSourceLoudness(preloadedAudioUrl, preloadedReferer);
        syncSpectrumProcessorState();

        // AutoMix 4.1 无断焦点交接顺序（修复 Android 15–17 / OriginOS 前奏响一下就没声）：
        // 1) 先将 MediaSession 切换至新播放器并恢复满音量继续播放（避免旧 Deck release 向系统广播暂停）；
        // 2) 再解除旧 Deck 的音频焦点并释放旧 Deck；
        // 3) 最后立即由新播放器接管全新的 AUDIOFOCUS_GAIN（兼容按 UID 追踪焦点的 ROM）！
        exoPlayer = promotedDeck;
        attachMainPlayerListener(exoPlayer);
        if (mainSpectrumProcessor != null) {
            mainSpectrumProcessor.setHpfCutoffHz(0f);
            mainSpectrumProcessor.setLpfCutoffHz(0f);
            mainSpectrumProcessor.setMidDuckDb(0f);
            if (introLiftFromDb > 0.08f) {
                introLiftStartMs = System.currentTimeMillis();
                introLiftActive = true;
                mainSpectrumProcessor.setExtraGainDb(introLiftFromDb);
                mainHandler.removeCallbacks(introLiftDecayRunnable);
                mainHandler.postDelayed(introLiftDecayRunnable, 80L);
            } else {
                introLiftActive = false;
                mainSpectrumProcessor.setExtraGainDb(0f);
            }
        }
        if ("beat_match".equals(autoMixStrategy) && Math.abs(inStartSpeed - 1.0f) > 0.005f) {
            inRecoveryFromSpeed = inStartSpeed;
            inRecoveryStartMs = System.currentTimeMillis();
            inRecoveryActive = true;
            mainHandler.removeCallbacks(inSpeedRecoveryRunnable);
            mainHandler.post(inSpeedRecoveryRunnable);
        } else {
            inRecoveryActive = false;
            try {
                exoPlayer.setPlaybackParameters(PlaybackParameters.DEFAULT);
            } catch (Exception ignored) {
            }
        }
        outTargetSpeed = 1.0f;
        inStartSpeed = 1.0f;
        exoPlayer.setVolume(targetUserVolume);
        exoPlayer.setPlayWhenReady(true);
        rebuildSessionForActivePlayer();

        try {
            oldDeck.setVolume(0f);
            oldDeck.setAudioAttributes(sharedAudioAttributes, false);
            oldDeck.pause();
            oldDeck.stop();
            oldDeck.release();
        } catch (Exception ignored) {
        }
        try {
            exoPlayer.setAudioAttributes(sharedAudioAttributes, true);
        } catch (Exception ignored) {
        }
        acquireWakeLockSafely();

        String swappedId = preloadedTrackId;
        currentTrackId = swappedId;
        realignNativeQueueIndexById(swappedId);
        plannedNativeNextIndex = -1;
        currentTitle = preloadedTitle;
        currentArtist = preloadedArtist;
        currentAlbum = preloadedAlbum;
        currentAudioUrl = preloadedAudioUrl;
        currentReferer = preloadedReferer;
        currentUserAgent = preloadedUserAgent;
        currentArtworkUrl = preloadedArtworkUrl;
        currentTrackLiked = (nativeQueueIndex >= 0 && nativeQueueIndex < nativeQueue.size()) && nativeQueue.get(nativeQueueIndex).liked;
        expectedDurationMs = preloadedDurationMs > 1000L ? preloadedDurationMs : 210000L;
        lastKnownPosMs = Math.max(0L, exoPlayer.getCurrentPosition());
        preloadedReady = false;
        preloadedTrackId = "";
        preloadedAudioUrl = "";
        preloadedReferer = "";
        preloadedUserAgent = "";

        loadArtworkAsync(currentArtworkUrl);
        currentUrlErrored = false;
        currentUrlRetriedOnce = false;
        playbackStalled = false;
        stallRehydrateSent = false;
        lastAdvancingPosMs = lastKnownPosMs;
        lastAdvanceWallMs = System.currentTimeMillis();
        nativeSeq++;
        if (originOsNativeIsland != null) originOsNativeIsland.cancelLegacyNotification();
        promoteToForegroundSafely();
        updateSnapshotState();
        CodaMediaPlugin.dispatchPlaybackTick(
                currentTrackId,
                true,
                false,
                lastKnownPosMs,
                getEffectiveDurationMs(),
                false,
                "",
                0,
                0,
                "",
                swappedId,
                ackClientSeq,
                nativeSeq,
                false,
                false
        );
        syncOriginOsNativeIsland();
        ensureTickRunning();
        // 关键无限后台连播闭环：即便 WebView JS 在息屏/后台被彻底冻结，Java 立即自主预加载再下一曲！
        scheduleNativePreloadNext(1600L);
    }

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!tickRunning || exoPlayer == null) return;
            long curPosCheck = Math.max(0L, exoPlayer.getCurrentPosition());
            long nowWallCheck = System.currentTimeMillis();
            if (curPosCheck > lastAdvancingPosMs + 150L || lastAdvancingPosMs < 0L) {
                lastAdvancingPosMs = curPosCheck;
                lastAdvanceWallMs = nowWallCheck;
                playbackStalled = false;
                stallRehydrateSent = false;
                // 超长连播超过 90 分钟时主动续期 WakeLock，防止 120 分钟超时掉锁停播
                if (isPlayerEffectivelyPlaying(exoPlayer) && (nowWallCheck - lastWakeLockAcquireWallMs) > 90 * 60 * 1000L) {
                    acquireWakeLockSafely();
                }
            } else if (exoPlayer.getPlayWhenReady()
                    && exoPlayer.getPlaybackState() == Player.STATE_BUFFERING
                    && (nowWallCheck - lastAdvanceWallMs) >= 6500L) {
                playbackStalled = true;
                if (!stallRehydrateSent) {
                    stallRehydrateSent = true;
                    long stallPos = Math.max(lastKnownPosMs, curPosCheck);
                    CodaMediaPlugin.dispatchMediaAction("rehydrate", stallPos);
                    if (appInForeground) {
                        pushTickToFrontend(false, "Stream buffering stall", true, true);
                    } else {
                        updateSnapshotState();
                        // 锁屏/后台 WebView 已被冻结时，直接走纯 Java 线程重新解析或顺延下一首，绝不永久卡在缓冲态！
                        if (wantResumeOnNetwork) {
                            triggerNativeBackgroundRecovery(stallPos, true);
                        }
                    }
                    mainHandler.postDelayed(this, appInForeground ? 450L : 1000L);
                    return;
                }
            }
            if (appInForeground) {
                pushTickToFrontend(false, "", false, playbackStalled);
            } else {
                updateSnapshotState();
            }
            if (isPlayerEffectivelyPlaying(exoPlayer)) {
                updateAdaptiveSourceLoudness();
            }

            long remForInterval = 999999L;
            // 智能过渡触发检测（AutoMix 4.0）：
            // 1) AutoMix 模式 (smartTransitionSec == -1)：
            //    - 分流 A（母带级连续尾奏 / Gapless）：无静音、无衰落、末尾持续满能量 -> 绝不提前强切，走单 ExoPlayer 0ms 采样级无隙直连
            //    - 分流 B（渐弱尾奏临界点）：仅在不可逆持续衰减跌破临界点（criticalFadeMs）后，按真实剩余衰减长度轻柔淡入
            //    - 分流 C（真空白尾）：仅在真正死寂（tailSilenceStartMs）开始后柔接，不再提前 -200ms 截尾
            //    - 彻底删除无条件死秒数强切（旧版 finalTrigger 5.6s/4.8s 与忽视 outroFading 的 vocalFinished 9s）
            // 2) 固定秒数模式 (4/6/8s)：临近曲尾按用户手动秒数等功率交叉淡化
            if (smartTransitionSec != 0 && !crossfading && gaplessEnqueuedTrackId.isEmpty() && exoPlayer.isPlaying()) {
                long dur = getEffectiveDurationMs();
                long pos = Math.max(0L, exoPlayer.getCurrentPosition());
                long rem = dur - pos;
                remForInterval = rem;
                if (dur > 18000L && rem > 120L) {
                    if (smartTransitionSec == -1) {
                        // AutoMix 4.2：临近曲尾 42s 预扫当前歌尾奏能量包络（仅当有下一首目标时运行，每首歌仅一次）
                        if (rem <= 42000L && !currentTrackId.equals(outroScanTrackId) && (preloadedReady || nextDeckPlayer != null)) {
                            scheduleCurrentOutroScan(currentTrackId, currentAudioUrl, currentReferer, currentUserAgent, dur);
                        }
                        if (tryEnqueueGaplessIfReady()) {
                            // 已切换为单 ExoPlayer 原生 0ms 无隙直连，后续不再介入淡化
                        } else if (preloadedReady && nextDeckPlayer != null) {
                            boolean rmsValid = mainSpectrumProcessor != null && mainSpectrumProcessor.isActiveStreaming();
                            float rmsDb = rmsValid ? mainSpectrumProcessor.getCurrentRmsDb() : -12f;
                            float refDb = mainSpectrumProcessor != null ? mainSpectrumProcessor.getIntegratedRmsDb() : -20f;
                            float bpmConf = mainSpectrumProcessor != null ? mainSpectrumProcessor.getBpmConfidence() : 0f;
                            float estBpm = mainSpectrumProcessor != null ? mainSpectrumProcessor.getEstimatedBpm() : 0f;
                            boolean isBeatTrack = bpmConf >= 0.38f && estBpm >= 84f;

                            if (outroScanCompleted && currentTrackId.equals(outroScanTrackId)) {
                                boolean outroTimingTrusted = currentOutroActualEndMs <= 0L
                                        || Math.abs(dur - currentOutroActualEndMs) <= 1500L;
                                if (currentOutroContinuous) {
                                    // 分流 A：母带级连续尾奏仍在稳态演奏 -> 100% 保留尾奏直到最后一毫秒，绝不提前叠音！
                                    quietOutroSinceMs = 0L;
                                    silenceTailSinceMs = 0L;
                                } else if (outroTimingTrusted && rem <= 24000L && (currentOutroCriticalFadeMs > 0L || currentOutroTailSilenceMs > 0L)) {
                                    // 分流 B/C（AutoMix 5.2 · 尾奏 × 前奏联合精准时机引擎）：
                                    // 同时读取当前歌的真实尾音余韵（outroFadeSpanMs）与下一首前奏第 1 秒响度/爬升速度（bFirst1s / bRiseMs），
                                    // 自动算出“尾奏刚落尽、前奏 0 空档满度接住”的毫秒级触发点，并提前 200ms 唤醒硬件 AudioTrack 抵消冷启动延迟！
                                    long tailEndMs = (currentOutroTailSilenceMs > 0L)
                                            ? currentOutroTailSilenceMs
                                            : Math.max(pos + 400L, dur - 80L);
                                    long outroFadeSpanMs = (currentOutroCriticalFadeMs > 0L && tailEndMs > currentOutroCriticalFadeMs)
                                            ? (tailEndMs - currentOutroCriticalFadeMs)
                                            : 0L;
                                    float bFirst1s = preloadedIntroFirst1sDb > -55f
                                            ? preloadedIntroFirst1sDb
                                            : (preloadedIntroOpenRmsDb > -55f ? preloadedIntroOpenRmsDb : preloadedIntroRmsDb);
                                    long bRiseMs = Math.max(0L, preloadedIntroRiseMs);

                                    if (currentOutroCriticalFadeMs > 0L && outroFadeSpanMs >= 300L) {
                                        long desiredOverlapMs;
                                        long inRampMs;
                                        if (bFirst1s <= -22f || bRiseMs >= 650L) {
                                            // 下一首前奏轻柔/渐进：提前在尾音余韵里自然织入，150ms 极速满度（绝不二次压轻前奏）
                                            desiredOverlapMs = Math.min(outroFadeSpanMs, Math.max(1000L, Math.min(1800L, bRiseMs + 600L)));
                                            inRampMs = 150L;
                                        } else if (bFirst1s <= -16f || bRiseMs >= 350L) {
                                            // 下一首前奏中等力度：1.05s 柔和交接，240ms 满度
                                            desiredOverlapMs = Math.min(outroFadeSpanMs, 1050L);
                                            inRampMs = 240L;
                                        } else {
                                            // 下一首前奏瞬间爆发/强节奏：等旧歌尾音落到最后 ~0.62s 余韵再精准接管，320ms 顺滑满度不抢尾奏
                                            desiredOverlapMs = Math.min(outroFadeSpanMs, 620L);
                                            inRampMs = 320L;
                                        }
                                        long idealEntryMs = Math.max(currentOutroCriticalFadeMs, tailEndMs - desiredOverlapMs);
                                        long launchPosMs = Math.max(currentOutroCriticalFadeMs - 180L, idealEntryMs - 200L);
                                        if (pos >= launchPosMs) {
                                            quietOutroSinceMs = 0L;
                                            silenceTailSinceMs = 0L;
                                            boolean speakerAlreadySilent = currentOutroTailSilenceMs > 0L && pos >= currentOutroTailSilenceMs - 120L;
                                            if (speakerAlreadySilent) {
                                                long fastDur = Math.max(160L, Math.min(220L, rem - 80L));
                                                startCrossfadeToPreloaded(fastDur, "silence_trim", false, 140L);
                                            } else {
                                                long audibleTailMs = Math.max(380L, tailEndMs - pos);
                                                long overlapDur = Math.max(460L, Math.min(rem - 80L, Math.min(audibleTailMs + 140L, 2100L)));
                                                String strat = (isBeatTrack && preloadedBpmConf >= 0.30f && overlapDur >= 1800L) ? "beat_match" : "vocal_handoff";
                                                startCrossfadeToPreloaded(overlapDur, strat, true, inRampMs);
                                            }
                                        } else {
                                            quietOutroSinceMs = 0L;
                                            silenceTailSinceMs = 0L;
                                        }
                                    } else if (currentOutroTailSilenceMs > 0L && pos >= currentOutroTailSilenceMs - 220L) {
                                        // 骤停曲目：提前 220ms 唤醒副 Deck AudioTrack，旧歌尾音落完的同一毫秒新歌前奏 100% 满度直出
                                        quietOutroSinceMs = 0L;
                                        silenceTailSinceMs = 0L;
                                        long inRampMs = (bFirst1s <= -22f) ? 120L : 180L;
                                        long overlapDur = Math.max(160L, Math.min(240L, rem - 60L));
                                        startCrossfadeToPreloaded(overlapDur, "silence_trim", false, inRampMs);
                                    } else {
                                        quietOutroSinceMs = 0L;
                                        silenceTailSinceMs = 0L;
                                    }
                                } else if (outroTimingTrusted && rem <= 360L && preloadedIntroOffsetMs >= 200L) {
                                    // AutoMix 5.2：当前歌无尾静音/无衰落、但下一首因开头有 >=200ms 空白无法走单播放器直连时，
                                    // 在曲尾最后 360ms 提前唤醒副 Deck 硬件 AudioTrack，实现 0 空档满度无缝接续且 100% 保持歌词同步！
                                    quietOutroSinceMs = 0L;
                                    silenceTailSinceMs = 0L;
                                    long fastDur = Math.max(160L, Math.min(220L, rem - 40L));
                                    startCrossfadeToPreloaded(fastDur, "silence_trim", false, 140L);
                                } else if (!outroTimingTrusted && rmsValid && rem <= 14000L && rmsDb <= -46f) {
                                    // 仅当容器时长与实测尾帧偏差 >1.5s 且处于最后 14s 时启用解码端实时死寂兜底
                                    quietOutroSinceMs = 0L;
                                    if (silenceTailSinceMs == 0L) silenceTailSinceMs = System.currentTimeMillis();
                                    if ((System.currentTimeMillis() - silenceTailSinceMs) >= 450L) {
                                        long fastDur = Math.max(160L, Math.min(260L, rem - 80L));
                                        startCrossfadeToPreloaded(fastDur, "silence_trim", false);
                                    }
                                } else {
                                    quietOutroSinceMs = 0L;
                                    silenceTailSinceMs = 0L;
                                }
                            } else if (rmsValid && rem <= 14000L) {
                                // 致命修复（AutoMix 5.1）：旧版此分支漏加 rem 窗口限制，导致歌曲前中段（间奏/轻唱/停顿/24-bit 无 RMS 流）
                                // 一旦低于 -33dB 0.95s 或 -46dB 0.25s 就被误判曲尾直接抢切！现在硬锁仅最后 14s 且须真实解码 PCM16 才允许兜底。
                                boolean deadSilence = rmsDb < -46f;
                                boolean sustainedDecay = rem <= 12000L && rmsDb < -33f;
                                if (deadSilence) {
                                    quietOutroSinceMs = 0L;
                                    if (silenceTailSinceMs == 0L) silenceTailSinceMs = System.currentTimeMillis();
                                    if ((System.currentTimeMillis() - silenceTailSinceMs) >= 450L) {
                                        startCrossfadeToPreloaded(Math.max(160L, Math.min(220L, rem - 60L)), "silence_trim");
                                    }
                                } else if (sustainedDecay) {
                                    silenceTailSinceMs = 0L;
                                    if (quietOutroSinceMs == 0L) quietOutroSinceMs = System.currentTimeMillis();
                                    if ((System.currentTimeMillis() - quietOutroSinceMs) >= 1200L) {
                                        long overlapDur = Math.max(400L, Math.min(rem - 80L, (isBeatTrack && rem >= 3400L) ? 4200L : 3200L));
                                        String strat = (isBeatTrack && overlapDur >= 3200L) ? "beat_match" : "vocal_handoff";
                                        startCrossfadeToPreloaded(overlapDur, strat);
                                    }
                                } else {
                                    quietOutroSinceMs = 0L;
                                    silenceTailSinceMs = 0L;
                                }
                            } else {
                                quietOutroSinceMs = 0L;
                                silenceTailSinceMs = 0L;
                            }
                        }
                    } else if (preloadedReady && nextDeckPlayer != null && rem > 1200L && rem <= (smartTransitionSec * 1000L)) {
                        startCrossfadeToPreloaded(smartTransitionSec * 1000L, "fixed");
                    }
                }
            }

            long now = System.currentTimeMillis();
            if ((shouldUseCenteredCustomNotification() || OriginOsNativeIsland.isEnabled(CodaPlaybackService.this))
                    && mediaSession != null && (now - lastNotifProgressMs >= 1000L)) {
                lastNotifProgressMs = now;
                pushNotifUpdateDeduped(false);
            }
            if (isPlayerEffectivelyPlaying(exoPlayer)) {
                boolean needs1sNotif = shouldUseCenteredCustomNotification()
                        || OriginOsNativeIsland.isEnabled(CodaPlaybackService.this);
                long bgDelay = (crossfading || remForInterval <= 6000L)
                        ? 50L
                        : (remForInterval <= 10000L ? 120L : (remForInterval <= 15000L ? 250L : (needs1sNotif ? 1000L : 2000L)));
                long nextDelay = appInForeground ? (remForInterval <= 6000L ? 50L : (remForInterval <= 10000L ? 120L : 250L)) : bgDelay;
                mainHandler.postDelayed(this, nextDelay);
            } else {
                tickRunning = false;
            }
        }
    };

    private void ensureTickRunning() {
        if (!tickRunning) {
            tickRunning = true;
            mainHandler.removeCallbacks(tickRunnable);
            mainHandler.post(tickRunnable);
        }
    }

    private long getEffectiveDurationMs() {
        if (exoPlayer != null) {
            long rawDur = exoPlayer.getDuration();
            if (rawDur != C.TIME_UNSET && rawDur > 1000L) {
                expectedDurationMs = rawDur;
                return rawDur;
            }
        }
        return Math.max(1000L, expectedDurationMs);
    }

    private void pushTickToFrontend(boolean ended, String errorMsg) {
        pushTickToFrontend(ended, errorMsg, false, playbackStalled);
    }

    private void pushTickToFrontend(boolean ended, String errorMsg, boolean needsRehydrate, boolean stalled) {
        if (exoPlayer == null) return;
        long pos = Math.max(0L, exoPlayer.getCurrentPosition());
        if (pos > 0L) lastKnownPosMs = pos;
        long rawDur = exoPlayer.getDuration();
        long dur = (rawDur != C.TIME_UNSET && rawDur > 0L) ? rawDur : expectedDurationMs;
        boolean buffering = exoPlayer.getPlaybackState() == Player.STATE_BUFFERING;
        boolean playing = !ended && !stalled && isPlayerEffectivelyPlaying(exoPlayer);
        updateSnapshotState();

        int audioBitrate = 0;
        int sampleRate = 0;
        String audioMime = "";
        try {
            Format fmt = exoPlayer.getAudioFormat();
            if (fmt != null) {
                if (fmt.bitrate > 0) audioBitrate = fmt.bitrate;
                else if (fmt.averageBitrate > 0) audioBitrate = fmt.averageBitrate;
                if (fmt.sampleRate > 0) sampleRate = fmt.sampleRate;
                if (fmt.sampleMimeType != null) audioMime = fmt.sampleMimeType;
            }
        } catch (Exception ignored) {
        }

        CodaMediaPlugin.dispatchPlaybackTick(
                currentTrackId,
                playing,
                buffering,
                pos,
                dur,
                ended,
                errorMsg,
                audioBitrate,
                sampleRate,
                audioMime,
                "",
                ackClientSeq,
                nativeSeq,
                needsRehydrate,
                stalled
        );
    }

    private void pushNotifUpdateDeduped(boolean force) {
        if (mediaSession == null || exoPlayer == null) return;
        boolean playingNow = isPlayerEffectivelyPlaying(exoPlayer);
        long posSec = Math.max(0L, exoPlayer.getCurrentPosition() / 1000L);
        boolean needsTickProgress = shouldUseCenteredCustomNotification() || OriginOsNativeIsland.isEnabled(this);
        String sig = (currentTrackId != null ? currentTrackId : "")
                + "|" + (playingNow ? "1" : "0")
                + "|" + (currentTrackLiked ? "1" : "0")
                + "|" + (currentLiveLyric != null ? currentLiveLyric : "")
                + "|" + (cachedArtUrl != null ? cachedArtUrl : "")
                + (needsTickProgress ? ("|" + posSec) : "");
        if (!force && sig.equals(lastPushedNotifSig)) {
            return;
        }
        lastPushedNotifSig = sig;
        try {
            onUpdateNotification(mediaSession, playingNow);
        } catch (Exception ignored) {
        }
    }

    private void syncOriginOsNativeIsland() {
        // 统一去重原地刷新 NOTIF_ID=1001，消灭单次点击触发 3-4 次重绘导致的图标闪烁！
        pushNotifUpdateDeduped(false);
    }

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel ch = new NotificationChannel(
                        CHANNEL_ID,
                        "JoeFree 音乐播放",
                        NotificationManager.IMPORTANCE_LOW
                );
                ch.setDescription("正在播放的音乐控制与进度条");
                ch.setShowBadge(false);
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }
        }
    }

    private void loadArtworkAsync(@Nullable final String url) {
        if (url == null || !url.startsWith("http")) {
            cachedArtUrl = "";
            cachedRoundedArt = null;
            return;
        }
        if (url.equals(cachedArtUrl) && cachedRoundedArt != null) return;
        cachedArtUrl = url;
        ART_EXECUTOR.execute(() -> {
            HttpURLConnection conn = null;
            try {
                URL u = new URL(url);
                conn = (HttpURLConnection) u.openConnection();
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(8000);
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("User-Agent", "Mozilla/5.0");
                if (conn.getResponseCode() >= 200 && conn.getResponseCode() < 300) {
                    try (InputStream is = conn.getInputStream()) {
                        Bitmap raw = BitmapFactory.decodeStream(is);
                        if (raw != null) {
                            Bitmap rounded = makeRoundedSquareBitmap(raw, 160, 24f);
                            if (raw != rounded) raw.recycle();
                            if (url.equals(cachedArtUrl)) {
                                cachedRoundedArt = rounded;
                                mainHandler.post(() -> {
                                    syncOriginOsNativeIsland();
                                });
                            }
                        }
                    }
                }
            } catch (Exception ignored) {
            } finally {
                if (conn != null) {
                    try { conn.disconnect(); } catch (Exception ignored) {}
                }
            }
        });
    }

    private static Bitmap makeRoundedSquareBitmap(Bitmap src, int sizePx, float radiusPx) {
        int w = src.getWidth();
        int h = src.getHeight();
        int min = Math.min(w, h);
        Bitmap cropped = Bitmap.createBitmap(src, Math.max(0, (w - min) / 2), Math.max(0, (h - min) / 2), min, min);
        Bitmap scaled = Bitmap.createScaledBitmap(cropped, sizePx, sizePx, true);
        if (cropped != src && cropped != scaled) cropped.recycle();

        Bitmap out = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setShader(new BitmapShader(scaled, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        canvas.drawRoundRect(new RectF(0, 0, sizePx, sizePx), radiusPx, radiusPx, paint);
        if (scaled != src) scaled.recycle();
        return out;
    }

    private PendingIntent buildServiceActionIntent(String action, int reqCode) {
        Intent i = new Intent(this, CodaPlaybackService.class);
        i.setAction(action);
        return PendingIntent.getService(
                this,
                reqCode,
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static String formatMs(long ms) {
        long sec = Math.max(0L, ms / 1000L);
        long m = sec / 60L;
        long s = sec % 60L;
        return String.format(Locale.US, "%02d:%02d", m, s);
    }

    private boolean isSystemNightMode() {
        try {
            int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
            return mode == Configuration.UI_MODE_NIGHT_YES;
        } catch (Throwable ignored) {
            return false;
        }
    }

    @Nullable
    private Bitmap renderTintedBitmap(@DrawableRes int resId, int color) {
        try {
            Drawable d = ContextCompat.getDrawable(this, resId);
            if (d == null) return null;
            Drawable mut = DrawableCompat.wrap(d).mutate();
            DrawableCompat.setTint(mut, color);
            int px = 64;
            Bitmap bmp = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(bmp);
            mut.setBounds(0, 0, px, px);
            mut.draw(c);
            return bmp;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private Notification buildCenteredCustomNotification(MediaSession session) {
        ensureNotificationChannel();
        boolean isPlaying = isPlayerEffectivelyPlaying(exoPlayer);
        long posMs = exoPlayer != null ? Math.max(0L, exoPlayer.getCurrentPosition()) : 0L;
        long durMs = getEffectiveDurationMs();

        // 优先构造 vivo OriginOS 6 SuperX extras（独立深/浅两套干净卡片 + 原生 App 图标，零 setColorFilter）
        Bundle superX = null;
        if (originOsNativeIsland != null) {
            superX = originOsNativeIsland.buildSuperXExtras(
                    currentTrackId,
                    currentTitle,
                    currentArtist,
                    currentLiveLyric,
                    isPlaying,
                    posMs,
                    durMs,
                    currentTrackLiked,
                    cachedRoundedArt,
                    session.getSessionActivity()
            );
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_joefree)
                .setContentTitle(currentTitle)
                .setContentText(currentArtist.isEmpty() ? "JoeFree 无损音乐" : currentArtist)
                .setContentIntent(session.getSessionActivity())
                .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setOngoing(isPlaying)
                .setPriority(NotificationCompat.PRIORITY_LOW);
        if (cachedRoundedArt != null && !cachedRoundedArt.isRecycled()) {
            builder.setLargeIcon(cachedRoundedArt);
        }

        if (superX != null) {
            // 必须同时绑定 MediaStyle(session) + SuperX extras 到唯一 NOTIF_ID=1001，
            // 让 Android / vivo OriginOS 识别为同一个 MediaSession 媒体通知，彻底杜绝锁屏双卡片与旧歌残留！
            builder.setStyle(new MediaStyleNotificationHelper.MediaStyle(session))
                    .addExtras(superX);
        } else {
            int progress = (int) Math.max(0L, Math.min(1000L, (posMs * 1000L) / Math.max(1000L, durMs)));
            String timeLabel = formatMs(posMs) + " / " + formatMs(durMs);

            PendingIntent prevPi = buildServiceActionIntent(ACTION_NOTIF_PREV, 201);
            PendingIntent togglePi = buildServiceActionIntent(ACTION_NOTIF_TOGGLE, 202);
            PendingIntent nextPi = buildServiceActionIntent(ACTION_NOTIF_NEXT, 203);
            PendingIntent likePi = buildServiceActionIntent(ACTION_NOTIF_LIKE, 204);
            int playIcon = isPlaying ? R.drawable.ic_media_pause : R.drawable.ic_media_play;
            int heartIcon = currentTrackLiked ? R.drawable.ic_media_heart_filled : R.drawable.ic_media_heart;
            int heartColor = currentTrackLiked ? 0xFFFA233B : (isSystemNightMode() ? 0xFFE6EAF2 : 0xFF5B6170);

            RemoteViews compactRv = new RemoteViews(getPackageName(), R.layout.notification_player_compact);
            compactRv.setTextViewText(R.id.notif_title, currentTitle);
            compactRv.setTextViewText(R.id.notif_artist, currentArtist.isEmpty() ? "JoeFree 无损音乐" : currentArtist);
            compactRv.setImageViewResource(R.id.notif_btn_play, playIcon);
            compactRv.setOnClickPendingIntent(R.id.notif_btn_prev, prevPi);
            compactRv.setOnClickPendingIntent(R.id.notif_btn_play, togglePi);
            compactRv.setOnClickPendingIntent(R.id.notif_btn_next, nextPi);
            if (cachedRoundedArt != null) {
                compactRv.setImageViewBitmap(R.id.notif_cover, cachedRoundedArt);
            }

            RemoteViews expandedRv = new RemoteViews(getPackageName(), R.layout.notification_player_expanded);
            expandedRv.setTextViewText(R.id.notif_big_title, currentTitle);
            expandedRv.setTextViewText(R.id.notif_big_artist, currentArtist.isEmpty() ? "JoeFree 无损音乐" : currentArtist);
            expandedRv.setTextViewText(R.id.notif_big_time, timeLabel);
            expandedRv.setProgressBar(R.id.notif_progress, 1000, progress, false);
            expandedRv.setImageViewResource(R.id.notif_big_play, playIcon);
            Bitmap heartBmp = renderTintedBitmap(heartIcon, heartColor);
            if (heartBmp != null) {
                expandedRv.setImageViewBitmap(R.id.notif_big_like, heartBmp);
            } else {
                expandedRv.setImageViewResource(R.id.notif_big_like, heartIcon);
            }
            expandedRv.setOnClickPendingIntent(R.id.notif_big_like, likePi);
            expandedRv.setOnClickPendingIntent(R.id.notif_big_prev, prevPi);
            expandedRv.setOnClickPendingIntent(R.id.notif_big_play, togglePi);
            expandedRv.setOnClickPendingIntent(R.id.notif_big_next, nextPi);
            if (cachedRoundedArt != null) {
                expandedRv.setImageViewBitmap(R.id.notif_big_cover, cachedRoundedArt);
            }

            builder.setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                    .setCustomContentView(compactRv)
                    .setCustomBigContentView(expandedRv);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);
        }
        return builder.build();
    }

    /**
     * 每首歌独立的 HTTP 请求头（Referer / User-Agent）。旧版把 Referer 写在全局共享工厂上，
     * 预加载下一首时既不带 Referer（B 站音频 403），又会串改正在播放那首的请求头。
     */
    private MediaSource buildHeaderedMediaSource(MediaItem item, @Nullable String referer, @Nullable String userAgent) {
        String targetUrl = (item != null && item.localConfiguration != null && item.localConfiguration.uri != null)
                ? item.localConfiguration.uri.toString().toLowerCase()
                : "";
        boolean isBiliCdn = targetUrl.contains("bilivideo.") || targetUrl.contains("hdslb.com") || targetUrl.contains("biliapi.") || targetUrl.contains("akamaized.net");
        DefaultHttpDataSource.Factory f = new DefaultHttpDataSource.Factory()
                .setUserAgent(userAgent != null && !userAgent.isEmpty()
                        ? userAgent
                        : (isBiliCdn
                                ? "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
                                : "Mozilla/5.0 (Linux; Android 15; Mobile) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36"))
                .setConnectTimeoutMs(10000)
                .setReadTimeoutMs(12000)
                .setAllowCrossProtocolRedirects(true);
        Map<String, String> props = new HashMap<>();
        String effReferer = (referer != null && !referer.isEmpty())
                ? referer
                : (isBiliCdn ? "https://www.bilibili.com/" : "");
        if (!effReferer.isEmpty()) {
            props.put("Referer", effReferer);
            // B 站 CDN 节点携带 Origin 偶发触发防盗链 403，仅对非 B 站源附加 Origin
            if (!isBiliCdn) {
                try {
                    Uri r = Uri.parse(effReferer);
                    if (r.getScheme() != null && r.getHost() != null) {
                        props.put("Origin", r.getScheme() + "://" + r.getHost());
                    }
                } catch (Exception ignored) {
                }
            }
        }
        f.setDefaultRequestProperties(props);
        DataSource.Factory effectiveFactory = wrapWithAudioCacheFactory(f);
        return new DefaultMediaSourceFactory(effectiveFactory).createMediaSource(item);
    }

    private DataSource.Factory wrapWithAudioCacheFactory(DataSource.Factory upstreamFactory) {
        try {
            SimpleCache cache = getOrCreateAudioCache(this);
            if (cache != null) {
                return new CacheDataSource.Factory()
                        .setCache(cache)
                        .setUpstreamDataSourceFactory(upstreamFactory)
                        .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR);
            }
        } catch (Throwable ignored) {
        }
        return upstreamFactory;
    }

    private void releaseLoudnessEnhancer() {
        if (loudnessEnhancer != null) {
            try {
                loudnessEnhancer.setEnabled(false);
                loudnessEnhancer.release();
            } catch (Throwable ignored) {
            }
            loudnessEnhancer = null;
        }
        loudnessSessionId = C.AUDIO_SESSION_ID_UNSET;
    }

    private void applyLoudnessNormalizationState() {
        if (!loudnessNormEnabled) {
            releaseLoudnessEnhancer();
            return;
        }
        // PCM16 流优先交由 SpectrumAudioProcessor 基于真实长期响度动态均衡，避免固定 +2.2dB 系统增益叠加爆音；
        // 仅在 24-bit/float 等未经过 PCM16 分析器的流上回退使用系统 LoudnessEnhancer。
        if (mainSpectrumProcessor != null && mainSpectrumProcessor.isActiveStreaming()) {
            releaseLoudnessEnhancer();
            return;
        }
        if (exoPlayer == null) return;
        try {
            int sid = exoPlayer.getAudioSessionId();
            if (sid == C.AUDIO_SESSION_ID_UNSET || sid == 0) return;
            if (loudnessEnhancer == null || loudnessSessionId != sid) {
                releaseLoudnessEnhancer();
                loudnessEnhancer = new LoudnessEnhancer(sid);
                loudnessSessionId = sid;
            }
            loudnessEnhancer.setTargetGain(220);
            loudnessEnhancer.setEnabled(true);
        } catch (Throwable ignored) {
            releaseLoudnessEnhancer();
        }
    }

    private ExoPlayer createExoDeck(boolean handleAudioFocus, final SpectrumAudioProcessor proc) {
        DefaultRenderersFactory renderersFactory = new DefaultRenderersFactory(this) {
            @Nullable
            @Override
            protected AudioSink buildAudioSink(
                    @NonNull Context context,
                    boolean enableFloatOutput,
                    boolean enableAudioTrackPlaybackParams
            ) {
                return new DefaultAudioSink.Builder(context)
                        .setEnableFloatOutput(enableFloatOutput)
                        .setAudioProcessors(new AudioProcessor[]{ proc })
                        .build();
            }
        };
        DefaultLoadControl loadControl = new DefaultLoadControl.Builder()
                .setBufferDurationsMs(20000, 60000, 1000, 2000)
                .setPrioritizeTimeOverSizeThresholds(true)
                .build();
        return new ExoPlayer.Builder(this, renderersFactory)
                .setLoadControl(loadControl)
                .setMediaSourceFactory(new DefaultMediaSourceFactory(wrapWithAudioCacheFactory(sharedHttpFactory)))
                .setAudioAttributes(sharedAudioAttributes, handleAudioFocus)
                .setHandleAudioBecomingNoisy(handleAudioFocus)
                .setWakeMode(C.WAKE_MODE_NETWORK)
                .build();
    }

    private void attachMainPlayerListener(final ExoPlayer targetPlayer) {
        targetPlayer.addListener(new Player.Listener() {
            @Override
            public void onMediaItemTransition(@Nullable MediaItem mediaItem, int reason) {
                if (targetPlayer != exoPlayer || mediaItem == null) return;
                String newId = mediaItem.mediaId;
                if (reason == Player.MEDIA_ITEM_TRANSITION_REASON_AUTO
                        && newId != null && !newId.isEmpty()
                        && newId.equals(gaplessEnqueuedTrackId)) {
                    promoteGaplessTransition(newId);
                }
            }

            @Override
            public void onAudioSessionIdChanged(int audioSessionId) {
                if (targetPlayer != exoPlayer) return;
                applyLoudnessNormalizationState();
            }

            @Override
            public void onIsPlayingChanged(boolean isPlaying) {
                if (targetPlayer != exoPlayer) return;
                nativeSeq++;
                if (isPlaying) {
                    currentUrlErrored = false;
                    playbackStalled = false;
                    playbackErrorRetryCount = 0;
                    consecutiveBackgroundSkipCount = 0;
                    stoppedByNetworkError = false;
                    wantResumeOnNetwork = true;
                    cancelPendingErrorRetry();
                    lastAdvanceWallMs = System.currentTimeMillis();
                    acquireWakeLockSafely();
                    syncSpectrumProcessorState();
                    ensureTickRunning();
                    applyLoudnessNormalizationState();
                    if (!repeatOneMode && nativeQueue.size() > 1 && nextDeckPlayer == null && gaplessEnqueuedTrackId.isEmpty()) {
                        scheduleNativePreloadNext(1400L);
                    } else if (smartTransitionSec == -1 && gaplessEnqueuedTrackId.isEmpty() && nextDeckPlayer != null && !preloadedAudioUrl.isEmpty() && !preloadedScanCompleted) {
                        scheduleNextDeckBeatScan(preloadedTrackId, preloadedAudioUrl, preloadedReferer, preloadedUserAgent, preloadedDurationMs);
                    }
                } else {
                    long p = Math.max(0L, exoPlayer.getCurrentPosition());
                    if (p > 0L) lastKnownPosMs = p;
                    syncSpectrumProcessorState();
                    // 仅非缓冲态（真正暂停/停止/失焦）立即停掉定时器与后台预扫描，杜绝无音乐后台耗电
                    if (exoPlayer.getPlaybackState() != Player.STATE_BUFFERING) {
                        mainHandler.removeCallbacks(tickRunnable);
                        tickRunning = false;
                        mainHandler.removeCallbacks(nativePreloadTriggerRunnable);
                        abortInFlightScansOnly();
                    }
                }
                updateSnapshotState();
                pushNotifUpdateDeduped(false);
                pushTickToFrontend(false, "");
            }

            @Override
            public void onPlayWhenReadyChanged(boolean playWhenReady, int reason) {
                if (targetPlayer != exoPlayer) return;
                nativeSeq++;
                if (!playWhenReady) {
                    long p = Math.max(0L, exoPlayer.getCurrentPosition());
                    if (p > 0L) lastKnownPosMs = p;
                    syncSpectrumProcessorState();
                    mainHandler.removeCallbacks(tickRunnable);
                    tickRunning = false;
                    mainHandler.removeCallbacks(nativePreloadTriggerRunnable);
                    abortInFlightScansOnly();
                    // 瞬断重试中保留唤醒锁，避免重连窗口期被系统休眠打断
                    if (pendingErrorRetryRunnable == null) {
                        releaseWakeLockSafely();
                    }
                }
                updateSnapshotState();
                pushNotifUpdateDeduped(false);
                pushTickToFrontend(false, "");
            }

            @Override
            public void onPlaybackSuppressionReasonChanged(int playbackSuppressionReason) {
                if (targetPlayer != exoPlayer) return;
                nativeSeq++;
                updateSnapshotState();
                pushNotifUpdateDeduped(false);
                pushTickToFrontend(false, "");
            }

            @Override
            public void onPlaybackStateChanged(int playbackState) {
                if (targetPlayer != exoPlayer) return;
                if (playbackState == Player.STATE_READY) {
                    playbackErrorRetryCount = 0;
                    cancelPendingErrorRetry();
                    long realDur = exoPlayer.getDuration();
                    if (realDur != C.TIME_UNSET && realDur > 1000L) {
                        expectedDurationMs = realDur;
                    }
                    pushTickToFrontend(false, "");
                    if (isPlayerEffectivelyPlaying(exoPlayer)) {
                        acquireWakeLockSafely();
                        ensureTickRunning();
                    }
                    pushNotifUpdateDeduped(false);
                } else if (playbackState == Player.STATE_ENDED) {
                    if (repeatOneMode) {
                        try {
                            exoPlayer.seekTo(0L);
                            exoPlayer.setPlayWhenReady(true);
                            acquireWakeLockSafely();
                            ensureTickRunning();
                        } catch (Exception ignored) {
                        }
                        return;
                    }
                    // 关键后台续播修复：
                    // 1) 若副 Deck 已预缓冲就绪（或已完成预加载且仅因刚做 seek 预停靠处于缓冲瞬态且无报错），直接零等待晋升避免重走网络解析制造 1-2s 空档！
                    // 2) 若副 Deck 尚未创建/已出错，则由纯原生 Java 直接解析并切下一首。
                    if (nextDeckPlayer != null && nextDeckPlayer.getPlayerError() == null
                            && (preloadedReady || nextDeckPlayer.getPlaybackState() == Player.STATE_BUFFERING)) {
                        if (!crossfading) {
                            float openDbEnded = preloadedIntroOpenRmsDb > -55f ? preloadedIntroOpenRmsDb : preloadedIntroRmsDb;
                            float liftEnded = (smartTransitionSec == -1) ? computeIntroLiftDb(openDbEnded, preloadedIntroFirst1sDb) : 0f;
                            introLiftFromDb = liftEnded;
                            float curDbEnded = mainSpectrumProcessor != null ? mainSpectrumProcessor.getCurrentRmsDb() : -60f;
                            recordTransitionDiag(currentTitle, preloadedTitle, "ended-swap", 0L,
                                    curDbEnded,
                                    currentOutroLast2sDb > -55f ? currentOutroLast2sDb : currentOutroRmsDb,
                                    openDbEnded, preloadedIntroRmsDb, liftEnded, Math.max(0L, preloadedParkedPosMs), 0L);
                        }
                        completeCrossfadeSwap();
                        return;
                    }
                    if (!nativeQueue.isEmpty() && advanceNativeQueue(1, true)) {
                        float curDbRes = mainSpectrumProcessor != null ? mainSpectrumProcessor.getCurrentRmsDb() : -60f;
                        recordTransitionDiag(currentTitle, "?", "ended-resolve", 0L, curDbRes, currentOutroLast2sDb, -60f, -60f, 0f, 0L, 0L);
                        return;
                    }
                    tickRunning = false;
                    releaseWakeLockSafely();
                    pushTickToFrontend(true, "");
                }
            }

            @Override
            public void onPositionDiscontinuity(@NonNull Player.PositionInfo oldPosition,
                                                @NonNull Player.PositionInfo newPosition,
                                                int reason) {
                if (targetPlayer != exoPlayer) return;
                pushTickToFrontend(false, "");
                if (shouldUseCenteredCustomNotification() && mediaSession != null) {
                    try { onUpdateNotification(mediaSession, isPlayerEffectivelyPlaying(exoPlayer)); } catch (Exception ignored) {}
                }
            }

            @Override
            public void onPlayerError(@NonNull PlaybackException error) {
                if (targetPlayer != exoPlayer) return;
                final String failedId = currentTrackId;
                final int errCode = error.errorCode;
                final String errMsg = error.getMessage() != null ? error.getMessage() : "Playback error";
                final boolean isTransientIo = (errCode >= PlaybackException.ERROR_CODE_IO_UNSPECIFIED
                        && errCode <= PlaybackException.ERROR_CODE_IO_READ_POSITION_OUT_OF_RANGE)
                        || errMsg.toLowerCase().contains("timeout")
                        || errMsg.toLowerCase().contains("network")
                        || errMsg.toLowerCase().contains("connect")
                        || errMsg.toLowerCase().contains("reset");

                // 弱网/切网瞬断 2 阶退避重连（1000ms -> 2800ms），兼容电梯/Wi-Fi 切 5G 抖动
                if (isTransientIo && playbackErrorRetryCount < 2
                        && currentAudioUrl != null && currentAudioUrl.startsWith("http")) {
                    playbackErrorRetryCount++;
                    final long backoffMs = playbackErrorRetryCount == 1 ? 1000L : 2800L;
                    acquireWakeLockSafely();
                    cancelPendingErrorRetry();
                    final long resumePos = Math.max(0L, lastKnownPosMs);
                    pendingErrorRetryRunnable = () -> {
                        pendingErrorRetryRunnable = null;
                        if (exoPlayer == null || targetPlayer != exoPlayer || !failedId.equals(currentTrackId) || !wantResumeOnNetwork) return;
                        try {
                            promoteToForegroundSafely();
                            exoPlayer.seekTo(resumePos);
                            exoPlayer.prepare();
                            exoPlayer.setPlayWhenReady(true);
                            ensureTickRunning();
                        } catch (Exception ignored) {
                        }
                    };
                    mainHandler.postDelayed(pendingErrorRetryRunnable, backoffMs);
                    return;
                }

                currentUrlErrored = true;
                playbackStalled = false;
                nativeSeq++;
                updateSnapshotState();
                syncOriginOsNativeIsland();
                pushTickToFrontend(false, errMsg, true, false);
                // 后台/锁屏直链过期或断流：先尝试纯 Java 重新解析续播一次，若仍失败则自动顺延下一曲（最多连跳 5 首防死循环）
                if (!currentUrlRetriedOnce && wantResumeOnNetwork) {
                    currentUrlRetriedOnce = true;
                    triggerNativeBackgroundRecovery(lastKnownPosMs, true);
                    return;
                }
                if (wantResumeOnNetwork && !nativeQueue.isEmpty() && consecutiveBackgroundSkipCount < Math.min(5, nativeQueue.size())) {
                    consecutiveBackgroundSkipCount++;
                    advanceNativeQueue(1, true);
                    return;
                }
                tickRunning = false;
                stoppedByNetworkError = wantResumeOnNetwork;
                releaseWakeLockSafely();
            }
        });
    }

    private ForwardingPlayer wrapForSession(ExoPlayer basePlayer) {
        return new ForwardingPlayer(basePlayer) {
            @Override
            public void play() {
                handlePlayPauseCommand(true, 0L, "mediaSession");
            }

            @Override
            public void pause() {
                handlePlayPauseCommand(false, 0L, "mediaSession");
            }

            @Override
            public void setPlayWhenReady(boolean playWhenReady) {
                handlePlayPauseCommand(playWhenReady, 0L, "mediaSession");
            }
            @Override
            public Player.Commands getAvailableCommands() {
                return super.getAvailableCommands().buildUpon()
                        .add(Player.COMMAND_SEEK_TO_NEXT)
                        .add(Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM)
                        .add(Player.COMMAND_SEEK_TO_PREVIOUS)
                        .add(Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM)
                        .add(Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM)
                        .build();
            }

            @Override
            public boolean isCommandAvailable(int command) {
                if (command == Player.COMMAND_SEEK_TO_NEXT
                        || command == Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM
                        || command == Player.COMMAND_SEEK_TO_PREVIOUS
                        || command == Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM
                        || command == Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM) {
                    return true;
                }
                return super.isCommandAvailable(command);
            }

            @Override
            public long getDuration() {
                long raw = super.getDuration();
                return (raw != C.TIME_UNSET && raw > 0L) ? raw : expectedDurationMs;
            }

            @Override
            public boolean isCurrentMediaItemSeekable() {
                return true;
            }

            @Override
            public boolean hasNextMediaItem() {
                return true;
            }

            @Override
            public boolean hasPreviousMediaItem() {
                return true;
            }

            @Override
            public void seekToNext() {
                if (nativeQueue.size() > 1) {
                    advanceNativeQueue(1, false);
                } else {
                    CodaMediaPlugin.dispatchMediaAction("next", -1);
                }
            }

            @Override
            public void seekToNextMediaItem() {
                if (nativeQueue.size() > 1) {
                    advanceNativeQueue(1, false);
                } else {
                    CodaMediaPlugin.dispatchMediaAction("next", -1);
                }
            }

            @Override
            public void seekToPrevious() {
                if (nativeQueue.size() > 1) {
                    advanceNativeQueue(-1, false);
                } else {
                    CodaMediaPlugin.dispatchMediaAction("prev", -1);
                }
            }

            @Override
            public void seekToPreviousMediaItem() {
                if (nativeQueue.size() > 1) {
                    advanceNativeQueue(-1, false);
                } else {
                    CodaMediaPlugin.dispatchMediaAction("prev", -1);
                }
            }
        };
    }

    private void rebuildSessionForActivePlayer() {
        if (exoPlayer == null) return;
        if (mediaSession != null) {
            try {
                mediaSession.setPlayer(wrapForSession(exoPlayer));
                return;
            } catch (Exception ignored) {
            }
        }
        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent sessionActivity = PendingIntent.getActivity(
                this,
                0,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        mediaSession = new MediaSession.Builder(this, wrapForSession(exoPlayer))
                .setSessionActivity(sessionActivity)
                .build();
        addSession(mediaSession);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        NativeStreamResolver.loadPersistedManifest(this);
        loudnessNormEnabled = getLoudnessNormPref(this);
        ensureNotificationChannel();

        systemMediaProvider = new DefaultMediaNotificationProvider.Builder(this)
                .setChannelId(CHANNEL_ID)
                .build();
        systemMediaProvider.setSmallIcon(R.drawable.ic_stat_joefree);

        setMediaNotificationProvider(new MediaNotification.Provider() {
            @NonNull
            @Override
            public MediaNotification createNotification(
                    @NonNull MediaSession session,
                    @NonNull ImmutableList<CommandButton> customLayout,
                    @NonNull MediaNotification.ActionFactory actionFactory,
                    @NonNull Callback onNotificationChangedCallback
            ) {
                if (shouldUseCenteredCustomNotification()
                        && (OriginOsNativeIsland.isEnabled(CodaPlaybackService.this) || Build.VERSION.SDK_INT < 35)) {
                    return new MediaNotification(NOTIF_ID, buildCenteredCustomNotification(session));
                }
                MediaNotification sysNotif = systemMediaProvider.createNotification(session, customLayout, actionFactory, onNotificationChangedCallback);
                if (originOsNativeIsland != null && sysNotif.notification != null) {
                    long posMs = exoPlayer != null ? Math.max(0L, exoPlayer.getCurrentPosition()) : 0L;
                    Bundle superX = originOsNativeIsland.buildSuperXExtras(
                            currentTrackId,
                            currentTitle,
                            currentArtist,
                            currentLiveLyric,
                            isPlayerEffectivelyPlaying(exoPlayer),
                            posMs,
                            getEffectiveDurationMs(),
                            currentTrackLiked,
                            cachedRoundedArt,
                            session.getSessionActivity()
                    );
                    if (superX != null && sysNotif.notification.extras != null) {
                        sysNotif.notification.extras.putAll(superX);
                    }
                }
                return sysNotif;
            }

            @Override
            public boolean handleCustomCommand(@NonNull MediaSession session, @NonNull String action, @NonNull Bundle extras) {
                return systemMediaProvider.handleCustomCommand(session, action, extras);
            }
        });

        sharedHttpFactory = new DefaultHttpDataSource.Factory()
                .setUserAgent("Mozilla/5.0 (Linux; Android 17; Mobile) AppleWebKit/537.36 Chrome/134.0.0.0 Mobile Safari/537.36")
                .setConnectTimeoutMs(8000)
                .setReadTimeoutMs(12000)
                .setAllowCrossProtocolRedirects(true);

        sharedAudioAttributes = new AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                .build();

        mainSpectrumProcessor = new SpectrumAudioProcessor();
        mainSpectrumProcessor.setListener((bands, rmsDb) ->
                CodaMediaPlugin.dispatchSpectrumFrame(bands, rmsDb, estimateAudioOutputDelayMs()));
        appInForeground = sAppInForeground;
        visualizerRequested = sVisualizerRequested;
        syncSpectrumProcessorState();
        exoPlayer = createExoDeck(true, mainSpectrumProcessor);
        attachMainPlayerListener(exoPlayer);
        rebuildSessionForActivePlayer();
        originOsNativeIsland = new OriginOsNativeIsland(this);
        originOsNativeIsland.cancelLegacyNotification();
        sActiveService = this;
        sServiceRunning = true;
        updateSnapshotState();
        registerNetworkRecoveryCallback();
    }

    private void registerNetworkRecoveryCallback() {
        try {
            connectivityManager = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (connectivityManager == null) return;
            networkCallback = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(@NonNull Network network) {
                    long now = System.currentTimeMillis();
                    if (now - lastNetworkRestoreWallMs < 1500L) return;
                    lastNetworkRestoreWallMs = now;
                    mainHandler.post(() -> {
                        if ((currentUrlErrored || playbackStalled || stoppedByNetworkError) && currentTrackId != null && !currentTrackId.isEmpty()) {
                            CodaMediaPlugin.dispatchMediaAction("networkRestored", lastKnownPosMs);
                            // 锁屏/后台下 WebView 无法响应 networkRestored 时，直接由纯 Java 恢复播放！
                            if (wantResumeOnNetwork && !appInForeground) {
                                consecutiveBackgroundSkipCount = 0;
                                playbackErrorRetryCount = 0;
                                currentUrlRetriedOnce = false;
                                stoppedByNetworkError = false;
                                triggerNativeBackgroundRecovery(lastKnownPosMs, true);
                            }
                        }
                    });
                }
            };
            NetworkRequest req = new NetworkRequest.Builder()
                    .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    .build();
            connectivityManager.registerNetworkCallback(req, networkCallback);
        } catch (Throwable ignored) {
        }
    }

    @Override
    public int onStartCommand(@Nullable Intent intent, int flags, int startId) {
        if (intent != null && intent.getAction() != null && exoPlayer != null) {
            String action = intent.getAction();
            if (ACTION_PLAY_URL.equals(action)) {
                String url = intent.getStringExtra("url");
                if (url != null && url.startsWith("http")) {
                    cancelCrossfade(true);
                    cancelActiveOutroScan();
                    cancelPendingErrorRetry();
                    consecutiveBackgroundSkipCount = 0;
                    playbackErrorRetryCount = 0;
                    wantResumeOnNetwork = true;
                    stoppedByNetworkError = false;
                    currentTrackId = safeStr(intent.getStringExtra("id"), "joefree-track");
                    currentTitle = safeStr(intent.getStringExtra("title"), "JoeFree");
                    currentArtist = safeStr(intent.getStringExtra("artist"), "");
                    currentAlbum = safeStr(intent.getStringExtra("album"), "JoeFree Music");
                    currentAudioUrl = url;
                    currentUrlErrored = false;
                    currentUrlRetriedOnce = false;
                    playbackStalled = false;
                    stallRehydrateSent = false;
                    long playClientSeq = intent.getLongExtra("clientSeq", 0L);
                    if (playClientSeq > ackClientSeq) ackClientSeq = playClientSeq;
                    nativeSeq++;
                    String artworkUrl = intent.getStringExtra("artwork");
                    currentArtworkUrl = artworkUrl != null ? artworkUrl : "";
                    currentTrackLiked = intent.getBooleanExtra("liked", false);
                    currentLiveLyric = "";
                    currentReferer = safeStr(intent.getStringExtra("referer"), "");
                    currentUserAgent = safeStr(intent.getStringExtra("userAgent"), "");

                    long startPosMs = intent.getLongExtra("startPositionMs", 0L);
                    lastKnownPosMs = Math.max(0L, startPosMs);
                    lastAdvancingPosMs = lastKnownPosMs;
                    lastAdvanceWallMs = System.currentTimeMillis();
                    long passedDurMs = intent.getLongExtra("durationMs", 210000L);
                    expectedDurationMs = passedDurMs > 1000L ? passedDurMs : 210000L;
                    targetUserVolume = Math.max(0f, Math.min(1f, intent.getFloatExtra("volume", 1.0f)));
                    if (intent.hasExtra("smartTransitionSec")) {
                        smartTransitionSec = Math.max(-1, Math.min(12, intent.getIntExtra("smartTransitionSec", 0)));
                    }
                    syncSpectrumProcessorState();
                    quietOutroSinceMs = 0L;
                    silenceTailSinceMs = 0L;
                    if (mainSpectrumProcessor != null) mainSpectrumProcessor.resetEnergy();
                    applyInitialSourceLoudness(url, currentReferer);
                    syncSpectrumProcessorState();

                    loadArtworkAsync(currentArtworkUrl);

                    MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                            .setTitle(currentTitle)
                            .setArtist(currentArtist)
                            .setAlbumTitle(currentAlbum)
                            .setDisplayTitle(currentTitle);
                    if (artworkUrl != null && artworkUrl.startsWith("http")) {
                        metaBuilder.setArtworkUri(Uri.parse(artworkUrl));
                    }

                    MediaItem item = new MediaItem.Builder()
                            .setMediaId(currentTrackId)
                            .setUri(Uri.parse(url))
                            .setMediaMetadata(metaBuilder.build())
                            .build();

                    if (smartTransitionSec != 0 && startPosMs < 500L) {
                        exoPlayer.setVolume(0.05f);
                        softFadeInActive = true;
                        softFadeInStartMs = System.currentTimeMillis();
                        mainHandler.removeCallbacks(softFadeInRunnable);
                        mainHandler.post(softFadeInRunnable);
                    } else {
                        softFadeInActive = false;
                        exoPlayer.setVolume(targetUserVolume);
                    }
                    // Android 17 (API 37) Background Audio Hardening：起播前先激活 WIU mediaPlayback 前台服务，防止后台切歌静默丢音频焦点
                    if (originOsNativeIsland != null) originOsNativeIsland.cancelLegacyNotification();
                    promoteToForegroundSafely();
                    acquireWakeLockSafely();
                    exoPlayer.setMediaSource(buildHeaderedMediaSource(item, currentReferer, currentUserAgent), Math.max(0L, startPosMs));
                    exoPlayer.prepare();
                    exoPlayer.setPlayWhenReady(true);
                    if (nativeQueue.isEmpty() && sPendingQueuePayload != null && !sPendingQueuePayload.isEmpty()) {
                        syncNativeQueueFromJson(sPendingQueuePayload);
                    }
                    realignNativeQueueIndexById(currentTrackId);
                    plannedNativeNextIndex = -1;
                    lastNotifProgressMs = 0L;
                    ensureTickRunning();
                    updateSnapshotState();
                    syncOriginOsNativeIsland();
                    // 立即排程纯 Java 后台预加载下一曲，即使用户刚点播放就立刻锁屏也能整晚无缝连播！
                    scheduleNativePreloadNext(1600L);
                }
            } else if (ACTION_SYNC_QUEUE.equals(action)) {
                String payload = sPendingQueuePayload;
                if (payload != null && !payload.isEmpty()) {
                    syncNativeQueueFromJson(payload);
                }
            } else if (ACTION_UPDATE_LYRIC.equals(action)) {
                String lrc = intent.getStringExtra("lyric");
                currentLiveLyric = lrc != null ? lrc : "";
                syncOriginOsNativeIsland();
            } else if (ACTION_SET_PLAY_MODE.equals(action)) {
                String mode = safeStr(intent.getStringExtra("mode"), "loop");
                nativePlayMode = mode;
                repeatOneMode = "one".equals(mode);
                plannedNativeNextIndex = -1;
                if (repeatOneMode) {
                    clearGaplessQueuedItem();
                } else if (isPlayerEffectivelyPlaying(exoPlayer)) {
                    scheduleNativePreloadNext(1000L);
                }
            } else if (ACTION_CLEAR_PRELOAD.equals(action)) {
                cancelCrossfade(true);
            } else if (ACTION_PRELOAD_NEXT.equals(action)) {
                String nextUrl = intent.getStringExtra("url");
                String nextId = safeStr(intent.getStringExtra("id"), "");
                // 仅在活跃播放时才预加载下一首并启动 AutoMix 预扫描，暂停/未播期间 0 后台消耗
                if (exoPlayer != null && isPlayerEffectivelyPlaying(exoPlayer) && nextUrl != null && nextUrl.startsWith("http") && !nextId.isEmpty() && !nextId.equals(preloadedTrackId) && !nextId.equals(gaplessEnqueuedTrackId)) {
                    preparePreloadedDeckInternal(
                            nextId,
                            safeStr(intent.getStringExtra("title"), "JoeFree"),
                            safeStr(intent.getStringExtra("artist"), ""),
                            safeStr(intent.getStringExtra("album"), "JoeFree Music"),
                            nextUrl,
                            safeStr(intent.getStringExtra("referer"), ""),
                            safeStr(intent.getStringExtra("userAgent"), ""),
                            safeStr(intent.getStringExtra("artwork"), ""),
                            intent.getLongExtra("durationMs", 210000L)
                    );
                }
            } else if (ACTION_SET_APP_FOREGROUND.equals(action)) {
                boolean vis = intent.getBooleanExtra("visible", true);
                sAppInForeground = vis;
                applyAppForegroundInternal(vis);
            } else if (ACTION_SET_VISUALIZER_ACTIVE.equals(action)) {
                boolean act = intent.getBooleanExtra("active", false);
                sVisualizerRequested = act;
                applyVisualizerRequestedInternal(act);
            } else if (ACTION_SET_LOUDNESS_NORM.equals(action)) {
                boolean enabled = intent.getBooleanExtra("enabled", false);
                loudnessNormEnabled = enabled;
                setLoudnessNormPref(this, enabled);
                if (!enabled && !currentTrackIsBilibili) {
                    currentSourceGainDb = 0f;
                    if (mainSpectrumProcessor != null) mainSpectrumProcessor.setSourceGainDb(0f);
                }
                syncSpectrumProcessorState();
                applyLoudnessNormalizationState();
            } else if (ACTION_SET_SMART_TRANSITION.equals(action)) {
                smartTransitionSec = Math.max(-1, Math.min(12, intent.getIntExtra("durationSec", 0)));
                syncSpectrumProcessorState();
                quietOutroSinceMs = 0L;
                silenceTailSinceMs = 0L;
                if (smartTransitionSec == 0) {
                    // 关掉交叉淡化时清理已入队 Gapless 项与在途淡化，保留副 Deck 用于普通后台无缝续播
                    boolean hadGapless = !gaplessEnqueuedTrackId.isEmpty();
                    clearGaplessQueuedItem();
                    cancelCrossfade(false);
                    cancelActivePreScan();
                    cancelActiveOutroScan();
                    if (hadGapless && isPlayerEffectivelyPlaying(exoPlayer)) {
                        scheduleNativePreloadNext(400L);
                    }
                } else if (smartTransitionSec > 0) {
                    boolean hadGapless = !gaplessEnqueuedTrackId.isEmpty();
                    clearGaplessQueuedItem();
                    cancelActivePreScan();
                    cancelActiveOutroScan();
                    if (hadGapless && isPlayerEffectivelyPlaying(exoPlayer)) {
                        scheduleNativePreloadNext(400L);
                    }
                } else if (smartTransitionSec == -1 && gaplessEnqueuedTrackId.isEmpty() && nextDeckPlayer != null && !preloadedAudioUrl.isEmpty() && !preloadedScanCompleted && isPlayerEffectivelyPlaying(exoPlayer)) {
                    scheduleNextDeckBeatScan(preloadedTrackId, preloadedAudioUrl, preloadedReferer, preloadedUserAgent, preloadedDurationMs);
                }
            } else if (ACTION_SET_TRANSITION_LYRIC_HINTS.equals(action)) {
                String tId = intent.getStringExtra("trackId");
                long lastEndMs = intent.getLongExtra("lastLyricEndMs", 0L);
                String nId = intent.getStringExtra("nextTrackId");
                long nextStartMs = intent.getLongExtra("nextFirstLyricStartMs", 0L);
                if (tId != null && !tId.isEmpty() && lastEndMs > 0L) {
                    currentLyricLastEndTrackId = tId;
                    currentLyricLastEndMs = lastEndMs;
                }
                if (nId != null && !nId.isEmpty() && nextStartMs >= 0L) {
                    preloadedLyricFirstStartTrackId = nId;
                    preloadedLyricFirstStartMs = nextStartMs;
                }
            } else if (ACTION_SET_PLAYING.equals(action)) {
                boolean playing = intent.getBooleanExtra("isPlaying", false);
                long clientSeq = intent.getLongExtra("clientSeq", 0L);
                handlePlayPauseCommand(playing, clientSeq, "js");
            } else if (ACTION_NOTIF_TOGGLE.equals(action)) {
                long nowWall = System.currentTimeMillis();
                if (nowWall - lastNotifToggleWallMs < 180L) {
                    return super.onStartCommand(intent, flags, startId);
                }
                lastNotifToggleWallMs = nowWall;
                boolean nextPlaying = !isPlayerEffectivelyPlaying(exoPlayer);
                handlePlayPauseCommand(nextPlaying, 0L, "notif");
            } else if (ACTION_NOTIF_PREV.equals(action)) {
                if (nativeQueue.size() > 1) {
                    advanceNativeQueue(-1, false);
                } else {
                    CodaMediaPlugin.dispatchMediaAction("prev", -1);
                }
            } else if (ACTION_NOTIF_NEXT.equals(action)) {
                if (nativeQueue.size() > 1) {
                    advanceNativeQueue(1, false);
                } else {
                    CodaMediaPlugin.dispatchMediaAction("next", -1);
                }
            } else if (ACTION_NOTIF_LIKE.equals(action)) {
                currentTrackLiked = !currentTrackLiked;
                CodaMediaPlugin.dispatchMediaAction("toggleLike", -1);
                syncOriginOsNativeIsland();
            } else if (ACTION_SET_LIKED.equals(action)) {
                currentTrackLiked = intent.getBooleanExtra("liked", false);
                syncOriginOsNativeIsland();
            } else if (ACTION_REFRESH_NOTIF.equals(action)) {
                if (originOsNativeIsland != null) originOsNativeIsland.markNeedsRecreate();
                pushNotifUpdateDeduped(true);
            } else if (ACTION_SEEK_TO.equals(action)) {
                long posMs = intent.getLongExtra("positionMs", 0L);
                quietOutroSinceMs = 0L;
                silenceTailSinceMs = 0L;
                exoPlayer.seekTo(Math.max(0L, posMs));
                pushTickToFrontend(false, "");
                if (shouldUseCenteredCustomNotification()) {
                    pushNotifUpdateDeduped(true);
                }
            } else if (ACTION_SET_VOLUME.equals(action)) {
                targetUserVolume = Math.max(0f, Math.min(1f, intent.getFloatExtra("volume", 1.0f)));
                if (!crossfading && !softFadeInActive) {
                    exoPlayer.setVolume(targetUserVolume);
                }
            } else if (ACTION_STOP.equals(action)) {
                cancelCrossfade(true);
                cancelActivePreScan();
                cancelActiveOutroScan();
                mainHandler.removeCallbacks(nativePreloadTriggerRunnable);
                mainHandler.removeCallbacks(tickRunnable);
                syncSpectrumProcessorState();
                introLiftActive = false;
                introLiftFromDb = 0f;
                mainHandler.removeCallbacks(introLiftDecayRunnable);
                if (mainSpectrumProcessor != null) mainSpectrumProcessor.setExtraGainDb(0f);
                softFadeInActive = false;
                inRecoveryActive = false;
                mainHandler.removeCallbacks(softFadeInRunnable);
                mainHandler.removeCallbacks(inSpeedRecoveryRunnable);
                tickRunning = false;
                currentTrackId = "";
                currentAudioUrl = "";
                currentUrlErrored = false;
                currentUrlRetriedOnce = false;
                playbackStalled = false;
                stallRehydrateSent = false;
                wantResumeOnNetwork = false;
                stoppedByNetworkError = false;
                consecutiveBackgroundSkipCount = 0;
                cancelPendingErrorRetry();
                nativeSeq++;
                releaseWakeLockSafely();
                if (originOsNativeIsland != null) originOsNativeIsland.withdraw();
                exoPlayer.pause();
                exoPlayer.stop();
                updateSnapshotState();
            }
        }
        return super.onStartCommand(intent, flags, startId);
    }

    private String safeStr(@Nullable String value, String fallback) {
        return (value != null && !value.trim().isEmpty()) ? value : fallback;
    }

    @Nullable
    @Override
    public MediaSession onGetSession(@NonNull MediaSession.ControllerInfo controllerInfo) {
        return mediaSession;
    }

    @Override
    public void onTaskRemoved(@Nullable Intent rootIntent) {
        boolean shouldKeepAlive = exoPlayer != null
                && (exoPlayer.getPlayWhenReady() || pendingErrorRetryRunnable != null || (stoppedByNetworkError && wantResumeOnNetwork));
        if (!shouldKeepAlive) {
            stopSelf();
        }
    }

    @Override
    public void onDestroy() {
        if (sActiveService == this) sActiveService = null;
        sServiceRunning = false;
        sIsPlaying = false;
        tickRunning = false;
        if (connectivityManager != null && networkCallback != null) {
            try {
                connectivityManager.unregisterNetworkCallback(networkCallback);
            } catch (Throwable ignored) {
            }
            networkCallback = null;
        }
        cancelActivePreScan();
        cancelActiveOutroScan();
        cancelCrossfade(true);
        releaseLoudnessEnhancer();
        releaseWakeLockSafely();
        if (originOsNativeIsland != null) originOsNativeIsland.withdraw();
        mainHandler.removeCallbacks(tickRunnable);
        mainHandler.removeCallbacks(softFadeInRunnable);
        mainHandler.removeCallbacks(inSpeedRecoveryRunnable);
        mainHandler.removeCallbacks(introLiftDecayRunnable);
        mainHandler.removeCallbacks(nativePreloadTriggerRunnable);
        if (mediaSession != null) {
            try {
                removeSession(mediaSession);
                mediaSession.release();
            } catch (Exception ignored) {
            }
            mediaSession = null;
        }
        if (exoPlayer != null) {
            try {
                exoPlayer.release();
            } catch (Exception ignored) {
            }
            exoPlayer = null;
        }
        super.onDestroy();
    }
}

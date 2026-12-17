package com.coda.musicplayer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.support.v4.media.MediaBrowserCompat;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import android.util.Base64;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.media.MediaBrowserServiceCompat;
import androidx.media.app.NotificationCompat.MediaStyle;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Android 10–15 标准 MediaBrowserServiceCompat + MediaSessionCompat 媒体服务：
 * - 通过继承 MediaBrowserServiceCompat 并调用 setSessionToken()，让 vivo OriginOS（原子岛 / 锁屏媒体大卡片）、
 *   小米 HyperOS、华为、OPPO、原生 Android SystemUI 将 JoeFree 识别为正规系统音乐播放器，
 *   完整展示锁屏与控制中心实时流动进度条、居中媒体按键与高清专辑封面；
 * - 绝不向系统抢占 AudioFocus，彻底避免与 WebView <audio> 发生焦点冲突。
 */
public class CodaPlaybackService extends MediaBrowserServiceCompat {
    public static final String CHANNEL_ID = "joefree_media_playback_channel_v3";
    public static final int NOTIFICATION_ID = 4102;
    private static final String MEDIA_ROOT_ID = "joefree_root";

    public static final String ACTION_SYNC_ALL = "com.coda.musicplayer.ACTION_SYNC_ALL";
    public static final String ACTION_SYNC_TRACK = "com.coda.musicplayer.ACTION_SYNC_TRACK";
    public static final String ACTION_SYNC_STATE = "com.coda.musicplayer.ACTION_SYNC_STATE";
    public static final String ACTION_CMD_PREV = "com.coda.musicplayer.CMD_PREV";
    public static final String ACTION_CMD_TOGGLE = "com.coda.musicplayer.CMD_TOGGLE";
    public static final String ACTION_CMD_NEXT = "com.coda.musicplayer.CMD_NEXT";

    private static final ExecutorService ARTWORK_EXECUTOR = Executors.newSingleThreadExecutor();
    private static volatile String pendingArtworkSource = null;

    public static void setPendingArtwork(@Nullable String artworkOrUrl) {
        pendingArtworkSource = artworkOrUrl;
    }

    private MediaSessionCompat mediaSession;
    private PowerManager.WakeLock wakeLock;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private String currentTitle = "Black";
    private String currentArtist = "G-DRAGON/JENNIE";
    private String currentAlbum = "JoeFree Music";
    private boolean currentIsPlaying = false;
    private long currentDurationMs = 204000L;
    private long basePositionMs = 0L;
    private long basePositionElapsedRealtimeMs = 0L;
    private Bitmap currentArtworkBitmap = null;
    private String lastLoadedArtworkKey = "";
    private boolean isInForeground = false;

    private final BroadcastReceiver becomingNoisyReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                snapshotCurrentPosition();
                currentIsPlaying = false;
                updateWakeLock(false);
                CodaMediaPlugin.dispatchMediaAction("pause", -1);
                pushMediaSessionCompat();
                refreshForegroundNotification();
            }
        }
    };

    private long computeLivePositionMs() {
        long pos = basePositionMs;
        if (currentIsPlaying && basePositionElapsedRealtimeMs > 0L) {
            long delta = Math.max(0L, SystemClock.elapsedRealtime() - basePositionElapsedRealtimeMs);
            pos = basePositionMs + delta;
        }
        if (currentDurationMs > 0L) {
            pos = Math.min(pos, currentDurationMs);
        }
        return Math.max(0L, pos);
    }

    private void snapshotCurrentPosition() {
        basePositionMs = computeLivePositionMs();
        basePositionElapsedRealtimeMs = SystemClock.elapsedRealtime();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        basePositionElapsedRealtimeMs = SystemClock.elapsedRealtime();

        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "JoeFree::PlaybackWakeLock");
                wakeLock.setReferenceCounted(false);
            }
        } catch (Exception ignored) {
        }

        mediaSession = new MediaSessionCompat(this, "JoeFreeMediaSession");
        mediaSession.setFlags(
                MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS
                        | MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS
        );
        mediaSession.setPlaybackToLocal(AudioManager.STREAM_MUSIC);

        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent sessionActivity = PendingIntent.getActivity(
                this,
                0,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        mediaSession.setSessionActivity(sessionActivity);

        mediaSession.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPlay() {
                snapshotCurrentPosition();
                currentIsPlaying = true;
                updateWakeLock(true);
                CodaMediaPlugin.dispatchMediaAction("play", -1);
                pushMediaSessionCompat();
                refreshForegroundNotification();
            }

            @Override
            public void onPause() {
                snapshotCurrentPosition();
                currentIsPlaying = false;
                updateWakeLock(false);
                CodaMediaPlugin.dispatchMediaAction("pause", -1);
                pushMediaSessionCompat();
                refreshForegroundNotification();
            }

            @Override
            public void onSkipToNext() {
                CodaMediaPlugin.dispatchMediaAction("next", -1);
            }

            @Override
            public void onSkipToPrevious() {
                CodaMediaPlugin.dispatchMediaAction("prev", -1);
            }

            @Override
            public void onSeekTo(long pos) {
                if (pos >= 0L) {
                    basePositionMs = currentDurationMs > 0L ? Math.min(pos, currentDurationMs) : pos;
                    basePositionElapsedRealtimeMs = SystemClock.elapsedRealtime();
                    CodaMediaPlugin.dispatchMediaAction("seek", basePositionMs);
                    pushMediaSessionCompat();
                    refreshForegroundNotification();
                }
            }

            @Override
            public void onStop() {
                onPause();
            }
        });

        // 关键：向 MediaBrowserServiceCompat 注册 SessionToken（vivo 原子岛 / 原子随身听 / 锁屏进度条必检！）
        setSessionToken(mediaSession.getSessionToken());
        mediaSession.setActive(true);
        pushMediaSessionCompat();

        IntentFilter noisyFilter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(becomingNoisyReceiver, noisyFilter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(becomingNoisyReceiver, noisyFilter);
            }
        } catch (Exception ignored) {
        }

        if (!startMediaForegroundSafe(buildPlaybackNotification())) {
            stopSelf();
        }
    }

    @Nullable
    @Override
    public BrowserRoot onGetRoot(@NonNull String clientPackageName, int clientUid, @Nullable Bundle rootHints) {
        return new BrowserRoot(MEDIA_ROOT_ID, null);
    }

    @Override
    public void onLoadChildren(@NonNull String parentId, @NonNull Result<List<MediaBrowserCompat.MediaItem>> result) {
        result.sendResult(Collections.emptyList());
    }

    @Override
    public int onStartCommand(@Nullable Intent intent, int flags, int startId) {
        if (!isInForeground) {
            if (!startMediaForegroundSafe(buildPlaybackNotification())) {
                stopSelf();
                return START_NOT_STICKY;
            }
        }

        if (intent != null && intent.getAction() != null) {
            String action = intent.getAction();
            if (ACTION_SYNC_ALL.equals(action) || ACTION_SYNC_TRACK.equals(action)) {
                currentTitle = safeStr(intent.getStringExtra("title"), currentTitle);
                currentArtist = safeStr(intent.getStringExtra("artist"), currentArtist);
                currentAlbum = safeStr(intent.getStringExtra("album"), "JoeFree Music");

                long incomingDur = intent.getLongExtra("durationMs", -1L);
                if (incomingDur > 1000L) {
                    currentDurationMs = incomingDur;
                }
                long incomingPos = intent.getLongExtra("positionMs", -1L);
                if (incomingPos >= 0L) {
                    basePositionMs = incomingPos;
                    basePositionElapsedRealtimeMs = SystemClock.elapsedRealtime();
                }
                if (intent.hasExtra("isPlaying")) {
                    currentIsPlaying = intent.getBooleanExtra("isPlaying", currentIsPlaying);
                    updateWakeLock(currentIsPlaying);
                }

                loadArtworkAsyncIfNeeded(pendingArtworkSource);
                pushMediaSessionCompat();
                refreshForegroundNotification();
            } else if (ACTION_SYNC_STATE.equals(action)) {
                long incomingDur = intent.getLongExtra("durationMs", -1L);
                if (incomingDur > 1000L) {
                    currentDurationMs = incomingDur;
                }
                long incomingPos = intent.getLongExtra("positionMs", -1L);
                if (incomingPos >= 0L) {
                    basePositionMs = incomingPos;
                    basePositionElapsedRealtimeMs = SystemClock.elapsedRealtime();
                } else {
                    snapshotCurrentPosition();
                }
                currentIsPlaying = intent.getBooleanExtra("isPlaying", false);
                updateWakeLock(currentIsPlaying);
                pushMediaSessionCompat();
                refreshForegroundNotification();
            } else if (ACTION_CMD_PREV.equals(action)) {
                CodaMediaPlugin.dispatchMediaAction("prev", -1);
            } else if (ACTION_CMD_TOGGLE.equals(action)) {
                CodaMediaPlugin.dispatchMediaAction("toggle", -1);
            } else if (ACTION_CMD_NEXT.equals(action)) {
                CodaMediaPlugin.dispatchMediaAction("next", -1);
            }
        }
        return START_NOT_STICKY;
    }

    private void loadArtworkAsyncIfNeeded(@Nullable final String src) {
        if (src == null || src.isEmpty() || src.equals(lastLoadedArtworkKey)) return;
        lastLoadedArtworkKey = src;

        if (src.startsWith("data:image/") && !src.startsWith("data:image/svg")) {
            Bitmap bmp = decodeDataUrlBitmap(src);
            if (bmp != null) {
                currentArtworkBitmap = bmp;
            }
            return;
        }

        if (src.startsWith("http://") || src.startsWith("https://")) {
            ARTWORK_EXECUTOR.execute(() -> {
                HttpURLConnection conn = null;
                try {
                    URL u = new URL(src);
                    conn = (HttpURLConnection) u.openConnection();
                    conn.setConnectTimeout(6000);
                    conn.setReadTimeout(8000);
                    conn.setInstanceFollowRedirects(true);
                    conn.setRequestProperty("User-Agent", "Mozilla/5.0");
                    if (conn.getResponseCode() >= 200 && conn.getResponseCode() < 300) {
                        try (InputStream is = conn.getInputStream()) {
                            Bitmap decoded = BitmapFactory.decodeStream(is);
                            if (decoded != null) {
                                Bitmap scaled = Bitmap.createScaledBitmap(decoded, 256, 256, true);
                                mainHandler.post(() -> {
                                    currentArtworkBitmap = scaled;
                                    pushMediaSessionCompat();
                                    refreshForegroundNotification();
                                });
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
    }

    private void pushMediaSessionCompat() {
        if (mediaSession == null) return;
        try {
            long safeDur = Math.max(1000L, currentDurationMs);
            MediaMetadataCompat.Builder meta = new MediaMetadataCompat.Builder()
                    .putString(MediaMetadataCompat.METADATA_KEY_TITLE, currentTitle)
                    .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, currentArtist)
                    .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, currentAlbum)
                    .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, safeDur);

            if (currentArtworkBitmap != null) {
                meta.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, currentArtworkBitmap);
                meta.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, currentArtworkBitmap);
                meta.putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, currentArtworkBitmap);
            }
            mediaSession.setMetadata(meta.build());

            long actions = PlaybackStateCompat.ACTION_PLAY
                    | PlaybackStateCompat.ACTION_PAUSE
                    | PlaybackStateCompat.ACTION_PLAY_PAUSE
                    | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
                    | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
                    | PlaybackStateCompat.ACTION_SEEK_TO
                    | PlaybackStateCompat.ACTION_STOP;

            PlaybackStateCompat state = new PlaybackStateCompat.Builder()
                    .setActions(actions)
                    .setState(
                            currentIsPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                            computeLivePositionMs(),
                            currentIsPlaying ? 1.0f : 0.0f,
                            SystemClock.elapsedRealtime()
                    )
                    .build();
            mediaSession.setPlaybackState(state);
        } catch (Exception ignored) {
        }
    }

    private void updateWakeLock(boolean playing) {
        if (wakeLock == null) return;
        try {
            if (playing && !wakeLock.isHeld()) {
                wakeLock.acquire(30 * 60 * 1000L);
            } else if (!playing && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
        }
    }

    private void refreshForegroundNotification() {
        Notification notification = buildPlaybackNotification();
        if (!isInForeground) {
            if (!startMediaForegroundSafe(notification)) {
                return;
            }
        }
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIFICATION_ID, notification);
            }
        } catch (Exception ignored) {
        }
    }

    private boolean startMediaForegroundSafe(Notification notification) {
        try {
            startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
            isInForeground = true;
            return true;
        } catch (Exception ignored) {
            isInForeground = false;
            return false;
        }
    }

    private Notification buildPlaybackNotification() {
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                this,
                10,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        PendingIntent prevPi = buildServiceActionIntent(ACTION_CMD_PREV, 11);
        PendingIntent togglePi = buildServiceActionIntent(ACTION_CMD_TOGGLE, 12);
        PendingIntent nextPi = buildServiceActionIntent(ACTION_CMD_NEXT, 13);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_joefree)
                .setContentTitle(currentTitle)
                .setContentText(currentArtist)
                .setSubText(currentAlbum)
                .setContentIntent(contentIntent)
                .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setOngoing(currentIsPlaying)
                .setShowWhen(false)
                .setSilent(true)
                .setOnlyAlertOnce(true)
                .addAction(R.drawable.ic_media_prev, "上一首", prevPi)
                .addAction(
                        currentIsPlaying ? R.drawable.ic_media_pause : R.drawable.ic_media_play,
                        currentIsPlaying ? "暂停" : "播放",
                        togglePi
                )
                .addAction(R.drawable.ic_media_next, "下一首", nextPi);

        if (currentArtworkBitmap != null) {
            builder.setLargeIcon(currentArtworkBitmap);
        }
        if (mediaSession != null) {
            builder.setStyle(new MediaStyle()
                    .setMediaSession(mediaSession.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2));
        }

        return builder.build();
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

    private void createNotificationChannel() {
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "JoeFree 系统媒体播控",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        channel.setDescription("支持 vivo 原子岛、锁屏实时进度条与控制中心音乐卡片");
        channel.setShowBadge(false);
        channel.setSound(null, null);
        channel.enableVibration(false);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.createNotificationChannel(channel);
        }
    }

    @Nullable
    private Bitmap decodeDataUrlBitmap(@Nullable String dataUrl) {
        if (dataUrl == null || !dataUrl.startsWith("data:image/")) return null;
        if (dataUrl.startsWith("data:image/svg")) return null;
        int commaIdx = dataUrl.indexOf(',');
        if (commaIdx < 0) return null;
        try {
            byte[] bytes = Base64.decode(dataUrl.substring(commaIdx + 1), Base64.DEFAULT);
            if (bytes == null || bytes.length == 0) return null;
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (Exception ignored) {
            return null;
        }
    }

    private String safeStr(@Nullable String value, String fallback) {
        return (value != null && !value.trim().isEmpty()) ? value : fallback;
    }

    @Override
    public void onDestroy() {
        updateWakeLock(false);
        isInForeground = false;
        try {
            unregisterReceiver(becomingNoisyReceiver);
        } catch (Exception ignored) {
        }
        if (mediaSession != null) {
            try {
                mediaSession.setActive(false);
                mediaSession.release();
            } catch (Exception ignored) {
            }
            mediaSession = null;
        }
        super.onDestroy();
    }
}

package com.coda.musicplayer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Base64;

import androidx.annotation.Nullable;

/**
 * Android 10+ Framework 原生 MediaSession 前台媒体播放保活服务。
 * 直连 android.media.session.MediaSession + Notification.MediaStyle，
 * 100% 兼容小米 HyperOS / 华为 / OPPO / vivo / 原生安卓 SystemUI 媒体卡片：
 * - 完整显示锁屏 & 通知中心实时流动进度条并支持拖拽进度（METADATA_KEY_DURATION + ACTION_SEEK_TO）
 * - 使用矢量高清 VectorDrawable 图标（彻底告别锯齿马赛克按键）
 * - 绝不向系统抢占 AudioFocus，彻底避免与 WebView <audio> 发生声音焦点互杀
 */
public class CodaPlaybackService extends Service {
    public static final String CHANNEL_ID = "joefree_media_playback_channel";
    public static final int NOTIFICATION_ID = 4102;

    public static final String ACTION_SYNC_ALL = "com.coda.musicplayer.ACTION_SYNC_ALL";
    public static final String ACTION_SYNC_TRACK = "com.coda.musicplayer.ACTION_SYNC_TRACK";
    public static final String ACTION_SYNC_STATE = "com.coda.musicplayer.ACTION_SYNC_STATE";
    public static final String ACTION_CMD_PREV = "com.coda.musicplayer.CMD_PREV";
    public static final String ACTION_CMD_TOGGLE = "com.coda.musicplayer.CMD_TOGGLE";
    public static final String ACTION_CMD_NEXT = "com.coda.musicplayer.CMD_NEXT";

    private static volatile String pendingArtworkDataUrl = null;

    public static void setPendingArtwork(@Nullable String dataUrl) {
        pendingArtworkDataUrl = dataUrl;
    }

    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock;

    private String currentTitle = "Black";
    private String currentArtist = "G-DRAGON/JENNIE";
    private String currentAlbum = "JoeFree Music";
    private boolean currentIsPlaying = false;
    private long currentDurationMs = 204000L;
    private long basePositionMs = 0L;
    private long basePositionElapsedRealtimeMs = 0L;
    private Bitmap currentArtworkBitmap = null;
    private boolean isInForeground = false;

    private final BroadcastReceiver becomingNoisyReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                snapshotCurrentPosition();
                currentIsPlaying = false;
                updateWakeLock(false);
                CodaMediaPlugin.dispatchMediaAction("pause", -1);
                pushFrameworkMediaSession();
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

        mediaSession = new MediaSession(this, "JoeFreeMediaSession");
        mediaSession.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);

        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent sessionActivity = PendingIntent.getActivity(
                this,
                0,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        mediaSession.setSessionActivity(sessionActivity);

        mediaSession.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                snapshotCurrentPosition();
                currentIsPlaying = true;
                updateWakeLock(true);
                CodaMediaPlugin.dispatchMediaAction("play", -1);
                pushFrameworkMediaSession();
                refreshForegroundNotification();
            }

            @Override
            public void onPause() {
                snapshotCurrentPosition();
                currentIsPlaying = false;
                updateWakeLock(false);
                CodaMediaPlugin.dispatchMediaAction("pause", -1);
                pushFrameworkMediaSession();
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
                    pushFrameworkMediaSession();
                }
            }

            @Override
            public void onStop() {
                onPause();
            }
        });

        mediaSession.setActive(true);
        pushFrameworkMediaSession();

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

                Bitmap decoded = decodeDataUrlBitmap(pendingArtworkDataUrl);
                if (decoded != null) {
                    currentArtworkBitmap = decoded;
                }
                pushFrameworkMediaSession();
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
                pushFrameworkMediaSession();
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

    private void pushFrameworkMediaSession() {
        if (mediaSession == null) return;
        try {
            long safeDur = Math.max(1000L, currentDurationMs);
            MediaMetadata.Builder meta = new MediaMetadata.Builder()
                    .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle)
                    .putString(MediaMetadata.METADATA_KEY_ARTIST, currentArtist)
                    .putString(MediaMetadata.METADATA_KEY_ALBUM, currentAlbum)
                    .putLong(MediaMetadata.METADATA_KEY_DURATION, safeDur);
            if (currentArtworkBitmap != null) {
                meta.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, currentArtworkBitmap);
                meta.putBitmap(MediaMetadata.METADATA_KEY_ART, currentArtworkBitmap);
            }
            mediaSession.setMetadata(meta.build());

            long actions = PlaybackState.ACTION_PLAY
                    | PlaybackState.ACTION_PAUSE
                    | PlaybackState.ACTION_PLAY_PAUSE
                    | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                    | PlaybackState.ACTION_SKIP_TO_NEXT
                    | PlaybackState.ACTION_SEEK_TO
                    | PlaybackState.ACTION_STOP;

            PlaybackState state = new PlaybackState.Builder()
                    .setActions(actions)
                    .setState(
                            currentIsPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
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

        Notification.Action prevAction = new Notification.Action.Builder(
                Icon.createWithResource(this, R.drawable.ic_media_prev),
                "上一首",
                prevPi
        ).build();

        Notification.Action toggleAction = new Notification.Action.Builder(
                Icon.createWithResource(this, currentIsPlaying ? R.drawable.ic_media_pause : R.drawable.ic_media_play),
                currentIsPlaying ? "暂停" : "播放",
                togglePi
        ).build();

        Notification.Action nextAction = new Notification.Action.Builder(
                Icon.createWithResource(this, R.drawable.ic_media_next),
                "下一首",
                nextPi
        ).build();

        Notification.Builder builder = new Notification.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_joefree)
                .setContentTitle(currentTitle)
                .setContentText(currentArtist)
                .setSubText(currentAlbum)
                .setContentIntent(contentIntent)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(currentIsPlaying)
                .setOnlyAlertOnce(true)
                .setColorized(true)
                .addAction(prevAction)
                .addAction(toggleAction)
                .addAction(nextAction);

        if (currentArtworkBitmap != null) {
            builder.setLargeIcon(currentArtworkBitmap);
        }
        if (mediaSession != null) {
            builder.setStyle(new Notification.MediaStyle()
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
                "JoeFree 媒体播放",
                NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("提供锁屏进度条、通知中心媒体卡片与后台保活");
        channel.setShowBadge(false);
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

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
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

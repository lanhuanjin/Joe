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
import android.os.PowerManager;
import android.util.Base64;

import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.core.app.NotificationCompat;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.ForwardingPlayer;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;
import androidx.media3.session.MediaStyleNotificationHelper;

/**
 * Android 10+ 前台媒体保活与 MediaSession 控播服务。
 * 重要：本服务仅负责 MediaSession / 锁屏通知栏 / 蓝牙切歌 / 拔耳机暂停与息屏保活，
 * 绝不向系统抢占 AudioFocus，防止与 WebView <audio> 发生焦点互杀导致声音响一下就断。
 */
@OptIn(markerClass = UnstableApi.class)
public class CodaPlaybackService extends MediaSessionService {
    public static final String CHANNEL_ID = "joefree_media_playback_channel";
    public static final int NOTIFICATION_ID = 4102;

    public static final String ACTION_SYNC_ALL = "com.coda.musicplayer.ACTION_SYNC_ALL";
    public static final String ACTION_SYNC_TRACK = "com.coda.musicplayer.ACTION_SYNC_TRACK";
    public static final String ACTION_SYNC_STATE = "com.coda.musicplayer.ACTION_SYNC_STATE";
    public static final String ACTION_SET_VOLUME = "com.coda.musicplayer.ACTION_SET_VOLUME";
    public static final String ACTION_CMD_PREV = "com.coda.musicplayer.CMD_PREV";
    public static final String ACTION_CMD_TOGGLE = "com.coda.musicplayer.CMD_TOGGLE";
    public static final String ACTION_CMD_NEXT = "com.coda.musicplayer.CMD_NEXT";

    private static volatile String pendingArtworkDataUrl = null;

    public static void setPendingArtwork(@Nullable String dataUrl) {
        pendingArtworkDataUrl = dataUrl;
    }

    private ExoPlayer exoPlayer;
    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock;

    private String currentTitle = "Black";
    private String currentArtist = "G-DRAGON/JENNIE";
    private String currentAlbum = "JoeFree Music";
    private boolean currentIsPlaying = false;
    private Bitmap currentArtworkBitmap = null;
    private boolean isInForeground = false;

    private final BroadcastReceiver becomingNoisyReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                currentIsPlaying = false;
                updateWakeLock(false);
                CodaMediaPlugin.dispatchMediaAction("pause", -1);
                refreshForegroundNotification();
            }
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();

        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "JoeFree::PlaybackWakeLock");
                wakeLock.setReferenceCounted(false);
            }
        } catch (Exception ignored) {
        }

        // 关键修复：handleAudioFocus 必须设为 false，避免抢占 WebView <audio> 的音频焦点导致瞬间静音
        AudioAttributes audioAttributes = new AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                .build();

        exoPlayer = new ExoPlayer.Builder(this)
                .setAudioAttributes(audioAttributes, false)
                .setHandleAudioBecomingNoisy(false)
                .build();

        ForwardingPlayer bridgePlayer = new ForwardingPlayer(exoPlayer) {
            @Override
            public void play() {
                currentIsPlaying = true;
                updateWakeLock(true);
                CodaMediaPlugin.dispatchMediaAction("play", -1);
                refreshForegroundNotification();
            }

            @Override
            public void pause() {
                currentIsPlaying = false;
                updateWakeLock(false);
                CodaMediaPlugin.dispatchMediaAction("pause", -1);
                refreshForegroundNotification();
            }

            @Override
            public void seekToNext() {
                CodaMediaPlugin.dispatchMediaAction("next", -1);
            }

            @Override
            public void seekToPrevious() {
                CodaMediaPlugin.dispatchMediaAction("prev", -1);
            }

            @Override
            public void seekTo(long positionMs) {
                CodaMediaPlugin.dispatchMediaAction("seek", positionMs);
            }

            @Override
            public boolean isPlaying() {
                return currentIsPlaying;
            }

            @Override
            public int getPlaybackState() {
                return Player.STATE_READY;
            }
        };

        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent sessionActivity = PendingIntent.getActivity(
                this,
                0,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        mediaSession = new MediaSession.Builder(this, bridgePlayer)
                .setSessionActivity(sessionActivity)
                .build();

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
        super.onStartCommand(intent, flags, startId);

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
                if (intent.hasExtra("isPlaying")) {
                    currentIsPlaying = intent.getBooleanExtra("isPlaying", currentIsPlaying);
                    updateWakeLock(currentIsPlaying);
                }
                String artworkData = pendingArtworkDataUrl;
                String trackId = safeStr(intent.getStringExtra("id"), "joefree-track");
                Bitmap decoded = decodeDataUrlBitmap(artworkData);
                if (decoded != null) {
                    currentArtworkBitmap = decoded;
                }
                updateSessionMetadata(trackId, currentTitle, currentArtist, currentAlbum, artworkData);
                refreshForegroundNotification();
            } else if (ACTION_SYNC_STATE.equals(action)) {
                currentIsPlaying = intent.getBooleanExtra("isPlaying", false);
                updateWakeLock(currentIsPlaying);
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

    private void updateSessionMetadata(String id, String title, String artist, String album,
                                       @Nullable String artworkDataUrl) {
        if (exoPlayer == null) return;
        try {
            MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                    .setTitle(title)
                    .setArtist(artist)
                    .setAlbumTitle(album);

            byte[] artworkBytes = decodeDataUrlBytes(artworkDataUrl);
            if (artworkBytes != null && artworkBytes.length > 0) {
                metaBuilder.setArtworkData(artworkBytes, MediaMetadata.PICTURE_TYPE_FRONT_COVER);
            }

            MediaItem item = new MediaItem.Builder()
                    .setMediaId(id)
                    .setMediaMetadata(metaBuilder.build())
                    .build();
            exoPlayer.setMediaItem(item);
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
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(currentTitle)
                .setContentText(currentArtist)
                .setSubText(currentAlbum)
                .setContentIntent(contentIntent)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(currentIsPlaying)
                .setOnlyAlertOnce(true)
                .addAction(android.R.drawable.ic_media_previous, "上一首", prevPi)
                .addAction(
                        currentIsPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                        currentIsPlaying ? "暂停" : "播放",
                        togglePi
                )
                .addAction(android.R.drawable.ic_media_next, "下一首", nextPi);

        if (currentArtworkBitmap != null) {
            builder.setLargeIcon(currentArtworkBitmap);
        }
        if (mediaSession != null) {
            try {
                builder.setStyle(new MediaStyleNotificationHelper.MediaStyle(mediaSession)
                        .setShowActionsInCompactView(0, 1, 2));
            } catch (Exception ignored) {
            }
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
                "JoeFree 后台音乐播放",
                NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("提供锁屏控播、通知栏切歌与息屏后台保活");
        channel.setShowBadge(false);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.createNotificationChannel(channel);
        }
    }

    @Nullable
    private byte[] decodeDataUrlBytes(@Nullable String dataUrl) {
        if (dataUrl == null || !dataUrl.startsWith("data:image/")) return null;
        if (dataUrl.startsWith("data:image/svg")) return null;
        int commaIdx = dataUrl.indexOf(',');
        if (commaIdx < 0) return null;
        try {
            return Base64.decode(dataUrl.substring(commaIdx + 1), Base64.DEFAULT);
        } catch (Exception ignored) {
            return null;
        }
    }

    @Nullable
    private Bitmap decodeDataUrlBitmap(@Nullable String dataUrl) {
        byte[] bytes = decodeDataUrlBytes(dataUrl);
        if (bytes == null || bytes.length == 0) return null;
        try {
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
    public MediaSession onGetSession(MediaSession.ControllerInfo controllerInfo) {
        return mediaSession;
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

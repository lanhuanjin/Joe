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
import android.net.Uri;
import android.os.Build;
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

@OptIn(markerClass = UnstableApi.class)
public class CodaPlaybackService extends MediaSessionService {
    public static final String CHANNEL_ID = "coda_media_playback_channel";
    public static final int NOTIFICATION_ID = 4102;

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
    private AudioManager audioManager;

    private String currentTitle = "Black";
    private String currentArtist = "G-DRAGON/JENNIE";
    private String currentAlbum = "Coda Music";
    private boolean currentIsPlaying = false;
    private Bitmap currentArtworkBitmap = null;

    private final BroadcastReceiver becomingNoisyReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                // 拔出耳机或蓝牙断开时自动暂停，防止公放尴尬
                currentIsPlaying = false;
                if (exoPlayer != null && exoPlayer.isPlaying()) {
                    exoPlayer.pause();
                }
                CodaMediaPlugin.dispatchMediaAction("pause", -1);
                refreshForegroundNotification();
            }
        }
    };

    private final AudioManager.OnAudioFocusChangeListener focusChangeListener = focusChange -> {
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS
                || focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            currentIsPlaying = false;
            if (exoPlayer != null && exoPlayer.isPlaying()) {
                exoPlayer.pause();
            }
            CodaMediaPlugin.dispatchMediaAction("pause", -1);
            refreshForegroundNotification();
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);

        // 配置 Media3 ExoPlayer：AudioFocus 自动管理 + 拔耳机暂停 + 网络/唤醒锁防息屏断播
        AudioAttributes audioAttributes = new AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                .build();

        exoPlayer = new ExoPlayer.Builder(this)
                .setAudioAttributes(audioAttributes, true)
                .setHandleAudioBecomingNoisy(true)
                .setWakeMode(C.WAKE_MODE_NETWORK)
                .build();

        // 转发媒体按钮事件到前端 WebView（统一通知栏 / 锁屏 / 蓝牙 / 原生灵动岛控制）
        ForwardingPlayer bridgePlayer = new ForwardingPlayer(exoPlayer) {
            @Override
            public void play() {
                currentIsPlaying = true;
                requestBasicAudioFocus();
                CodaMediaPlugin.dispatchMediaAction("play", -1);
                refreshForegroundNotification();
            }

            @Override
            public void pause() {
                currentIsPlaying = false;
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
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(becomingNoisyReceiver, noisyFilter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(becomingNoisyReceiver, noisyFilter);
        }

        startMediaForeground(buildPlaybackNotification());
    }

    @Override
    public int onStartCommand(@Nullable Intent intent, int flags, int startId) {
        super.onStartCommand(intent, flags, startId);
        if (intent != null && intent.getAction() != null) {
            String action = intent.getAction();
            if (ACTION_SYNC_TRACK.equals(action)) {
                currentTitle = safeStr(intent.getStringExtra("title"), currentTitle);
                currentArtist = safeStr(intent.getStringExtra("artist"), currentArtist);
                currentAlbum = safeStr(intent.getStringExtra("album"), "Coda Music");
                String artworkData = pendingArtworkDataUrl;
                String audioUrl = intent.getStringExtra("audioUrl");
                String trackId = safeStr(intent.getStringExtra("id"), "coda-track");
                currentArtworkBitmap = decodeDataUrlBitmap(artworkData);
                updateExoMediaItem(trackId, currentTitle, currentArtist, currentAlbum, audioUrl, artworkData);
                refreshForegroundNotification();
            } else if (ACTION_SYNC_STATE.equals(action)) {
                currentIsPlaying = intent.getBooleanExtra("isPlaying", false);
                if (currentIsPlaying) {
                    requestBasicAudioFocus();
                }
                refreshForegroundNotification();
            } else if (ACTION_SET_VOLUME.equals(action)) {
                float vol = intent.getFloatExtra("volume", 1.0f);
                if (exoPlayer != null) {
                    exoPlayer.setVolume(Math.max(0f, Math.min(1f, vol)));
                }
            } else if (ACTION_CMD_PREV.equals(action)) {
                CodaMediaPlugin.dispatchMediaAction("prev", -1);
            } else if (ACTION_CMD_TOGGLE.equals(action)) {
                CodaMediaPlugin.dispatchMediaAction("toggle", -1);
            } else if (ACTION_CMD_NEXT.equals(action)) {
                CodaMediaPlugin.dispatchMediaAction("next", -1);
            }
        }
        return START_STICKY;
    }

    private void updateExoMediaItem(String id, String title, String artist, String album,
                                    @Nullable String audioUrl, @Nullable String artworkDataUrl) {
        if (exoPlayer == null) return;
        MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                .setTitle(title)
                .setArtist(artist)
                .setAlbumTitle(album);

        byte[] artworkBytes = decodeDataUrlBytes(artworkDataUrl);
        if (artworkBytes != null && artworkBytes.length > 0) {
            metaBuilder.setArtworkData(artworkBytes, MediaMetadata.PICTURE_TYPE_FRONT_COVER);
        }

        MediaItem.Builder itemBuilder = new MediaItem.Builder()
                .setMediaId(id)
                .setMediaMetadata(metaBuilder.build());
        if (audioUrl != null && !audioUrl.isEmpty() && audioUrl.startsWith("http")) {
            itemBuilder.setUri(Uri.parse(audioUrl));
        }
        exoPlayer.setMediaItem(itemBuilder.build());
    }

    @SuppressWarnings("deprecation")
    private void requestBasicAudioFocus() {
        if (audioManager == null) return;
        try {
            audioManager.requestAudioFocus(
                    focusChangeListener,
                    AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN
            );
        } catch (Exception ignored) {
        }
    }

    private void refreshForegroundNotification() {
        Notification notification = buildPlaybackNotification();
        startMediaForeground(notification);
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(NOTIFICATION_ID, notification);
        }
    }

    private void startMediaForeground(Notification notification) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                        NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                );
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
        } catch (Exception ignored) {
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
            builder.setStyle(new MediaStyleNotificationHelper.MediaStyle(mediaSession)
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
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Coda 后台音乐播放",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("提供锁屏控播、通知栏切歌与系统灵动岛歌曲信息");
            channel.setShowBadge(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    @Nullable
    private byte[] decodeDataUrlBytes(@Nullable String dataUrl) {
        if (dataUrl == null || !dataUrl.startsWith("data:image/")) return null;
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
        try {
            unregisterReceiver(becomingNoisyReceiver);
        } catch (Exception ignored) {
        }
        if (mediaSession != null) {
            mediaSession.release();
            mediaSession = null;
        }
        if (exoPlayer != null) {
            exoPlayer.release();
            exoPlayer = null;
        }
        super.onDestroy();
    }
}

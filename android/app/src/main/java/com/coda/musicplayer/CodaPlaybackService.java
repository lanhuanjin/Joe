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
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Base64;

import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.core.app.NotificationCompat;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.PlaybackParameters;
import androidx.media3.common.Player;
import androidx.media3.common.SimpleBasePlayer;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;
import androidx.media3.session.MediaStyleNotificationHelper;

import com.google.common.util.concurrent.Futures;
import com.google.common.util.concurrent.ListenableFuture;

import java.util.Collections;

/**
 * Android 10+ 前台媒体保活与标准 Media3 SimpleBasePlayer 锁屏/通知中心控播服务。
 * - 使用 SimpleBasePlayer 完整上报 durationUs、实时流动 positionMs 与 COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM，
 *   让安卓锁屏与下拉通知中心完整显示音乐进度条并支持锁屏直接拖拽进度；
 * - 绝不向系统抢占 AudioFocus，彻底避免与 WebView <audio> 发生焦点冲突导致无声。
 */
@OptIn(markerClass = UnstableApi.class)
public class CodaPlaybackService extends MediaSessionService {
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

    private JoeFreeMediaPlayer bridgePlayer;
    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock;

    private String currentTrackId = "joefree-track";
    private String currentTitle = "Black";
    private String currentArtist = "G-DRAGON/JENNIE";
    private String currentAlbum = "JoeFree Music";
    private boolean currentIsPlaying = false;
    private long currentDurationMs = 204000L;
    private long basePositionMs = 0L;
    private long basePositionElapsedRealtimeMs = 0L;
    private byte[] currentArtworkBytes = null;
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
                notifySessionStateChanged();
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

    private final class JoeFreeMediaPlayer extends SimpleBasePlayer {
        JoeFreeMediaPlayer(Looper looper) {
            super(looper);
        }

        void pushStateUpdate() {
            invalidateState();
        }

        @Override
        protected State getState() {
            Player.Commands commands = new Player.Commands.Builder()
                    .addAll(
                            Player.COMMAND_PLAY_PAUSE,
                            Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM,
                            Player.COMMAND_SEEK_TO_NEXT,
                            Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM,
                            Player.COMMAND_SEEK_TO_PREVIOUS,
                            Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM,
                            Player.COMMAND_GET_CURRENT_MEDIA_ITEM,
                            Player.COMMAND_GET_METADATA,
                            Player.COMMAND_GET_TIMELINE
                    )
                    .build();

            MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                    .setTitle(currentTitle)
                    .setArtist(currentArtist)
                    .setAlbumTitle(currentAlbum);
            if (currentArtworkBytes != null && currentArtworkBytes.length > 0) {
                metaBuilder.setArtworkData(currentArtworkBytes, MediaMetadata.PICTURE_TYPE_FRONT_COVER);
            }
            MediaMetadata metadata = metaBuilder.build();

            MediaItem mediaItem = new MediaItem.Builder()
                    .setMediaId(currentTrackId)
                    .setMediaMetadata(metadata)
                    .build();

            long safeDurationUs = Math.max(1000L, currentDurationMs) * 1000L;
            MediaItemData itemData = new MediaItemData.Builder(currentTrackId)
                    .setMediaItem(mediaItem)
                    .setMediaMetadata(metadata)
                    .setDurationUs(safeDurationUs)
                    .setIsSeekable(true)
                    .build();

            return new State.Builder()
                    .setAvailableCommands(commands)
                    .setPlayWhenReady(currentIsPlaying, Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST)
                    .setPlaybackState(Player.STATE_READY)
                    .setPlaybackParameters(PlaybackParameters.DEFAULT)
                    .setPlaylist(Collections.singletonList(itemData))
                    .setPlaylistMetadata(metadata)
                    .setCurrentMediaItemIndex(0)
                    .setContentPositionMs(() -> computeLivePositionMs())
                    .build();
        }

        @Override
        protected ListenableFuture<?> handleSetPlayWhenReady(boolean playWhenReady) {
            snapshotCurrentPosition();
            currentIsPlaying = playWhenReady;
            updateWakeLock(playWhenReady);
            CodaMediaPlugin.dispatchMediaAction(playWhenReady ? "play" : "pause", -1);
            refreshForegroundNotification();
            return Futures.immediateVoidFuture();
        }

        @Override
        protected ListenableFuture<?> handleSeek(int mediaItemIndex, long positionMs, int seekCommand) {
            if (seekCommand == Player.COMMAND_SEEK_TO_NEXT || seekCommand == Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM) {
                CodaMediaPlugin.dispatchMediaAction("next", -1);
            } else if (seekCommand == Player.COMMAND_SEEK_TO_PREVIOUS || seekCommand == Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM) {
                CodaMediaPlugin.dispatchMediaAction("prev", -1);
            } else if (positionMs >= 0L) {
                basePositionMs = currentDurationMs > 0L ? Math.min(positionMs, currentDurationMs) : positionMs;
                basePositionElapsedRealtimeMs = SystemClock.elapsedRealtime();
                CodaMediaPlugin.dispatchMediaAction("seek", basePositionMs);
            }
            return Futures.immediateVoidFuture();
        }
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

        bridgePlayer = new JoeFreeMediaPlayer(Looper.getMainLooper());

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
                currentTrackId = safeStr(intent.getStringExtra("id"), currentTrackId);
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

                String artworkData = pendingArtworkDataUrl;
                byte[] decodedBytes = decodeDataUrlBytes(artworkData);
                if (decodedBytes != null && decodedBytes.length > 0) {
                    currentArtworkBytes = decodedBytes;
                    try {
                        Bitmap bmp = BitmapFactory.decodeByteArray(decodedBytes, 0, decodedBytes.length);
                        if (bmp != null) currentArtworkBitmap = bmp;
                    } catch (Exception ignored) {
                    }
                }
                notifySessionStateChanged();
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
                notifySessionStateChanged();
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

    private void notifySessionStateChanged() {
        if (bridgePlayer != null) {
            try {
                bridgePlayer.pushStateUpdate();
            } catch (Exception ignored) {
            }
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
        channel.setDescription("提供锁屏进度条、通知中心控播与息屏后台保活");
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
        bridgePlayer = null;
        super.onDestroy();
    }
}

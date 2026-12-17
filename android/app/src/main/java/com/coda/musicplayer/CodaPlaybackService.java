package com.coda.musicplayer;

import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.ForwardingPlayer;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.session.DefaultMediaNotificationProvider;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;

/**
 * 真正的 Android 10–16 原生 Media3 ExoPlayer + MediaSessionService 音频播放引擎：
 * - 显式调用 addSession(mediaSession) + onUpdateNotification(mediaSession, true)，
 *   100% 确保 Media3 MediaNotificationManager 接管并立刻显示 Android 13–16 标准居中大媒体卡片 + 实时进度条 + vivo 原子岛
 * - 支持跨协议 HTTP/HTTPS 重定向流，原生硬件解码，息屏不断播
 */
@OptIn(markerClass = UnstableApi.class)
public class CodaPlaybackService extends MediaSessionService {
    public static final String CHANNEL_ID = "joefree_media3_playback_channel";

    public static final String ACTION_PLAY_URL = "com.coda.musicplayer.ACTION_PLAY_URL";
    public static final String ACTION_SET_PLAYING = "com.coda.musicplayer.ACTION_SET_PLAYING";
    public static final String ACTION_SEEK_TO = "com.coda.musicplayer.ACTION_SEEK_TO";
    public static final String ACTION_SET_VOLUME = "com.coda.musicplayer.ACTION_SET_VOLUME";
    public static final String ACTION_STOP = "com.coda.musicplayer.ACTION_STOP";

    private ExoPlayer exoPlayer;
    private MediaSession mediaSession;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private String currentTrackId = "";
    private boolean tickRunning = false;

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!tickRunning || exoPlayer == null) return;
            pushTickToFrontend(false, "");
            if (exoPlayer.isPlaying() || exoPlayer.getPlaybackState() == Player.STATE_BUFFERING) {
                mainHandler.postDelayed(this, 250);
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

    private void pushTickToFrontend(boolean ended, String errorMsg) {
        if (exoPlayer == null) return;
        long pos = Math.max(0L, exoPlayer.getCurrentPosition());
        long rawDur = exoPlayer.getDuration();
        long dur = (rawDur != C.TIME_UNSET && rawDur > 0L) ? rawDur : 0L;
        boolean playing = exoPlayer.isPlaying() || (exoPlayer.getPlayWhenReady() && exoPlayer.getPlaybackState() == Player.STATE_BUFFERING);
        CodaMediaPlugin.dispatchPlaybackTick(currentTrackId, playing, pos, dur, ended, errorMsg);
    }

    @Override
    public void onCreate() {
        super.onCreate();

        DefaultMediaNotificationProvider notifProvider = new DefaultMediaNotificationProvider.Builder(this)
                .setChannelId(CHANNEL_ID)
                .build();
        notifProvider.setSmallIcon(R.drawable.ic_stat_joefree);
        setMediaNotificationProvider(notifProvider);

        DefaultHttpDataSource.Factory httpFactory = new DefaultHttpDataSource.Factory()
                .setUserAgent("Mozilla/5.0 (Linux; Android 15; Mobile) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36")
                .setConnectTimeoutMs(12000)
                .setReadTimeoutMs(15000)
                .setAllowCrossProtocolRedirects(true);

        AudioAttributes audioAttributes = new AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                .build();

        exoPlayer = new ExoPlayer.Builder(this)
                .setMediaSourceFactory(new DefaultMediaSourceFactory(httpFactory))
                .setAudioAttributes(audioAttributes, true)
                .setHandleAudioBecomingNoisy(true)
                .setWakeMode(C.WAKE_MODE_NETWORK)
                .build();

        exoPlayer.addListener(new Player.Listener() {
            @Override
            public void onIsPlayingChanged(boolean isPlaying) {
                if (isPlaying) {
                    ensureTickRunning();
                    if (mediaSession != null) {
                        try { onUpdateNotification(mediaSession, true); } catch (Exception ignored) {}
                    }
                }
                pushTickToFrontend(false, "");
            }

            @Override
            public void onPlaybackStateChanged(int playbackState) {
                if (playbackState == Player.STATE_READY) {
                    pushTickToFrontend(false, "");
                    if (exoPlayer.isPlaying()) {
                        ensureTickRunning();
                        if (mediaSession != null) {
                            try { onUpdateNotification(mediaSession, true); } catch (Exception ignored) {}
                        }
                    }
                } else if (playbackState == Player.STATE_ENDED) {
                    tickRunning = false;
                    pushTickToFrontend(true, "");
                }
            }

            @Override
            public void onPositionDiscontinuity(@NonNull Player.PositionInfo oldPosition,
                                                @NonNull Player.PositionInfo newPosition,
                                                int reason) {
                pushTickToFrontend(false, "");
            }

            @Override
            public void onPlayerError(@NonNull PlaybackException error) {
                tickRunning = false;
                pushTickToFrontend(false, error.getMessage() != null ? error.getMessage() : "Playback error");
            }
        });

        ForwardingPlayer sessionPlayer = new ForwardingPlayer(exoPlayer) {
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
            public boolean hasNextMediaItem() {
                return true;
            }

            @Override
            public boolean hasPreviousMediaItem() {
                return true;
            }

            @Override
            public void seekToNext() {
                CodaMediaPlugin.dispatchMediaAction("next", -1);
            }

            @Override
            public void seekToNextMediaItem() {
                CodaMediaPlugin.dispatchMediaAction("next", -1);
            }

            @Override
            public void seekToPrevious() {
                CodaMediaPlugin.dispatchMediaAction("prev", -1);
            }

            @Override
            public void seekToPreviousMediaItem() {
                CodaMediaPlugin.dispatchMediaAction("prev", -1);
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

        mediaSession = new MediaSession.Builder(this, sessionPlayer)
                .setSessionActivity(sessionActivity)
                .build();

        // 关键修复：显式将 mediaSession 注册进 MediaSessionService，确保 MediaNotificationManager 立即激活并渲染通知与原子岛！
        addSession(mediaSession);
    }

    @Override
    public int onStartCommand(@Nullable Intent intent, int flags, int startId) {
        if (intent != null && intent.getAction() != null && exoPlayer != null) {
            String action = intent.getAction();
            if (ACTION_PLAY_URL.equals(action)) {
                String url = intent.getStringExtra("url");
                if (url != null && url.startsWith("http")) {
                    currentTrackId = safeStr(intent.getStringExtra("id"), "joefree-track");
                    String title = safeStr(intent.getStringExtra("title"), "JoeFree");
                    String artist = safeStr(intent.getStringExtra("artist"), "");
                    String album = safeStr(intent.getStringExtra("album"), "JoeFree Music");
                    String artworkUrl = intent.getStringExtra("artwork");
                    long startPosMs = intent.getLongExtra("startPositionMs", 0L);
                    float vol = intent.getFloatExtra("volume", 1.0f);

                    MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                            .setTitle(title)
                            .setArtist(artist)
                            .setAlbumTitle(album)
                            .setDisplayTitle(title);
                    if (artworkUrl != null && artworkUrl.startsWith("http")) {
                        metaBuilder.setArtworkUri(Uri.parse(artworkUrl));
                    }

                    MediaItem item = new MediaItem.Builder()
                            .setMediaId(currentTrackId)
                            .setUri(Uri.parse(url))
                            .setMediaMetadata(metaBuilder.build())
                            .build();

                    exoPlayer.setVolume(Math.max(0f, Math.min(1f, vol)));
                    exoPlayer.setMediaItem(item, Math.max(0L, startPosMs));
                    exoPlayer.prepare();
                    exoPlayer.setPlayWhenReady(true);
                    ensureTickRunning();
                    if (mediaSession != null) {
                        try { onUpdateNotification(mediaSession, true); } catch (Exception ignored) {}
                    }
                }
            } else if (ACTION_SET_PLAYING.equals(action)) {
                boolean playing = intent.getBooleanExtra("isPlaying", false);
                exoPlayer.setPlayWhenReady(playing);
                if (playing) ensureTickRunning();
                if (mediaSession != null) {
                    try { onUpdateNotification(mediaSession, playing); } catch (Exception ignored) {}
                }
                pushTickToFrontend(false, "");
            } else if (ACTION_SEEK_TO.equals(action)) {
                long posMs = intent.getLongExtra("positionMs", 0L);
                exoPlayer.seekTo(Math.max(0L, posMs));
                pushTickToFrontend(false, "");
            } else if (ACTION_SET_VOLUME.equals(action)) {
                float vol = intent.getFloatExtra("volume", 1.0f);
                exoPlayer.setVolume(Math.max(0f, Math.min(1f, vol)));
            } else if (ACTION_STOP.equals(action)) {
                tickRunning = false;
                exoPlayer.pause();
                exoPlayer.stop();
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
        if (exoPlayer == null || !exoPlayer.getPlayWhenReady()) {
            stopSelf();
        }
    }

    @Override
    public void onDestroy() {
        tickRunning = false;
        mainHandler.removeCallbacks(tickRunnable);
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

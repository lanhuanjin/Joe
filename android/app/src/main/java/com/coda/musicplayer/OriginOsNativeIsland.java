package com.coda.musicplayer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.widget.RemoteViews;

import androidx.annotation.DrawableRes;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.drawable.DrawableCompat;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import rikka.shizuku.Shizuku;

/**
 * vivo OriginOS 6 (Android 16) 真·系统原生原子岛控制器（SuperX 协议）：
 * - 非悬浮窗伪装！直接下发 vivo OriginOS SuperX 实况胶囊与展开岛通知
 * - 首次通过 Shizuku 一次注册即可跨重启永久生效（日常听歌无需保持 Shizuku 运行）
 * - 严格遵守双色 waveColor 不变量，并共享通知组避免通知栏出现重复卡片
 */
public class OriginOsNativeIsland {
    public static final int NOTIFICATION_ID = 0x4A4F4549; // "JOEI"
    public static final String CHANNEL_ID = "joefree_originos_superx_island";
    public static final String NOTIFICATION_GROUP = "joefree_originos_playback";
    private static final String SYSTEM_TAG = "VIVO_SUPERX_TAG";
    private static final String PREF_KEY_ENABLED = "originos_superx_enabled";
    private static final String PREF_KEY_REGISTERED = "originos_superx_registered";

    private static final ExecutorService SHIZUKU_EXEC = Executors.newSingleThreadExecutor();
    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());

    public interface ShizukuResultCallback {
        void onResult(boolean ok, String reason);
    }

    private final Context appContext;
    private final NotificationManager notifManager;
    private final String scene;
    private int node = 0;
    private String lastTrackId = "";
    private boolean lastPlaying = false;
    private boolean hasPosted = false;

    public OriginOsNativeIsland(Context ctx) {
        this.appContext = ctx.getApplicationContext();
        this.notifManager = (NotificationManager) appContext.getSystemService(Context.NOTIFICATION_SERVICE);
        this.scene = "JOEFREE_MEDIA_" + appContext.getPackageName();
    }

    public static boolean isSupportedOriginOsDevice() {
        return CodaPlaybackService.isVivoOrIqooDevice() && Build.VERSION.SDK_INT >= 35;
    }

    public static boolean isEnabled(Context ctx) {
        try {
            SharedPreferences sp = ctx.getSharedPreferences(CodaPlaybackService.PREFS_NAME, Context.MODE_PRIVATE);
            return sp.getBoolean(PREF_KEY_ENABLED, false);
        } catch (Exception e) {
            return false;
        }
    }

    public static boolean isRegistered(Context ctx) {
        try {
            SharedPreferences sp = ctx.getSharedPreferences(CodaPlaybackService.PREFS_NAME, Context.MODE_PRIVATE);
            return sp.getBoolean(PREF_KEY_REGISTERED, false);
        } catch (Exception e) {
            return false;
        }
    }

    public static void setEnabledPref(Context ctx, boolean enabled, boolean registered) {
        try {
            SharedPreferences.Editor ed = ctx.getSharedPreferences(CodaPlaybackService.PREFS_NAME, Context.MODE_PRIVATE).edit();
            ed.putBoolean(PREF_KEY_ENABLED, enabled);
            if (registered) ed.putBoolean(PREF_KEY_REGISTERED, true);
            ed.apply();
        } catch (Exception ignored) {
        }
    }

    public static boolean isShizukuAvailable() {
        try {
            return Shizuku.pingBinder();
        } catch (Throwable t) {
            return false;
        }
    }

    public static boolean hasShizukuPermission() {
        try {
            if (!Shizuku.pingBinder()) return false;
            return Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED;
        } catch (Throwable t) {
            return false;
        }
    }

    public static void registerViaShizuku(final Context ctx, final boolean enable, final ShizukuResultCallback cb) {
        final Context appCtx = ctx.getApplicationContext();
        if (!isSupportedOriginOsDevice()) {
            cb.onResult(false, "仅支持 vivo / iQOO OriginOS (Android 15/16) 机型");
            return;
        }
        if (!isShizukuAvailable()) {
            cb.onResult(false, "未检测到运行中的 Shizuku 服务：请先在手机安装并启动 Shizuku（无线调试启动，免 Root），再回来一键激活系统原生原子岛");
            return;
        }
        if (!hasShizukuPermission()) {
            try {
                final Shizuku.OnRequestPermissionResultListener listener = new Shizuku.OnRequestPermissionResultListener() {
                    @Override
                    public void onRequestPermissionResult(int requestCode, int grantResult) {
                        if (requestCode != 1601) return;
                        Shizuku.removeRequestPermissionResultListener(this);
                        if (grantResult == PackageManager.PERMISSION_GRANTED) {
                            bindAndInvokeShizuku(appCtx, enable, cb);
                        } else {
                            cb.onResult(false, "未授予 Shizuku 权限，无法注册 vivo 系统原子岛白名单");
                        }
                    }
                };
                Shizuku.addRequestPermissionResultListener(listener);
                Shizuku.requestPermission(1601);
            } catch (Throwable t) {
                cb.onResult(false, "请求 Shizuku 权限异常：" + t.getMessage());
            }
            return;
        }
        bindAndInvokeShizuku(appCtx, enable, cb);
    }

    private static void bindAndInvokeShizuku(final Context appCtx, final boolean enable, final ShizukuResultCallback cb) {
        final boolean[] settled = {false};
        final Runnable timeoutTask = () -> {
            if (!settled[0]) {
                settled[0] = true;
                cb.onResult(false, "连接 Shizuku 服务超时，请确认 Shizuku 正在运行");
            }
        };
        MAIN_HANDLER.postDelayed(timeoutTask, 12000L);

        final Shizuku.UserServiceArgs args = new Shizuku.UserServiceArgs(
                new ComponentName(appCtx.getPackageName(), OriginIslandShizukuService.class.getName())
        )
                .tag("joefree_origin_island")
                .daemon(false)
                .processNameSuffix("origin_shell")
                .debuggable(false)
                .version(2);

        final ServiceConnection conn = new ServiceConnection() {
            @Override
            public void onServiceConnected(ComponentName name, IBinder binder) {
                SHIZUKU_EXEC.execute(() -> {
                    boolean sceneOk = false;
                    boolean walkmanOk = false;
                    try {
                        IOriginIslandService svc = IOriginIslandService.Stub.asInterface(binder);
                        if (svc != null) {
                            sceneOk = svc.setOriginOsMediaIslandScene(appCtx.getPackageName(), enable);
                            walkmanOk = svc.setVivoAtomWalkmanWhitelist(appCtx.getPackageName(), enable);
                        }
                    } catch (Throwable ignored) {
                    } finally {
                        try { Shizuku.unbindUserService(args, this, true); } catch (Throwable ignored) {}
                    }
                    final boolean finalOk = sceneOk || walkmanOk;
                    MAIN_HANDLER.post(() -> {
                        MAIN_HANDLER.removeCallbacks(timeoutTask);
                        if (settled[0]) return;
                        settled[0] = true;
                        if (finalOk) {
                            setEnabledPref(appCtx, enable, true);
                            cb.onResult(true, enable
                                    ? "已通过 Shizuku 成功注册 vivo 系统原生原子岛 + 原子随身听（重启手机后持久有效）！"
                                    : "已关闭 vivo 系统原生原子岛注册");
                        } else {
                            cb.onResult(false, "系统拒绝写入 SuperX 场景，请确认系统「设置 → 通知与状态栏 → 原子岛」总开关已打开");
                        }
                    });
                });
            }

            @Override
            public void onServiceDisconnected(ComponentName name) {
            }
        };

        MAIN_HANDLER.post(() -> {
            try {
                Shizuku.bindUserService(args, conn);
            } catch (Throwable t) {
                MAIN_HANDLER.removeCallbacks(timeoutTask);
                if (!settled[0]) {
                    settled[0] = true;
                    cb.onResult(false, "绑定 Shizuku 失败：" + t.getMessage());
                }
            }
        });
    }

    /**
     * 「用完自动关」：经 Shizuku shell 身份关闭无线调试（可选同时关闭开发者选项 / USB 调试）。
     */
    public static void restoreDeveloperStateViaShizuku(final Context ctx, final boolean disableDev, final ShizukuResultCallback cb) {
        final Context appCtx = ctx.getApplicationContext();
        if (!isShizukuAvailable()) {
            cb.onResult(false, "Shizuku 已停止，无需关闭（若无线调试仍开着，请手动关闭）");
            return;
        }
        if (!hasShizukuPermission()) {
            cb.onResult(false, "未授予 Shizuku 权限，无法自动关闭调试开关");
            return;
        }
        final boolean[] settled = {false};
        final Runnable timeoutTask = () -> {
            if (!settled[0]) {
                settled[0] = true;
                cb.onResult(false, "连接 Shizuku 超时，请手动关闭无线调试");
            }
        };
        MAIN_HANDLER.postDelayed(timeoutTask, 10000L);
        final Shizuku.UserServiceArgs args = new Shizuku.UserServiceArgs(
                new ComponentName(appCtx.getPackageName(), OriginIslandShizukuService.class.getName())
        )
                .tag("joefree_origin_island")
                .daemon(false)
                .processNameSuffix("origin_shell")
                .debuggable(false)
                .version(2);
        final ServiceConnection conn = new ServiceConnection() {
            @Override
            public void onServiceConnected(ComponentName name, IBinder binder) {
                SHIZUKU_EXEC.execute(() -> {
                    boolean ok = false;
                    try {
                        IOriginIslandService svc = IOriginIslandService.Stub.asInterface(binder);
                        if (svc != null) ok = svc.restoreDeveloperState(disableDev);
                    } catch (Throwable ignored) {
                    }
                    final boolean finalOk = ok;
                    MAIN_HANDLER.post(() -> {
                        MAIN_HANDLER.removeCallbacks(timeoutTask);
                        if (settled[0]) return;
                        settled[0] = true;
                        cb.onResult(finalOk, finalOk
                                ? (disableDev ? "已自动关闭无线调试、USB 调试与开发者选项" : "已自动关闭无线调试")
                                : "系统拒绝修改，请手动关闭无线调试");
                    });
                });
            }

            @Override
            public void onServiceDisconnected(ComponentName name) {
            }
        };
        MAIN_HANDLER.post(() -> {
            try {
                Shizuku.bindUserService(args, conn);
            } catch (Throwable t) {
                MAIN_HANDLER.removeCallbacks(timeoutTask);
                if (!settled[0]) {
                    settled[0] = true;
                    cb.onResult(false, "绑定 Shizuku 失败：" + t.getMessage());
                }
            }
        });
    }

    private void ensureChannel() {
        if (notifManager == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        if (notifManager.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "JoeFree 系统原子岛",
                NotificationManager.IMPORTANCE_LOW
        );
        ch.setSound(null, null);
        ch.enableVibration(false);
        ch.setShowBadge(false);
        notifManager.createNotificationChannel(ch);
    }

    public void update(
            String trackId,
            String title,
            String artist,
            @Nullable String liveLyric,
            boolean isPlaying,
            @Nullable Bitmap coverBitmap,
            PendingIntent openAppIntent
    ) {
        if (notifManager == null || !isSupportedOriginOsDevice() || !isEnabled(appContext)) {
            withdraw();
            return;
        }
        if (trackId == null || trackId.isEmpty()) {
            withdraw();
            return;
        }
        try {
            ensureChannel();
            boolean shouldBumpNode = !hasPosted || !trackId.equals(lastTrackId) || (!lastPlaying && isPlaying);
            int nextNode = shouldBumpNode ? Math.max(1, node + 1) : Math.max(1, node);

            Notification notif = buildSuperXNotification(
                    title != null && !title.isEmpty() ? title : "JoeFree",
                    artist != null ? artist : "",
                    liveLyric,
                    isPlaying,
                    coverBitmap,
                    openAppIntent,
                    nextNode
            );
            notifManager.notify(NOTIFICATION_ID, notif);
            node = nextNode;
            lastTrackId = trackId;
            lastPlaying = isPlaying;
            hasPosted = true;
        } catch (Throwable ignored) {
        }
    }

    public void withdraw() {
        if (!hasPosted || notifManager == null) return;
        try {
            notifManager.cancel(NOTIFICATION_ID);
            notifManager.cancel(SYSTEM_TAG, NOTIFICATION_ID);
        } catch (Throwable ignored) {
        }
        hasPosted = false;
    }

    private Notification buildSuperXNotification(
            String title,
            String artist,
            @Nullable String liveLyric,
            boolean isPlaying,
            @Nullable Bitmap coverBitmap,
            PendingIntent openAppIntent,
            int newNode
    ) {
        Icon coverIcon = (coverBitmap != null && !coverBitmap.isRecycled())
                ? Icon.createWithBitmap(coverBitmap)
                : Icon.createWithResource(appContext, R.drawable.ic_stat_joefree);

        Bundle leftInfo = new Bundle();
        leftInfo.putParcelable("island.superx.leftInfo.icon", coverIcon);

        Bundle rightInfo = new Bundle();
        rightInfo.putInt("island.superx.rightInfo.waveState", isPlaying ? 1 : 0);
        // 关键安全不变量：OriginOS AtomMainIslandRightTemplate 会同时读取索引 0 与 1，必须传双色数组
        rightInfo.putIntegerArrayList("island.superx.rightInfo.waveColor", new ArrayList<>(Arrays.asList(Color.WHITE, Color.WHITE)));

        String landingJson = "{}";
        String eventJson = "{}";
        try {
            landingJson = new JSONObject()
                    .put("mType", "app")
                    .put("isDeepLink", false)
                    .put("mPkgName", appContext.getPackageName())
                    .toString();
            eventJson = new JSONObject()
                    .put("island_content", (liveLyric != null && !liveLyric.isEmpty()) ? liveLyric : title)
                    .put("island_status", artist)
                    .toString();
        } catch (Exception ignored) {
        }

        RemoteViews darkIslandCard = buildCard(title, artist, liveLyric, isPlaying, coverIcon, openAppIntent);

        Bundle islandBundle = new Bundle();
        islandBundle.putInt("island.superx.leftTemplate", 1);
        islandBundle.putInt("island.superx.rightTemplate", 1);
        islandBundle.putInt("island.superx.showTime", -1);
        islandBundle.putString("island.superx.scene", scene);
        islandBundle.putString("island.superx.landingInfo", landingJson);
        islandBundle.putBundle("island.superx.leftInfo", leftInfo);
        islandBundle.putBundle("island.superx.rightInfo", rightInfo);
        islandBundle.putParcelable("island.superx.customTemplate", darkIslandCard);
        islandBundle.putParcelable("island.superx.clickResp", openAppIntent);

        Bundle baseInfos = new Bundle();
        baseInfos.putCharSequence("notification.superx.baseInfos.title", title);
        baseInfos.putCharSequence("notification.superx.baseInfos.content", artist);
        baseInfos.putParcelable("notification.superx.baseInfos.icon", coverIcon);

        Bundle shortInfos = new Bundle();
        shortInfos.putString("notification.superx.shortInfos.describeShort", title);
        shortInfos.putString("notification.superx.shortInfos.coreInfoShort", artist);
        shortInfos.putParcelable("notification.superx.shortInfos.image", coverIcon);

        Bundle capsule = new Bundle();
        capsule.putInt("notification.superx.capsule.state", 1);
        capsule.putCharSequence("notification.superx.capsule.content", (liveLyric != null && !liveLyric.isEmpty()) ? liveLyric : title);
        capsule.putParcelable("notification.superx.capsule.icon", coverIcon);

        Bundle extras = new Bundle();
        extras.putInt("notification.superx.operation", 0);
        extras.putInt("notification.superx.newNode", newNode);
        extras.putInt("notification.superx.displays", 511);
        extras.putBoolean("notification.superx.sound", false);
        extras.putBoolean("notification.superx.dismissWhenKill", true);
        extras.putBoolean("notification.superx.showNotify", false);
        extras.putInt("notification.superx.template", 7);
        extras.putBoolean("notification.superx.disableInvertColor", true);
        extras.putString("notification.superx.scene", scene);
        extras.putInt("notification.superx.changedRecord", 0);
        extras.putParcelable("notification.superx.clickResp", openAppIntent);
        extras.putBundle("notification.superx.baseInfos", baseInfos);
        extras.putParcelable("notification.superx.customTemplate", darkIslandCard);
        extras.putBundle("notification.superx.shortInfos", shortInfos);
        extras.putBundle("notification.superx.island", islandBundle);
        extras.putString("notification.superx.eventInfo", eventJson);
        extras.putBundle("notification.superx.capsule", capsule);

        Notification.Builder builder = new Notification.Builder(appContext, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_joefree)
                .setContentTitle(title)
                .setContentText(artist)
                .setContentIntent(openAppIntent)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setGroup(NOTIFICATION_GROUP)
                .setGroupSummary(true)
                .addExtras(extras);
        if (coverBitmap != null && !coverBitmap.isRecycled()) {
            builder.setLargeIcon(coverBitmap);
        }
        return builder.build();
    }

    private RemoteViews buildCard(
            String title,
            String artist,
            @Nullable String liveLyric,
            boolean isPlaying,
            Icon coverIcon,
            PendingIntent openAppIntent
    ) {
        RemoteViews rv = new RemoteViews(appContext.getPackageName(), R.layout.originos_media_island_card);
        boolean hasLyric = liveLyric != null && !liveLyric.trim().isEmpty();
        rv.setTextViewText(R.id.island_title, hasLyric ? liveLyric.trim() : title);
        rv.setTextViewText(R.id.island_artist, hasLyric ? (title + (artist.isEmpty() ? "" : (" - " + artist))) : (artist.isEmpty() ? "JoeFree 无损音乐" : artist));
        rv.setImageViewIcon(R.id.island_cover, coverIcon);
        rv.setOnClickPendingIntent(R.id.island_header, openAppIntent);

        int tint = 0xFFE4E8F0;
        rv.setImageViewIcon(R.id.island_previous, renderIcon(R.drawable.ic_media_prev, tint));
        rv.setImageViewIcon(R.id.island_play_pause, renderIcon(isPlaying ? R.drawable.ic_media_pause : R.drawable.ic_media_play, tint));
        rv.setImageViewIcon(R.id.island_next, renderIcon(R.drawable.ic_media_next, tint));

        rv.setOnClickPendingIntent(R.id.island_previous, serviceAction(CodaPlaybackService.ACTION_NOTIF_PREV, 301));
        rv.setOnClickPendingIntent(R.id.island_play_pause, serviceAction(CodaPlaybackService.ACTION_NOTIF_TOGGLE, 302));
        rv.setOnClickPendingIntent(R.id.island_next, serviceAction(CodaPlaybackService.ACTION_NOTIF_NEXT, 303));
        return rv;
    }

    private PendingIntent serviceAction(String action, int reqCode) {
        Intent i = new Intent(appContext, CodaPlaybackService.class);
        i.setAction(action);
        return PendingIntent.getService(appContext, reqCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Icon renderIcon(@DrawableRes int resId, int color) {
        Drawable d = ContextCompat.getDrawable(appContext, resId);
        if (d == null) return Icon.createWithResource(appContext, resId);
        Drawable mut = DrawableCompat.wrap(d).mutate();
        DrawableCompat.setTint(mut, color);
        int px = 68;
        Bitmap bmp = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        mut.setBounds(0, 0, px, px);
        mut.draw(c);
        return Icon.createWithBitmap(bmp);
    }
}

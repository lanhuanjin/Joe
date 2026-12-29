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
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Shader;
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
import java.util.HashMap;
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
    private boolean lastSystemDark = false;
    private boolean hasPosted = false;
    private boolean forceRecreate = false;
    private Icon cachedAppLogoIcon = null;
    private final HashMap<Long, Icon> cachedButtonIcons = new HashMap<>();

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
            cb.onResult(false, "仅支持 vivo / iQOO OriginOS 5/6/7 (Android 15/16/17) 机型");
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
                    final boolean finalSceneOk = sceneOk;
                    final boolean finalWalkmanOk = walkmanOk;
                    final boolean finalOk = finalSceneOk || finalWalkmanOk;
                    MAIN_HANDLER.post(() -> {
                        MAIN_HANDLER.removeCallbacks(timeoutTask);
                        if (settled[0]) return;
                        settled[0] = true;
                        if (finalOk) {
                            setEnabledPref(appCtx, enable, true);
                            String detailMsg;
                            if (!enable) {
                                detailMsg = "已关闭 vivo 系统原生原子岛注册";
                            } else if (finalSceneOk && finalWalkmanOk) {
                                detailMsg = "已成功注册 vivo 系统原生原子岛 + 原子随身听白名单（重启持久有效）！";
                            } else if (finalWalkmanOk) {
                                detailMsg = "已写入原子随身听白名单；OriginOS 7 请同时在「设置 → 通知与状态栏 → 原子岛」勾选允许 JoeFree";
                            } else {
                                detailMsg = "已注册原子岛场景；如控制中心未显示，请在「设置 → 通知与状态栏 → 原子岛/音源」手动勾选 JoeFree";
                            }
                            cb.onResult(true, detailMsg);
                        } else {
                            cb.onResult(false, "系统拒绝写入 SuperX 场景：OriginOS 7 可直接在系统「设置 → 通知与状态栏 → 原子岛 / 音源白名单」中手动开启 JoeFree");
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
        // 统一收归 CodaPlaybackService 单一媒体通知 (NOTIF_ID = 1001) 注入 SuperX extras，
        // 彻底消除通知中心与锁屏出现「双卡片 + 白字浅底看不清」的问题！
        withdraw();
    }

    public void cancelLegacyNotification() {
        if (notifManager == null) return;
        try {
            notifManager.cancel(NOTIFICATION_ID);
            notifManager.cancel(SYSTEM_TAG, NOTIFICATION_ID);
        } catch (Throwable ignored) {
        }
    }

    public void markNeedsRecreate() {
        forceRecreate = true;
    }

    public void withdraw() {
        cancelLegacyNotification();
        hasPosted = false;
        lastTrackId = "";
        forceRecreate = true;
    }

    private boolean isSystemNightMode() {
        try {
            int mode = appContext.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
            return mode == Configuration.UI_MODE_NIGHT_YES;
        } catch (Throwable ignored) {
            return false;
        }
    }

    @Nullable
    public Bundle buildSuperXExtras(
            String trackId,
            String title,
            String artist,
            @Nullable String liveLyric,
            boolean isPlaying,
            long posMs,
            long durMs,
            boolean isLiked,
            @Nullable Bitmap coverBitmap,
            PendingIntent openAppIntent
    ) {
        if (!isSupportedOriginOsDevice() || !isEnabled(appContext) || trackId == null || trackId.isEmpty()) {
            return null;
        }
        boolean systemDark = isSystemNightMode();
        boolean nightChanged = hasPosted && (lastSystemDark != systemDark);
        // 仅首次创建、强制重建、深浅切换或真正切新歌时递增 node (operation=0)；
        // 暂停/播放切换一律走 operation=1 原地静默更新图标，彻底根除每次点播放都销毁重弹闪烁的问题！
        boolean shouldBumpNode = !hasPosted || forceRecreate || nightChanged || !trackId.equals(lastTrackId);
        int nextNode = shouldBumpNode ? Math.max(1, node + 1) : Math.max(1, node);
        int operation = shouldBumpNode ? 0 : 1; // 0 创建 / 1 原地静默更新进度、图标与歌词
        node = nextNode;
        lastTrackId = trackId;
        lastPlaying = isPlaying;
        lastSystemDark = systemDark;
        hasPosted = true;
        forceRecreate = false;

        String safeTitle = (title != null && !title.isEmpty()) ? title : "JoeFree";
        String safeArtist = artist != null ? artist : "";
        Icon coverIcon = (coverBitmap != null && !coverBitmap.isRecycled())
                ? Icon.createWithBitmap(coverBitmap)
                : getNativeAppLogoIcon();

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
                    .put("island_content", (liveLyric != null && !liveLyric.isEmpty()) ? liveLyric : safeTitle)
                    .put("island_status", safeArtist)
                    .toString();
        } catch (Exception ignored) {
        }

        // 两张完全独立的 RemoteViews（严禁共享或使用 setColorFilter / @color / tint）：
        // 1) 黑色原子岛展开专用卡片
        RemoteViews darkIslandCard = buildCard(safeTitle, safeArtist, liveLyric, isPlaying, posMs, durMs, isLiked, coverIcon, openAppIntent, true);
        // 2) 通知中心与锁屏专用卡片：跟随系统深浅色切换深字浅底 / 白字深底
        RemoteViews notifCard = buildCard(safeTitle, safeArtist, liveLyric, isPlaying, posMs, durMs, isLiked, coverIcon, openAppIntent, systemDark);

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
        baseInfos.putCharSequence("notification.superx.baseInfos.title", safeTitle);
        baseInfos.putCharSequence("notification.superx.baseInfos.content", safeArtist);
        baseInfos.putParcelable("notification.superx.baseInfos.icon", coverIcon);

        Bundle shortInfos = new Bundle();
        shortInfos.putString("notification.superx.shortInfos.describeShort", safeTitle);
        shortInfos.putString("notification.superx.shortInfos.coreInfoShort", safeArtist);
        shortInfos.putParcelable("notification.superx.shortInfos.image", coverIcon);

        Bundle capsule = new Bundle();
        capsule.putInt("notification.superx.capsule.state", 1);
        capsule.putCharSequence("notification.superx.capsule.content", (liveLyric != null && !liveLyric.isEmpty()) ? liveLyric : safeTitle);
        capsule.putParcelable("notification.superx.capsule.icon", coverIcon);

        Bundle extras = new Bundle();
        extras.putInt("notification.superx.operation", operation);
        extras.putInt("notification.superx.newNode", nextNode);
        extras.putInt("notification.superx.displays", 511);
        extras.putBoolean("notification.superx.sound", false);
        extras.putBoolean("notification.superx.dismissWhenKill", true);
        // 与 V1.0.17 实测可渲染协议一致：showNotify=false + 显式深浅色双布局 + disableInvertColor=true，
        // 避免 V1.0.18 因 showNotify=true 与 DecoratedCustomViewStyle/setColorFilter 冲突渲染为空白胶囊
        extras.putBoolean("notification.superx.showNotify", false);
        extras.putInt("notification.superx.template", 7);
        extras.putBoolean("notification.superx.disableInvertColor", true);
        extras.putString("notification.superx.scene", scene);
        extras.putInt("notification.superx.changedRecord", 0);
        extras.putParcelable("notification.superx.clickResp", openAppIntent);
        extras.putBundle("notification.superx.baseInfos", baseInfos);
        extras.putParcelable("notification.superx.customTemplate", notifCard);
        extras.putBundle("notification.superx.shortInfos", shortInfos);
        extras.putBundle("notification.superx.island", islandBundle);
        extras.putString("notification.superx.eventInfo", eventJson);
        extras.putBundle("notification.superx.capsule", capsule);
        return extras;
    }

    private static String formatIslandMs(long ms) {
        long sec = Math.max(0L, ms / 1000L);
        long m = sec / 60L;
        long s = sec % 60L;
        return String.format(java.util.Locale.ROOT, "%02d:%02d", m, s);
    }

    private Icon getNativeAppLogoIcon() {
        if (cachedAppLogoIcon != null) return cachedAppLogoIcon;
        try {
            Drawable d = null;
            try {
                d = appContext.getPackageManager().getApplicationIcon(appContext.getApplicationInfo());
            } catch (Throwable ignored) {
            }
            if (d == null) {
                d = ContextCompat.getDrawable(appContext, R.mipmap.ic_launcher_round);
            }
            if (d != null) {
                Drawable.ConstantState cs = d.getConstantState();
                Drawable safe = (cs != null ? cs.newDrawable(appContext.getResources()) : d).mutate();
                int px = 96;
                Bitmap raw = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
                Canvas rawCanvas = new Canvas(raw);
                rawCanvas.drawColor(Color.WHITE);
                safe.setBounds(0, 0, px, px);
                safe.draw(rawCanvas);

                Bitmap out = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
                Canvas c = new Canvas(out);
                Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
                paint.setShader(new BitmapShader(raw, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
                float r = px * 0.5f;
                c.drawCircle(r, r, r, paint);
                raw.recycle();
                cachedAppLogoIcon = Icon.createWithBitmap(out);
                return cachedAppLogoIcon;
            }
        } catch (Throwable ignored) {
        }
        return Icon.createWithResource(appContext, R.mipmap.ic_launcher_round);
    }

    private RemoteViews buildCard(
            String title,
            String artist,
            @Nullable String liveLyric,
            boolean isPlaying,
            long posMs,
            long durMs,
            boolean isLiked,
            Icon coverIcon,
            PendingIntent openAppIntent,
            boolean useDarkSurface
    ) {
        int layoutId = useDarkSurface
                ? R.layout.originos_media_island_card
                : R.layout.originos_media_notif_light_card;
        RemoteViews rv = new RemoteViews(appContext.getPackageName(), layoutId);
        boolean hasLyric = liveLyric != null && !liveLyric.trim().isEmpty();
        rv.setTextViewText(R.id.island_title, hasLyric ? liveLyric.trim() : title);
        rv.setTextViewText(R.id.island_artist, hasLyric ? (title + (artist.isEmpty() ? "" : (" - " + artist))) : (artist.isEmpty() ? "JoeFree 无损音乐" : artist));
        rv.setImageViewIcon(R.id.island_cover, coverIcon);
        rv.setImageViewIcon(R.id.island_brand_logo, getNativeAppLogoIcon());
        rv.setOnClickPendingIntent(R.id.island_header, openAppIntent);
        rv.setOnClickPendingIntent(R.id.island_brand_logo, openAppIntent);

        long safeDur = Math.max(1000L, durMs);
        long safePos = Math.max(0L, Math.min(safeDur, posMs));
        int progress = (int) Math.max(0L, Math.min(1000L, (safePos * 1000L) / safeDur));
        rv.setTextViewText(R.id.island_time_cur, formatIslandMs(safePos));
        rv.setTextViewText(R.id.island_time_total, formatIslandMs(safeDur));
        rv.setProgressBar(R.id.island_progress, 1000, progress, false);

        int iconTint = useDarkSurface ? 0xFFFFFFFF : 0xFF181D26;
        int unlikedTint = useDarkSurface ? 0xFFE6EAF2 : 0xFF555D6E;
        rv.setImageViewIcon(R.id.island_previous, renderIcon(R.drawable.ic_media_prev, iconTint));
        rv.setImageViewIcon(R.id.island_play_pause, renderIcon(isPlaying ? R.drawable.ic_media_pause : R.drawable.ic_media_play, iconTint));
        rv.setImageViewIcon(R.id.island_next, renderIcon(R.drawable.ic_media_next, iconTint));
        rv.setImageViewIcon(R.id.island_like, renderIcon(
                isLiked ? R.drawable.ic_media_heart_filled : R.drawable.ic_media_heart,
                isLiked ? 0xFFFA233B : unlikedTint
        ));

        rv.setOnClickPendingIntent(R.id.island_previous, serviceAction(CodaPlaybackService.ACTION_NOTIF_PREV, 301));
        rv.setOnClickPendingIntent(R.id.island_play_pause, serviceAction(CodaPlaybackService.ACTION_NOTIF_TOGGLE, 302));
        rv.setOnClickPendingIntent(R.id.island_next, serviceAction(CodaPlaybackService.ACTION_NOTIF_NEXT, 303));
        rv.setOnClickPendingIntent(R.id.island_like, serviceAction(CodaPlaybackService.ACTION_NOTIF_LIKE, 304));
        return rv;
    }

    private PendingIntent serviceAction(String action, int reqCode) {
        Intent i = new Intent(appContext, CodaPlaybackService.class);
        i.setAction(action);
        return PendingIntent.getService(appContext, reqCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Icon renderIcon(@DrawableRes int resId, int color) {
        long cacheKey = (((long) resId) << 32) | (color & 0xffffffffL);
        Icon cached = cachedButtonIcons.get(cacheKey);
        if (cached != null) return cached;
        Drawable d = ContextCompat.getDrawable(appContext, resId);
        if (d == null) return Icon.createWithResource(appContext, resId);
        Drawable mut = DrawableCompat.wrap(d).mutate();
        DrawableCompat.setTint(mut, color);
        int px = 68;
        Bitmap bmp = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        mut.setBounds(0, 0, px, px);
        mut.draw(c);
        Icon icon = Icon.createWithBitmap(bmp);
        cachedButtonIcons.put(cacheKey, icon);
        return icon;
    }
}

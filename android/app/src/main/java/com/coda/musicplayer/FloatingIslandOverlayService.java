package com.coda.musicplayer;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.annotation.Nullable;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Android 10–16 系统级全局悬浮灵动岛（V1.0.15）：
 * - 彻底改用 applicationContext + mainHandler 直接维护 WindowManager 悬浮窗，
 *   绕过 Android 12–16 后台 startService 抛 BackgroundServiceStartNotAllowedException 导致的切后台不显示问题
 * - 适配挖孔屏 LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES + FLAG_LAYOUT_NO_LIMITS，贴合顶部居中挖孔
 * - 轻触展开完整灵动岛卡片（封面 + 实时进度条 + 100% 居中控制键），支持手指拖拽微调位置
 */
public class FloatingIslandOverlayService extends Service {
    public static final String ACTION_UPDATE = "com.coda.musicplayer.ISLAND_UPDATE";
    public static final String ACTION_HIDE = "com.coda.musicplayer.ISLAND_HIDE";

    private static final ExecutorService ART_EXECUTOR = Executors.newSingleThreadExecutor();
    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());

    private static WindowManager windowManager;
    private static WindowManager.LayoutParams layoutParams;
    private static LinearLayout rootCard;
    private static LinearLayout compactRow;
    private static LinearLayout expandedBox;

    private static ImageView compactCoverView;
    private static TextView compactTitleView;
    private static ImageView compactToggleView;

    private static ImageView expCoverView;
    private static TextView expTitleView;
    private static TextView expArtistView;
    private static TextView expTimeView;
    private static ProgressBar expProgressBar;
    private static ImageView expToggleView;

    private static boolean isExpanded = false;
    private static String lastArtUrl = "";
    private static Bitmap cachedCircleArt = null;
    private static Bitmap cachedRoundArt = null;

    private static final Runnable autoCollapseRunnable = () -> {
        if (isExpanded) {
            setExpandedState(false);
        }
    };

    /**
     * 进程内零异常直接显示/刷新灵动岛（不受 Android 12–16 后台 startService 限制！）
     */
    public static void showOrUpdateDirect(
            final Context ctx,
            final String title,
            final String artist,
            final String artwork,
            final boolean isPlaying,
            final long posMs,
            final long durMs
    ) {
        if (ctx == null) return;
        final Context appCtx = ctx.getApplicationContext();
        MAIN_HANDLER.post(() -> {
            try {
                if (!Settings.canDrawOverlays(appCtx)) {
                    removeOverlayInternal();
                    return;
                }
                ensureOverlayCreated(appCtx);
                if (rootCard == null) return;

                if (title != null && !title.isEmpty()) {
                    compactTitleView.setText(title);
                    expTitleView.setText(title);
                }
                if (artist != null) {
                    expArtistView.setText(artist.isEmpty() ? "JoeFree 无损音乐" : artist);
                }
                int playRes = isPlaying ? R.drawable.ic_media_pause : R.drawable.ic_media_play;
                compactToggleView.setImageResource(playRes);
                expToggleView.setImageResource(playRes);

                long safeDur = Math.max(1000L, durMs);
                int prog = (int) Math.max(0L, Math.min(1000L, (posMs * 1000L) / safeDur));
                expProgressBar.setProgress(prog);
                expTimeView.setText(formatMs(posMs) + " / " + formatMs(safeDur));

                if (artwork != null && artwork.startsWith("http") && !artwork.equals(lastArtUrl)) {
                    loadIslandArtwork(artwork);
                }
            } catch (Exception ignored) {
            }
        });
    }

    public static void hideDirect() {
        MAIN_HANDLER.post(FloatingIslandOverlayService::removeOverlayInternal);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_HIDE.equals(intent.getAction())) {
            hideDirect();
            stopSelf();
            return START_NOT_STICKY;
        }
        if (intent != null) {
            showOrUpdateDirect(
                    this,
                    intent.getStringExtra("title"),
                    intent.getStringExtra("artist"),
                    intent.getStringExtra("artwork"),
                    intent.getBooleanExtra("isPlaying", false),
                    intent.getLongExtra("positionMs", 0L),
                    intent.getLongExtra("durationMs", 210000L)
            );
        }
        return START_NOT_STICKY;
    }

    private static void loadIslandArtwork(final String url) {
        lastArtUrl = url;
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
                        if (raw != null && url.equals(lastArtUrl)) {
                            Bitmap circle = makeRounded(raw, 72, 36f);
                            Bitmap rounded = makeRounded(raw, 128, 22f);
                            raw.recycle();
                            cachedCircleArt = circle;
                            cachedRoundArt = rounded;
                            MAIN_HANDLER.post(() -> {
                                if (compactCoverView != null && cachedCircleArt != null) {
                                    compactCoverView.setImageBitmap(cachedCircleArt);
                                }
                                if (expCoverView != null && cachedRoundArt != null) {
                                    expCoverView.setImageBitmap(cachedRoundArt);
                                }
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

    private static Bitmap makeRounded(Bitmap src, int size, float radius) {
        int min = Math.min(src.getWidth(), src.getHeight());
        Bitmap sq = Bitmap.createBitmap(src, Math.max(0, (src.getWidth() - min) / 2), Math.max(0, (src.getHeight() - min) / 2), min, min);
        Bitmap sc = Bitmap.createScaledBitmap(sq, size, size, true);
        if (sq != src && sq != sc) sq.recycle();
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new BitmapShader(sc, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        c.drawRoundRect(new RectF(0, 0, size, size), radius, radius, p);
        if (sc != src) sc.recycle();
        return out;
    }

    private static void setExpandedState(boolean expand) {
        isExpanded = expand;
        if (rootCard == null) return;
        MAIN_HANDLER.removeCallbacks(autoCollapseRunnable);

        Context ctx = rootCard.getContext();
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#F5090A0F"));
        bg.setCornerRadius(dp(ctx, expand ? 26 : 999));
        bg.setStroke(dp(ctx, 1), Color.parseColor(expand ? "#38FFFFFF" : "#2EFFFFFF"));
        rootCard.setBackground(bg);

        compactRow.setVisibility(expand ? View.GONE : View.VISIBLE);
        expandedBox.setVisibility(expand ? View.VISIBLE : View.GONE);

        if (expand) {
            MAIN_HANDLER.postDelayed(autoCollapseRunnable, 4200L);
        }
        try {
            if (windowManager != null && layoutParams != null) {
                windowManager.updateViewLayout(rootCard, layoutParams);
            }
        } catch (Exception ignored) {
        }
    }

    private static void openMainApp(Context ctx) {
        try {
            Intent openApp = new Intent(ctx, MainActivity.class);
            openApp.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            ctx.startActivity(openApp);
        } catch (Exception ignored) {
        }
    }

    private static void ensureOverlayCreated(final Context appCtx) {
        if (rootCard != null) return;
        windowManager = (WindowManager) appCtx.getSystemService(WINDOW_SERVICE);
        if (windowManager == null) return;

        rootCard = new LinearLayout(appCtx);
        rootCard.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#F5090A0F"));
        bg.setCornerRadius(dp(appCtx, 999));
        bg.setStroke(dp(appCtx, 1), Color.parseColor("#2EFFFFFF"));
        rootCard.setBackground(bg);
        rootCard.setElevation(dp(appCtx, 12));

        // 1. 折叠胶囊态（贴合顶部挖孔居中）
        compactRow = new LinearLayout(appCtx);
        compactRow.setOrientation(LinearLayout.HORIZONTAL);
        compactRow.setGravity(Gravity.CENTER_VERTICAL);
        compactRow.setPadding(dp(appCtx, 8), dp(appCtx, 6), dp(appCtx, 10), dp(appCtx, 6));

        compactCoverView = new ImageView(appCtx);
        compactCoverView.setScaleType(ImageView.ScaleType.CENTER_CROP);
        GradientDrawable discPlaceholder = new GradientDrawable();
        discPlaceholder.setShape(GradientDrawable.OVAL);
        discPlaceholder.setColor(Color.parseColor("#232736"));
        compactCoverView.setBackground(discPlaceholder);
        if (cachedCircleArt != null) compactCoverView.setImageBitmap(cachedCircleArt);
        compactRow.addView(compactCoverView, new LinearLayout.LayoutParams(dp(appCtx, 24), dp(appCtx, 24)));

        compactTitleView = new TextView(appCtx);
        compactTitleView.setText("JoeFree");
        compactTitleView.setTextColor(Color.WHITE);
        compactTitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        compactTitleView.setTypeface(Typeface.DEFAULT_BOLD);
        compactTitleView.setSingleLine(true);
        compactTitleView.setEllipsize(TextUtils.TruncateAt.END);
        compactTitleView.setMaxWidth(dp(appCtx, 132));
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        titleLp.setMargins(dp(appCtx, 8), 0, dp(appCtx, 8), 0);
        compactRow.addView(compactTitleView, titleLp);

        compactToggleView = new ImageView(appCtx);
        compactToggleView.setImageResource(R.drawable.ic_media_pause);
        compactToggleView.setColorFilter(Color.WHITE);
        compactToggleView.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        compactToggleView.setPadding(dp(appCtx, 4), dp(appCtx, 4), dp(appCtx, 4), dp(appCtx, 4));
        compactToggleView.setOnClickListener(v -> sendServiceAction(appCtx, CodaPlaybackService.ACTION_NOTIF_TOGGLE));
        compactRow.addView(compactToggleView, new LinearLayout.LayoutParams(dp(appCtx, 24), dp(appCtx, 24)));

        rootCard.addView(compactRow);

        // 2. 展开灵动岛大卡片（封面 + 实时进度条 + 100% 居中控制键）
        expandedBox = new LinearLayout(appCtx);
        expandedBox.setOrientation(LinearLayout.VERTICAL);
        expandedBox.setPadding(dp(appCtx, 14), dp(appCtx, 12), dp(appCtx, 14), dp(appCtx, 12));
        expandedBox.setVisibility(View.GONE);
        LinearLayout.LayoutParams expRootLp = new LinearLayout.LayoutParams(dp(appCtx, 286), LinearLayout.LayoutParams.WRAP_CONTENT);

        LinearLayout header = new LinearLayout(appCtx);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        expCoverView = new ImageView(appCtx);
        expCoverView.setScaleType(ImageView.ScaleType.CENTER_CROP);
        GradientDrawable roundPh = new GradientDrawable();
        roundPh.setCornerRadius(dp(appCtx, 10));
        roundPh.setColor(Color.parseColor("#232736"));
        expCoverView.setBackground(roundPh);
        if (cachedRoundArt != null) expCoverView.setImageBitmap(cachedRoundArt);
        expCoverView.setOnClickListener(v -> {
            setExpandedState(false);
            openMainApp(appCtx);
        });
        header.addView(expCoverView, new LinearLayout.LayoutParams(dp(appCtx, 44), dp(appCtx, 44)));

        LinearLayout metaCol = new LinearLayout(appCtx);
        metaCol.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams metaLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        metaLp.setMargins(dp(appCtx, 10), 0, dp(appCtx, 6), 0);

        expTitleView = new TextView(appCtx);
        expTitleView.setText("JoeFree");
        expTitleView.setTextColor(Color.WHITE);
        expTitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        expTitleView.setTypeface(Typeface.DEFAULT_BOLD);
        expTitleView.setSingleLine(true);
        expTitleView.setEllipsize(TextUtils.TruncateAt.END);
        metaCol.addView(expTitleView);

        expArtistView = new TextView(appCtx);
        expArtistView.setText("无损音乐");
        expArtistView.setTextColor(Color.parseColor("#A6AEBF"));
        expArtistView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        expArtistView.setSingleLine(true);
        expArtistView.setEllipsize(TextUtils.TruncateAt.END);
        metaCol.addView(expArtistView);

        metaCol.setOnClickListener(v -> {
            setExpandedState(false);
            openMainApp(appCtx);
        });
        header.addView(metaCol, metaLp);

        TextView collapseBtn = new TextView(appCtx);
        collapseBtn.setText("✕");
        collapseBtn.setTextColor(Color.parseColor("#99FFFFFF"));
        collapseBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        collapseBtn.setPadding(dp(appCtx, 6), dp(appCtx, 4), dp(appCtx, 4), dp(appCtx, 4));
        collapseBtn.setOnClickListener(v -> setExpandedState(false));
        header.addView(collapseBtn);

        expandedBox.addView(header);

        expProgressBar = new ProgressBar(appCtx, null, android.R.attr.progressBarStyleHorizontal);
        expProgressBar.setMax(1000);
        expProgressBar.setProgress(0);
        expProgressBar.setProgressDrawable(appCtx.getDrawable(R.drawable.notif_progress_drawable));
        LinearLayout.LayoutParams progLp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(appCtx, 4));
        progLp.setMargins(0, dp(appCtx, 10), 0, dp(appCtx, 4));
        expandedBox.addView(expProgressBar, progLp);

        expTimeView = new TextView(appCtx);
        expTimeView.setText("00:00 / 03:30");
        expTimeView.setTextColor(Color.parseColor("#88FFFFFF"));
        expTimeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        expTimeView.setGravity(Gravity.END);
        expandedBox.addView(expTimeView);

        LinearLayout controls = new LinearLayout(appCtx);
        controls.setOrientation(LinearLayout.HORIZONTAL);
        controls.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams ctrlLp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        ctrlLp.setMargins(0, dp(appCtx, 4), 0, 0);

        ImageView prevBtn = new ImageView(appCtx);
        prevBtn.setImageResource(R.drawable.ic_media_prev);
        prevBtn.setColorFilter(Color.WHITE);
        prevBtn.setPadding(dp(appCtx, 8), dp(appCtx, 8), dp(appCtx, 8), dp(appCtx, 8));
        prevBtn.setOnClickListener(v -> {
            resetAutoCollapse();
            sendServiceAction(appCtx, CodaPlaybackService.ACTION_NOTIF_PREV);
        });
        controls.addView(prevBtn, new LinearLayout.LayoutParams(dp(appCtx, 38), dp(appCtx, 38)));

        expToggleView = new ImageView(appCtx);
        expToggleView.setImageResource(R.drawable.ic_media_pause);
        expToggleView.setColorFilter(Color.parseColor("#11131A"));
        GradientDrawable playCircle = new GradientDrawable();
        playCircle.setShape(GradientDrawable.OVAL);
        playCircle.setColor(Color.WHITE);
        expToggleView.setBackground(playCircle);
        expToggleView.setPadding(dp(appCtx, 10), dp(appCtx, 10), dp(appCtx, 10), dp(appCtx, 10));
        expToggleView.setOnClickListener(v -> {
            resetAutoCollapse();
            sendServiceAction(appCtx, CodaPlaybackService.ACTION_NOTIF_TOGGLE);
        });
        LinearLayout.LayoutParams playLp = new LinearLayout.LayoutParams(dp(appCtx, 42), dp(appCtx, 42));
        playLp.setMargins(dp(appCtx, 24), 0, dp(appCtx, 24), 0);
        controls.addView(expToggleView, playLp);

        ImageView nextBtn = new ImageView(appCtx);
        nextBtn.setImageResource(R.drawable.ic_media_next);
        nextBtn.setColorFilter(Color.WHITE);
        nextBtn.setPadding(dp(appCtx, 8), dp(appCtx, 8), dp(appCtx, 8), dp(appCtx, 8));
        nextBtn.setOnClickListener(v -> {
            resetAutoCollapse();
            sendServiceAction(appCtx, CodaPlaybackService.ACTION_NOTIF_NEXT);
        });
        controls.addView(nextBtn, new LinearLayout.LayoutParams(dp(appCtx, 38), dp(appCtx, 38)));

        expandedBox.addView(controls, ctrlLp);
        rootCard.addView(expandedBox, expRootLp);

        layoutParams = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT
        );
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            layoutParams.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        layoutParams.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        layoutParams.y = dp(appCtx, 6);

        compactRow.setOnTouchListener(new View.OnTouchListener() {
            private float downRawX, downRawY;
            private int startX, startY;
            private boolean moved;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        downRawX = event.getRawX();
                        downRawY = event.getRawY();
                        startX = layoutParams.x;
                        startY = layoutParams.y;
                        moved = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = event.getRawX() - downRawX;
                        float dy = event.getRawY() - downRawY;
                        if (Math.abs(dx) > dp(appCtx, 6) || Math.abs(dy) > dp(appCtx, 6)) {
                            moved = true;
                            layoutParams.x = startX + Math.round(dx);
                            layoutParams.y = Math.max(dp(appCtx, 2), startY + Math.round(dy));
                            try { windowManager.updateViewLayout(rootCard, layoutParams); } catch (Exception ignored) {}
                        }
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) {
                            setExpandedState(!isExpanded);
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });

        try {
            windowManager.addView(rootCard, layoutParams);
        } catch (Exception ignored) {
            rootCard = null;
        }
    }

    private static void resetAutoCollapse() {
        MAIN_HANDLER.removeCallbacks(autoCollapseRunnable);
        if (isExpanded) {
            MAIN_HANDLER.postDelayed(autoCollapseRunnable, 4200L);
        }
    }

    private static void sendServiceAction(Context appCtx, String action) {
        try {
            if (CodaPlaybackService.ACTION_NOTIF_PREV.equals(action)) {
                CodaMediaPlugin.dispatchMediaAction("prev", -1);
                return;
            }
            if (CodaPlaybackService.ACTION_NOTIF_NEXT.equals(action)) {
                CodaMediaPlugin.dispatchMediaAction("next", -1);
                return;
            }
            Intent i = new Intent(appCtx, CodaPlaybackService.class);
            i.setAction(action);
            appCtx.startService(i);
        } catch (Exception ignored) {
            CodaMediaPlugin.dispatchMediaAction("toggle", -1);
        }
    }

    private static String formatMs(long ms) {
        long sec = Math.max(0L, ms / 1000L);
        return String.format(Locale.US, "%02d:%02d", sec / 60L, sec % 60L);
    }

    private static void removeOverlayInternal() {
        MAIN_HANDLER.removeCallbacks(autoCollapseRunnable);
        isExpanded = false;
        if (windowManager != null && rootCard != null) {
            try {
                windowManager.removeView(rootCard);
            } catch (Exception ignored) {
            }
            rootCard = null;
        }
    }

    private static int dp(Context ctx, int val) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                val,
                ctx.getResources().getDisplayMetrics()
        ));
    }

    @Override
    public void onDestroy() {
        hideDirect();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}

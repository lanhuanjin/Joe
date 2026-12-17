package com.coda.musicplayer;

import android.app.Service;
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
 * Android 10–16 系统级全局悬浮灵动岛（旗舰级挖孔药丸 + 点击展开原子岛大卡 + 实时进度条 + 居中控制键 + 拖拽微调位置）
 * - 无需 Root / Shizuku，在 vivo OriginOS / 小米 / OPPO / 三星任意应用上方全局悬浮上岛
 */
public class FloatingIslandOverlayService extends Service {
    public static final String ACTION_UPDATE = "com.coda.musicplayer.ISLAND_UPDATE";
    public static final String ACTION_HIDE = "com.coda.musicplayer.ISLAND_HIDE";

    private static final ExecutorService ART_EXECUTOR = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private WindowManager windowManager;
    private WindowManager.LayoutParams layoutParams;
    private LinearLayout rootCard;
    private LinearLayout compactRow;
    private LinearLayout expandedBox;

    private ImageView compactCoverView;
    private TextView compactTitleView;
    private ImageView compactToggleView;

    private ImageView expCoverView;
    private TextView expTitleView;
    private TextView expArtistView;
    private TextView expTimeView;
    private ProgressBar expProgressBar;
    private ImageView expToggleView;

    private boolean isExpanded = false;
    private String lastArtUrl = "";
    private Bitmap cachedCircleArt = null;
    private Bitmap cachedRoundArt = null;

    private final Runnable autoCollapseRunnable = () -> {
        if (isExpanded) {
            setExpandedState(false);
        }
    };

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_HIDE.equals(intent.getAction())) {
            removeOverlay();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (!Settings.canDrawOverlays(this)) {
            removeOverlay();
            stopSelf();
            return START_NOT_STICKY;
        }

        ensureOverlayCreated();

        if (intent != null && rootCard != null) {
            String title = intent.getStringExtra("title");
            String artist = intent.getStringExtra("artist");
            String artwork = intent.getStringExtra("artwork");
            boolean isPlaying = intent.getBooleanExtra("isPlaying", false);
            long posMs = intent.getLongExtra("positionMs", 0L);
            long durMs = intent.getLongExtra("durationMs", 210000L);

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
        }
        return START_NOT_STICKY;
    }

    private void loadIslandArtwork(final String url) {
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
                            mainHandler.post(() -> {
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

    private void setExpandedState(boolean expand) {
        isExpanded = expand;
        if (rootCard == null) return;
        mainHandler.removeCallbacks(autoCollapseRunnable);

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#F5090A0F"));
        bg.setCornerRadius(dp(expand ? 26 : 999));
        bg.setStroke(dp(1), Color.parseColor(expand ? "#38FFFFFF" : "#2EFFFFFF"));
        rootCard.setBackground(bg);

        compactRow.setVisibility(expand ? View.GONE : View.VISIBLE);
        expandedBox.setVisibility(expand ? View.VISIBLE : View.GONE);

        if (expand) {
            mainHandler.postDelayed(autoCollapseRunnable, 4200L);
        }
        try {
            if (windowManager != null && layoutParams != null) {
                windowManager.updateViewLayout(rootCard, layoutParams);
            }
        } catch (Exception ignored) {
        }
    }

    private void openMainApp() {
        try {
            Intent openApp = new Intent(this, MainActivity.class);
            openApp.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(openApp);
        } catch (Exception ignored) {
        }
    }

    private void ensureOverlayCreated() {
        if (rootCard != null) return;
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (windowManager == null) return;

        rootCard = new LinearLayout(this);
        rootCard.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#F5090A0F"));
        bg.setCornerRadius(dp(999));
        bg.setStroke(dp(1), Color.parseColor("#2EFFFFFF"));
        rootCard.setBackground(bg);
        rootCard.setElevation(dp(12));

        // 1. 折叠胶囊态（居中贴合屏幕顶部挖孔）
        compactRow = new LinearLayout(this);
        compactRow.setOrientation(LinearLayout.HORIZONTAL);
        compactRow.setGravity(Gravity.CENTER_VERTICAL);
        compactRow.setPadding(dp(8), dp(6), dp(10), dp(6));

        compactCoverView = new ImageView(this);
        compactCoverView.setScaleType(ImageView.ScaleType.CENTER_CROP);
        GradientDrawable discPlaceholder = new GradientDrawable();
        discPlaceholder.setShape(GradientDrawable.OVAL);
        discPlaceholder.setColor(Color.parseColor("#232736"));
        compactCoverView.setBackground(discPlaceholder);
        compactRow.addView(compactCoverView, new LinearLayout.LayoutParams(dp(24), dp(24)));

        compactTitleView = new TextView(this);
        compactTitleView.setText("JoeFree");
        compactTitleView.setTextColor(Color.WHITE);
        compactTitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        compactTitleView.setTypeface(Typeface.DEFAULT_BOLD);
        compactTitleView.setSingleLine(true);
        compactTitleView.setEllipsize(TextUtils.TruncateAt.END);
        compactTitleView.setMaxWidth(dp(132));
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        titleLp.setMargins(dp(8), 0, dp(8), 0);
        compactRow.addView(compactTitleView, titleLp);

        compactToggleView = new ImageView(this);
        compactToggleView.setImageResource(R.drawable.ic_media_pause);
        compactToggleView.setColorFilter(Color.WHITE);
        compactToggleView.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        compactToggleView.setPadding(dp(4), dp(4), dp(4), dp(4));
        compactToggleView.setOnClickListener(v -> sendServiceAction(CodaPlaybackService.ACTION_NOTIF_TOGGLE));
        compactRow.addView(compactToggleView, new LinearLayout.LayoutParams(dp(24), dp(24)));

        rootCard.addView(compactRow);

        // 2. 展开灵动岛大卡片（封面 + 歌名歌手 + 进度条 + 100% 居中控制键）
        expandedBox = new LinearLayout(this);
        expandedBox.setOrientation(LinearLayout.VERTICAL);
        expandedBox.setPadding(dp(14), dp(12), dp(14), dp(12));
        expandedBox.setVisibility(View.GONE);
        LinearLayout.LayoutParams expRootLp = new LinearLayout.LayoutParams(dp(286), LinearLayout.LayoutParams.WRAP_CONTENT);

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        expCoverView = new ImageView(this);
        expCoverView.setScaleType(ImageView.ScaleType.CENTER_CROP);
        GradientDrawable roundPh = new GradientDrawable();
        roundPh.setCornerRadius(dp(10));
        roundPh.setColor(Color.parseColor("#232736"));
        expCoverView.setBackground(roundPh);
        expCoverView.setOnClickListener(v -> {
            setExpandedState(false);
            openMainApp();
        });
        header.addView(expCoverView, new LinearLayout.LayoutParams(dp(44), dp(44)));

        LinearLayout metaCol = new LinearLayout(this);
        metaCol.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams metaLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        metaLp.setMargins(dp(10), 0, dp(6), 0);

        expTitleView = new TextView(this);
        expTitleView.setText("JoeFree");
        expTitleView.setTextColor(Color.WHITE);
        expTitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        expTitleView.setTypeface(Typeface.DEFAULT_BOLD);
        expTitleView.setSingleLine(true);
        expTitleView.setEllipsize(TextUtils.TruncateAt.END);
        metaCol.addView(expTitleView);

        expArtistView = new TextView(this);
        expArtistView.setText("无损音乐");
        expArtistView.setTextColor(Color.parseColor("#A6AEBF"));
        expArtistView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        expArtistView.setSingleLine(true);
        expArtistView.setEllipsize(TextUtils.TruncateAt.END);
        metaCol.addView(expArtistView);

        metaCol.setOnClickListener(v -> {
            setExpandedState(false);
            openMainApp();
        });
        header.addView(metaCol, metaLp);

        TextView collapseBtn = new TextView(this);
        collapseBtn.setText("✕");
        collapseBtn.setTextColor(Color.parseColor("#99FFFFFF"));
        collapseBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        collapseBtn.setPadding(dp(6), dp(4), dp(4), dp(4));
        collapseBtn.setOnClickListener(v -> setExpandedState(false));
        header.addView(collapseBtn);

        expandedBox.addView(header);

        expProgressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        expProgressBar.setMax(1000);
        expProgressBar.setProgress(0);
        expProgressBar.setProgressDrawable(getDrawable(R.drawable.notif_progress_drawable));
        LinearLayout.LayoutParams progLp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(4));
        progLp.setMargins(0, dp(10), 0, dp(4));
        expandedBox.addView(expProgressBar, progLp);

        expTimeView = new TextView(this);
        expTimeView.setText("00:00 / 03:30");
        expTimeView.setTextColor(Color.parseColor("#88FFFFFF"));
        expTimeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        expTimeView.setGravity(Gravity.END);
        expandedBox.addView(expTimeView);

        LinearLayout controls = new LinearLayout(this);
        controls.setOrientation(LinearLayout.HORIZONTAL);
        controls.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams ctrlLp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        ctrlLp.setMargins(0, dp(4), 0, 0);

        ImageView prevBtn = new ImageView(this);
        prevBtn.setImageResource(R.drawable.ic_media_prev);
        prevBtn.setColorFilter(Color.WHITE);
        prevBtn.setPadding(dp(8), dp(8), dp(8), dp(8));
        prevBtn.setOnClickListener(v -> {
            resetAutoCollapse();
            sendServiceAction(CodaPlaybackService.ACTION_NOTIF_PREV);
        });
        controls.addView(prevBtn, new LinearLayout.LayoutParams(dp(38), dp(38)));

        expToggleView = new ImageView(this);
        expToggleView.setImageResource(R.drawable.ic_media_pause);
        expToggleView.setColorFilter(Color.parseColor("#11131A"));
        GradientDrawable playCircle = new GradientDrawable();
        playCircle.setShape(GradientDrawable.OVAL);
        playCircle.setColor(Color.WHITE);
        expToggleView.setBackground(playCircle);
        expToggleView.setPadding(dp(10), dp(10), dp(10), dp(10));
        expToggleView.setOnClickListener(v -> {
            resetAutoCollapse();
            sendServiceAction(CodaPlaybackService.ACTION_NOTIF_TOGGLE);
        });
        LinearLayout.LayoutParams playLp = new LinearLayout.LayoutParams(dp(42), dp(42));
        playLp.setMargins(dp(24), 0, dp(24), 0);
        controls.addView(expToggleView, playLp);

        ImageView nextBtn = new ImageView(this);
        nextBtn.setImageResource(R.drawable.ic_media_next);
        nextBtn.setColorFilter(Color.WHITE);
        nextBtn.setPadding(dp(8), dp(8), dp(8), dp(8));
        nextBtn.setOnClickListener(v -> {
            resetAutoCollapse();
            sendServiceAction(CodaPlaybackService.ACTION_NOTIF_NEXT);
        });
        controls.addView(nextBtn, new LinearLayout.LayoutParams(dp(38), dp(38)));

        expandedBox.addView(controls, ctrlLp);
        rootCard.addView(expandedBox, expRootLp);

        layoutParams = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
        );
        layoutParams.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        layoutParams.y = dp(8);

        // 支持轻触展开大胶囊 + 拖动微调上岛位置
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
                        if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) {
                            moved = true;
                            layoutParams.x = startX + Math.round(dx);
                            layoutParams.y = Math.max(dp(4), startY + Math.round(dy));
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

    private void resetAutoCollapse() {
        mainHandler.removeCallbacks(autoCollapseRunnable);
        if (isExpanded) {
            mainHandler.postDelayed(autoCollapseRunnable, 4200L);
        }
    }

    private void sendServiceAction(String action) {
        try {
            Intent i = new Intent(this, CodaPlaybackService.class);
            i.setAction(action);
            startService(i);
        } catch (Exception ignored) {
        }
    }

    private static String formatMs(long ms) {
        long sec = Math.max(0L, ms / 1000L);
        return String.format(Locale.US, "%02d:%02d", sec / 60L, sec % 60L);
    }

    private void removeOverlay() {
        mainHandler.removeCallbacks(autoCollapseRunnable);
        if (windowManager != null && rootCard != null) {
            try {
                windowManager.removeView(rootCard);
            } catch (Exception ignored) {
            }
            rootCard = null;
        }
    }

    private int dp(int val) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                val,
                getResources().getDisplayMetrics()
        ));
    }

    @Override
    public void onDestroy() {
        removeOverlay();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}

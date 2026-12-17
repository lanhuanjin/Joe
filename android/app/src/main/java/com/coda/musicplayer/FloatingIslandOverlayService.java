package com.coda.musicplayer;

import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.Nullable;

/**
 * 可选系统级安卓悬浮灵动岛窗口服务（需用户主动授权 SYSTEM_ALERT_WINDOW）
 */
public class FloatingIslandOverlayService extends Service {
    public static final String ACTION_UPDATE = "com.coda.musicplayer.ISLAND_UPDATE";
    public static final String ACTION_HIDE = "com.coda.musicplayer.ISLAND_HIDE";

    private WindowManager windowManager;
    private View overlayView;
    private TextView titleView;
    private TextView toggleBtnView;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_HIDE.equals(intent.getAction())) {
            removeOverlay();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }

        ensureOverlayCreated();

        if (intent != null && titleView != null && toggleBtnView != null) {
            String title = intent.getStringExtra("title");
            String artist = intent.getStringExtra("artist");
            boolean isPlaying = intent.getBooleanExtra("isPlaying", false);
            if (title != null && !title.isEmpty()) {
                titleView.setText(artist != null && !artist.isEmpty() ? (title + " - " + artist) : title);
            }
            toggleBtnView.setText(isPlaying ? "❚❚" : "▶");
        }
        return START_STICKY;
    }

    private void ensureOverlayCreated() {
        if (overlayView != null) return;
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (windowManager == null) return;

        LinearLayout pill = new LinearLayout(this);
        pill.setOrientation(LinearLayout.HORIZONTAL);
        pill.setGravity(Gravity.CENTER_VERTICAL);
        int padH = dp(14);
        int padV = dp(8);
        pill.setPadding(padH, padV, padH, padV);

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#EB090A0F"));
        bg.setCornerRadius(dp(999));
        bg.setStroke(dp(1), Color.parseColor("#33FFFFFF"));
        pill.setBackground(bg);

        TextView discDot = new TextView(this);
        discDot.setText("◉");
        discDot.setTextColor(Color.parseColor("#38BDF8"));
        discDot.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        pill.addView(discDot);

        titleView = new TextView(this);
        titleView.setText("Coda 正在播放");
        titleView.setTextColor(Color.WHITE);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        titleView.setSingleLine(true);
        titleView.setEllipsize(TextUtils.TruncateAt.END);
        titleView.setMaxWidth(dp(150));
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        titleLp.setMargins(dp(8), 0, dp(10), 0);
        pill.addView(titleView, titleLp);

        toggleBtnView = new TextView(this);
        toggleBtnView.setText("▶");
        toggleBtnView.setTextColor(Color.WHITE);
        toggleBtnView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        toggleBtnView.setPadding(dp(6), dp(2), dp(6), dp(2));
        toggleBtnView.setOnClickListener(v -> CodaMediaPlugin.dispatchMediaAction("toggle", -1));
        pill.addView(toggleBtnView);

        TextView nextBtn = new TextView(this);
        nextBtn.setText("⏭");
        nextBtn.setTextColor(Color.parseColor("#CCFFFFFF"));
        nextBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        nextBtn.setPadding(dp(6), dp(2), dp(2), dp(2));
        nextBtn.setOnClickListener(v -> CodaMediaPlugin.dispatchMediaAction("next", -1));
        pill.addView(nextBtn);

        pill.setOnClickListener(v -> {
            Intent openApp = new Intent(this, MainActivity.class);
            openApp.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(openApp);
        });

        int layoutType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                layoutType,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        params.y = dp(12);

        overlayView = pill;
        try {
            windowManager.addView(overlayView, params);
        } catch (Exception ignored) {
            overlayView = null;
        }
    }

    private void removeOverlay() {
        if (windowManager != null && overlayView != null) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception ignored) {
            }
            overlayView = null;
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

package com.coda.musicplayer;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CodaMediaPlugin.class);
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setClickable(true);
            webView.setFocusable(true);
            webView.setFocusableInTouchMode(true);

            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setAllowFileAccess(true);
            settings.setAllowContentAccess(true);

            View rootView = getWindow().getDecorView();
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, insets) -> {
                Insets bars = insets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                float density = getResources().getDisplayMetrics().density;
                int topDp = Math.round(bars.top / density);
                int bottomDp = Math.round(bars.bottom / density);
                int leftDp = Math.round(bars.left / density);
                int rightDp = Math.round(bars.right / density);
                StringBuilder js = new StringBuilder();
                if (topDp > 0) js.append("document.documentElement.style.setProperty('--safe-top','").append(topDp).append("px');");
                if (bottomDp > 0) js.append("document.documentElement.style.setProperty('--safe-bottom','").append(bottomDp).append("px');");
                if (leftDp > 0) js.append("document.documentElement.style.setProperty('--safe-left','").append(leftDp).append("px');");
                if (rightDp > 0) js.append("document.documentElement.style.setProperty('--safe-right','").append(rightDp).append("px');");
                if (js.length() > 0) {
                    webView.post(() -> webView.evaluateJavascript(js.toString(), null));
                }
                return insets;
            });
            ViewCompat.requestApplyInsets(rootView);
        }
    }
}

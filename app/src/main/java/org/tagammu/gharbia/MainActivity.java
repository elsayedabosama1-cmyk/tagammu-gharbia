package org.tagammu.gharbia;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String START_URL = "file:///android_asset/index.html";

    // النطاقات الوحيدة اللي مسموح تفتح في المتصفح الخارجي. أي رابط تاني بيترفض،
    // فالصفحة اللي جوه WebView (وفيها JavaScript) مبتتنقّلش لأي حتة مش معروفة.
    private static final List<String> ALLOWED_HOSTS = Arrays.asList(
            "facebook.com",
            "altagamoa.org",
            "raw.githubusercontent.com",
            "elsayedabosama1-cmyk.github.io");

    private WebView web;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        if (isDebuggable()) {
            WebView.setWebContentsDebuggingEnabled(false);
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (!r.isForMainFrame()) {
                    // الإطار الجوّاني (زي إطار فيسبوك) مسموح بس من نطاق معروف،
                    // وأي إطار تاني بيتقفل قبل ما يحمّل.
                    Uri inner = r.getUrl();
                    String innerHost = inner.getHost() == null ? "" : inner.getHost().toLowerCase(Locale.ROOT);
                    return !hostAllowed(innerHost);
                }
                return openOutside(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return openOutside(url == null ? null : Uri.parse(url));
            }
        });

        if (b == null) web.loadUrl(START_URL);
        else web.restoreState(b);
    }

    private boolean isDebuggable() {
        return (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    private boolean hostAllowed(String host) {
        if (host == null || host.isEmpty()) return false;
        for (String allowed : ALLOWED_HOSTS) {
            if (host.equals(allowed) || host.endsWith("." + allowed)) return true;
        }
        return false;
    }

    /** true = التطبيق تعامل مع الرابط بنفسه (مش هيحمّله جوه WebView). */
    private boolean openOutside(Uri uri) {
        if (uri == null) return true;
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if ("file".equals(scheme)) {
            // ملفات التطبيق نفسه بس (index.html والصور المرفقة).
            return !uri.toString().startsWith("file:///android_asset/");
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        if (!"https".equals(scheme) || !hostAllowed(host)) {
            Toast.makeText(this, "الرابط ده مش مسموح", Toast.LENGTH_SHORT).show();
            return true;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "مفيش متصفح مثبّت على الجهاز", Toast.LENGTH_LONG).show();
        }
        return true;
    }

    @Override
    protected void onSaveInstanceState(Bundle o) {
        super.onSaveInstanceState(o);
        web.saveState(o);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}

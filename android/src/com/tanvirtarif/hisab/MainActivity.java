package com.tanvirtarif.hisab;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.Charset;
import java.util.HashMap;
import java.util.Map;

/**
 * হিসাব অ্যাপ: ওয়েব অ্যাপটি (assets/www) একটি WebView-তে চালায়।
 * ফাইলগুলো https://appassets.androidplatform.net/ ঠিকানা থেকে সার্ভ করা হয়, যাতে
 * localStorage স্থায়ী থাকে এবং Google Apps Script-এ fetch স্বাভাবিকভাবে কাজ করে।
 */
public class MainActivity extends Activity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/index.html";
    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_CREATE_DOC = 1002;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingSaveContent;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        webView.setBackgroundColor(night ? Color.parseColor("#0c1117") : Color.parseColor("#f6f7f9"));
        setContentView(webView);
        applySystemBars(night);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        webView.addJavascriptInterface(new Bridge(), "AndroidBridge");
        webView.setWebViewClient(new AssetClient());
        webView.setWebChromeClient(new ChromeClient());

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(START_URL);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidBridge");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView == null) { super.onBackPressed(); return; }
        webView.evaluateJavascript("(window.hisabHandleBack && window.hisabHandleBack()) ? 'handled' : 'no'", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (value == null || !value.contains("handled")) {
                    finish();
                }
            }
        });
    }

    private void applySystemBars(boolean dark) {
        if (Build.VERSION.SDK_INT < 21) return;
        Window w = getWindow();
        int color = Color.parseColor(dark ? "#0c1117" : "#f6f7f9");
        w.setStatusBarColor(color);
        w.setNavigationBarColor(color);
        if (Build.VERSION.SDK_INT >= 23) {
            int flags = 0;
            if (!dark) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (Build.VERSION.SDK_INT >= 26) flags |= 0x00000010; // SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            }
            w.getDecorView().setSystemUiVisibility(flags);
        }
    }

    /* ---------------- Asset server ---------------- */
    private class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null || !HOST.equals(uri.getHost())) return null;
            String path = uri.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
            if (path.contains("..")) return notFound();
            try {
                InputStream in = getAssets().open("www" + path);
                Map<String, String> headers = new HashMap<String, String>();
                headers.put("Cache-Control", "no-cache");
                headers.put("Access-Control-Allow-Origin", "*");
                String mime = mimeFor(path);
                String enc = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg") ? "utf-8" : null;
                return new WebResourceResponse(mime, enc, 200, "OK", headers, in);
            } catch (IOException e) {
                return notFound();
            }
        }

        // API 24+-এ নতুন shouldOverrideUrlLoading(WebView, WebResourceRequest) এর ডিফল্ট রূপ এটাকেই ডাকে
        @SuppressWarnings("deprecation")
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return openExternally(Uri.parse(url));
        }

        private boolean openExternally(Uri uri) {
            if (uri == null) return false;
            if (HOST.equals(uri.getHost())) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException e) {
                Toast.makeText(MainActivity.this, "লিংকটি খোলা যায়নি", Toast.LENGTH_SHORT).show();
            }
            return true;
        }

        private WebResourceResponse notFound() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), null);
        }
    }

    private static String mimeFor(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".csv")) return "text/csv";
        return "application/octet-stream";
    }

    /* ---------------- File picker for CSV / JSON import ---------------- */
    private class ChromeClient extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (filePathCallback != null) filePathCallback.onReceiveValue(null);
            filePathCallback = callback;
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {
                "text/csv", "text/comma-separated-values", "text/plain", "application/csv",
                "application/json", "application/vnd.ms-excel", "application/octet-stream"
            });
            try {
                startActivityForResult(Intent.createChooser(intent, "ফাইল বেছে নিন"), REQ_FILE_CHOOSER);
            } catch (ActivityNotFoundException e) {
                filePathCallback = null;
                Toast.makeText(MainActivity.this, "ফাইল ম্যানেজার পাওয়া যায়নি", Toast.LENGTH_SHORT).show();
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER) {
            if (filePathCallback != null) {
                Uri[] result = null;
                if (resultCode == RESULT_OK && data != null) {
                    if (data.getData() != null) {
                        result = new Uri[] { data.getData() };
                    } else if (data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                        result = new Uri[] { data.getClipData().getItemAt(0).getUri() };
                    }
                }
                filePathCallback.onReceiveValue(result);
                filePathCallback = null;
            }
        } else if (requestCode == REQ_CREATE_DOC) {
            String content = pendingSaveContent;
            pendingSaveContent = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null || content == null) return;
            OutputStream out = null;
            try {
                out = getContentResolver().openOutputStream(data.getData());
                if (out == null) throw new IOException("no stream");
                out.write(content.getBytes(Charset.forName("UTF-8")));
                out.flush();
                Toast.makeText(this, "ফাইল সেভ হয়েছে", Toast.LENGTH_SHORT).show();
            } catch (IOException e) {
                Toast.makeText(this, "ফাইল সেভ করা যায়নি", Toast.LENGTH_LONG).show();
            } finally {
                if (out != null) try { out.close(); } catch (IOException ignored) {}
            }
        }
    }

    /* ---------------- JS bridge ---------------- */
    private class Bridge {
        /** CSV / JSON এক্সপোর্ট: ব্যবহারকারী কোথায় সেভ করবেন সেটা বেছে নেন (কোনো স্টোরেজ পারমিশন লাগে না)। */
        @JavascriptInterface
        public boolean saveFile(final String filename, final String content, final String mime) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingSaveContent = content;
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    String type = mime == null ? "text/plain" : mime.split(";")[0].trim();
                    intent.setType(type.isEmpty() ? "text/plain" : type);
                    intent.putExtra(Intent.EXTRA_TITLE, filename == null ? "hisab-export.txt" : filename);
                    try {
                        startActivityForResult(intent, REQ_CREATE_DOC);
                    } catch (ActivityNotFoundException e) {
                        pendingSaveContent = null;
                        Toast.makeText(MainActivity.this, "ফাইল সেভ করার অ্যাপ পাওয়া যায়নি", Toast.LENGTH_LONG).show();
                    }
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean copyText(final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("হিসাব", text));
                }
            });
            return true;
        }

        @JavascriptInterface
        public void setSystemBars(final boolean dark) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    applySystemBars(dark);
                    if (webView != null) webView.setBackgroundColor(Color.parseColor(dark ? "#0c1117" : "#f6f7f9"));
                }
            });
        }

        @JavascriptInterface
        public String appVersion() {
            return "2.0";
        }
    }
}

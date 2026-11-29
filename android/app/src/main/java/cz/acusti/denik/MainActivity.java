package cz.acusti.denik;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Tréninkový deník – obal kolem webové aplikace.
 * Stránka je vestavěná v APK (assets/www), data si bere z Google Apps Scriptu (Google tabulka).
 * Most NativeHttp posílá požadavky na Apps Script přímo z telefonu (bez potíží s CORS),
 * most NativeApp drží displej zapnutý během časomíry, vibruje a čte pokyny česky.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private WebViewAssetLoader loader;
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private final ExecutorService pool = Executors.newFixedThreadPool(4);

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        loader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.addJavascriptInterface(new HttpBridge(), "NativeHttp");
        web.addJavascriptInterface(new AppBridge(), "NativeApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, u)); // cizí odkazy do prohlížeče
                return true;
            }
        });
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status == TextToSpeech.SUCCESS && tts != null) {
                    int r = tts.setLanguage(new Locale("cs", "CZ"));
                    ttsReady = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
                }
            }
        });
        web.loadUrl("https://" + HOST + "/assets/www/index.html");
    }

    /** window.NativeHttp.request(id, method, url, body) → odpověď přes window.__nhCb(id, status, text). */
    private class HttpBridge {
        @JavascriptInterface
        public void request(final int id, final String method, final String url, final String body) {
            pool.execute(new Runnable() {
                @Override
                public void run() {
                    int status = 0;
                    String text = "";
                    try {
                        URL u = new URL(url);
                        String host = u.getHost();
                        boolean allowed = "script.google.com".equals(host) || "script.googleusercontent.com".equals(host);
                        if (!"https".equals(u.getProtocol()) || !allowed) throw new IOException("adresa není povolená");
                        HttpURLConnection c = (HttpURLConnection) u.openConnection();
                        c.setInstanceFollowRedirects(true);
                        c.setConnectTimeout(15000);
                        c.setReadTimeout(40000);
                        if ("POST".equals(method)) {
                            byte[] data = (body == null ? "" : body).getBytes("UTF-8");
                            c.setRequestMethod("POST");
                            c.setDoOutput(true);
                            c.setRequestProperty("Content-Type", "text/plain; charset=utf-8");
                            c.setFixedLengthStreamingMode(data.length);
                            OutputStream o = c.getOutputStream();
                            o.write(data);
                            o.close();
                        }
                        status = c.getResponseCode();
                        InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
                        if (in != null) {
                            ByteArrayOutputStream bo = new ByteArrayOutputStream();
                            byte[] buf = new byte[16384];
                            int n;
                            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                            in.close();
                            text = bo.toString("UTF-8");
                        }
                        c.disconnect();
                    } catch (Exception e) {
                        status = 0;
                        text = String.valueOf(e);
                    }
                    final String js = "window.__nhCb && window.__nhCb(" + id + "," + status + "," + JSONObject.quote(text) + ")";
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            web.evaluateJavascript(js, null);
                        }
                    });
                }
            });
        }
    }

    /** Drobnosti z telefonu pro časomíru. */
    private class AppBridge {
        @JavascriptInterface
        public void keepAwake(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(Math.max(30, Math.min(ms, 1500)), VibrationEffect.DEFAULT_AMPLITUDE));
                else v.vibrate(Math.max(30, Math.min(ms, 1500)));
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public boolean canSpeak() {
            return ttsReady;
        }

        @JavascriptInterface
        public void speak(String text) {
            if (tts != null && ttsReady) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "denik");
        }

        @JavascriptInterface
        public void stopSpeaking() {
            if (tts != null) tts.stop();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; }
        pool.shutdownNow();
        super.onDestroy();
    }

    /** Zpět: nejdřív zavře otevřené okno v aplikaci, pak jde o obrazovku zpět, nakonec aplikaci zavře. */
    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("(window.tdBack && window.tdBack()) ? 'y' : 'n'", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String v) {
                if ("\"y\"".equals(v)) return;
                if (web.canGoBack()) web.goBack(); else finish();
            }
        });
    }
}

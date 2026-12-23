package fr.petitsheros.kiosk;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.ActivityOptions;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Le jeu en plein écran. C'est aussi l'écran d'accueil de la tablette verrouillée. */
public class MainActivity extends Activity {
    /** Adresse interne : « .invalid » n'existe pas sur Internet, tout vient de la tablette. */
    private static final String HOST = "petits-heros.invalid";
    /** Les jeux ajoutés ont leur propre adresse : ils ne voient pas les réglages du jeu. */
    private static final String GAMES_HOST = "jeux." + HOST;
    private static final String HOME = "https://" + HOST + "/petits-heros.html";
    private static final long START_TIMEOUT_MS = 60000;

    private static WeakReference<MainActivity> current = new WeakReference<>(null);
    /** Vrai quand le temps de l'application est écoulé (et non un retour volontaire). */
    static volatile boolean timeUp;

    Voice voice;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Store store;
    private Kiosk kiosk;
    private WebView web;
    private String token;
    private String preload;
    private volatile File serving;      // dossier de la version affichée, null = APK
    private boolean resumed;
    private boolean opening;            // une application est en train de s'ouvrir
    private int cornerTaps;
    private long cornerSince;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;

    static void bringToFront(Context c) {
        c.startActivity(new Intent(c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
    }

    /** Prévient le jeu, s'il est ouvert. */
    static void send(String type, JSONObject data) {
        MainActivity a = current.get();
        if (a != null) a.js("window.ppNativeEvent&&ppNativeEvent(" + JSONObject.quote(type) + "," + data + ")");
    }

    static void refreshKiosk() {
        MainActivity a = current.get();
        if (a != null) a.handler.post(a::updateKiosk);
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        current = new WeakReference<>(this);
        store = new Store(this);
        kiosk = new Kiosk(this);
        voice = new Voice(this);
        try (InputStream in = getAssets().open("pre.js")) {
            preload = new String(Content.readAll(in), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        createWeb();
        if (store.pin().isEmpty() && !store.kioskOn()) openSetup();
    }

    /* --------------------------- affichage --------------------------- */

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void createWeb() {
        try {
            web = new WebView(this);
        } catch (RuntimeException e) {
            // Android remplace peut-être WebView en ce moment : nouvel essai
            Log.w("MainActivity", "affichage web absent", e);
            web = null;
            TextView t = new TextView(this);
            t.setText("Le jeu se prépare…\n\nSi ce message reste, installe ou mets à jour « Android System WebView » dans le Play Store.");
            t.setTextSize(20);
            t.setGravity(Gravity.CENTER);
            setContentView(t);
            handler.postDelayed(() -> {
                if (!isDestroyed()) createWeb();
            }, 5000);
            return;
        }
        token = UUID.randomUUID().toString();
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(true);
        s.setTextZoom(100);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setOnLongClickListener(v -> true); // pas de menu « copier / partager »
        web.setHapticFeedbackEnabled(false);
        web.addJavascriptInterface(new Bridge(this, token), "PPNative");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        setContentView(web);
        web.loadUrl(HOME);
    }

    void js(String code) {
        handler.post(() -> {
            if (web != null) web.evaluateJavascript(code, null);
        });
    }

    void reload() {
        handler.post(() -> {
            if (web != null) web.loadUrl(HOME);
        });
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String host = u.getHost();
            boolean game = HOST.equals(host);
            if (!game && !GAMES_HOST.equals(host)) return null;
            String path = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
            if (!game && !path.startsWith("jeux/")) return notFound();
            if (game && path.equals("petits-heros.html")) {
                serving = Content.active();
                return page();
            }
            InputStream in = Content.open(serving, path);
            return in == null ? notFound() : reply(200, "OK", mime(path), in);
        }

        /** La page du jeu, avec le jeton et les fonctions de la tablette en tête. */
        private WebResourceResponse page() {
            try (InputStream in = Content.open(serving, "petits-heros.html")) {
                if (in == null) return notFound();
                String html = new String(Content.readAll(in), StandardCharsets.UTF_8);
                String script = "<script>" + preload.replace("%TOKEN%", token)
                        .replace("%JEUX%", "https://" + GAMES_HOST + "/") + "</script>";
                int at = html.indexOf("<head>") + 6;
                html = html.substring(0, at) + script + html.substring(at);
                return reply(200, "OK", "text/html", new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
            } catch (IOException e) {
                return notFound();
            }
        }

        private WebResourceResponse notFound() {
            return reply(404, "Not Found", "text/plain", new ByteArrayInputStream(new byte[0]));
        }

        private WebResourceResponse reply(int status, String reason, String mime, InputStream in) {
            boolean text = mime.startsWith("text/") || mime.equals("application/json");
            return new WebResourceResponse(mime, text ? "utf-8" : null, status, reason,
                    Collections.singletonMap("Cache-Control", "no-store"), in);
        }

        /** Un lien ne doit jamais quitter le jeu ; les cadres (carte, jeux) restent libres. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            String scheme = r.getUrl().getScheme();
            boolean http = "https".equals(scheme) || "http".equals(scheme);
            if (!http) return true;
            return r.isForMainFrame() && !HOST.equals(r.getUrl().getHost());
        }

        @Override
        public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) { watchStart(); }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            Log.w("MainActivity", "affichage web arrêté, redémarrage");
            if (v == web) {
                v.destroy();
                createWeb();
            }
            return true;
        }
    }

    private static String mime(String path) {
        String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "html": case "htm": return "text/html";
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json": case "webmanifest": return "application/json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "webp": return "image/webp";
            case "mp3": return "audio/mpeg";
            case "ogg": return "audio/ogg";
            case "wav": return "audio/wav";
            case "mp4": return "video/mp4";
            case "webm": return "video/webm";
            case "wasm": return "application/wasm";
            case "woff": return "font/woff";
            case "woff2": return "font/woff2";
            case "ttf": return "font/ttf";
            default: return "application/octet-stream";
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
            if (!origin.startsWith("https://" + HOST)) {
                cb.invoke(origin, false, false);
                return;
            }
            String p = Manifest.permission.ACCESS_FINE_LOCATION;
            if (checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED || kiosk.grant(p)) {
                cb.invoke(origin, true, false);
                return;
            }
            geoOrigin = origin;
            geoCallback = cb;
            requestPermissions(new String[]{p, Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (geoCallback == null) return;
        boolean ok = false;
        for (int r : results) ok |= r == PackageManager.PERMISSION_GRANTED;
        geoCallback.invoke(geoOrigin, ok, false);
        geoCallback = null;
    }

    /* ------------- une mise à jour qui ne démarre pas est retirée ------------- */

    private final Runnable startFailed = () -> {
        if (!Content.onTrial()) return;
        Content.startFailed();
        reload();
    };

    private void watchStart() {
        handler.removeCallbacks(startFailed);
        if (resumed && Content.onTrial()) handler.postDelayed(startFailed, START_TIMEOUT_MS);
    }

    void gameReady() {
        File active = Content.active();
        boolean showsActive = active == null ? serving == null : active.equals(serving);
        if (showsActive) Content.confirm();
        handler.removeCallbacks(startFailed);
    }

    /* --------------------------- verrouillage --------------------------- */

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        opening = false;
        if (web != null) web.onResume();
        endSession();
        updateKiosk();
        watchStart();
    }

    @Override
    protected void onPause() {
        resumed = false;
        handler.removeCallbacks(startFailed);
        voice.stop();
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (current.get() == this) current.clear();
        voice.close();
        if (web != null) web.destroy();
        web = null;
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    private void updateKiosk() {
        // l'écran de verrouillage d'Android ne doit jamais cacher le jeu
        int overLock = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD;
        if (store.kioskOn()) getWindow().addFlags(overLock);
        else getWindow().clearFlags(overLock);
        if (store.kioskOn()) {
            if (store.session().isEmpty()) kiosk.apply(null);
            if (resumed && !opening && !locked()) startLock();
        } else {
            kiosk.release();
            if (locked()) stopLock();
        }
        fullscreen();
    }

    /** La liste des applications a changé : la nouvelle doit être gelée elle aussi. */
    void reapply() { handler.post(this::updateKiosk); }

    private boolean locked() {
        ActivityManager am = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
        return am.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
    }

    private void startLock() {
        try {
            startLockTask();
        } catch (RuntimeException e) {
            Log.w("MainActivity", "verrouillage refusé", e);
        }
    }

    private void stopLock() {
        try {
            stopLockTask();
        } catch (RuntimeException e) {
            Log.w("MainActivity", "déverrouillage refusé", e);
        }
    }

    @SuppressWarnings("deprecation")
    private void fullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fullscreen();
    }

    /* --------------------- application débloquée --------------------- */

    /** Appelée par le jeu, hors du fil principal. Renvoie un message d'erreur, ou null. */
    String openApp(String pkg) {
        String[] error = {"La tablette n'a pas répondu."};
        CountDownLatch done = new CountDownLatch(1);
        handler.post(() -> {
            error[0] = openAppNow(pkg);
            done.countDown();
        });
        try {
            if (!done.await(8, TimeUnit.SECONDS)) return "La tablette n'a pas répondu.";
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return error[0];
    }

    private String openAppNow(String pkg) {
        boolean lock = store.kioskOn();
        opening = true;
        timeUp = false;
        if (lock && kiosk.isOwner()) kiosk.apply(pkg);   // autorise et dégèle l'application
        else if (locked()) stopLock();                   // verrouillage simple : Android l'exige
        Intent i = getPackageManager().getLaunchIntentForPackage(pkg);
        if (i == null) {
            opening = false;
            updateKiosk();
            return "Cette application n'est plus installée.";
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Bundle options = null;
        if (Build.VERSION.SDK_INT >= 28 && lock && kiosk.isOwner()) {
            ActivityOptions o = ActivityOptions.makeBasic();
            o.setLockTaskEnabled(true);
            options = o.toBundle();
        }
        try {
            store.setSession(pkg);
            startActivity(i, options);
            SessionService.start(this);
            return null;
        } catch (RuntimeException e) {
            Log.w("MainActivity", "ouverture refusée", e);
            store.setSession("");
            opening = false;
            updateKiosk();
            return "Cette application ne s'ouvre pas.";
        }
    }

    /** Le jeu est de retour au premier plan : le temps restant est gardé. */
    private void endSession() {
        if (store.session().isEmpty()) return;
        boolean up = timeUp;
        timeUp = false;
        store.setSession("");
        stopService(new Intent(this, SessionService.class));
        // après l'arrêt du service, qui enregistre les dernières secondes
        handler.postDelayed(() -> send("appEnded", Sync.json("timeUp", up)), 500);
    }

    /* --------------------- accès du parent --------------------- */

    void openSetup() { handler.post(() -> startActivity(new Intent(this, SetupActivity.class))); }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { send("back", new JSONObject()); }

    /** Cinq touches rapides dans le coin en haut à gauche : entrée de secours du parent. */
    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
            float size = 72 * getResources().getDisplayMetrics().density;
            if (e.getX() < size && e.getY() < size) {
                if (e.getEventTime() - cornerSince > 2500) {
                    cornerSince = e.getEventTime();
                    cornerTaps = 0;
                }
                if (++cornerTaps >= 5) {
                    cornerTaps = 0;
                    PinDialog.ask(this, this::openSetup);
                }
            } else {
                cornerTaps = 0;
            }
        }
        return super.dispatchTouchEvent(e);
    }
}

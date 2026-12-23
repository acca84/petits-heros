package fr.petitsheros.kiosk;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.DateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/** Échanges avec l'addon Home Assistant : jeu, images, application, demandes du parent. */
class Sync {
    private static final String TAG = "Sync";
    private static final int EVERY_SEC = 60;
    private static final long RETRY_INSTALL_MS = 6 * 3600 * 1000L;

    private static final ScheduledExecutorService worker = Executors.newSingleThreadScheduledExecutor();
    /** Requêtes du jeu : séparées, pour ne pas attendre un gros téléchargement. */
    private static final ExecutorService web = Executors.newFixedThreadPool(2);
    private static Context app;
    private static Store store;

    static void start(Context c) {
        app = c.getApplicationContext();
        store = new Store(app);
        worker.scheduleWithFixedDelay(() -> run(false), 3, EVERY_SEC, TimeUnit.SECONDS);
    }

    static void now() { worker.execute(() -> run(true)); }

    private static void run(boolean manual) {
        String message;
        try {
            if (store.server().isEmpty()) {
                message = "Adresse de Home Assistant à remplir.";
            } else {
                message = check();
            }
        } catch (IOException | JSONException e) {
            Log.w(TAG, "échange impossible", e);
            message = "Home Assistant ne répond pas : " + e.getMessage();
        } catch (RuntimeException e) {
            Log.e(TAG, "erreur", e); // sans ce filet, une erreur arrêterait tous les contrôles suivants
            message = "Erreur pendant la mise à jour : " + e;
        }
        if (message != null) store.setSyncMessage(message);
        if (manual) MainActivity.send("syncDone", json("message", store.syncMessage()));
    }

    private static String check() throws IOException, JSONException {
        JSONObject r = new JSONObject(text(request("GET", "/api/tablette", null)));
        commands(r.optJSONArray("commands"));

        String done = null;
        JSONObject content = r.optJSONObject("content");
        if (content != null) {
            String hash = content.getString("hash");
            if (!hash.equals(Content.activeHash()) && !Content.isBad(hash)) {
                downloadContent(hash);
                done = "Jeu mis à jour (v" + content.optString("version") + ").";
                MainActivity.send("updated", new JSONObject());
            }
        }

        JSONObject apk = r.optJSONObject("app");
        if (apk != null && apk.getInt("versionCode") > BuildConfig.VERSION_CODE) {
            String v = apk.optString("versionName");
            if (!new Kiosk(app).isOwner()) {
                return "Application v" + v + " disponible : installe-la depuis la page de l'addon.";
            }
            if (store.session().isEmpty()) installApp(apk);
        } else if (Content.isBad(content == null ? "" : content.optString("hash"))) {
            return null; // garde le message qui explique le retour à la version précédente
        }
        return done != null ? done : "À jour, contrôlé à "
                + DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()) + ".";
    }

    /** Demandes faites par le parent dans l'addon ; chacune n'est exécutée qu'une fois. */
    private static void commands(JSONArray list) throws IOException, JSONException {
        if (list == null) return;
        for (int i = 0; i < list.length(); i++) {
            JSONObject o = list.getJSONObject(i);
            // confirmée avant d'être faite : une demande ne doit jamais se répéter
            request("POST", "/api/tablette/fait", new JSONObject().put("id", o.getString("id"))).disconnect();
            switch (o.getString("type")) {
                case "resetPin":
                    store.setPin("");
                    MainActivity.send("pin", new JSONObject());
                    break;
                case "unlock":
                    store.setKioskOn(false);
                    MainActivity.refreshKiosk();
                    break;
                case "lock":
                    if (!store.pin().isEmpty()) {
                        store.setKioskOn(true);
                        MainActivity.refreshKiosk();
                    }
                    break;
                default:
                    Log.w(TAG, "demande inconnue");
            }
        }
    }

    /* ------------------------ contenu ------------------------ */

    private static void downloadContent(String hash) throws IOException, JSONException {
        if (!hash.matches("[0-9a-f]{64}")) throw new IOException("réponse illisible");
        byte[] raw = bytes(request("GET", "/api/manifest", null));
        JSONObject m = new JSONObject(new String(raw, StandardCharsets.UTF_8));
        if (!hash.equals(m.getString("hash"))) throw new IOException("le jeu vient de changer, nouvel essai bientôt");

        Map<String, String> have = new HashMap<>();
        File old = Content.active();
        if (old != null) {
            try (InputStream in = new FileInputStream(new File(old, Content.MANIFEST))) {
                JSONArray f = new JSONObject(new String(Content.readAll(in), StandardCharsets.UTF_8)).getJSONArray("files");
                for (int i = 0; i < f.length(); i++) {
                    have.put(f.getJSONObject(i).getString("path"), f.getJSONObject(i).getString("sha256"));
                }
            }
        }

        File tmp = new File(Content.root(), "tmp");
        Content.delete(tmp);
        JSONArray files = m.getJSONArray("files");
        for (int i = 0; i < files.length(); i++) {
            JSONObject f = files.getJSONObject(i);
            String path = f.getString("path");
            String sha = f.getString("sha256");
            if (!Content.safe(path)) throw new IOException("nom de fichier refusé");
            File to = new File(tmp, path);
            to.getParentFile().mkdirs();
            InputStream in = sha.equals(have.get(path))
                    ? new FileInputStream(new File(old, path))
                    : stream(request("GET", "/contenu/" + encodePath(path), null));
            save(in, to, sha);
        }
        save(new ByteArrayInputStream(raw), new File(tmp, Content.MANIFEST), null);

        File dir = new File(Content.root(), hash);
        Content.delete(dir);
        if (!tmp.renameTo(dir)) throw new IOException("écriture impossible");
        Content.activate(hash);
    }

    private static String encodePath(String path) throws IOException {
        StringBuilder b = new StringBuilder();
        for (String part : path.split("/")) {
            if (b.length() > 0) b.append('/');
            b.append(URLEncoder.encode(part, "UTF-8").replace("+", "%20"));
        }
        return b.toString();
    }

    private static void save(InputStream in, File to, String sha) throws IOException {
        MessageDigest md;
        try {
            md = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
        try (InputStream i = in; OutputStream out = new FileOutputStream(to)) {
            byte[] buf = new byte[32768];
            for (int n; (n = i.read(buf)) > 0; ) {
                md.update(buf, 0, n);
                out.write(buf, 0, n);
            }
        }
        if (sha == null) return;
        StringBuilder hex = new StringBuilder();
        for (byte b : md.digest()) hex.append(String.format("%02x", b));
        if (!hex.toString().equals(sha)) throw new IOException("fichier abîmé pendant le transfert");
    }

    /* ------------------------ application ------------------------ */

    /** Installation silencieuse. Android refuse un APK signé avec une autre clé. */
    private static void installApp(JSONObject apk) throws IOException, JSONException {
        int code = apk.getInt("versionCode");
        long last = store.p.getLong("installAt", 0);
        if (store.p.getInt("installCode", 0) == code
                && Math.abs(System.currentTimeMillis() - last) < RETRY_INSTALL_MS) return;

        File f = new File(app.getCacheDir(), "application.apk");
        save(stream(request("GET", "/app/petits-heros.apk", null)), f, apk.getString("sha256"));
        store.p.edit().putInt("installCode", code).putLong("installAt", System.currentTimeMillis()).commit();

        PackageInstaller pi = app.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
                new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(app.getPackageName());
        int id = pi.createSession(params);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("apk", 0, f.length())) {
                byte[] buf = new byte[65536];
                for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                s.fsync(out);
            }
            int flags = PendingIntent.FLAG_UPDATE_CURRENT
                    | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(app, 1, new Intent(app, InstallReceiver.class), flags).getIntentSender());
        }
    }

    /* ------------------------ requêtes ------------------------ */

    interface Reply { void done(int status, String body); }

    /** Requête faite pour le jeu ; statut 0 quand le serveur ne répond pas. */
    static void forGame(String method, String path, String body, Reply reply) {
        web.execute(() -> {
            try {
                HttpURLConnection h = open(method, path, body);
                int status = h.getResponseCode();
                InputStream in = status < 400 ? h.getInputStream() : h.getErrorStream();
                String t = in == null ? "" : new String(Content.readAll(in), StandardCharsets.UTF_8);
                h.disconnect();
                reply.done(status, t);
            } catch (IOException e) {
                reply.done(0, "");
            }
        });
    }

    private static HttpURLConnection request(String method, String path, JSONObject body) throws IOException {
        HttpURLConnection h = open(method, path, body == null ? null : body.toString());
        int status = h.getResponseCode();
        if (status != 200) {
            h.disconnect();
            throw new IOException("réponse " + status);
        }
        return h;
    }

    private static HttpURLConnection open(String method, String path, String body) throws IOException {
        String base = store.server();
        if (base.isEmpty()) throw new IOException("adresse absente");
        HttpURLConnection h = (HttpURLConnection) new URL(base + path).openConnection();
        h.setConnectTimeout(6000);
        h.setReadTimeout(30000);
        h.setUseCaches(false);
        h.setRequestMethod(method);
        h.setRequestProperty("X-PP-Id", store.deviceId());
        h.setRequestProperty("X-PP-Model", Build.MODEL.replaceAll("[^ -~]", "?"));
        h.setRequestProperty("X-PP-Android", Build.VERSION.RELEASE);
        h.setRequestProperty("X-PP-App", BuildConfig.VERSION_NAME);
        h.setRequestProperty("X-PP-Content", Content.activeHash());
        h.setRequestProperty("X-PP-Lock", !store.kioskOn() ? "off" : new Kiosk(app).isOwner() ? "full" : "pin");
        if (body != null) {
            h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json");
            try (OutputStream out = h.getOutputStream()) {
                out.write(body.getBytes(StandardCharsets.UTF_8));
            }
        }
        return h;
    }

    private static InputStream stream(HttpURLConnection h) throws IOException { return h.getInputStream(); }

    private static byte[] bytes(HttpURLConnection h) throws IOException {
        try (InputStream in = h.getInputStream()) {
            return Content.readAll(in);
        }
    }

    private static String text(HttpURLConnection h) throws IOException {
        return new String(bytes(h), StandardCharsets.UTF_8);
    }

    static JSONObject json(String k, Object v) {
        try {
            return new JSONObject().put(k, v);
        } catch (JSONException e) {
            throw new IllegalArgumentException(e);
        }
    }
}

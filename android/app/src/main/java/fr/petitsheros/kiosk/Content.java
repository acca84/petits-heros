package fr.petitsheros.kiosk;

import android.content.Context;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Fichiers du jeu. L'APK contient une version d'origine ; l'addon en envoie de
 * nouvelles, rangées chacune dans son dossier. Une version qui ne démarre pas
 * est abandonnée et la précédente revient.
 */
class Content {
    static final String MANIFEST = "manifest.json";
    private static Context app;
    private static Store store;

    static void init(Context c) {
        app = c.getApplicationContext();
        store = new Store(app);
        // un APK plus récent que le contenu reçu reprend la main
        JSONObject info = info();
        if (info != null && compare(bundledVersion(), info.optString("version")) > 0) {
            store.p.edit().remove("content").remove("contentPrevious").remove("contentTrial").commit();
        }
    }

    static File root() { return new File(app.getFilesDir(), "contenu"); }

    /** Dossier utilisé, ou null pour la version de l'APK. */
    static File active() {
        String h = activeHash();
        if (h.isEmpty()) return null;
        File d = new File(root(), h);
        return new File(d, "petits-heros.html").isFile() ? d : null;
    }

    static String activeHash() { return store.p.getString("content", ""); }

    static boolean isBad(String hash) { return hash.equals(store.p.getString("contentBad", "")); }

    static synchronized void activate(String hash) {
        String old = activeHash();
        store.p.edit()
                .putString("contentPrevious", old)
                .putString("content", hash)
                .putBoolean("contentTrial", true)
                .putBoolean("contentRetried", false)
                .commit();
        File[] dirs = root().listFiles();
        if (dirs == null) return;
        for (File d : dirs) {
            if (!d.getName().equals(hash) && !d.getName().equals(old)) delete(d);
        }
    }

    /** Version reçue mais pas encore vue en marche. */
    static boolean onTrial() { return store.p.getBoolean("contentTrial", false); }

    static void confirm() { store.p.edit().putBoolean("contentTrial", false).apply(); }

    /** Le jeu n'a pas démarré à temps : un second essai, puis la version précédente revient. */
    static synchronized void startFailed() {
        if (store.p.getBoolean("contentRetried", false)) rollback();
        else store.p.edit().putBoolean("contentRetried", true).commit();
    }

    private static void rollback() {
        String bad = activeHash();
        String old = store.p.getString("contentPrevious", "");
        store.p.edit()
                .putString("content", old)
                .remove("contentPrevious")
                .putString("contentBad", bad)
                .putBoolean("contentTrial", false)
                .commit();
        store.setSyncMessage("La dernière mise à jour du jeu ne démarrait pas : la version précédente est revenue.");
    }

    /** Retour à la version de l'APK, demandé par le parent. */
    static synchronized void reset() {
        store.p.edit()
                .putString("contentBad", activeHash())
                .remove("content").remove("contentPrevious").remove("contentTrial")
                .commit();
    }

    static JSONObject info() {
        File d = active();
        if (d == null) return null;
        try (InputStream in = new FileInputStream(new File(d, MANIFEST))) {
            JSONObject m = new JSONObject(new String(readAll(in), StandardCharsets.UTF_8));
            return new JSONObject().put("version", m.optString("version"))
                    .put("at", new File(d, MANIFEST).lastModified());
        } catch (IOException | JSONException e) {
            return null;
        }
    }

    static String bundledVersion() {
        try (InputStream in = app.getAssets().open("www/petits-heros.html")) {
            Matcher m = Pattern.compile("GAME_VERSION = '([0-9.]+)'")
                    .matcher(new String(readAll(in), StandardCharsets.UTF_8));
            return m.find() ? m.group(1) : "0";
        } catch (IOException e) {
            return "0";
        }
    }

    /** Ouvre un fichier du dossier donné, ou de l'APK si dir est null. Null s'il n'existe pas. */
    static InputStream open(File dir, String path) {
        if (!safe(path)) return null;
        try {
            if (dir == null) return app.getAssets().open("www/" + path);
            File f = new File(dir, path);
            return f.isFile() ? new FileInputStream(f) : null;
        } catch (IOException e) {
            return null;
        }
    }

    static boolean safe(String path) {
        return !path.isEmpty() && !path.startsWith("/") && path.indexOf('\\') < 0
                && path.indexOf('\0') < 0 && !("/" + path + "/").contains("/../");
    }

    static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        return out.toByteArray();
    }

    static void delete(File f) {
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) delete(k);
        f.delete();
    }

    static int compare(String a, String b) {
        String[] x = a.split("\\.");
        String[] y = b.split("\\.");
        for (int i = 0; i < 3; i++) {
            int d = num(x, i) - num(y, i);
            if (d != 0) return d;
        }
        return 0;
    }

    private static int num(String[] v, int i) {
        try {
            return i < v.length ? Integer.parseInt(v[i]) : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}

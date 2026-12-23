package fr.petitsheros.kiosk;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Fonctions de la tablette offertes au jeu. Une carte ou un jeu ajouté, affichés
 * dans un cadre, voient aussi cet objet : sans le jeton donné à la page du jeu,
 * leurs appels sont refusés.
 */
class Bridge {
    /** Ces applications ouvriraient la porte au reste de la tablette. */
    private static final Set<String> NEVER = new HashSet<>(Arrays.asList(
            "com.android.settings", "com.huawei.systemmanager", "com.android.packageinstaller"));

    private final MainActivity activity;
    private final Store store;
    private final String token;
    private final Map<String, String> icons = new HashMap<>();

    Bridge(MainActivity a, String token) {
        activity = a;
        store = new Store(a);
        this.token = token;
    }

    @JavascriptInterface
    public String call(String key, String method, String args) {
        if (!token.equals(key)) return "null";
        try {
            Object r = run(method, new JSONObject(args));
            if (r == null) return "null";
            return r instanceof String ? JSONObject.quote((String) r) : r.toString();
        } catch (JSONException | RuntimeException e) {
            Log.e("Bridge", method, e);
            return "null";
        }
    }

    private Object run(String method, JSONObject a) throws JSONException {
        switch (method) {
            case "ready": activity.gameReady(); return true;
            case "state": return state();
            case "getServer": return store.server();
            case "setServer": store.setServer(a.getString("url")); Sync.now(); return true;
            case "getPin": return store.pin();
            case "setPin": store.setPin(a.getString("hash")); return true;
            case "syncNow": Sync.now(); return true;
            case "openSetup": activity.openSetup(); return true;
            case "apps": return apps();
            case "listApps": return listApps();
            case "setApp":
                if (NEVER.contains(a.getString("pkg")) || launch(a.getString("pkg")) == null) return false;
                store.setApp(a.getString("pkg"), a.getInt("minutes"), a.getInt("cost"));
                activity.reapply();
                return true;
            case "removeApp":
                store.removeApp(a.getString("pkg"));
                new Kiosk(activity).forget(a.getString("pkg"));
                return true;
            case "startApp": return startApp(a.getString("pkg"), a.getInt("maxSec"));
            case "takeUsage": return store.takeUsage();
            case "contentInfo": return Content.info();
            case "resetContent": Content.reset(); activity.reload(); return true;
            case "speak":
                activity.voice.speak(a.getString("text"), (float) a.optDouble("rate", 1), (float) a.optDouble("pitch", 1));
                return true;
            case "stopSpeak": activity.voice.stop(); return true;
            case "http":
                String path = a.getString("path");
                if (!path.startsWith("/api/family") && !path.equals("/api/ping") && !path.equals("/content.json")) return false;
                String id = a.getString("id");
                Sync.forGame(a.getString("method"), path, a.isNull("body") ? null : a.getString("body"),
                        (status, body) -> activity.js("__ppHttp(" + JSONObject.quote(id) + "," + status + "," + JSONObject.quote(body) + ")"));
                return true;
            default: return null;
        }
    }

    private JSONObject state() throws JSONException {
        String lock;
        if (!store.kioskOn()) lock = "🔓 Verrouillage arrêté.";
        else if (new Kiosk(activity).isOwner()) lock = "🔒 Verrouillage complet.";
        else lock = "⚠️ Verrouillage simple : l'enfant peut en sortir. Voir la notice pour le verrouillage complet.";
        return new JSONObject().put("lock", lock)
                .put("appVersion", BuildConfig.VERSION_NAME)
                .put("sync", store.syncMessage());
    }

    private JSONArray apps() throws JSONException {
        JSONArray out = new JSONArray();
        JSONArray a = store.apps();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            String pkg = o.getString("pkg");
            if (launch(pkg) == null) continue; // désinstallée depuis
            out.put(describe(pkg).put("minutes", o.getInt("minutes")).put("cost", o.getInt("cost"))
                    .put("left", store.left(pkg)));
        }
        return out;
    }

    private JSONArray listApps() throws JSONException {
        PackageManager pm = activity.getPackageManager();
        Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        Set<String> pkgs = new HashSet<>();
        for (ResolveInfo r : pm.queryIntentActivities(i, 0)) pkgs.add(r.activityInfo.packageName);
        pkgs.remove(activity.getPackageName());
        pkgs.removeAll(NEVER);
        List<JSONObject> l = new ArrayList<>();
        for (String p : pkgs) l.add(describe(p));
        Collections.sort(l, (x, y) -> x.optString("label").compareToIgnoreCase(y.optString("label")));
        return new JSONArray(l);
    }

    private Intent launch(String pkg) { return activity.getPackageManager().getLaunchIntentForPackage(pkg); }

    private JSONObject describe(String pkg) throws JSONException {
        PackageManager pm = activity.getPackageManager();
        String label = pkg;
        try {
            ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
            label = pm.getApplicationLabel(info).toString();
            // une application gelée peut avoir une icône grise : la première vue est gardée
            if (!icons.containsKey(pkg)) icons.put(pkg, png(pm.getApplicationIcon(info)));
        } catch (PackageManager.NameNotFoundException e) {
            Log.w("Bridge", "application absente");
        }
        return new JSONObject().put("pkg", pkg).put("label", label).put("icon", icons.get(pkg));
    }

    private static String png(Drawable d) {
        Bitmap b = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888);
        d.setBounds(0, 0, 96, 96);
        d.draw(new Canvas(b));
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.PNG, 100, out);
        return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    private JSONObject startApp(String pkg, int maxSec) throws JSONException {
        JSONObject conf = store.app(pkg);
        if (conf == null || maxSec <= 0) return new JSONObject().put("ok", false);
        int before = store.left(pkg);
        if (before < 5) store.setLeft(pkg, conf.getInt("minutes") * 60);
        store.setCap(maxSec);
        String error = activity.openApp(pkg);
        if (error != null) {
            store.setLeft(pkg, before);
            return new JSONObject().put("ok", false).put("error", error);
        }
        return new JSONObject().put("ok", true);
    }
}

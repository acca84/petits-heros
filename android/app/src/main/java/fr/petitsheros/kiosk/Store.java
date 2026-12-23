package fr.petitsheros.kiosk;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.UUID;

/** Réglages gardés sur la tablette. */
class Store {
    static final int MIN_MINUTES = 5;
    static final int MAX_MINUTES = 120;
    static final int MAX_COST = 500;

    final SharedPreferences p;

    Store(Context c) {
        p = c.getApplicationContext().getSharedPreferences("petits-heros", Context.MODE_PRIVATE);
    }

    String server() { return p.getString("server", ""); }
    void setServer(String v) { p.edit().putString("server", v).apply(); }

    String pin() { return p.getString("pin", ""); }
    void setPin(String hash) { p.edit().putString("pin", hash).apply(); }

    boolean kioskOn() { return p.getBoolean("kiosk", false); }
    void setKioskOn(boolean v) { p.edit().putBoolean("kiosk", v).commit(); }

    String syncMessage() { return p.getString("syncMessage", ""); }
    void setSyncMessage(String v) { p.edit().putString("syncMessage", v).apply(); }

    /** Numéro au hasard : distingue les tablettes dans l'addon. */
    synchronized String deviceId() {
        String id = p.getString("deviceId", "");
        if (id.isEmpty()) {
            id = UUID.randomUUID().toString().substring(0, 8);
            p.edit().putString("deviceId", id).commit();
        }
        return id;
    }

    /** Même calcul que hashPin() dans le jeu : un seul code pour les deux. */
    static String hashPin(String v) {
        int h = 5381;
        for (int i = 0; i < v.length(); i++) h = (h * 33) ^ v.charAt(i);
        return Long.toString(h & 0xffffffffL, 36);
    }

    /* ---------------- applications à débloquer ---------------- */

    synchronized JSONArray apps() {
        try {
            return new JSONArray(p.getString("apps", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    synchronized JSONObject app(String pkg) {
        JSONArray a = apps();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && o.optString("pkg").equals(pkg)) return o;
        }
        return null;
    }

    synchronized void setApp(String pkg, int minutes, int cost) throws JSONException {
        JSONArray a = apps();
        JSONObject o = null;
        for (int i = 0; i < a.length(); i++) {
            if (a.getJSONObject(i).optString("pkg").equals(pkg)) o = a.getJSONObject(i);
        }
        if (o == null) {
            o = new JSONObject().put("pkg", pkg);
            a.put(o);
        }
        o.put("minutes", Math.max(MIN_MINUTES, Math.min(MAX_MINUTES, minutes)));
        o.put("cost", Math.max(0, Math.min(MAX_COST, cost)));
        p.edit().putString("apps", a.toString()).commit();
    }

    synchronized void removeApp(String pkg) {
        JSONArray a = apps();
        JSONArray b = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && !o.optString("pkg").equals(pkg)) b.put(o);
        }
        p.edit().putString("apps", b.toString()).remove("left." + pkg).commit();
    }

    /* ---------------- temps accordé ---------------- */

    /** Secondes déjà payées et pas encore utilisées. */
    int left(String pkg) { return p.getInt("left." + pkg, 0); }
    void setLeft(String pkg, int sec) { p.edit().putInt("left." + pkg, Math.max(0, sec)).apply(); }

    String session() { return p.getString("session", ""); }
    void setSession(String pkg) { p.edit().putString("session", pkg).commit(); }

    int cap() { return p.getInt("cap", 0); }
    void setCap(int sec) { p.edit().putInt("cap", sec).apply(); }

    synchronized void addUsage(int sec) { p.edit().putInt("usage", p.getInt("usage", 0) + sec).apply(); }

    synchronized int takeUsage() {
        int v = p.getInt("usage", 0);
        p.edit().putInt("usage", 0).apply();
        return v;
    }
}

package fr.petitsheros.kiosk;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.InputType;
import android.view.View;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** Réglages de la tablette, réservés au parent. */
public class SetupActivity extends Activity {
    /** En dessous, plusieurs écrans du jeu s'affichent mal. */
    private static final int WEBVIEW_MIN = 88;

    private Store store;
    private Kiosk kiosk;
    private Voice voice;
    private LinearLayout box;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        store = new Store(this);
        kiosk = new Kiosk(this);
        voice = new Voice(this);
    }

    @Override
    protected void onResume() {
        super.onResume();
        draw(); // les autorisations ont pu changer dans les réglages d'Android
    }

    @Override
    protected void onDestroy() {
        voice.close();
        super.onDestroy();
    }

    private void draw() {
        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(pad, pad, pad, pad);
        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        scroll.addView(box);
        setContentView(scroll);

        text("Réglages de la tablette", 26, Color.rgb(23, 50, 74));

        title("1. Code parent");
        boolean pin = !store.pin().isEmpty();
        note(pin ? "✅ Le code est choisi. Il sert aussi dans le jeu." : "À faire : choisis un code à 4 chiffres.");
        button(pin ? "Changer le code" : "Choisir le code", () -> PinDialog.create(this, this::draw));

        title("2. Home Assistant");
        note("Adresse de l'addon « Petits Héros », par exemple http://192.168.1.10:3100");
        EditText server = new EditText(this);
        server.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        server.setText(store.server());
        box.addView(server);
        button("Enregistrer et tester", () -> testServer(server.getText().toString()));
        if (!store.syncMessage().isEmpty()) note(store.syncMessage());

        title("3. Autorisations");
        boolean overlay = Settings.canDrawOverlays(this);
        note(overlay ? "✅ Bulle « temps restant » autorisée."
                : "À faire : autorise l'affichage par-dessus les autres applications. La bulle montre le temps restant et ramène au jeu.");
        if (!overlay) button("Autoriser la bulle", () -> settings(new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))));
        boolean battery = ((PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName());
        note(battery ? "✅ L'économie de batterie n'arrête pas le compteur."
                : "À faire : retire l'application de l'économie de batterie, pour que le compteur ne soit jamais arrêté.");
        if (!battery) batteryButton();
        if (isHuawei()) {
            note("Sur Huawei : Réglages > Batterie > Lancement d'applications > Petits Héros, choisis « Gérer manuellement » et laisse les trois options activées.");
        }
        webViewNote();
        button("Tester la voix", () -> {
            String p = voice.problem();
            if (p != null) toast(p);
            else voice.speak("Bonjour petit héros !", 0.95f, 1.15f);
        });

        title("4. Verrouillage");
        boolean owner = kiosk.isOwner();
        boolean on = store.kioskOn();
        note(owner ? "✅ Verrouillage complet possible."
                : "⚠️ Verrouillage simple seulement : l'enfant peut en sortir avec les boutons de la tablette. Le verrouillage complet demande une commande depuis un ordinateur, expliquée dans la notice.");
        note(on ? "🔒 Le verrouillage est activé." : "🔓 Le verrouillage est arrêté.");
        button(on ? "Arrêter le verrouillage" : "Activer le verrouillage", () -> setLock(!on));
        button("Ouvrir les réglages d'Android", () -> settings(new Intent(Settings.ACTION_SETTINGS)));
        if (owner) button("Retirer les droits de l'application", this::removeOwner);

        title("");
        button("Retour au jeu", this::finish);
    }

    private void setLock(boolean on) {
        if (on && store.pin().isEmpty()) {
            toast("Choisis d'abord le code parent.");
            return;
        }
        store.setKioskOn(on);
        if (on) {
            kiosk.apply(null);
            finish(); // le jeu se verrouille à son retour
        } else {
            unlock();
            draw();
        }
    }

    private void unlock() {
        kiosk.release();
        ActivityManager am = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
        if (am.getLockTaskModeState() == ActivityManager.LOCK_TASK_MODE_NONE) return;
        try {
            stopLockTask();
        } catch (RuntimeException e) {
            toast("Android garde l'écran épinglé : appuie longtemps sur Retour et Récents.");
        }
    }

    /** Les réglages d'Android sont hors du jeu : le verrouillage s'arrête d'abord. */
    private void settings(Intent i) {
        if (store.kioskOn()) {
            store.setKioskOn(false);
            unlock();
            toast("Verrouillage arrêté. Pense à le réactiver ici ensuite.");
        }
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast("Cet écran n'existe pas sur cette tablette.");
        }
    }

    @SuppressLint("BatteryLife")
    private void batteryButton() {
        button("Retirer de l'économie de batterie", () -> settings(new Intent(
                Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))));
    }

    private void removeOwner() {
        new AlertDialog.Builder(this)
                .setTitle("Retirer les droits ?")
                .setMessage("Le verrouillage complet s'arrête et l'application peut être désinstallée. Pour y revenir, il faudra refaire la commande depuis un ordinateur.")
                .setPositiveButton("Retirer", (d, w) -> {
                    store.setKioskOn(false);
                    unlock();
                    kiosk.clearOwner();
                    draw();
                })
                .setNegativeButton("Annuler", null)
                .show();
    }

    private void testServer(String raw) {
        String v = raw.trim().replaceAll("/+$", "");
        if (!v.isEmpty() && !v.matches("(?i)https?://.*")) v = "http://" + v;
        String host = Uri.parse(v).getHost();
        if (!v.isEmpty() && (host == null || host.isEmpty())) {
            toast("Adresse non valide.");
            return;
        }
        store.setServer(v);
        Sync.now();
        Sync.forGame("GET", "/api/ping", null, (status, body) -> runOnUiThread(() -> {
            toast(status == 200 && body.contains("petits-heros") ? "Addon joint ✅"
                    : status == 0 ? "Pas de réponse. Vérifie l'adresse et le wifi."
                    : "Un autre service répond à cette adresse. Vérifie le port.");
            if (!isDestroyed()) draw();
        }));
    }

    private void webViewNote() {
        if (Build.VERSION.SDK_INT < 26) return;
        PackageInfo w = WebView.getCurrentWebViewPackage();
        if (w == null || w.versionName == null) return;
        String major = w.versionName.split("\\.")[0];
        boolean ok = major.matches("\\d{1,4}") && Integer.parseInt(major) >= WEBVIEW_MIN;
        note(ok ? "✅ Affichage web à jour (version " + major + ")."
                : "À faire : l'affichage web est ancien (version " + major + "). Mets à jour « Android System WebView » et « Chrome » dans le Play Store, sinon certains jeux s'affichent mal.");
    }

    private static boolean isHuawei() {
        return Build.MANUFACTURER.equalsIgnoreCase("huawei") || Build.MANUFACTURER.equalsIgnoreCase("honor");
    }

    /* ------------------------- petits outils ------------------------- */

    private void title(String t) { text(t, 19, Color.rgb(35, 116, 207)); }

    private void note(String t) { text(t, 15, Color.DKGRAY); }

    private void text(String t, int size, int color) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(size);
        v.setTextColor(color);
        v.setPadding(0, (int) (size * 0.9f), 0, 4);
        box.addView(v);
    }

    private void button(String t, Runnable r) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setOnClickListener((View v) -> r.run());
        box.addView(b, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
    }

    private void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }
}

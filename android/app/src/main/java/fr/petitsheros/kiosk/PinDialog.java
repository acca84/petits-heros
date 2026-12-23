package fr.petitsheros.kiosk;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.SystemClock;
import android.text.InputFilter;
import android.text.InputType;
import android.widget.EditText;
import android.widget.Toast;

/** Demande ou choix du code parent, en dehors du jeu. */
class PinDialog {
    private static int errors;
    private static long waitUntil;

    static void ask(Activity a, Runnable ok) {
        Store store = new Store(a);
        if (store.pin().isEmpty()) {
            ok.run();
            return;
        }
        show(a, "Code parent", v -> {
            if (SystemClock.elapsedRealtime() < waitUntil) {
                toast(a, "Trop d'essais. Attends une minute.");
            } else if (Store.hashPin(v).equals(store.pin())) {
                errors = 0;
                ok.run();
            } else {
                if (++errors >= 5) {
                    errors = 0;
                    waitUntil = SystemClock.elapsedRealtime() + 60000;
                }
                toast(a, "Code incorrect.");
            }
        });
    }

    static void create(Activity a, Runnable done) {
        show(a, "Choisis un code à 4 chiffres", first -> {
            if (first.length() != 4) {
                toast(a, "Le code doit avoir 4 chiffres.");
                return;
            }
            show(a, "Répète le même code", second -> {
                if (!first.equals(second)) {
                    toast(a, "Les deux codes ne sont pas pareils.");
                    return;
                }
                new Store(a).setPin(Store.hashPin(first));
                MainActivity.send("pin", new org.json.JSONObject());
                done.run();
            });
        });
    }

    private interface Entered { void value(String v); }

    private static void show(Activity a, String title, Entered e) {
        EditText in = new EditText(a);
        in.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        in.setFilters(new InputFilter[]{new InputFilter.LengthFilter(4)});
        new AlertDialog.Builder(a).setTitle(title).setView(in)
                .setPositiveButton("Valider", (d, w) -> e.value(in.getText().toString()))
                .setNegativeButton("Annuler", null)
                .show();
    }

    private static void toast(Activity a, String t) { Toast.makeText(a, t, Toast.LENGTH_LONG).show(); }
}

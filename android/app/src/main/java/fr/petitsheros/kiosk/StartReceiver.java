package fr.petitsheros.kiosk;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Rouvre le jeu après un redémarrage ou une mise à jour de l'application. */
public class StartReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String action = i.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action)
                && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) return;
        if (new Store(c).kioskOn()) MainActivity.bringToFront(c);
    }
}

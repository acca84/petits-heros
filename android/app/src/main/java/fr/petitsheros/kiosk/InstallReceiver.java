package fr.petitsheros.kiosk;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** Résultat de l'installation d'une mise à jour de l'application. */
public class InstallReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_SUCCESS) return;
        String why = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
        new Store(c).setSyncMessage("Mise à jour de l'application refusée : " + why);
    }
}

package fr.petitsheros.kiosk;

import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.UserManager;
import android.util.Log;

import org.json.JSONArray;

import java.util.ArrayList;
import java.util.List;

/** Verrouillage de la tablette. Complet si l'application est propriétaire de l'appareil. */
class Kiosk {
    private static final String TAG = "Kiosk";
    private static final String[] RESTRICTIONS = {
            UserManager.DISALLOW_SAFE_BOOT, UserManager.DISALLOW_ADD_USER
    };

    private final Context c;
    private final DevicePolicyManager dpm;
    private final ComponentName admin;
    private final Store store;

    Kiosk(Context context) {
        c = context.getApplicationContext();
        dpm = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE);
        admin = new ComponentName(c, AdminReceiver.class);
        store = new Store(c);
    }

    boolean isOwner() { return dpm.isDeviceOwnerApp(c.getPackageName()); }

    /** Applique le verrouillage ; « open » est l'application ouverte pour l'enfant, ou null. */
    void apply(String open) {
        if (!isOwner()) return;
        List<String> allowed = new ArrayList<>();
        allowed.add(c.getPackageName());
        if (open != null) allowed.add(open);
        dpm.setLockTaskPackages(admin, allowed.toArray(new String[0]));

        if (Build.VERSION.SDK_INT >= 28) {
            // le bouton Accueil ramène au jeu ; il ne sert que dans une application débloquée
            int features = DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS;
            if (open != null) features |= DevicePolicyManager.LOCK_TASK_FEATURE_HOME;
            dpm.setLockTaskFeatures(admin, features);
        }

        IntentFilter home = new IntentFilter(Intent.ACTION_MAIN);
        home.addCategory(Intent.CATEGORY_HOME);
        home.addCategory(Intent.CATEGORY_DEFAULT);
        dpm.addPersistentPreferredActivity(admin, home, new ComponentName(c, MainActivity.class));

        for (String r : RESTRICTIONS) dpm.addUserRestriction(admin, r);
        quietly(() -> dpm.setKeyguardDisabled(admin, true));
        quietly(() -> dpm.setStatusBarDisabled(admin, true));
        suspendApps(open);
    }

    /** Rend la tablette au parent. L'activité appelle aussi stopLockTask(). */
    void release() {
        if (!isOwner()) return;
        setSuspended(appPackages(), false);
        for (String r : RESTRICTIONS) dpm.clearUserRestriction(admin, r);
        quietly(() -> dpm.setStatusBarDisabled(admin, false));
        quietly(() -> dpm.setKeyguardDisabled(admin, false));
        dpm.clearPackagePersistentPreferredActivities(admin, c.getPackageName());
        dpm.setLockTaskPackages(admin, new String[0]);
    }

    /** Une application retirée de la liste redevient normale. */
    void forget(String pkg) {
        if (!isOwner()) return;
        List<String> one = new ArrayList<>();
        one.add(pkg);
        setSuspended(one, false);
    }

    /** L'application n'est plus propriétaire : elle peut être désinstallée. */
    @SuppressWarnings("deprecation")
    void clearOwner() {
        release();
        if (isOwner()) dpm.clearDeviceOwnerApp(c.getPackageName());
    }

    boolean grant(String permission) {
        if (!isOwner()) return false;
        try {
            return dpm.setPermissionGrantState(admin, c.getPackageName(), permission,
                    DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** Hors du temps accordé, les applications sont gelées : plus de son ni de fenêtre. */
    private void suspendApps(String open) {
        List<String> off = appPackages();
        if (open != null) {
            off.remove(open);
            List<String> on = new ArrayList<>();
            on.add(open);
            setSuspended(on, false);
        }
        setSuspended(off, true);
    }

    private List<String> appPackages() {
        List<String> l = new ArrayList<>();
        JSONArray a = store.apps();
        for (int i = 0; i < a.length(); i++) l.add(a.optJSONObject(i).optString("pkg"));
        return l;
    }

    private void setSuspended(List<String> pkgs, boolean v) {
        if (pkgs.isEmpty()) return;
        quietly(() -> dpm.setPackagesSuspended(admin, pkgs.toArray(new String[0]), v));
    }

    /** Certains fabricants refusent une règle : les autres doivent quand même s'appliquer. */
    private static void quietly(Runnable r) {
        try {
            r.run();
        } catch (RuntimeException e) {
            Log.w(TAG, "règle refusée par la tablette", e);
        }
    }
}

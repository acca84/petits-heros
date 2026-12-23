package fr.petitsheros.kiosk;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.WindowManager;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Compte le temps passé dans l'application débloquée. Le temps ne passe pas
 * quand l'écran est éteint. À zéro, le jeu revient et l'application est gelée.
 */
public class SessionService extends Service {
    private static final String CHANNEL = "temps";
    private static final int SAVE_EVERY_SEC = 5;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private Store store;
    private PowerManager power;
    private WindowManager windows;
    private TextView bubble;
    private String pkg = "";
    private int left;       // secondes payées restantes
    private int cap;        // secondes avant la prochaine coupure
    private int unsaved;
    private long lastTick;

    static void start(Context c) {
        Intent i = new Intent(c, SessionService.class);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
        else c.startService(i);
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        store = new Store(this);
        power = (PowerManager) getSystemService(POWER_SERVICE);
        windows = (WindowManager) getSystemService(WINDOW_SERVICE);
    }

    @Override
    public int onStartCommand(Intent i, int flags, int startId) {
        foreground();
        handler.removeCallbacks(tick);
        pkg = store.session();
        if (pkg.isEmpty()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        left = store.left(pkg);
        cap = store.cap();
        lastTick = SystemClock.elapsedRealtime();
        showBubble();
        handler.post(tick);
        return START_STICKY; // si Android arrête le service, il repart avec le temps enregistré
    }

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            long now = SystemClock.elapsedRealtime();
            int sec = (int) ((now - lastTick) / 1000);
            if (sec > 0) {
                lastTick += sec * 1000L;
                if (power.isInteractive()) use(sec);
            }
            if (Math.min(left, cap) <= 0) {
                timeUp();
                return;
            }
            handler.postDelayed(this, 1000);
        }
    };

    private void use(int sec) {
        int before = Math.min(left, cap);
        left -= sec;
        cap -= sec;
        unsaved += sec;
        int now = Math.min(left, cap);
        if (unsaved >= SAVE_EVERY_SEC || now <= 0) save();
        if (before > 60 && now <= 60 && now > 0) {
            Toast.makeText(this, "Encore une minute, puis retour au jeu 🐾", Toast.LENGTH_LONG).show();
        }
        showTime();
    }

    private void save() {
        store.setLeft(pkg, left);
        store.setCap(Math.max(0, cap));
        store.addUsage(unsaved);
        unsaved = 0;
    }

    private void timeUp() {
        MainActivity.timeUp = true;
        MainActivity.bringToFront(this);
        // MainActivity arrête la session à son retour ; si Android a refusé de
        // l'afficher, la session est fermée ici quand même et l'application gelée
        handler.postDelayed(() -> {
            if (!store.session().isEmpty()) {
                store.setSession("");
                if (store.kioskOn()) new Kiosk(this).apply(null);
                MainActivity.bringToFront(this);
            }
            stopSelf();
        }, 2500);
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (unsaved > 0) save();
        if (bubble != null) windows.removeView(bubble);
        bubble = null;
    }

    /* ------------------- bulle « temps restant » ------------------- */

    @SuppressLint("ClickableViewAccessibility")
    @SuppressWarnings("deprecation")
    private void showBubble() {
        if (bubble != null || !Settings.canDrawOverlays(this)) return;
        float d = getResources().getDisplayMetrics().density;
        TextView v = new TextView(this);
        v.setTextColor(Color.WHITE);
        v.setTextSize(16);
        v.setPadding((int) (14 * d), (int) (9 * d), (int) (14 * d), (int) (9 * d));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xD917324A);
        bg.setCornerRadius(24 * d);
        v.setBackground(bg);
        v.setContentDescription("Revenir au jeu");

        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
                Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        : WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = (int) (12 * d);
        lp.y = (int) (90 * d);

        // glisser : déplace la bulle ; toucher : revient au jeu
        final float[] from = new float[4];
        v.setOnTouchListener((view, e) -> {
            if (e.getAction() == MotionEvent.ACTION_DOWN) {
                from[0] = e.getRawX();
                from[1] = e.getRawY();
                from[2] = lp.x;
                from[3] = lp.y;
            } else if (e.getAction() == MotionEvent.ACTION_MOVE) {
                lp.x = Math.max(0, (int) (from[2] + e.getRawX() - from[0]));
                lp.y = Math.max(0, (int) (from[3] + e.getRawY() - from[1]));
                windows.updateViewLayout(view, lp);
            } else if (e.getAction() == MotionEvent.ACTION_UP) {
                double moved = Math.hypot(e.getRawX() - from[0], e.getRawY() - from[1]);
                if (moved < 12 * d) MainActivity.bringToFront(this);
            }
            return true;
        });
        windows.addView(v, lp);
        bubble = v;
        showTime();
    }

    private void showTime() {
        if (bubble == null) return;
        int s = Math.max(0, Math.min(left, cap));
        bubble.setText("🏠  " + (s >= 60 ? (s + 59) / 60 + " min" : s + " s"));
    }

    /* ------------------- notification obligatoire ------------------- */

    @SuppressWarnings("deprecation")
    private void foreground() {
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Temps restant", NotificationManager.IMPORTANCE_LOW));
            b = new Notification.Builder(this, CHANNEL);
        } else {
            b = new Notification.Builder(this);
        }
        Notification n = b.setSmallIcon(R.drawable.ic_launcher)
                .setContentTitle("Petits Héros")
                .setContentText("Le temps de l'application est compté.")
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(1, n);
    }
}

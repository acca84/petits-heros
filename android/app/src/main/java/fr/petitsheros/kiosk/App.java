package fr.petitsheros.kiosk;

import android.app.Application;

public class App extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        Content.init(this);
        Sync.start(this);
    }
}

package fr.petitsheros.kiosk;

import android.content.Context;
import android.speech.tts.TextToSpeech;

import java.util.Locale;

/** Voix du jeu : l'affichage web d'Android n'a pas de synthèse vocale. */
class Voice {
    private final TextToSpeech tts;
    private boolean ready;
    private Runnable waiting;
    private String problem = "La voix se prépare…";

    Voice(Context c) {
        tts = new TextToSpeech(c.getApplicationContext(), this::init);
    }

    private synchronized void init(int status) {
        if (status != TextToSpeech.SUCCESS) {
            problem = "Aucune voix sur la tablette. Installe « Synthèse vocale Google ».";
            return;
        }
        if (tts.setLanguage(Locale.FRANCE) < TextToSpeech.LANG_AVAILABLE) {
            problem = "La voix française manque. Installe « Synthèse vocale Google » et sa voix française.";
        } else {
            problem = null;
        }
        ready = true;
        if (waiting != null) waiting.run();
        waiting = null;
    }

    synchronized String problem() { return problem; }

    synchronized void speak(String text, float rate, float pitch) {
        if (!ready) {
            waiting = () -> speak(text, rate, pitch);
            return;
        }
        tts.setSpeechRate(rate);
        tts.setPitch(pitch);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "jeu");
    }

    synchronized void stop() {
        waiting = null;
        if (ready) tts.stop();
    }

    void close() { tts.shutdown(); }
}

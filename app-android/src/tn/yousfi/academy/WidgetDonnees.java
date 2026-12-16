package tn.yousfi.academy;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Données partagées par les widgets de l'écran d'accueil.
 * Le site les envoie (window.YAAndroid.majWidgets) à chaque changement : examens, événements,
 * tâches datées, cartes à réviser, état du Pomodoro, et les libellés dans la langue choisie.
 * Elles restent sur le téléphone : les widgets s'affichent même application fermée.
 */
final class WidgetDonnees {
    static final String PREFS = "ya_widgets";

    static JSONObject lire(Context c) {
        try { return new JSONObject(c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("donnees", "{}")); }
        catch (Exception e) { return new JSONObject(); }
    }

    static void ecrire(Context c, String json) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("donnees", json).apply();
        majTous(c);
    }

    /** Redessine tous les widgets posés sur l'écran d'accueil. */
    static void majTous(Context c) {
        Class<?>[] types = { WidgetHorloge.class, WidgetCalendrier.class, WidgetPomodoro.class };
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : types) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids == null || ids.length == 0) continue;
            Intent i = new Intent(c, k);
            i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            c.sendBroadcast(i);
        }
    }

    /** Toucher un widget : ouvre l'application sur l'outil voulu (horloge, calendrier, pomodoro…). */
    static PendingIntent ouvrir(Context c, String outil, int code) {
        Intent i = new Intent(c, MainActivity.class);
        i.putExtra("outil", outil);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static String lib(JSONObject d, String cle, String defaut) {
        JSONObject l = d.optJSONObject("libelles");
        String v = l != null ? l.optString(cle, "") : "";
        return v.isEmpty() ? defaut : v;
    }

    static Locale langue(JSONObject d) {
        String l = d.optString("lang", "");
        return l.isEmpty() ? Locale.getDefault() : new Locale(l);
    }

    static String aujourdhui() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }

    /** Nombre de jours entre aujourd'hui et une date « aaaa-mm-jj ». */
    static int joursAvant(String date) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            long a = f.parse(aujourdhui()).getTime(), b = f.parse(date).getTime();
            return (int) Math.round((b - a) / 86400000.0);
        } catch (Exception e) { return 999; }
    }

    /** Une ligne utile : prochain examen, sinon tâches du jour, sinon cartes à réviser. */
    static String resume(JSONObject d) {
        JSONArray ex = d.optJSONArray("examens");
        if (ex != null && ex.length() > 0) {
            JSONObject x = ex.optJSONObject(0);
            int n = joursAvant(x.optString("date"));
            if (n >= 0 && n <= 30) {
                String quand = n == 0 ? lib(d, "aujourdhuiEx", "Aujourd'hui") : n == 1 ? lib(d, "demain", "Demain") : "J-" + n;
                return "★ " + quand + " · " + x.optString("titre");
            }
        }
        int t = tachesDuJour(d);
        if (t > 0) return t + " " + lib(d, "taches", "tâches pour aujourd'hui");
        int cartes = d.optInt("cartes", 0);
        if (cartes > 0) return cartes + " " + lib(d, "cartes", "cartes à réviser");
        return "";
    }

    static int tachesDuJour(JSONObject d) {
        JSONArray t = d.optJSONArray("taches");
        if (t == null) return 0;
        String auj = aujourdhui(); int n = 0;
        for (int i = 0; i < t.length(); i++) { String k = t.optJSONObject(i).optString("date"); if (!k.isEmpty() && k.compareTo(auj) <= 0) n++; }
        return n;
    }

    static int dp(Context c, float v) { return Math.round(v * c.getResources().getDisplayMetrics().density); }

    static Calendar jour(String k) {
        Calendar c = Calendar.getInstance();
        try { c.setTime(new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(k)); } catch (Exception ignore) { }
        return c;
    }
}

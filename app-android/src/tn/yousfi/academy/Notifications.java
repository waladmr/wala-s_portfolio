package tn.yousfi.academy;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Notifications de Yousfi Academy sur le téléphone, même application fermée.
 * Toutes les deux heures environ, l'application demande à la base quelques informations
 * (fonction « notifications_appareil », avec une clé secrète propre à ce compte) puis prévient l'étudiant :
 *  - annonce du fondateur, nouvelle vidéo ;
 *  - un autre étudiant vient de le dépasser au classement ;
 *  - sa série de jours d'étude est en danger (le soir, s'il n'a pas encore étudié aujourd'hui).
 */
public class Notifications extends BroadcastReceiver {
    static final String PREFS = "ya_notifications", CANAL = "yousfi";

    @Override
    public void onReceive(final Context c, Intent i) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(i.getAction()) || "android.intent.action.MY_PACKAGE_REPLACED".equals(i.getAction())) { planifier(c); return; }
        final PendingResult fin = goAsync();
        new Thread(new Runnable() { public void run() {
            try { verifier(c.getApplicationContext(), false); } catch (Exception ignore) { } finally { fin.finish(); }
        }}).start();
    }

    /** Appelé par le site une fois le compte connecté. */
    static void activer(Context c, String cle, String url, String apikey) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean nouveau = !cle.equals(p.getString("cle", ""));
        p.edit().putString("cle", cle).putString("url", url).putString("apikey", apikey).apply();
        planifier(c);
        if (nouveau) {
            final Context ctx = c.getApplicationContext();
            new Thread(new Runnable() { public void run() { try { verifier(ctx, true); } catch (Exception ignore) { } } }).start();
        }
    }

    static void desactiver(Context c) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply();
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(reveil(c));
    }

    static PendingIntent reveil(Context c) {
        Intent i = new Intent(c, Notifications.class).setAction("tn.yousfi.academy.VERIFIER");
        return PendingIntent.getBroadcast(c, 31, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void planifier(Context c) {
        if (c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("cle", "").isEmpty()) return;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long deux = AlarmManager.INTERVAL_HOUR * 2;
        am.setInexactRepeating(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + AlarmManager.INTERVAL_FIFTEEN_MINUTES, deux, reveil(c));
    }

    /** Interroge la base et affiche ce qui est nouveau. « initial » : on mémorise l'état sans rien afficher. */
    static void verifier(Context c, boolean initial) throws Exception {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String cle = p.getString("cle", ""), url = p.getString("url", ""), apikey = p.getString("apikey", "");
        if (cle.isEmpty() || !url.startsWith("https://")) return;
        HttpURLConnection h = (HttpURLConnection) new URL(url + "/rest/v1/rpc/notifications_appareil").openConnection();
        h.setRequestMethod("POST"); h.setConnectTimeout(15000); h.setReadTimeout(15000); h.setDoOutput(true);
        h.setRequestProperty("apikey", apikey); h.setRequestProperty("Content-Type", "application/json");
        OutputStream o = h.getOutputStream(); o.write(new JSONObject().put("cle", cle).toString().getBytes("UTF-8")); o.close();
        if (h.getResponseCode() != 200) return;
        InputStream in = h.getInputStream(); ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] t = new byte[4096]; int n;
        while ((n = in.read(t)) > 0) b.write(t, 0, n); in.close();
        String corps = b.toString("UTF-8").trim();
        if (corps.isEmpty() || corps.equals("null")) return;
        JSONObject d = new JSONObject(corps);
        SharedPreferences.Editor e = p.edit();

        // annonces du fondateur
        JSONArray an = d.optJSONArray("annonces");
        long derAnnonce = p.getLong("annonce", -1), maxA = derAnnonce;
        if (an != null) for (int k = an.length() - 1; k >= 0; k--) {
            JSONObject a = an.getJSONObject(k); long id = a.optLong("id");
            if (id > maxA) maxA = id;
            if (!initial && derAnnonce >= 0 && id > derAnnonce)
                montrer(c, (int) (1000 + id % 1000), "📣 " + a.optString("titre"), a.optString("texte", "Annonce du fondateur"), a.optString("lien", "#accueil"));
        }
        e.putLong("annonce", Math.max(maxA, 0));

        // nouvelles vidéos
        JSONArray vids = d.optJSONArray("videos");
        String vues = p.getString("videos", ""); StringBuilder tous = new StringBuilder();
        if (vids != null) for (int k = 0; k < vids.length(); k++) {
            JSONObject v = vids.getJSONObject(k); String id = v.optString("id");
            tous.append('|').append(id).append('|');
            if (!initial && !vues.isEmpty() && !vues.contains("|" + id + "|"))
                montrer(c, 2000 + Math.abs(id.hashCode() % 1000), "🎬 Nouvelle vidéo", v.optString("titre", "Une nouvelle leçon est disponible"), "#video-" + id);
        }
        e.putString("videos", tous.toString());

        // classement : quelqu'un vient de passer devant
        int rang = d.optInt("rang", 0), total = d.optInt("total", 0), avant = p.getInt("rang", 0);
        if (!initial && avant > 0 && rang > avant) {
            String qui = d.optString("au_dessus", "");
            montrer(c, 3000, "🏆 " + (qui.isEmpty() || qui.equals("null") ? "Un étudiant" : qui) + " vous a dépassé",
                    "Vous êtes maintenant " + rang + (rang == 1 ? "er" : "e") + " sur " + total + ". Reprenez votre place !", "#classement");
        }
        e.putInt("rang", rang);

        // série en danger : le soir (18 h – 22 h), une fois par jour
        int serie = d.optInt("serie", 0);
        String jour = d.optString("aujourdhui", "");
        int heure = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (!initial && serie > 0 && !d.optBoolean("etudie_aujourdhui", true) && heure >= 18 && heure < 22 && !jour.equals(p.getString("serie_jour", ""))) {
            montrer(c, 4000, "🔥 Votre série de " + serie + " jour" + (serie > 1 ? "s" : "") + " est en danger",
                    "Une leçon, un quiz ou quelques cartes suffisent pour la garder aujourd'hui.", "#accueil");
            e.putString("serie_jour", jour);
        }
        e.apply();
    }

    static void montrer(Context c, int id, String titre, String texte, String lien) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            try {   // canal de notification (API 26+, appelé par réflexion : l'application est compilée avec l'API 23)
                Class<?> canal = Class.forName("android.app.NotificationChannel");
                Object ch = canal.getConstructor(String.class, CharSequence.class, int.class).newInstance(CANAL, "Yousfi Academy", 3);
                canal.getMethod("setDescription", String.class).invoke(ch, "Annonces, nouvelles vidéos, classement et série d'étude");
                NotificationManager.class.getMethod("createNotificationChannel", canal).invoke(nm, ch);
                b = Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, CANAL);
            } catch (Exception ex) { b = new Notification.Builder(c); }
        } else b = new Notification.Builder(c);
        Intent i = new Intent(c, MainActivity.class).putExtra("page", lien == null || lien.isEmpty() ? "#accueil" : lien)
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        b.setSmallIcon(R.drawable.notif).setColor(Color.parseColor("#E2AE4F")).setContentTitle(titre).setContentText(texte)
                .setStyle(new Notification.BigTextStyle().bigText(texte)).setAutoCancel(true).setContentIntent(pi);
        nm.notify(id, b.build());
    }
}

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

public class Notifications extends BroadcastReceiver {
    static final String PREFS = "ya_notifications", CANAL = "yousfi";

    @Override
    public void onReceive(final Context c, Intent i) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(i.getAction()) || "android.intent.action.MY_PACKAGE_REPLACED".equals(i.getAction())) { planifier(c); BulleService.demarrer(c); return; }
        final PendingResult fin = goAsync();
        new Thread(new Runnable() { public void run() {
            try { verifier(c.getApplicationContext(), false); } catch (Exception ignore) { } finally { fin.finish(); }
        }}).start();
    }

    static void activer(Context c, String cle, String url, String apikey) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean nouveau = !cle.equals(p.getString("cle", ""));
        p.edit().putString("cle", cle).putString("url", url).putString("apikey", apikey).apply();
        planifier(c);
        if (nouveau) BulleService.oublier(c);
        BulleService.ajuster(c);
        if (nouveau) {
            final Context ctx = c.getApplicationContext();
            new Thread(new Runnable() { public void run() { try { verifier(ctx, true); } catch (Exception ignore) { } } }).start();
        }
    }

    static void desactiver(Context c) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply();
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(reveil(c));
        BulleService.oublier(c);
        BulleService.arreter(c);
    }

    static String appeler(Context c, String fonction) throws Exception {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String cle = p.getString("cle", ""), url = p.getString("url", ""), apikey = p.getString("apikey", "");
        if (cle.isEmpty() || !url.startsWith("https://")) return null;
        HttpURLConnection h = (HttpURLConnection) new URL(url + "/rest/v1/rpc/" + fonction).openConnection();
        h.setRequestMethod("POST"); h.setConnectTimeout(15000); h.setReadTimeout(15000); h.setDoOutput(true);
        h.setRequestProperty("apikey", apikey); h.setRequestProperty("Content-Type", "application/json");
        OutputStream o = h.getOutputStream(); o.write(new JSONObject().put("cle", cle).toString().getBytes("UTF-8")); o.close();
        if (h.getResponseCode() != 200) return null;
        InputStream in = h.getInputStream(); ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] t = new byte[4096]; int n;
        while ((n = in.read(t)) > 0) b.write(t, 0, n); in.close();
        return b.toString("UTF-8").trim();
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

    static void verifier(Context c, boolean initial) throws Exception {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String corps = appeler(c, "notifications_appareil");
        if (corps == null || corps.isEmpty() || corps.equals("null")) return;
        JSONObject d = new JSONObject(corps);
        SharedPreferences.Editor e = p.edit();

        JSONArray an = d.optJSONArray("annonces");
        long derAnnonce = p.getLong("annonce", -1), maxA = derAnnonce;
        if (an != null) for (int k = an.length() - 1; k >= 0; k--) {
            JSONObject a = an.getJSONObject(k); long id = a.optLong("id");
            if (id > maxA) maxA = id;
            if (!initial && derAnnonce >= 0 && id > derAnnonce)
                montrer(c, (int) (1000 + id % 1000), "📣 " + a.optString("titre"), a.optString("texte", "Annonce du fondateur"), a.optString("lien", "#accueil"));
        }
        e.putLong("annonce", Math.max(maxA, 0));

        JSONArray vids = d.optJSONArray("videos");
        String vues = p.getString("videos", ""); StringBuilder tous = new StringBuilder();
        if (vids != null) for (int k = 0; k < vids.length(); k++) {
            JSONObject v = vids.getJSONObject(k); String id = v.optString("id");
            tous.append('|').append(id).append('|');
            if (!initial && !vues.isEmpty() && !vues.contains("|" + id + "|"))
                montrer(c, 2000 + Math.abs(id.hashCode() % 1000), "🎬 Nouvelle vidéo", v.optString("titre", "Une nouvelle leçon est disponible"), "#video-" + id);
        }
        e.putString("videos", tous.toString());

        int rang = d.optInt("rang", 0), total = d.optInt("total", 0), avant = p.getInt("rang", 0);
        if (!initial && avant > 0 && rang > avant) {
            String qui = d.optString("au_dessus", "");
            montrer(c, 3000, "🏆 " + (qui.isEmpty() || qui.equals("null") ? "Un étudiant" : qui) + " vous a dépassé",
                    "Vous êtes maintenant " + rang + (rang == 1 ? "er" : "e") + " sur " + total + ". Reprenez votre place !", "#classement");
        }
        e.putInt("rang", rang);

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

    static Notification.Builder batisseur(Context c, String id, String nom, String description, int importance) {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
                Class<?> canal = Class.forName("android.app.NotificationChannel");
                Object ch = canal.getConstructor(String.class, CharSequence.class, int.class).newInstance(id, nom, importance);
                canal.getMethod("setDescription", String.class).invoke(ch, description);
                canal.getMethod("setShowBadge", boolean.class).invoke(ch, importance > 2);
                NotificationManager.class.getMethod("createNotificationChannel", canal).invoke(nm, ch);
                return Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, id);
            } catch (Exception ex) { }
        }
        return new Notification.Builder(c);
    }

    static boolean permises(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && (Build.VERSION.SDK_INT < 24 || nm.areNotificationsEnabled());
    }

    static void retirer(Context c, String conv) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(conv, 60);
    }

    static void message(Context c, String conv, String nom, int n, boolean bulle) {
        poser(c, conv, 60, batisseur(c, "messages", "Messages", "Nouveaux messages privés", 4), nom.isEmpty() ? "Nouveau message" : nom,
                n > 1 ? n + " nouveaux messages" : "Nouveau message", conv, bulle, Notification.CATEGORY_MESSAGE);
    }

    static void appel(Context c, String nom, String conv, boolean video) {
        Notification.Builder b = batisseur(c, "appels", "Appels", "Appels vocaux et vidéo reçus", 4);
        if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(45000);
        poser(c, conv, 61, b, nom.isEmpty() ? "Appel" : nom, video ? "Appel vidéo : touchez pour répondre" : "Appel vocal : touchez pour répondre", conv, false, Notification.CATEGORY_CALL);
    }

    static void poser(Context c, String etiquette, int id, Notification.Builder b, String titre, String texte, String conv, boolean bulle, String genre) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Intent i = new Intent(c, bulle ? BulleActivity.class : MainActivity.class).putExtra("page", "#messages-" + conv).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, (conv + bulle).hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        b.setSmallIcon(R.drawable.notif).setColor(Color.parseColor("#E2AE4F")).setContentTitle(titre).setContentText(texte).setCategory(genre).setAutoCancel(true).setContentIntent(pi);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        nm.notify(etiquette, id, b.build());
    }

    static void montrer(Context c, int id, String titre, String texte, String lien) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Notification.Builder b = batisseur(c, CANAL, "Yousfi Academy", "Annonces, nouvelles vidéos, classement et série d'étude", 3);
        Intent i = new Intent(c, MainActivity.class).putExtra("page", lien == null || lien.isEmpty() ? "#accueil" : lien)
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        b.setSmallIcon(R.drawable.notif).setColor(Color.parseColor("#E2AE4F")).setContentTitle(titre).setContentText(texte)
                .setStyle(new Notification.BigTextStyle().bigText(texte)).setAutoCancel(true).setContentIntent(pi);
        nm.notify(id, b.build());
    }
}

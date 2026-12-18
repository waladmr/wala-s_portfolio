package tn.yousfi.academy;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Pomodoro : reflète la session lancée dans l'académie (compte à rebours en direct, anneau de progression),
 * et la démarre d'un toucher (l'application s'ouvre sur le Pomodoro plein écran).
 */
public class WidgetPomodoro extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        long prochaine = 0;
        for (int id : ids) prochaine = maj(c, m, id);
        planifier(c, prochaine);
    }

    static long maj(Context c, AppWidgetManager m, int id) {
        JSONObject d = WidgetDonnees.lire(c), p = d.optJSONObject("pomo");
        if (p == null) p = new JSONObject();
        long now = System.currentTimeMillis(), total = Math.max(60000, p.optLong("total", 25 * 60000));
        long fin = p.optLong("end", 0);
        boolean marche = p.optBoolean("running", false) && fin > now;
        boolean termine = p.optBoolean("running", false) && fin > 0 && fin <= now;
        long reste = marche ? fin - now : termine ? 0 : Math.max(0, p.optLong("left", total));
        String mode = p.optString("mode", "work");

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_pomodoro);
        android.os.Bundle o = m.getAppWidgetOptions(id);
        v.setImageViewBitmap(R.id.w_verre, Verre.fond(c, Math.max(o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 140), 110),
                Math.max(o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 160), 110)));
        v.setImageViewBitmap(R.id.w_pomo_anneau, anneau(c, 1f - (float) reste / total, mode));
        if (marche && Build.VERSION.SDK_INT >= 24) {
            // compte à rebours géré par le téléphone, à la seconde, sans réveiller l'application
            v.setViewVisibility(R.id.w_pomo_chrono, View.VISIBLE);
            v.setViewVisibility(R.id.w_pomo_temps, View.GONE);
            v.setChronometer(R.id.w_pomo_chrono, SystemClock.elapsedRealtime() + reste, null, true);
            v.setBoolean(R.id.w_pomo_chrono, "setCountDown", true);
        } else {
            v.setViewVisibility(R.id.w_pomo_chrono, View.GONE);
            v.setViewVisibility(R.id.w_pomo_temps, View.VISIBLE);
            v.setTextViewText(R.id.w_pomo_temps, String.format(Locale.US, "%02d:%02d", reste / 60000, (reste / 1000) % 60));
        }
        v.setTextViewText(R.id.w_pomo_mode, termine ? WidgetDonnees.lib(d, "termine", "Terminé") : WidgetDonnees.lib(d, mode, "Concentration"));
        v.setTextViewText(R.id.w_pomo_jour, "● " + p.optInt("today", 0));
        v.setTextViewText(R.id.w_pomo_bouton, marche ? WidgetDonnees.lib(d, "ouvrir", "Ouvrir") : "▶ " + WidgetDonnees.lib(d, "demarrer", "Démarrer"));
        v.setOnClickPendingIntent(R.id.w_racine, WidgetDonnees.ouvrir(c, "pomo", 13));
        v.setOnClickPendingIntent(R.id.w_pomo_bouton, WidgetDonnees.ouvrir(c, marche ? "pomo" : "pomo-go", 14));
        m.updateAppWidget(id, v);
        // pendant une session : l'anneau avance chaque minute, et le widget passe à « Terminé » à la fin
        return marche ? Math.min(fin + 1000, now + 60000) : 0;
    }

    static void planifier(Context c, long quand) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        Intent i = new Intent(c, WidgetPomodoro.class);
        i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, WidgetPomodoro.class)));
        PendingIntent pi = PendingIntent.getBroadcast(c, 21, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (am == null) return;
        am.cancel(pi);
        if (quand > 0) am.set(AlarmManager.RTC, quand, pi);
    }

    /** Anneau de progression : piste en verre, arc doré lumineux, étoile à huit branches au centre. */
    static Bitmap anneau(Context c, float avancement, String mode) {
        int n = 360; float C = n / 2f;
        Bitmap b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        boolean travail = "work".equals(mode);
        int coul = Color.parseColor(travail ? "#E2AE4F" : "#4ADE80"), clair = Color.parseColor(travail ? "#F7D78A" : "#A7F3C4");
        // étoile en filigrane au centre
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2f); p.setColor(Color.argb(38, 226, 174, 79));
        Verre.etoile(cv, p, C, C, n * 0.27f);
        // piste en verre
        RectF r = new RectF(20, 20, n - 20, n - 20);
        p.setStrokeWidth(18); p.setStrokeCap(Paint.Cap.ROUND);
        p.setColor(Color.argb(46, 255, 255, 255)); cv.drawArc(r, 0, 360, false, p);
        p.setStrokeWidth(1.5f); p.setColor(Color.argb(70, 255, 255, 255));
        cv.drawArc(new RectF(10, 10, n - 10, n - 10), 0, 360, false, p);
        float a = Math.max(0f, Math.min(1f, avancement));
        if (a > 0.002f) {
            // lueur, puis arc en dégradé
            p.setStrokeWidth(26); p.setColor(Color.argb(60, Color.red(coul), Color.green(coul), Color.blue(coul)));
            cv.drawArc(r, -90, 360 * a, false, p);
            p.setStrokeWidth(18);
            p.setShader(new android.graphics.SweepGradient(C, C, new int[] { clair, coul, clair }, null));
            cv.save(); cv.rotate(-90, C, C); cv.drawArc(r, 0, 360 * a, false, p); cv.restore();
            p.setShader(null);
        }
        return b;
    }
}

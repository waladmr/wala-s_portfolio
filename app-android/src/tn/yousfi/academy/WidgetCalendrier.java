package tn.yousfi.academy;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.text.DateFormatSymbols;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** Calendrier du mois : aujourd'hui en doré, un point par jour chargé (examen, événement, tâche). */
public class WidgetCalendrier extends AppWidgetProvider {
    static final int IVOIRE = Color.parseColor("#F5F0E6"), OR = Color.parseColor("#E2AE4F"),
            MARINE = Color.parseColor("#031D3A"), GRIS = Color.parseColor("#8FA3BF"), BLEU = Color.parseColor("#4D8EFF");

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) maj(c, m, id); }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { maj(c, m, id); }

    static void maj(Context c, AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        float d = c.getResources().getDisplayMetrics().density;
        int w = Math.round(Math.max(180, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)) * d);
        int h = Math.round(Math.max(160, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 250)) * d);
        float k = Math.min(1f, 900f / Math.max(w, h));                 // taille raisonnable pour l'écran d'accueil
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_calendrier);
        v.setImageViewBitmap(R.id.w_cal, dessiner(WidgetDonnees.lire(c), Math.round(w * k), Math.round(h * k), d * k));
        v.setOnClickPendingIntent(R.id.w_racine, WidgetDonnees.ouvrir(c, "cal", 12));
        m.updateAppWidget(id, v);
    }

    static Bitmap dessiner(JSONObject donnees, int W, int H, float dp) {
        Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        Verre.dessiner(c, W, H, dp);                               // plaque de verre et motif islamique
        Locale loc = WidgetDonnees.langue(donnees);
        Calendar auj = Calendar.getInstance();
        String cleAuj = WidgetDonnees.aujourdhui();

        // ce qui est prévu, jour par jour
        Map<String, int[]> marques = new HashMap<>();             // [examens, événements, tâches, couleur du 1er événement]
        JSONArray ex = donnees.optJSONArray("examens"), ev = donnees.optJSONArray("evenements"), ta = donnees.optJSONArray("taches");
        if (ex != null) for (int i = 0; i < ex.length(); i++) marque(marques, ex.optJSONObject(i).optString("date"))[0]++;
        if (ev != null) for (int i = 0; i < ev.length(); i++) {
            JSONObject x = ev.optJSONObject(i); int[] m = marque(marques, x.optString("date")); m[1]++;
            if (m[3] == 0) try { m[3] = Color.parseColor(x.optString("c", "#2D6BE4")); } catch (Exception e) { m[3] = BLEU; }
        }
        if (ta != null) for (int i = 0; i < ta.length(); i++) marque(marques, ta.optJSONObject(i).optString("date"))[2]++;

        float marge = 16 * dp, haut = 38 * dp;
        String resume = WidgetDonnees.resume(donnees);
        float bas = resume.isEmpty() ? 0 : 26 * dp;

        // en-tête : mois et année
        String mois = new SimpleDateFormat("LLLL yyyy", loc).format(auj.getTime());
        mois = mois.substring(0, 1).toUpperCase(loc) + mois.substring(1);
        p.setColor(IVOIRE); p.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD)); p.setTextSize(17 * dp);
        p.setShadowLayer(4 * dp, 0, 1 * dp, Color.argb(90, 0, 0, 0));
        c.drawText(mois, marge, marge + 17 * dp, p);
        p.clearShadowLayer();
        // date de l'hégire, en doré, à droite du mois
        String hij = Verre.texteHegire(auj, loc);
        p.setTypeface(Typeface.DEFAULT); p.setTextSize(11.5f * dp); p.setColor(Color.parseColor("#F7D78A"));
        p.setTextAlign(Paint.Align.RIGHT);
        if (p.measureText(hij) < W - 2 * marge - 140 * dp) c.drawText(hij, W - marge, marge + 16 * dp, p);
        p.setTextAlign(Paint.Align.LEFT);

        // jours de la semaine, en commençant par lundi
        String[] courts = new DateFormatSymbols(loc).getShortWeekdays();
        int[] ordre = { Calendar.MONDAY, Calendar.TUESDAY, Calendar.WEDNESDAY, Calendar.THURSDAY, Calendar.FRIDAY, Calendar.SATURDAY, Calendar.SUNDAY };
        float lc = (W - 2 * marge) / 7f, y0 = marge + haut;
        p.setTextAlign(Paint.Align.CENTER); p.setTypeface(Typeface.DEFAULT); p.setTextSize(11 * dp); p.setColor(OR);
        for (int i = 0; i < 7; i++) {
            String j = courts[ordre[i]].replace(".", "");
            c.drawText(j.length() > 2 ? j.substring(0, 2) : j, marge + lc * (i + .5f), y0, p);
        }

        // grille du mois
        Calendar d = (Calendar) auj.clone(); d.set(Calendar.DAY_OF_MONTH, 1);
        int decalage = (d.get(Calendar.DAY_OF_WEEK) + 5) % 7, nbJours = d.getActualMaximum(Calendar.DAY_OF_MONTH);
        int lignes = (decalage + nbJours + 6) / 7;
        float gy = y0 + 8 * dp, lh = (H - gy - marge - bas) / lignes;
        float taille = Math.min(lc, lh);
        p.setTextSize(Math.max(10 * dp, Math.min(15 * dp, taille * .42f)));
        SimpleDateFormat cle = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        for (int n = 1; n <= nbJours; n++) {
            int pos = decalage + n - 1, col = pos % 7, lig = pos / 7;
            float cx = marge + lc * (col + .5f), cy = gy + lh * (lig + .5f);
            d.set(Calendar.DAY_OF_MONTH, n);
            String k = cle.format(d.getTime());
            boolean estAuj = k.equals(cleAuj);
            if (estAuj) {   // aujourd'hui : étoile dorée à huit branches, avec une lueur
                float ey = cy - p.getTextSize() * .35f, es = taille * .30f;
                p.setStyle(Paint.Style.FILL); p.setColor(Color.argb(70, 226, 174, 79)); c.drawCircle(cx, ey, taille * .5f, p);
                p.setColor(OR); Verre.etoile(c, p, cx, ey, es);
            }
            p.setColor(estAuj ? MARINE : (k.compareTo(cleAuj) < 0 ? GRIS : IVOIRE));
            p.setTypeface(estAuj ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
            c.drawText(String.valueOf(n), cx, cy, p);
            int[] m = marques.get(k);
            if (m != null && !estAuj) {
                float py = cy + taille * .22f, r = Math.max(2f, 2.4f * dp), x = cx - (m[0] > 0 && (m[1] > 0 || m[2] > 0) ? 4 * dp : 0);
                if (m[0] > 0) { p.setColor(OR); c.drawCircle(x, py, r * 1.2f, p); x += 8 * dp; }
                if (m[1] > 0) { p.setColor(m[3] != 0 ? m[3] : BLEU); c.drawCircle(x, py, r, p); }
                else if (m[2] > 0) { p.setColor(BLEU); c.drawCircle(x, py, r, p); }
            }
        }

        // pied : prochain examen ou tâches du jour
        if (!resume.isEmpty()) {
            p.setTextAlign(Paint.Align.LEFT); p.setTypeface(Typeface.DEFAULT); p.setTextSize(12 * dp); p.setColor(Color.parseColor("#C9D3E3"));
            String txt = resume;
            while (p.measureText(txt) > W - 2 * marge && txt.length() > 4) txt = txt.substring(0, txt.length() - 2);
            if (!txt.equals(resume)) txt = txt + "…";
            c.drawText(txt, marge, H - marge, p);
        }
        return b;
    }

    static int[] marque(Map<String, int[]> m, String k) {
        int[] v = m.get(k);
        if (v == null) { v = new int[4]; m.put(k, v); }
        return v;
    }
}

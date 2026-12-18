package tn.yousfi.academy;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import java.util.Calendar;
import java.util.Locale;

/**
 * Fond « verre » des widgets, à la manière des widgets iOS récents : plaque translucide bleu marine (le fond d'écran
 * transparaît), reflet doux en haut à gauche, liseré lumineux sur le bord, et un motif géométrique islamique
 * (étoiles à huit branches, « khatam ») en filigrane doré.
 * Android ne permet pas de flouter le fond d'écran derrière un widget : l'effet est dessiné à la taille exacte du widget.
 */
final class Verre {
    static final int OR = Color.parseColor("#E2AE4F");

    /** Fond complet pour un widget de largeur × hauteur (en dp). */
    static Bitmap fond(Context c, int wdp, int hdp) {
        float d = c.getResources().getDisplayMetrics().density;
        float k = Math.min(1f, 900f / Math.max(wdp * d, hdp * d));          // taille raisonnable (mémoire des widgets)
        int W = Math.max(40, Math.round(wdp * d * k)), H = Math.max(40, Math.round(hdp * d * k));
        Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        dessiner(new Canvas(b), W, H, d * k);
        return b;
    }

    static void dessiner(Canvas cv, int W, int H, float dp) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float r = 26 * dp, m = 1 * dp;
        RectF plaque = new RectF(m, m, W - m, H - m);
        Path forme = new Path(); forme.addRoundRect(plaque, r, r, Path.Direction.CW);
        cv.save(); cv.clipPath(forme);

        // verre teinté : bleu marine translucide, plus dense en bas
        p.setShader(new LinearGradient(0, 0, W, H, Color.argb(150, 18, 58, 107), Color.argb(195, 3, 22, 46), Shader.TileMode.CLAMP));
        cv.drawRect(plaque, p);
        // voile givré
        p.setShader(new LinearGradient(0, 0, 0, H, Color.argb(34, 255, 255, 255), Color.argb(6, 255, 255, 255), Shader.TileMode.CLAMP));
        cv.drawRect(plaque, p);
        p.setShader(null);

        // motif islamique : réseau d'étoiles à huit branches, doré, très léger
        motif(cv, W, H, 34 * dp, Color.argb(30, 226, 174, 79), 0.9f * dp);

        // reflet : halo clair en haut à gauche, lueur dorée en bas à droite
        float R = Math.max(W, H);
        p.setShader(new RadialGradient(W * 0.12f, H * 0.02f, R * 0.75f, Color.argb(60, 255, 255, 255), Color.argb(0, 255, 255, 255), Shader.TileMode.CLAMP));
        cv.drawRect(plaque, p);
        p.setShader(new RadialGradient(W * 0.95f, H * 1.05f, R * 0.6f, Color.argb(40, 226, 174, 79), Color.argb(0, 226, 174, 79), Shader.TileMode.CLAMP));
        cv.drawRect(plaque, p);
        p.setShader(null);
        cv.restore();

        // bord lumineux : blanc en haut (lumière), doré en bas
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(1.4f * dp);
        p.setShader(new LinearGradient(0, 0, 0, H, Color.argb(150, 255, 255, 255), Color.argb(130, 226, 174, 79), Shader.TileMode.CLAMP));
        cv.drawRoundRect(plaque, r, r, p);
        // reflet fin juste sous le bord supérieur
        p.setStrokeWidth(0.8f * dp);
        p.setShader(new LinearGradient(0, 0, W, 0, Color.argb(0, 255, 255, 255), Color.argb(120, 255, 255, 255), Shader.TileMode.MIRROR));
        RectF interieur = new RectF(plaque.left + 2.2f * dp, plaque.top + 2.2f * dp, plaque.right - 2.2f * dp, plaque.bottom - 2.2f * dp);
        cv.save(); cv.clipRect(0, 0, W, H * 0.35f);
        cv.drawRoundRect(interieur, r - 2 * dp, r - 2 * dp, p);
        cv.restore();
        p.setShader(null); p.setStyle(Paint.Style.FILL);
    }

    /** Réseau d'étoiles à huit branches (deux carrés croisés) reliées par des losanges. */
    static void motif(Canvas cv, int W, int H, float pas, int couleur, float trait) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(trait); p.setColor(couleur);
        float s = pas * 0.30f;
        for (float y = -pas; y < H + pas; y += pas) {
            boolean decale = Math.round(y / pas) % 2 != 0;
            for (float x = decale ? -pas / 2 : 0; x < W + pas; x += pas) {
                etoile(cv, p, x, y, s);
                // liens en losange vers les étoiles voisines
                cv.drawLine(x + s, y, x + pas / 2 - s * 0.6f, y + pas / 2 - s * 0.6f, p);
                cv.drawLine(x - s, y, x - pas / 2 + s * 0.6f, y + pas / 2 - s * 0.6f, p);
            }
        }
    }

    static void etoile(Canvas cv, Paint p, float cx, float cy, float s) {
        Path a = new Path();
        a.moveTo(cx - s, cy - s); a.lineTo(cx + s, cy - s); a.lineTo(cx + s, cy + s); a.lineTo(cx - s, cy + s); a.close();
        float t = s * 1.4142f;
        a.moveTo(cx, cy - t); a.lineTo(cx + t, cy); a.lineTo(cx, cy + t); a.lineTo(cx - t, cy); a.close();
        cv.drawPath(a, p);
    }

    /* ---------- Date de l'hégire (calendrier tabulaire, peut différer d'un jour de l'annonce officielle) ---------- */
    static int[] hegire(Calendar g) {
        int y = g.get(Calendar.YEAR), mo = g.get(Calendar.MONTH) + 1, da = g.get(Calendar.DAY_OF_MONTH);
        int a = (14 - mo) / 12, yy = y + 4800 - a, mm = mo + 12 * a - 3;
        long jd = da + (153 * mm + 2) / 5 + 365L * yy + yy / 4 - yy / 100 + yy / 400 - 32045;
        long l = jd - 1948440 + 10632, n = (l - 1) / 10631;
        l = l - 10631 * n + 354;
        long j = ((10985 - l) / 5316) * ((50 * l) / 17719) + (l / 5670) * ((43 * l) / 15238);
        l = l - ((30 - j) / 15) * ((17719 * j) / 50) - (j / 16) * ((15238 * j) / 43) + 29;
        int m = (int) ((24 * l) / 709), jour = (int) (l - (709 * m) / 24), an = (int) (30 * n + j - 30);
        return new int[] { jour, m, an };
    }

    static final String[] MOIS_FR = { "Mouharram", "Safar", "Rabia I", "Rabia II", "Joumada I", "Joumada II", "Rajab", "Chaabane", "Ramadan", "Chawwal", "Dhou al-qi'da", "Dhou al-hijja" };
    static final String[] MOIS_EN = { "Muharram", "Safar", "Rabi' I", "Rabi' II", "Jumada I", "Jumada II", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qi'dah", "Dhu al-Hijjah" };
    static final String[] MOIS_ES = { "Muharram", "Safar", "Rabi' I", "Rabi' II", "Yumada I", "Yumada II", "Rayab", "Sha'bán", "Ramadán", "Shawwal", "Dhu al-Qa'da", "Dhu al-Hiyya" };
    static final String[] MOIS_AR = { "محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة" };

    static String texteHegire(Calendar g, Locale loc) {
        int[] h = hegire(g);
        String l = loc.getLanguage();
        String[] mois = "ar".equals(l) ? MOIS_AR : "en".equals(l) ? MOIS_EN : "es".equals(l) ? MOIS_ES : MOIS_FR;
        String m = mois[Math.max(0, Math.min(11, h[1] - 1))];
        return "ar".equals(l) ? h[0] + " " + m + " " + h[2] + " هـ" : h[0] + " " + m + " " + h[2] + " H";
    }
}

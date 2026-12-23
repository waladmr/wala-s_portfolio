package tn.yousfi.academy;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewOutlineProvider;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

public class BulleService extends Service {
    static final String PREFS = "ya_bulle", CANAL = "bulle", DESACTIVER = "tn.yousfi.academy.BULLE_OFF";
    static final int NOTIF = 51, MAX = 4;
    static final String[] TEINTES = { "#2F6FD0", "#0F8A6A", "#B4541A", "#7A4BC2", "#B03060", "#3C6E8F" };
    static final long PERIODE = 45000, PERIODE_PANNE = 180000;
    static BulleService actuel;
    static boolean appVisible, panneauVisible;
    static String choisie = "";

    WindowManager wm;
    TextView cible, etiquette;
    WindowManager.LayoutParams pEtiquette;
    final List<Bulle> bulles = new ArrayList<Bulle>();
    Bulle annoncee;
    ValueAnimator glissement;
    final Handler ui = new Handler(Looper.getMainLooper());
    HandlerThread fil;
    Handler reseau;
    BroadcastReceiver ecran;
    volatile boolean ecranAllume = true;
    boolean ecartee, surCible;
    int nonLus;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static boolean autorise(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }

    static boolean active(Context c) { return prefs(c).getBoolean("active", false) && autorise(c); }

    static void demarrer(Context c) {
        if (!active(c) || actuel != null) return;
        if (c.getSharedPreferences(Notifications.PREFS, Context.MODE_PRIVATE).getString("cle", "").isEmpty()) return;
        Intent i = new Intent(c, BulleService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) Context.class.getMethod("startForegroundService", Intent.class).invoke(c, i);
            else c.startService(i);
        } catch (Exception ignore) { }
    }

    static void arreter(Context c) { c.stopService(new Intent(c, BulleService.class)); }

    static void regler(Context c, boolean oui) {
        prefs(c).edit().putBoolean("active", oui).apply();
        if (oui) demarrer(c); else arreter(c);
    }

    static String cle(Context c) { return c.getSharedPreferences(Notifications.PREFS, Context.MODE_PRIVATE).getString("cle", ""); }

    static void oublier(Context c) {
        prefs(c).edit().remove("discussions").remove("vus").remove("dernier").apply();
        choisie = "";
        if (actuel != null) actuel.ui.post(new Runnable() { public void run() { if (actuel != null) actuel.vider(); } });
    }

    static void visibilite(boolean app, boolean panneau) {
        boolean quitte = (appVisible && !app) || (panneauVisible && !panneau);
        if (appVisible && !app && actuel != null) actuel.ecartee = false;
        appVisible = app;
        panneauVisible = panneau;
        if (actuel == null) return;
        actuel.rafraichir();
        if (quitte) actuel.interrogerDans(1500);
    }

    int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        startForeground(NOTIF, notification());
        if (!autorise(this)) { stopSelf(); return; }
        actuel = this;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        ecranAllume = pm == null || pm.isInteractive();
        construire();
        fil = new HandlerThread("ya-bulle");
        fil.start();
        reseau = new Handler(fil.getLooper());
        ecran = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                ecranAllume = !Intent.ACTION_SCREEN_OFF.equals(i.getAction());
                if (ecranAllume) interrogerDans(500); else reseau.removeCallbacks(tour);
            }
        };
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_SCREEN_OFF);
        registerReceiver(ecran, f);
        interrogerDans(0);
    }

    @Override
    public int onStartCommand(Intent i, int drapeaux, int id) {
        if (i != null && DESACTIVER.equals(i.getAction())) { regler(this, false); return START_NOT_STICKY; }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (actuel == this) actuel = null;
        ui.removeCallbacksAndMessages(null);
        if (reseau != null) reseau.removeCallbacksAndMessages(null);
        if (fil != null) fil.quit();
        if (ecran != null) unregisterReceiver(ecran);
        if (glissement != null) glissement.cancel();
        for (Bulle b : bulles) retirer(b.vue);
        retirer(cible);
        retirer(etiquette);
        super.onDestroy();
    }

    void retirer(View v) { if (v != null) try { wm.removeView(v); } catch (Exception ignore) { } }

    WindowManager.LayoutParams fenetre(int largeur, int hauteur) {
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(largeur, hauteur,
                Build.VERSION.SDK_INT >= 26 ? 2038 : WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.LEFT;
        return p;
    }

    class Bulle {
        final String conv;
        String nom = "", chemin = "";
        int n, x0, y0;
        Bitmap photo;
        boolean demandee;
        final FrameLayout vue;
        final ImageView image;
        final TextView lettres, pastille;
        final View anneau;
        final WindowManager.LayoutParams p = fenetre(dp(64), dp(64));

        Bulle(String c) {
            conv = c;
            vue = new FrameLayout(BulleService.this);
            anneau = new View(BulleService.this);
            GradientDrawable or = new GradientDrawable();
            or.setShape(GradientDrawable.OVAL);
            or.setStroke(dp(3), Color.parseColor("#E2AE4F"));
            anneau.setBackground(or);
            vue.addView(anneau, new FrameLayout.LayoutParams(dp(60), dp(60), Gravity.CENTER));

            ViewOutlineProvider rond = new ViewOutlineProvider() {
                @Override
                public void getOutline(View v, Outline o) { o.setOval(0, 0, v.getWidth(), v.getHeight()); }
            };
            lettres = new TextView(BulleService.this);
            lettres.setTextColor(Color.WHITE);
            lettres.setTextSize(18);
            lettres.setTypeface(Typeface.DEFAULT_BOLD);
            lettres.setGravity(Gravity.CENTER);
            lettres.setElevation(dp(5));
            GradientDrawable teinte = new GradientDrawable();
            teinte.setShape(GradientDrawable.OVAL);
            teinte.setColor(Color.parseColor(TEINTES[(c.hashCode() & 0x7fffffff) % TEINTES.length]));
            lettres.setBackground(teinte);
            vue.addView(lettres, new FrameLayout.LayoutParams(dp(52), dp(52), Gravity.CENTER));

            image = new ImageView(BulleService.this);
            GradientDrawable fond = new GradientDrawable();
            fond.setShape(GradientDrawable.OVAL);
            fond.setColor(Color.parseColor("#031D3A"));
            image.setBackground(fond);
            image.setScaleType(ImageView.ScaleType.CENTER_CROP);
            image.setElevation(dp(5));
            image.setOutlineProvider(rond);
            image.setClipToOutline(true);
            vue.addView(image, new FrameLayout.LayoutParams(dp(52), dp(52), Gravity.CENTER));

            pastille = new TextView(BulleService.this);
            pastille.setTextColor(Color.WHITE);
            pastille.setTextSize(11);
            pastille.setTypeface(Typeface.DEFAULT_BOLD);
            pastille.setGravity(Gravity.CENTER);
            pastille.setMinWidth(dp(20));
            pastille.setPadding(dp(5), 0, dp(5), 0);
            pastille.setElevation(dp(8));
            GradientDrawable rouge = new GradientDrawable();
            rouge.setCornerRadius(dp(10));
            rouge.setColor(Color.parseColor("#DC2626"));
            pastille.setBackground(rouge);
            vue.addView(pastille, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, dp(20), Gravity.TOP | Gravity.RIGHT));

            vue.setClickable(true);
            vue.setVisibility(View.GONE);
            vue.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { ouvrir(Bulle.this); } });
            vue.setOnTouchListener(new Glisser(this));
        }

        boolean generale() { return conv.isEmpty(); }

        boolean montree() { return panneauVisible || (!appVisible && !(generale() && ecartee)); }

        void peindre() {
            boolean ici = panneauVisible && conv.equals(choisie);
            anneau.setVisibility(ici ? View.VISIBLE : View.INVISIBLE);
            pastille.setText(n > 99 ? "99+" : String.valueOf(n));
            pastille.setVisibility(n > 0 && !ici ? View.VISIBLE : View.GONE);
            if (generale()) image.setImageResource(R.mipmap.ic_launcher); else image.setImageBitmap(photo);
            image.setVisibility(generale() || photo != null ? View.VISIBLE : View.GONE);
            lettres.setVisibility(generale() || photo != null ? View.GONE : View.VISIBLE);
            lettres.setText(initiales(nom));
            vue.setContentDescription((generale() ? "Messages Yousfi Academy" : "Discussion avec " + nom) + (n > 0 ? ", " + n + (n > 1 ? " non lus" : " non lu") : ""));
            vue.setVisibility(montree() ? View.VISIBLE : View.GONE);
        }
    }

    static String initiales(String nom) {
        StringBuilder b = new StringBuilder();
        for (String mot : nom.trim().split("\\s+")) {
            if (mot.isEmpty()) continue;
            b.appendCodePoint(Character.toUpperCase(mot.codePointAt(0)));
            if (b.codePointCount(0, b.length()) == 2) break;
        }
        return b.toString();
    }

    void construire() {
        cible = new TextView(this);
        cible.setText("✕");
        cible.setTextColor(Color.WHITE);
        cible.setTextSize(22);
        cible.setGravity(Gravity.CENTER);
        cible.setVisibility(View.GONE);
        teinterCible(false);
        WindowManager.LayoutParams pc = fenetre(dp(64), dp(64));
        pc.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        pc.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        pc.y = dp(48);

        etiquette = new TextView(this);
        etiquette.setTextColor(Color.parseColor("#14181F"));
        etiquette.setTextSize(14);
        etiquette.setMaxLines(2);
        etiquette.setMaxWidth(dp(230));
        etiquette.setPadding(dp(14), dp(9), dp(14), dp(9));
        etiquette.setVisibility(View.GONE);
        GradientDrawable blanc = new GradientDrawable();
        blanc.setCornerRadius(dp(16));
        blanc.setColor(Color.WHITE);
        blanc.setStroke(dp(1), Color.parseColor("#CBD1DA"));
        etiquette.setBackground(blanc);
        etiquette.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { if (annoncee != null) ouvrir(annoncee); } });
        pEtiquette = fenetre(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT);

        wm.addView(cible, pc);
        wm.addView(etiquette, pEtiquette);
        ajouter(new Bulle(""), 0);
        try {
            JSONArray l = new JSONArray(prefs(this).getString("discussions", "[]"));
            for (int k = 0; k < l.length() && k < MAX; k++) {
                Bulle b = new Bulle(l.getJSONObject(k).getString("conv"));
                b.nom = l.getJSONObject(k).optString("nom", "");
                b.chemin = l.getJSONObject(k).optString("photo", "");
                ajouter(b, k);
            }
        } catch (Exception ignore) { }
        rafraichir();
    }

    void ajouter(Bulle b, int rang) {
        bulles.add(rang, b);
        wm.addView(b.vue, b.p);
    }

    void enlever(Bulle b) {
        bulles.remove(b);
        retirer(b.vue);
        if (annoncee == b) { annoncee = null; etiquette.setVisibility(View.GONE); }
    }

    Bulle trouver(String conv) {
        for (Bulle b : bulles) if (b.conv.equals(conv)) return b;
        return null;
    }

    void vider() {
        for (Bulle b : new ArrayList<Bulle>(bulles)) if (b.generale()) b.n = 0; else enlever(b);
        nonLus = 0;
        rafraichir();
    }

    void sauver() {
        JSONArray l = new JSONArray();
        try {
            for (Bulle b : bulles) if (!b.generale()) l.put(new JSONObject().put("conv", b.conv).put("nom", b.nom).put("photo", b.chemin));
        } catch (Exception ignore) { }
        prefs(this).edit().putString("discussions", l.toString()).apply();
    }

    void teinterCible(boolean dessus) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.OVAL);
        g.setColor(Color.parseColor(dessus ? "#DC2626" : "#B3101828"));
        g.setStroke(dp(2), Color.WHITE);
        cible.setBackground(g);
    }

    Point ecranTaille() {
        Point p = new Point();
        wm.getDefaultDisplay().getSize(p);
        return p;
    }

    List<Bulle> montrees() {
        List<Bulle> l = new ArrayList<Bulle>();
        for (Bulle b : bulles) if (b.montree()) l.add(b);
        return l;
    }

    int pas(int libre, int combien) { return combien < 2 ? 0 : Math.min(dp(60), Math.max(0, libre - dp(64)) / (combien - 1)); }

    void placer() {
        Point e = ecranTaille();
        List<Bulle> l = montrees();
        int combien = l.size(), cote = dp(64);
        if (panneauVisible) {
            int pas = pas(e.x - dp(12), combien);
            for (int k = 0; k < combien; k++) {
                l.get(k).p.x = e.x - cote - dp(6) - (combien - 1 - k) * pas;
                l.get(k).p.y = dp(6);
            }
            return;
        }
        SharedPreferences p = prefs(this);
        int pas = pas(e.y, combien), haut = Math.round(p.getFloat("haut", 0.3f) * Math.max(0, e.y - cote - pas * (combien - 1)));
        for (int k = 0; k < combien; k++) {
            l.get(k).p.x = p.getBoolean("droite", true) ? e.x - cote : 0;
            l.get(k).p.y = haut + k * pas;
        }
    }

    void rafraichir() {
        if (glissement != null) glissement.cancel();
        placer();
        for (Bulle b : bulles) { b.peindre(); maj(b.vue, b.p); }
        if (panneauVisible || appVisible) etiquette.setVisibility(View.GONE);
        android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(NOTIF, notification());
    }

    void maj(View v, WindowManager.LayoutParams p) { try { wm.updateViewLayout(v, p); } catch (Exception ignore) { } }

    void annoncer(Bulle b) {
        annoncee = b;
        etiquette.setText("Nouveau message · " + b.nom);
        boolean droite = b.p.x > ecranTaille().x / 2;
        pEtiquette.gravity = Gravity.TOP | (droite ? Gravity.RIGHT : Gravity.LEFT);
        pEtiquette.x = b.p.width + dp(2);
        pEtiquette.y = b.p.y + dp(10);
        etiquette.setVisibility(View.VISIBLE);
        maj(etiquette, pEtiquette);
        ui.removeCallbacks(cacherEtiquette);
        ui.postDelayed(cacherEtiquette, 5000);
        for (View v : new View[] { b.image, b.lettres }) {
            v.setScaleX(0.7f);
            v.setScaleY(0.7f);
            v.animate().scaleX(1).scaleY(1).setDuration(260).start();
        }
    }

    final Runnable cacherEtiquette = new Runnable() { public void run() { etiquette.setVisibility(View.GONE); } };

    void ouvrir(Bulle b) {
        if (panneauVisible && b.conv.equals(choisie)) { BulleActivity.fermer(); return; }
        b.n = 0;
        if (panneauVisible && BulleActivity.aller(page(b.conv))) { choisie = b.conv; rafraichir(); return; }
        startActivity(ouverture(b.conv));
    }

    static String page(String conv) { return conv.isEmpty() ? "#messages" : "#messages-" + conv; }

    Intent ouverture(String conv) {
        return new Intent(this, BulleActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION).putExtra("page", page(conv));
    }

    class Glisser implements View.OnTouchListener {
        final Bulle b;
        float x0, y0;
        int bx, by;
        boolean bouge;

        Glisser(Bulle bulle) { b = bulle; }

        @Override
        public boolean onTouch(View v, MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    if (glissement != null) glissement.cancel();
                    x0 = e.getRawX(); y0 = e.getRawY(); bx = b.p.x; by = b.p.y; bouge = false; surCible = false;
                    return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = e.getRawX() - x0, dy = e.getRawY() - y0;
                    if (!bouge && Math.hypot(dx, dy) > ViewConfiguration.get(BulleService.this).getScaledTouchSlop()) {
                        bouge = true;
                        etiquette.setVisibility(View.GONE);
                        if (!panneauVisible) cible.setVisibility(View.VISIBLE);
                    }
                    if (!bouge || panneauVisible) return true;
                    Point t = ecranTaille();
                    b.p.x = Math.max(0, Math.min(t.x - b.p.width, bx + Math.round(dx)));
                    b.p.y = Math.max(0, Math.min(t.y - b.p.height, by + Math.round(dy)));
                    maj(b.vue, b.p);
                    int[] c = new int[2];
                    cible.getLocationOnScreen(c);
                    boolean dessus = cible.getWidth() > 0 && Math.hypot(e.getRawX() - (c[0] + cible.getWidth() / 2f), e.getRawY() - (c[1] + cible.getHeight() / 2f)) < dp(64);
                    if (dessus != surCible) { surCible = dessus; teinterCible(dessus); }
                    return true;
                case MotionEvent.ACTION_UP:
                    if (!bouge) { v.performClick(); return true; }
                    lacher(b);
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    surCible = false;
                    lacher(b);
                    return true;
            }
            return false;
        }
    }

    void lacher(Bulle b) {
        cible.setVisibility(View.GONE);
        if (panneauVisible || !bulles.contains(b)) return;
        if (surCible) {
            surCible = false;
            teinterCible(false);
            if (b.generale()) ecartee = true; else { enlever(b); sauver(); }
            rafraichir();
            return;
        }
        Point t = ecranTaille();
        List<Bulle> l = montrees();
        int pas = pas(t.y, l.size()), libre = t.y - b.p.height - pas * (l.size() - 1);
        float haut = libre <= 0 ? 0 : (b.p.y - Math.max(0, l.indexOf(b)) * pas) / (float) libre;
        prefs(this).edit().putBoolean("droite", b.p.x + b.p.width / 2 > t.x / 2).putFloat("haut", Math.max(0, Math.min(1, haut))).apply();
        for (Bulle u : l) { u.x0 = u.p.x; u.y0 = u.p.y; }
        placer();
        final List<Bulle> tous = l;
        final int[] fx = new int[l.size()], fy = new int[l.size()];
        for (int k = 0; k < fx.length; k++) { fx[k] = l.get(k).p.x; fy[k] = l.get(k).p.y; }
        glissement = ValueAnimator.ofFloat(0, 1);
        glissement.setDuration(180);
        glissement.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
            public void onAnimationUpdate(ValueAnimator v) {
                if (actuel == null || panneauVisible) return;
                float f = (Float) v.getAnimatedValue();
                for (int k = 0; k < fx.length; k++) {
                    Bulle u = tous.get(k);
                    if (!bulles.contains(u)) continue;
                    u.p.x = Math.round(u.x0 + (fx[k] - u.x0) * f);
                    u.p.y = Math.round(u.y0 + (fy[k] - u.y0) * f);
                    maj(u.vue, u.p);
                }
            }
        });
        glissement.start();
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        ui.post(new Runnable() { public void run() { if (actuel != null) rafraichir(); } });
    }

    void interrogerDans(long delai) {
        if (reseau == null) return;
        reseau.removeCallbacks(tour);
        reseau.postDelayed(tour, delai);
    }

    final Runnable tour = new Runnable() {
        public void run() {
            long suite = PERIODE;
            if (!appVisible || panneauVisible) {
                try { interroger(); } catch (Exception e) { suite = PERIODE_PANNE; }
            }
            reseau.removeCallbacks(this);
            if (ecranAllume) reseau.postDelayed(this, suite);
        }
    };

    void interroger() throws Exception {
        final String cle = cle(this);
        String corps = Notifications.appeler(this, "bulles_appareil");
        if (corps == null) throw new Exception("réponse");
        final JSONObject d = corps.isEmpty() || corps.equals("null") ? new JSONObject() : new JSONObject(corps);
        ui.post(new Runnable() { public void run() { if (actuel != null && cle.equals(cle(BulleService.this))) recevoir(d); } });
    }

    void recevoir(JSONObject d) {
        JSONArray l = d.optJSONArray("discussions");
        if (l == null) l = new JSONArray();
        JSONObject vus = new JSONObject(), avant = new JSONObject();
        try { avant = new JSONObject(prefs(this).getString("vus", "{}")); } catch (Exception ignore) { }
        for (Bulle b : bulles) b.n = 0;
        Bulle nouvelle = null;
        int ailleurs = 0;
        for (int k = l.length() - 1; k >= 0; k--) {
            JSONObject x = l.optJSONObject(k);
            if (x == null) continue;
            String conv = texte(x, "conversation"), id = texte(x, "id");
            if (!conv.matches("[0-9a-f-]{36}")) continue;
            try { vus.put(conv, id); } catch (Exception ignore) { }
            boolean ici = panneauVisible && conv.equals(choisie), neuf = !ici && !id.equals(avant.optString(conv, ""));
            Bulle b = trouver(conv);
            if (b == null && neuf) { b = new Bulle(conv); ajouter(b, 0); }
            else if (b != null && neuf && !panneauVisible) { bulles.remove(b); bulles.add(0, b); }
            if (b == null) { if (!ici) ailleurs += x.optInt("n", 0); continue; }
            b.n = ici ? 0 : x.optInt("n", 0);
            b.nom = texte(x, "nom");
            String chemin = texte(x, "photo");
            if (!chemin.equals(b.chemin)) { b.chemin = chemin; b.photo = null; b.demandee = false; }
            if (neuf) nouvelle = b;
        }
        while (bulles.size() > MAX + 1) {
            Bulle partante = null;
            for (int k = bulles.size() - 1; k >= 0; k--) {
                Bulle b = bulles.get(k);
                if (b.generale() || (panneauVisible && b.conv.equals(choisie))) continue;
                if (partante == null) partante = b;
                if (b.n == 0) { partante = b; break; }
            }
            ailleurs += partante.n;
            enlever(partante);
        }
        trouver("").n = ailleurs;
        nonLus = d.optInt("n", 0);
        prefs(this).edit().putString("vus", vus.toString()).apply();
        sauver();
        rafraichir();
        for (Bulle b : bulles) chargerPhoto(b);
        if (nouvelle != null && bulles.contains(nouvelle) && !appVisible && !panneauVisible) annoncer(nouvelle);
    }

    void chargerPhoto(final Bulle b) {
        if (b.demandee || b.photo != null || b.chemin.isEmpty() || reseau == null) return;
        b.demandee = true;
        final String chemin = b.chemin;
        reseau.post(new Runnable() { public void run() {
            final Bitmap p = telecharger(chemin);
            ui.post(new Runnable() { public void run() {
                if (actuel == null || !chemin.equals(b.chemin)) return;
                b.demandee = p != null;
                b.photo = p;
                if (p != null && bulles.contains(b)) b.peindre();
            }});
        }});
    }

    static String texte(JSONObject d, String cle) { return d.isNull(cle) ? "" : d.optString(cle, ""); }

    Bitmap telecharger(String chemin) {
        if (!chemin.matches("[0-9a-f-]{36}/[A-Za-z0-9_.-]{1,80}")) return null;
        try {
            String url = getSharedPreferences(Notifications.PREFS, MODE_PRIVATE).getString("url", "");
            HttpURLConnection h = (HttpURLConnection) new URL(url + "/storage/v1/object/public/avatars/" + chemin).openConnection();
            h.setConnectTimeout(15000);
            h.setReadTimeout(15000);
            if (h.getResponseCode() != 200) return null;
            InputStream in = h.getInputStream();
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] t = new byte[8192];
            int n;
            while ((n = in.read(t)) > 0) { b.write(t, 0, n); if (b.size() > 3000000) { in.close(); return null; } }
            in.close();
            byte[] o = b.toByteArray();
            BitmapFactory.Options op = new BitmapFactory.Options();
            op.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(o, 0, o.length, op);
            int voulu = dp(52), r = 1;
            while (Math.min(op.outWidth, op.outHeight) / (r * 2) >= voulu) r *= 2;
            op.inJustDecodeBounds = false;
            op.inSampleSize = r;
            return BitmapFactory.decodeByteArray(o, 0, o.length, op);
        } catch (Exception e) { return null; }
    }

    String recente() {
        for (Bulle b : bulles) if (b.n > 0) return b.conv;
        return "";
    }

    Notification notification() {
        int d = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent ouvrir = PendingIntent.getActivity(this, 52, ouverture(recente()), d);
        PendingIntent couper = PendingIntent.getService(this, 53, new Intent(this, BulleService.class).setAction(DESACTIVER), d);
        return Notifications.batisseur(this, CANAL, "Bulle de messagerie", "Garde la bulle de messagerie active", 2)
                .setSmallIcon(R.drawable.notif).setColor(Color.parseColor("#E2AE4F"))
                .setContentTitle("Messagerie Yousfi Academy")
                .setContentText(nonLus > 0 ? nonLus + (nonLus > 1 ? " messages non lus" : " message non lu") : "La bulle est active")
                .setOngoing(true).setShowWhen(false).setPriority(Notification.PRIORITY_LOW).setContentIntent(ouvrir)
                .addAction(0, "Désactiver la bulle", couper).build();
    }
}

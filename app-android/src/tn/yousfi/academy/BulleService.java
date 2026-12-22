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
import org.json.JSONObject;

public class BulleService extends Service {
    static final String PREFS = "ya_bulle", CANAL = "bulle", DESACTIVER = "tn.yousfi.academy.BULLE_OFF";
    static final int NOTIF = 51;
    static final long PERIODE = 45000, PERIODE_PANNE = 180000;
    static BulleService actuel;
    static boolean appVisible, panneauVisible;

    WindowManager wm;
    FrameLayout bulle;
    TextView cible, pastille, etiquette;
    ImageView image;
    WindowManager.LayoutParams pBulle, pEtiquette;
    final Handler ui = new Handler(Looper.getMainLooper());
    HandlerThread fil;
    Handler reseau;
    BroadcastReceiver ecran;
    volatile boolean ecranAllume = true;
    boolean ecartee, surCible;
    int nonLus;
    String conversation = "", photoChargee = "";
    Bitmap photo;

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

    static void visibilite(boolean app, boolean panneau) {
        boolean quitte = (appVisible && !app) || (panneauVisible && !panneau);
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
        retirer(bulle);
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

    void construire() {
        final int cote = dp(64);
        bulle = new FrameLayout(this);
        image = new ImageView(this);
        GradientDrawable fond = new GradientDrawable();
        fond.setShape(GradientDrawable.OVAL);
        fond.setColor(Color.parseColor("#031D3A"));
        image.setBackground(fond);
        image.setScaleType(ImageView.ScaleType.CENTER_CROP);
        image.setImageResource(R.mipmap.ic_launcher);
        image.setElevation(dp(5));
        image.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View v, Outline o) { o.setOval(0, 0, v.getWidth(), v.getHeight()); }
        });
        image.setClipToOutline(true);
        FrameLayout.LayoutParams li = new FrameLayout.LayoutParams(dp(52), dp(52), Gravity.CENTER);
        bulle.addView(image, li);

        pastille = new TextView(this);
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
        bulle.addView(pastille, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, dp(20), Gravity.TOP | Gravity.RIGHT));
        bulle.setClickable(true);
        bulle.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { basculer(); } });
        bulle.setOnTouchListener(new Glisser());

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
        etiquette.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { basculer(); } });
        pEtiquette = fenetre(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT);

        pBulle = fenetre(cote, cote);
        placer();
        wm.addView(cible, pc);
        wm.addView(etiquette, pEtiquette);
        wm.addView(bulle, pBulle);
        rafraichir();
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

    void placer() {
        Point e = ecranTaille();
        if (panneauVisible) { pBulle.x = e.x - pBulle.width - dp(6); pBulle.y = dp(6); return; }
        SharedPreferences p = prefs(this);
        pBulle.x = p.getBoolean("droite", true) ? e.x - pBulle.width : 0;
        pBulle.y = Math.round(p.getFloat("haut", 0.3f) * Math.max(0, e.y - pBulle.height));
    }

    void rafraichir() {
        if (bulle == null) return;
        boolean montrer = panneauVisible || (!appVisible && !ecartee);
        placer();
        pastille.setText(nonLus > 99 ? "99+" : String.valueOf(nonLus));
        pastille.setVisibility(nonLus > 0 && !panneauVisible ? View.VISIBLE : View.GONE);
        if (nonLus > 0 && photo != null) image.setImageBitmap(photo); else image.setImageResource(R.mipmap.ic_launcher);
        bulle.setContentDescription("Messages Yousfi Academy" + (nonLus > 0 ? ", " + nonLus + (nonLus > 1 ? " non lus" : " non lu") : ""));
        bulle.setVisibility(montrer ? View.VISIBLE : View.GONE);
        if (!montrer || panneauVisible) etiquette.setVisibility(View.GONE);
        maj(bulle, pBulle);
        android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(NOTIF, notification());
    }

    void maj(View v, WindowManager.LayoutParams p) { try { wm.updateViewLayout(v, p); } catch (Exception ignore) { } }

    void annoncer(String nom) {
        etiquette.setText("Nouveau message · " + nom);
        boolean droite = pBulle.x > ecranTaille().x / 2;
        pEtiquette.gravity = Gravity.TOP | (droite ? Gravity.RIGHT : Gravity.LEFT);
        pEtiquette.x = pBulle.width + dp(2);
        pEtiquette.y = pBulle.y + dp(10);
        etiquette.setVisibility(View.VISIBLE);
        maj(etiquette, pEtiquette);
        ui.removeCallbacks(cacherEtiquette);
        ui.postDelayed(cacherEtiquette, 5000);
        image.setScaleX(0.7f);
        image.setScaleY(0.7f);
        image.animate().scaleX(1).scaleY(1).setDuration(260).start();
    }

    final Runnable cacherEtiquette = new Runnable() { public void run() { etiquette.setVisibility(View.GONE); } };

    void basculer() {
        if (panneauVisible) { BulleActivity.fermer(); return; }
        startActivity(ouverture());
    }

    Intent ouverture() {
        Intent i = new Intent(this, BulleActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        if (nonLus > 0 && !conversation.isEmpty()) i.putExtra("page", "#messages-" + conversation);
        return i;
    }

    class Glisser implements View.OnTouchListener {
        float x0, y0;
        int bx, by;
        boolean bouge;

        @Override
        public boolean onTouch(View v, MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    x0 = e.getRawX(); y0 = e.getRawY(); bx = pBulle.x; by = pBulle.y; bouge = false; surCible = false;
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
                    pBulle.x = Math.max(0, Math.min(t.x - pBulle.width, bx + Math.round(dx)));
                    pBulle.y = Math.max(0, Math.min(t.y - pBulle.height, by + Math.round(dy)));
                    maj(bulle, pBulle);
                    int[] c = new int[2];
                    cible.getLocationOnScreen(c);
                    boolean dessus = cible.getWidth() > 0 && Math.hypot(e.getRawX() - (c[0] + cible.getWidth() / 2f), e.getRawY() - (c[1] + cible.getHeight() / 2f)) < dp(64);
                    if (dessus != surCible) { surCible = dessus; teinterCible(dessus); }
                    return true;
                case MotionEvent.ACTION_UP:
                    if (!bouge) { v.performClick(); return true; }
                    lacher();
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    surCible = false;
                    lacher();
                    return true;
            }
            return false;
        }
    }

    void lacher() {
        cible.setVisibility(View.GONE);
        if (panneauVisible) return;
        if (surCible) { surCible = false; teinterCible(false); ecartee = true; rafraichir(); return; }
        Point t = ecranTaille();
        final boolean droite = pBulle.x + pBulle.width / 2 > t.x / 2;
        prefs(this).edit().putBoolean("droite", droite).putFloat("haut", pBulle.y / (float) Math.max(1, t.y - pBulle.height)).apply();
        ValueAnimator a = ValueAnimator.ofInt(pBulle.x, droite ? t.x - pBulle.width : 0);
        a.setDuration(180);
        a.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
            public void onAnimationUpdate(ValueAnimator v) {
                if (actuel == null || panneauVisible) return;
                pBulle.x = (Integer) v.getAnimatedValue();
                maj(bulle, pBulle);
            }
        });
        a.start();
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
            if (!appVisible && !panneauVisible) {
                try { interroger(); } catch (Exception e) { suite = PERIODE_PANNE; }
            }
            reseau.removeCallbacks(this);
            if (ecranAllume) reseau.postDelayed(this, suite);
        }
    };

    void interroger() throws Exception {
        String corps = Notifications.appeler(this, "bulle_appareil");
        if (corps == null) throw new Exception("réponse");
        JSONObject d = corps.isEmpty() || corps.equals("null") ? new JSONObject() : new JSONObject(corps);
        final int n = d.optInt("n", 0);
        final String id = texte(d, "id"), conv = texte(d, "conversation"), nom = texte(d, "nom");
        String chemin = texte(d, "photo");
        if (n > 0 && !chemin.equals(photoChargee)) {
            photo = chemin.isEmpty() ? null : telecharger(chemin);
            photoChargee = chemin;
        }
        ui.post(new Runnable() { public void run() {
            if (actuel == null) return;
            boolean nouveau = n > 0 && !id.isEmpty() && !id.equals(prefs(BulleService.this).getString("dernier", ""));
            boolean change = nouveau || n != nonLus;
            nonLus = n;
            conversation = conv.matches("[0-9a-f-]{36}") ? conv : "";
            if (nouveau) { prefs(BulleService.this).edit().putString("dernier", id).apply(); ecartee = false; }
            if (change) rafraichir();
            if (nouveau && !appVisible && !panneauVisible) annoncer(nom);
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

    Notification notification() {
        int d = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent ouvrir = PendingIntent.getActivity(this, 52, ouverture(), d);
        PendingIntent couper = PendingIntent.getService(this, 53, new Intent(this, BulleService.class).setAction(DESACTIVER), d);
        return Notifications.batisseur(this, CANAL, "Bulle de messagerie", "Garde la bulle de messagerie active", 2)
                .setSmallIcon(R.drawable.notif).setColor(Color.parseColor("#E2AE4F"))
                .setContentTitle("Messagerie Yousfi Academy")
                .setContentText(nonLus > 0 ? nonLus + (nonLus > 1 ? " messages non lus" : " message non lu") : "La bulle est active")
                .setOngoing(true).setShowWhen(false).setPriority(Notification.PRIORITY_LOW).setContentIntent(ouvrir)
                .addAction(0, "Désactiver la bulle", couper).build();
    }
}

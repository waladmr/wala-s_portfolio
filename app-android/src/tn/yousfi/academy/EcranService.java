package tn.yousfi.academy;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.view.WindowManager;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

public class EcranService extends Service {
    static final String CANAL = "ecran", ARRETER = "tn.yousfi.academy.ECRAN_OFF";
    static final int NOTIF = 52, COTE_MAX = 1280;
    static final long INTERVALLE = 110, RAPPEL = 1000;

    interface Sortie {
        void debut();
        void image(String base64, Runnable suite);
        void fin();
    }

    static volatile Sortie sortie;
    static volatile EcranService actuel;

    final Handler ui = new Handler(Looper.getMainLooper());
    HandlerThread fil;
    Handler travail;
    MediaProjection projection;
    VirtualDisplay affichage;
    ImageReader lecteur;
    int largeur, hauteur;
    volatile boolean occupe, vif;
    long derniere;
    String base64;
    Bitmap tampon;

    static void demarrer(Context c, int resultat, Intent donnees, Sortie s) {
        sortie = s;
        Intent i = new Intent(c, EcranService.class);
        i.putExtra("resultat", resultat);
        i.putExtra("donnees", donnees);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    }

    static void arreter(Context c, Sortie s) {
        if (s != null && sortie != s) return;
        c.stopService(new Intent(c, EcranService.class));
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    boolean accorde(String droit) { return Build.VERSION.SDK_INT < 23 || checkSelfPermission(droit) == PackageManager.PERMISSION_GRANTED; }

    @SuppressWarnings("deprecation")
    Notification notification() {
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            nm.createNotificationChannel(new NotificationChannel(CANAL, "Partage d'écran", NotificationManager.IMPORTANCE_LOW));
            b = new Notification.Builder(this, CANAL);
        } else b = new Notification.Builder(this);
        int d = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        Intent stop = new Intent(this, EcranService.class);
        stop.setAction(ARRETER);
        Intent ouvrir = new Intent(this, MainActivity.class);
        ouvrir.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return b.setSmallIcon(R.drawable.notif)
                .setContentTitle("Vous partagez votre écran")
                .setContentText("Touchez pour revenir à la réunion")
                .setOngoing(true)
                .setContentIntent(PendingIntent.getActivity(this, 1, ouvrir, d))
                .addAction(R.drawable.notif, "Arrêter le partage", PendingIntent.getService(this, 2, stop, d))
                .build();
    }

    void auPremierPlan() {
        if (Build.VERSION.SDK_INT < 29) { startForeground(NOTIF, notification()); return; }
        int types = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
        if (Build.VERSION.SDK_INT >= 30) {
            if (accorde(MainActivity.AUDIO)) types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            if (accorde(MainActivity.CAMERA)) types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA;
        }
        startForeground(NOTIF, notification(), types);
    }

    @Override
    @SuppressWarnings("deprecation")
    public int onStartCommand(Intent i, int drapeaux, int id) {
        if (i == null || ARRETER.equals(i.getAction()) || vif) {
            if (!vif || i == null || ARRETER.equals(i.getAction())) stopSelf();
            return START_NOT_STICKY;
        }
        try {
            auPremierPlan();
            Intent donnees = i.getParcelableExtra("donnees");
            projection = ((MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE))
                    .getMediaProjection(i.getIntExtra("resultat", Activity.RESULT_CANCELED), donnees);
            if (projection == null) throw new IllegalStateException();
            vif = true;
            actuel = this;
            projection.registerCallback(new MediaProjection.Callback() {
                @Override
                public void onStop() { stopSelf(); }
            }, ui);
            fil = new HandlerThread("ya-ecran");
            fil.start();
            travail = new Handler(fil.getLooper());
            mesurer();
            lecteur = lecteur();
            affichage = projection.createVirtualDisplay("yousfi-ecran", largeur, hauteur, getResources().getDisplayMetrics().densityDpi,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, lecteur.getSurface(), null, travail);
            travail.postDelayed(rappel, RAPPEL);
            if (sortie != null) sortie.debut();
        } catch (Exception e) { stopSelf(); }
        return START_NOT_STICKY;
    }

    @SuppressWarnings("deprecation")
    void mesurer() {
        Point p = new Point();
        ((WindowManager) getSystemService(WINDOW_SERVICE)).getDefaultDisplay().getRealSize(p);
        float k = Math.min(1f, COTE_MAX / (float) Math.max(p.x, p.y));
        largeur = Math.max(2, Math.round(p.x * k) & ~1);
        hauteur = Math.max(2, Math.round(p.y * k) & ~1);
    }

    ImageReader lecteur() {
        ImageReader r = ImageReader.newInstance(largeur, hauteur, PixelFormat.RGBA_8888, 2);
        r.setOnImageAvailableListener(new ImageReader.OnImageAvailableListener() {
            @Override
            public void onImageAvailable(ImageReader l) { if (l == lecteur && !occupe) lire(); }
        }, travail);
        return r;
    }

    final Runnable lecture = new Runnable() { public void run() { lire(); } };

    final Runnable rappel = new Runnable() {
        public void run() {
            if (!vif) return;
            if (!occupe && base64 != null && SystemClock.elapsedRealtime() - derniere >= RAPPEL - 50) envoyer();
            travail.postDelayed(this, RAPPEL);
        }
    };

    void lire() {
        if (!vif || occupe || lecteur == null) return;
        long reste = INTERVALLE - (SystemClock.elapsedRealtime() - derniere);
        travail.removeCallbacks(lecture);
        if (reste > 0) { travail.postDelayed(lecture, reste); return; }
        Image im = null;
        try {
            im = lecteur.acquireLatestImage();
            if (im == null) return;
            Image.Plane p = im.getPlanes()[0];
            ByteBuffer octets = p.getBuffer();
            int l = p.getRowStride() / p.getPixelStride(), w = im.getWidth(), h = im.getHeight();
            if (tampon == null || tampon.getWidth() != l || tampon.getHeight() != h) tampon = Bitmap.createBitmap(l, h, Bitmap.Config.ARGB_8888);
            tampon.copyPixelsFromBuffer(octets);
            Bitmap net = l == w ? tampon : Bitmap.createBitmap(tampon, 0, 0, w, h);
            ByteArrayOutputStream f = new ByteArrayOutputStream(160000);
            net.compress(Bitmap.CompressFormat.JPEG, 72, f);
            if (net != tampon) net.recycle();
            base64 = Base64.encodeToString(f.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) { return; }
        finally { if (im != null) im.close(); }
        envoyer();
    }

    void envoyer() {
        final Sortie s = sortie;
        final String b = base64;
        if (s == null || b == null) return;
        occupe = true;
        derniere = SystemClock.elapsedRealtime();
        ui.post(new Runnable() { public void run() {
            s.image(b, new Runnable() { public void run() {
                occupe = false;
                if (vif) travail.post(lecture);
            }});
        }});
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if (!vif) return;
        travail.post(new Runnable() { public void run() {
            if (!vif || affichage == null) return;
            int w = largeur, h = hauteur;
            mesurer();
            if (w == largeur && h == hauteur) return;
            ImageReader ancien = lecteur;
            lecteur = lecteur();
            affichage.resize(largeur, hauteur, getResources().getDisplayMetrics().densityDpi);
            affichage.setSurface(lecteur.getSurface());
            ancien.close();
        }});
    }

    @Override
    public void onDestroy() {
        final Sortie s = sortie;
        sortie = null;
        vif = false;
        if (actuel == this) actuel = null;
        if (affichage != null) affichage.release();
        if (projection != null) { try { projection.stop(); } catch (Exception ignore) { } }
        if (travail != null) {
            travail.removeCallbacksAndMessages(null);
            travail.post(new Runnable() { public void run() { if (lecteur != null) lecteur.close(); } });
            fil.quitSafely();
        }
        if (s != null) ui.post(new Runnable() { public void run() { s.fin(); } });
        super.onDestroy();
    }
}

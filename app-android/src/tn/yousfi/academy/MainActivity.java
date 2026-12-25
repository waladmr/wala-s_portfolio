package tn.yousfi.academy;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.content.Context;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.util.Base64;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import java.io.OutputStream;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

public class MainActivity extends Activity {

    static final String SITE = "https://waladmr.github.io/wala-s_portfolio/";
    String accueil = SITE + "academy.html";
    static final int CHOIX_FICHIER = 42;
    static final int ENREGISTRER = 43;
    static final int MICRO = 78;
    static final int ECRAN = 44;
    static final String AUDIO = "android.permission.RECORD_AUDIO";
    static final String CAMERA = "android.permission.CAMERA";
    PermissionRequest demandeMicro;
    byte[] aEnregistrer;
    ValueCallback<Uri[]> retourFichiers;
    String outilEnAttente;
    String pageEnAttente;

    static final String SANS_PORTFOLIO =
            "(function(){if(document.getElementById('ya-app-css'))return;"
          + "var s=document.createElement('style');s.id='ya-app-css';"
          + "s.textContent='a[href$=\"index.html\"],a[href=\"./\"]{display:none!important}';"
          + "(document.head||document.documentElement).appendChild(s);})();";

    String horsConnexion() { return
            "<!doctype html><html lang='fr'><head><meta charset='utf-8'>"
          + "<meta name='viewport' content='width=device-width,initial-scale=1'>"
          + "<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;"
          + "background:#060D1A;color:#E6EDF7;font-family:sans-serif;text-align:center;padding:24px;box-sizing:border-box}"
          + "h1{font-size:22px;margin:0 0 12px}p{opacity:.8;line-height:1.5}"
          + "a{display:inline-block;margin-top:20px;padding:12px 28px;border-radius:999px;background:#4D8EFF;color:#fff;"
          + "text-decoration:none;font-weight:600}</style></head><body><div>"
          + "<h1>Pas de connexion Internet</h1>"
          + "<p>Yousfi Academy a besoin d'Internet au premier lancement.<br>"
          + "Ensuite, les cours déjà ouverts restent disponibles hors connexion.</p>"
          + "<a href='" + accueil + "'>Réessayer</a></div></body></html>"; }

    WebView web;
    FrameLayout racine;
    View pleinEcran;
    WebChromeClient.CustomViewCallback finPleinEcran;
    WebChromeClient chrome;
    boolean attendBulle, detruite;
    volatile EcranService.Sortie partage;

    static class Page extends WebView {
        boolean garder;
        Page(Context c) { super(c); }

        @Override
        protected void onWindowVisibilityChanged(int visibilite) {
            super.onWindowVisibilityChanged(garder ? View.VISIBLE : visibilite);
        }
    }

    static final java.util.Set<MainActivity> OUVERTES = java.util.Collections.newSetFromMap(new java.util.WeakHashMap<MainActivity, Boolean>());
    static boolean ecranPartage;

    static void reglerPartage(boolean oui) {
        ecranPartage = oui;
        for (MainActivity a : new java.util.ArrayList<>(OUVERTES)) a.proteger();
    }

    static boolean captureLibre(String adresse) {
        if (adresse == null || !adresse.startsWith(SITE)) return false;
        String page = adresse.substring(SITE.length()).split("[?#]")[0];
        return page.equals("profil.html") || page.equals("verifier.html");
    }

    void proteger() { proteger(web != null ? web.getUrl() : null); }

    void proteger(String adresse) {
        if (detruite) return;
        boolean libre = ecranPartage || getPackageName().endsWith(".admin") || captureLibre(adresse);
        if (libre) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }

    void resultatEcran(boolean ok) { if (!detruite) web.evaluateJavascript("window.__yaEcran && window.__yaEcran(" + ok + ")", null); }

    void lancerEcran(int resultat, Intent donnees) {
        if (resultat != RESULT_OK || donnees == null) { resultatEcran(false); return; }
        final EcranService.Sortie s = new EcranService.Sortie() {
            public void debut() { ((Page) web).garder = true; resultatEcran(true); }
            public void image(String b, final Runnable suite) {
                if (detruite) { EcranService.arreter(getApplicationContext(), this); return; }
                web.evaluateJavascript("window.__yaEcranImage ? (window.__yaEcranImage('" + b + "'), 1) : 0", new ValueCallback<String>() {
                    public void onReceiveValue(String r) { if ("1".equals(r)) suite.run(); else EcranService.arreter(getApplicationContext(), partage); }
                });
            }
            public void fin() {
                partage = null;
                reglerPartage(false);
                if (detruite) return;
                ((Page) web).garder = false;
                if (!visible) web.dispatchWindowVisibilityChanged(View.GONE);
                web.evaluateJavascript("window.__yaEcranFin && window.__yaEcranFin()", null);
            }
        };
        partage = s;
        reglerPartage(true);
        try { EcranService.demarrer(getApplicationContext(), resultat, donnees, s); } catch (Exception e) { partage = null; reglerPartage(false); resultatEcran(false); }
    }

    boolean visible;

    boolean flottante() { return false; }

    void poser() {
        getWindow().setStatusBarColor(Color.parseColor("#060D1A"));
        getWindow().setNavigationBarColor(Color.parseColor("#060D1A"));
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        racine.setBackgroundColor(Color.parseColor("#060D1A"));
        racine.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        try {
            ActivityInfo ai = getPackageManager().getActivityInfo(getComponentName(), PackageManager.GET_META_DATA);
            if (ai.metaData != null && ai.metaData.getString("page") != null) accueil = SITE + ai.metaData.getString("page");
        } catch (PackageManager.NameNotFoundException ignore) { }
        outilEnAttente = getIntent() != null ? getIntent().getStringExtra("outil") : null;
        pageEnAttente = getIntent() != null ? getIntent().getStringExtra("page") : null;
        racine = new FrameLayout(this);
        web = new Page(this);
        OUVERTES.add(this);
        proteger();
        poser();
        setContentView(racine);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setAllowFileAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " YousfiAcademyApp/2.0");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String adresse) {
                if (dansLApplication(adresse)) return false;
                ouvrirAilleurs(adresse);
                return true;
            }

            @Override
            public void onPageStarted(WebView v, String adresse, android.graphics.Bitmap icone) {
                proteger(adresse);
                v.evaluateJavascript(SANS_PORTFOLIO, null);
            }

            @Override
            public void onPageFinished(WebView v, String adresse) {
                v.evaluateJavascript(SANS_PORTFOLIO, null);
                if (outilEnAttente != null) { lancerOutil(outilEnAttente); outilEnAttente = null; }
                if (pageEnAttente != null) { allerA(pageEnAttente); pageEnAttente = null; }
            }

            @Override
            @SuppressWarnings("deprecation")
            public void onReceivedError(WebView v, int code, String description, String adresse) {
                if (adresse != null && adresse.startsWith(SITE)) {
                    v.loadDataWithBaseURL(SITE, horsConnexion(), "text/html", "utf-8", null);
                }
            }
        });

        web.addJavascriptInterface(new PontAndroid(), "YAAndroid");

        web.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String adresse, String agent, String disposition, String mime, long taille) {
                ouvrirAilleurs(adresse);
            }
        });

        chrome = new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest demande) {
                runOnUiThread(new Runnable() { public void run() { demanderMicro(demande); } });
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest demande) {
                if (demandeMicro == demande) demandeMicro = null;
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> retour, FileChooserParams params) {
                if (retourFichiers != null) retourFichiers.onReceiveValue(null);
                retourFichiers = retour;
                try { startActivityForResult(params.createIntent(), CHOIX_FICHIER); }
                catch (Exception e) { retourFichiers = null; retour.onReceiveValue(null); return false; }
                return true;
            }

            @Override
            public void onShowCustomView(View vue, CustomViewCallback cb) {
                if (pleinEcran != null) { cb.onCustomViewHidden(); return; }
                pleinEcran = vue;
                finPleinEcran = cb;
                racine.addView(vue, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                web.setVisibility(View.GONE);
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            }

            @Override
            public void onHideCustomView() {
                if (pleinEcran == null) return;
                racine.removeView(pleinEcran);
                pleinEcran = null;
                web.setVisibility(View.VISIBLE);
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
                if (finPleinEcran != null) finPleinEcran.onCustomViewHidden();
            }
        };
        web.setWebChromeClient(chrome);

        if (etat != null) web.restoreState(etat);
        else web.loadUrl(accueil);
    }

    void demanderMicro(PermissionRequest demande) {
        String[] r = demande.getResources();
        Uri site = Uri.parse(SITE), o = demande.getOrigin();
        java.util.ArrayList<String> droits = new java.util.ArrayList<String>();
        boolean ok = r.length > 0 && o != null && site.getScheme().equals(o.getScheme()) && site.getHost().equals(o.getHost());
        for (String x : r) {
            String p = PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(x) ? AUDIO : PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(x) ? CAMERA : null;
            if (p == null) ok = false;
            else if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) droits.add(p);
        }
        if (!ok) { demande.deny(); return; }
        if (droits.isEmpty()) { demande.grant(r); return; }
        if (demandeMicro != null) demandeMicro.deny();
        demandeMicro = demande;
        requestPermissions(droits.toArray(new String[0]), MICRO);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] noms, int[] reponses) {
        super.onRequestPermissionsResult(code, noms, reponses);
        if (code != MICRO || demandeMicro == null) return;
        PermissionRequest d = demandeMicro;
        demandeMicro = null;
        boolean ok = reponses.length > 0;
        for (int x : reponses) if (x != PackageManager.PERMISSION_GRANTED) ok = false;
        if (ok) d.grant(d.getResources()); else d.deny();
    }

    static boolean dansLApplication(String adresse) {
        if (adresse == null || !adresse.startsWith(SITE)) return false;
        String chemin = adresse.substring(SITE.length());
        int coupe = chemin.indexOf('#');
        if (coupe >= 0) chemin = chemin.substring(0, coupe);
        coupe = chemin.indexOf('?');
        if (coupe >= 0) chemin = chemin.substring(0, coupe);
        if (chemin.isEmpty() || chemin.equals("index.html")) return false;
        if (chemin.toLowerCase().endsWith(".pdf")) return false;
        return true;
    }

    void lancerOutil(String outil) {
        String o = outil.replaceAll("[^a-z-]", "");
        web.evaluateJavascript("(function(n){(function t(){if(window.YAOutils&&YAOutils.depuisWidget)YAOutils.depuisWidget('" + o
                + "');else if(n-->0)setTimeout(t,250);})();})(40);", null);
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String o = i != null ? i.getStringExtra("outil") : null;
        if (o != null && web != null) lancerOutil(o);
        String pg = i != null ? i.getStringExtra("page") : null;
        if (pg != null && web != null) allerA(pg);
    }

    void allerA(String lien) {
        if (lien.startsWith("https://")) { ouvrirAilleurs(lien); return; }
        String h = lien.replaceAll("[^#a-zA-Z0-9_-]", "");
        if (h.startsWith("#")) web.evaluateJavascript("location.hash='" + h.substring(1) + "'", null);
    }

    void ouvrirAilleurs(String adresse) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(adresse))); } catch (Exception ignore) { }
    }

    class PontAndroid {
        @JavascriptInterface
        public void enregistrer(final String nom, final String mime, final String base64) {
            runOnUiThread(new Runnable() { public void run() {
                try {
                    aEnregistrer = Base64.decode(base64, Base64.DEFAULT);
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType(mime == null || mime.isEmpty() ? "application/zip" : mime);
                    i.putExtra(Intent.EXTRA_TITLE, nom);
                    startActivityForResult(i, ENREGISTRER);
                } catch (Exception e) { aEnregistrer = null; resultatEnregistrement(false); }
            }});
        }

        @JavascriptInterface
        public void activerNotifications(final String cle, final String url, final String apikey) {
            if (cle == null || !cle.matches("[0-9a-f-]{36}") || url == null || !url.startsWith("https://")) return;
            Notifications.activer(getApplicationContext(), cle, url, apikey);
            runOnUiThread(new Runnable() { public void run() {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 77);
            }});
        }

        @JavascriptInterface
        public void desactiverNotifications() { Notifications.desactiver(getApplicationContext()); }

        @JavascriptInterface
        public boolean microphone() { return true; }

        @JavascriptInterface
        public boolean camera() { return true; }

        @JavascriptInterface
        public void ecran() {
            runOnUiThread(new Runnable() { public void run() {
                if (web.getUrl() == null || !web.getUrl().startsWith(SITE) || EcranService.actuel != null) { resultatEcran(false); return; }
                try { startActivityForResult(((MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE)).createScreenCaptureIntent(), ECRAN); }
                catch (Exception e) { resultatEcran(false); }
            }});
        }

        @JavascriptInterface
        public void arreterEcran() {
            runOnUiThread(new Runnable() { public void run() { if (partage != null) EcranService.arreter(getApplicationContext(), partage); } });
        }

        @JavascriptInterface
        public boolean bulleActive() { return BulleService.active(getApplicationContext()); }

        @JavascriptInterface
        public void activerBulle(final boolean oui) {
            runOnUiThread(new Runnable() { public void run() {
                if (!oui) { BulleService.regler(getApplicationContext(), false); return; }
                if (BulleService.autorise(MainActivity.this)) { BulleService.regler(getApplicationContext(), true); reponseBulle(true); return; }
                attendBulle = true;
                try { startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))); }
                catch (Exception e) {
                    try { startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION)); }
                    catch (Exception x) { attendBulle = false; reponseBulle(false); }
                }
            }});
        }

        @JavascriptInterface
        public boolean ouvrirBulle(String conv, String nom, String photo) { return BulleService.epingler(getApplicationContext(), conv, nom, photo); }

        @JavascriptInterface
        public boolean instantActif() { return BulleService.instantane(getApplicationContext()); }

        @JavascriptInterface
        public void activerInstant(boolean oui) { BulleService.reglerInstant(getApplicationContext(), oui); }

        @JavascriptInterface
        public boolean veillePermise() { return BulleService.veillePermise(getApplicationContext()); }

        @JavascriptInterface
        public void demanderVeille() {
            runOnUiThread(new Runnable() { public void run() {
                if (Build.VERSION.SDK_INT < 23) return;
                try { startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); }
                catch (Exception e) { try { startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); } catch (Exception ignore) { } }
            }});
        }

        @JavascriptInterface
        public void majWidgets(String json) {
            if (json != null && json.length() < 200000) WidgetDonnees.ecrire(getApplicationContext(), json);
        }
    }

    void resultatEnregistrement(boolean ok) {
        web.evaluateJavascript("window.__yaEnregistrement && window.__yaEnregistrement(" + ok + ")", null);
    }

    @Override
    protected void onActivityResult(int code, int resultat, Intent donnees) {
        if (code == ENREGISTRER) {
            boolean ok = false;
            if (resultat == RESULT_OK && donnees != null && donnees.getData() != null && aEnregistrer != null) {
                try {
                    OutputStream sortie = getContentResolver().openOutputStream(donnees.getData());
                    sortie.write(aEnregistrer); sortie.close(); ok = true;
                } catch (Exception e) { ok = false; }
            }
            aEnregistrer = null;
            resultatEnregistrement(ok);
            return;
        }
        if (code == ECRAN) { lancerEcran(resultat, donnees); return; }
        if (code == CHOIX_FICHIER && retourFichiers != null) {
            retourFichiers.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultat, donnees));
            retourFichiers = null;
            return;
        }
        super.onActivityResult(code, resultat, donnees);
    }

    void reponseBulle(boolean ok) { web.evaluateJavascript("window.__yaBulle && window.__yaBulle(" + ok + ")", null); }

    @Override
    protected void onStart() {
        super.onStart();
        visible = true;
        if (flottante()) BulleService.visibilite(BulleService.appVisible, true); else BulleService.visibilite(true, BulleService.panneauVisible);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (attendBulle) {
            attendBulle = false;
            boolean ok = BulleService.autorise(this);
            if (ok) BulleService.regler(getApplicationContext(), true);
            reponseBulle(ok);
        } else BulleService.demarrer(getApplicationContext());
    }

    @Override
    protected void onStop() {
        visible = false;
        if (flottante()) BulleService.visibilite(BulleService.appVisible, false); else BulleService.visibilite(false, BulleService.panneauVisible);
        super.onStop();
    }

    @Override
    public void onBackPressed() {
        if (pleinEcran != null) { chrome.onHideCustomView(); return; }
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle etat) {
        super.onSaveInstanceState(etat);
        web.saveState(etat);
    }

    @Override
    protected void onDestroy() {
        detruite = true;
        OUVERTES.remove(this);
        if (partage != null) { EcranService.arreter(getApplicationContext(), partage); reglerPartage(false); }
        if (web != null) web.destroy();
        super.onDestroy();
    }
}

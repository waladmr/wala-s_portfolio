package tn.yousfi.academy;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.util.Base64;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import java.io.OutputStream;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.PermissionRequest;
import android.webkit.WebResourceRequest;
import android.Manifest;
import java.util.ArrayList;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/**
 * Yousfi Academy — version « toujours à jour ».
 * L'application ouvre directement le site publié : toute modification mise en ligne
 * apparaît chez les élèves au prochain lancement, sans réinstaller l'application.
 * Le service worker du site garde les pages et les cours pour le mode hors connexion.
 */
public class MainActivity extends Activity {

    /** Adresse du site publié (GitHub Pages). */
    static final String SITE = "https://waladmr.github.io/wala-s_portfolio/";
    /** Page de départ : lue dans le manifeste (meta-data « page ») — academy.html ou admin.html. */
    String accueil = SITE + "academy.html";
    static final int CHOIX_FICHIER = 42;
    static final int ENREGISTRER = 43;
    /** Fichier préparé par le site (certificats en ZIP), en attente du choix de l'emplacement. */
    byte[] aEnregistrer;
    ValueCallback<Uri[]> retourFichiers;

    /** Cache les liens vers le portfolio : l'application ne montre que l'Academy. */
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

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        try {
            ActivityInfo ai = getPackageManager().getActivityInfo(getComponentName(), PackageManager.GET_META_DATA);
            if (ai.metaData != null && ai.metaData.getString("page") != null) accueil = SITE + ai.metaData.getString("page");
        } catch (PackageManager.NameNotFoundException ignore) { }
        getWindow().setStatusBarColor(Color.parseColor("#060D1A"));
        getWindow().setNavigationBarColor(Color.parseColor("#060D1A"));
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        racine = new FrameLayout(this);
        racine.setBackgroundColor(Color.parseColor("#060D1A"));
        web = new WebView(this);
        racine.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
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

        s.setMediaPlaybackRequiresUserGesture(false);   // son du cours en direct sans toucher l'écran
        web.setWebViewClient(new WebViewClient() {
            // Android 7+ : seule la page principale est filtrée ; les cadres intégrés (salle de cours en direct) restent dans l'appli
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (!r.isForMainFrame()) return false;
                return shouldOverrideUrlLoading(v, r.getUrl().toString());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String adresse) {
                if (dansLApplication(adresse)) return false;
                ouvrirAilleurs(adresse);   // portfolio, PDF, YouTube, GitHub, mail… : appli du téléphone
                return true;
            }

            @Override
            public void onPageStarted(WebView v, String adresse, android.graphics.Bitmap icone) {
                v.evaluateJavascript(SANS_PORTFOLIO, null);
            }

            @Override
            public void onPageFinished(WebView v, String adresse) {
                v.evaluateJavascript(SANS_PORTFOLIO, null);
            }

            @Override
            @SuppressWarnings("deprecation")
            public void onReceivedError(WebView v, int code, String description, String adresse) {
                // Page principale impossible à charger (et pas en cache) : écran « pas de connexion »
                if (adresse != null && adresse.startsWith(SITE)) {
                    v.loadDataWithBaseURL(SITE, horsConnexion(), "text/html", "utf-8", null);
                }
            }
        });

        // Pont pour le site : « enregistrer sous… » avec le sélecteur de fichiers du téléphone
        web.addJavascriptInterface(new PontAndroid(), "YAAndroid");

        web.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String adresse, String agent, String disposition, String mime, long taille) {
                ouvrirAilleurs(adresse);
            }
        });

        chrome = new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> retour, FileChooserParams params) {
                // Choix de fichiers (vidéos, PDF, images) pour l'administration
                if (retourFichiers != null) retourFichiers.onReceiveValue(null);
                retourFichiers = retour;
                try { startActivityForResult(params.createIntent(), CHOIX_FICHIER); }
                catch (Exception e) { retourFichiers = null; retour.onReceiveValue(null); return false; }
                return true;
            }

            @Override
            public void onPermissionRequest(final PermissionRequest demande) {
                // Caméra et micro : uniquement pour les salles de cours en direct (Daily), après accord de l'utilisateur
                runOnUiThread(new Runnable() { public void run() {
                    String hote = demande.getOrigin() == null ? null : demande.getOrigin().getHost();
                    if (hote == null || !(hote.equals("daily.co") || hote.endsWith(".daily.co"))) { demande.deny(); return; }
                    ArrayList<String> manque = new ArrayList<String>();
                    for (String r : demande.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && !autorise(Manifest.permission.CAMERA)) manque.add(Manifest.permission.CAMERA);
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && !autorise(Manifest.permission.RECORD_AUDIO)) manque.add(Manifest.permission.RECORD_AUDIO);
                    }
                    if (manque.isEmpty()) { accorder(demande); return; }
                    if (demandeMedia != null) demandeMedia.deny();
                    demandeMedia = demande;
                    requestPermissions(manque.toArray(new String[0]), DROITS_MEDIA);
                }});
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest demande) {
                if (demande == demandeMedia) demandeMedia = null;
            }

            @Override
            public void onShowCustomView(View vue, CustomViewCallback cb) {   // vidéo en plein écran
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

    /** Pages de l'Academy : restent dans l'application. Le reste s'ouvre à l'extérieur. */
    static boolean dansLApplication(String adresse) {
        if (adresse == null || !adresse.startsWith(SITE)) return false;
        String chemin = adresse.substring(SITE.length());
        int coupe = chemin.indexOf('#');
        if (coupe >= 0) chemin = chemin.substring(0, coupe);
        coupe = chemin.indexOf('?');
        if (coupe >= 0) chemin = chemin.substring(0, coupe);
        if (chemin.isEmpty() || chemin.equals("index.html")) return false;   // portfolio
        if (chemin.toLowerCase().endsWith(".pdf")) return false;              // fiches PDF : lecteur PDF
        return true;
    }

    void ouvrirAilleurs(String adresse) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(adresse))); } catch (Exception ignore) { }
    }

    /** Appelé par le site (window.YAAndroid.enregistrer) : l'utilisateur choisit où enregistrer le fichier. */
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
        if (code == CHOIX_FICHIER && retourFichiers != null) {
            retourFichiers.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultat, donnees));
            retourFichiers = null;
            return;
        }
        super.onActivityResult(code, resultat, donnees);
    }

    /* ---------- Caméra et micro (cours en direct) ---------- */
    static final int DROITS_MEDIA = 44;
    PermissionRequest demandeMedia;
    boolean autorise(String droit) {
        return android.os.Build.VERSION.SDK_INT < 23 || checkSelfPermission(droit) == PackageManager.PERMISSION_GRANTED;
    }
    /** Accorde à la salle ce que le téléphone autorise (le cours reste suivable sans caméra ni micro). */
    void accorder(PermissionRequest demande) {
        ArrayList<String> ok = new ArrayList<String>();
        for (String r : demande.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && autorise(Manifest.permission.CAMERA)) ok.add(r);
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && autorise(Manifest.permission.RECORD_AUDIO)) ok.add(r);
        }
        if (ok.isEmpty()) demande.deny(); else demande.grant(ok.toArray(new String[0]));
    }
    @Override
    public void onRequestPermissionsResult(int code, String[] droits, int[] resultats) {
        if (code == DROITS_MEDIA && demandeMedia != null) { accorder(demandeMedia); demandeMedia = null; return; }
        super.onRequestPermissionsResult(code, droits, resultats);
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
        if (web != null) web.destroy();
        super.onDestroy();
    }
}

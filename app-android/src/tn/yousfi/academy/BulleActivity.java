package tn.yousfi.academy;

import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Outline;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.widget.FrameLayout;

public class BulleActivity extends MainActivity {
    static BulleActivity actuelle;

    static void fermer() { if (actuelle != null) actuelle.moveTaskToBack(true); }

    int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    @Override
    boolean flottante() { return true; }

    @Override
    protected void onCreate(Bundle etat) {
        actuelle = this;
        super.onCreate(etat);
    }

    @Override
    void poser() {
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        racine.setBackgroundColor(Color.parseColor("#99060D1A"));
        racine.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { fermer(); } });
        web.setBackgroundColor(Color.parseColor("#0F141A"));
        web.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View v, Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), dp(18)); }
        });
        web.setClipToOutline(true);
        racine.addView(web, place());
    }

    FrameLayout.LayoutParams place() {
        int ecran = getResources().getDisplayMetrics().widthPixels;
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(Math.min(ecran - dp(16), dp(480)),
                FrameLayout.LayoutParams.MATCH_PARENT, Gravity.TOP | Gravity.RIGHT);
        p.setMargins(0, dp(76), dp(8), dp(8));
        return p;
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if (web != null) web.setLayoutParams(place());
    }

    @Override
    protected void onDestroy() {
        if (actuelle == this) actuelle = null;
        super.onDestroy();
    }
}

package tn.yousfi.academy;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** Horloge spéciale : cadran aux couleurs de l'académie, heure et date en grand, prochain examen. */
public class WidgetHorloge extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) maj(c, m, id); }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { maj(c, m, id); }

    static void maj(Context c, AppWidgetManager m, int id) {
        int largeur = m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
        boolean petit = largeur < 200;
        RemoteViews v = new RemoteViews(c.getPackageName(), petit ? R.layout.widget_horloge_petit : R.layout.widget_horloge);
        if (!petit) {
            JSONObject d = WidgetDonnees.lire(c);
            v.setTextViewText(R.id.w_info, WidgetDonnees.resume(d));
        }
        v.setOnClickPendingIntent(R.id.w_racine, WidgetDonnees.ouvrir(c, "clock", 11));
        m.updateAppWidget(id, v);
    }
}

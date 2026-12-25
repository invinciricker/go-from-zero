package io.github.invinciricker.gofromzero;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

/** The widget for the outside screen. Samsung tells it when somebody swipes to it, which is the best moment to look for news. */
public final class CoverWidget extends AppWidgetProvider {
    @Override public void onReceive(Context c, Intent i) {
        if ("com.samsung.android.sdk.subscreen.widget.action.VISIBILITY_CHANGED".equals(i.getAction())) { if (i.getBooleanExtra("visible", true)) look(c); return; }
        super.onReceive(c, i);
    }

    @Override public void onUpdate(Context c, AppWidgetManager w, int[] ids) { look(c); }

    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager w, int id, Bundle o) { if (o.getBoolean("visible", true)) look(c); }

    private void look(Context c) { Widget.change(c.getApplicationContext(), goAsync(), m -> { if (!Json.str(m.s, "code").isEmpty() && m.now - Json.num(m.s, "asked") > 15000) Widget.soon(c.getApplicationContext(), true); }); }
}

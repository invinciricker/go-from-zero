package io.github.invinciricker.gofromzero;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A tap on the board or on one of the buttons of the widget. */
public final class Taps extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String a = String.valueOf(i.getAction());
        Widget.change(c.getApplicationContext(), goAsync(), m -> { if (a.startsWith("tap:")) m.tap(Integer.parseInt(a.substring(4))); else if (a.startsWith("press:")) m.press(a.substring(6)); });
    }
}

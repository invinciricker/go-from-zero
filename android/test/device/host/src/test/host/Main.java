package test.host;

import android.app.Activity; import android.appwidget.*; import android.content.*; import android.os.Bundle; import android.util.Log; import android.view.*; import android.widget.FrameLayout;

/** Stands in for Samsung's outside screen: shows the widget over the whole display, or with a frame around it: am start -n test.host/.Main --ei frame 40 (pixels) --ez tell true (whether it says how large that is) */
public class Main extends Activity {
    AppWidgetHost host; int id; AppWidgetManager m;
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); getWindow().setDecorFitsSystemWindows(false); m = AppWidgetManager.getInstance(this); host = new AppWidgetHost(this, 7); SharedPreferences p = getSharedPreferences("h", 0); id = p.getInt("id", 0);
        ComponentName w = new ComponentName("io.github.invinciricker.gofromzero", "io.github.invinciricker.gofromzero.CoverWidget");
        if (id == 0 || m.getAppWidgetInfo(id) == null) { id = host.allocateAppWidgetId(); Log.i("HOST", "bound " + m.bindAppWidgetIdIfAllowed(id, w)); p.edit().putInt("id", id).apply(); }
        AppWidgetProviderInfo i = m.getAppWidgetInfo(id); Log.i("HOST", "category " + i.widgetCategory + " min " + i.minWidth + "x" + i.minHeight);
        FrameLayout f = new FrameLayout(this); f.setBackgroundColor(0xff30343c); v = host.createView(getApplicationContext(), id, i); v.setPadding(0, 0, 0, 0); f.addView(v, new FrameLayout.LayoutParams(-1, -1)); setContentView(f); frame(getIntent());
    }
    AppWidgetHostView v;
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); frame(i); }
    void frame(Intent i) {
        int k = i.getIntExtra("frame", 0), low = i.getIntExtra("low", 0); FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(-1, -1); p.setMargins(k, k, k, k + low); v.setLayoutParams(p);
        v.setOutlineProvider(new ViewOutlineProvider() { @Override public void getOutline(View w, android.graphics.Outline o) { o.setRoundRect(0, 0, w.getWidth(), w.getHeight(), k > 0 ? 56 : 0); } }); v.setClipToOutline(true); v.invalidateOutline();
        int q = i.getIntExtra("pad", 0); v.setPadding(q, q, q, q);                                 // Android itself puts 8 dp around a widget; a host can take them away
        float d = getResources().getDisplayMetrics().density; Bundle o = m.getAppWidgetOptions(id); for (String n : new String[]{"appWidgetSizes", "appWidgetMinWidth", "appWidgetMaxWidth", "appWidgetMinHeight", "appWidgetMaxHeight"}) o.remove(n);
        if (i.getBooleanExtra("tell", false)) v.updateAppWidgetSize(o, java.util.List.of(new android.util.SizeF((748 - 2 * k) / d, (720 - 2 * k - low) / d))); else { for (String n : new String[]{"appWidgetMinWidth", "appWidgetMaxWidth", "appWidgetMinHeight", "appWidgetMaxHeight"}) o.putInt(n, 0); o.putParcelableArrayList("appWidgetSizes", new java.util.ArrayList<>()); m.updateAppWidgetOptions(id, o); }
    }
    @Override protected void onStart() { super.onStart(); host.startListening(); getWindow().getInsetsController().hide(WindowInsets.Type.systemBars()); getWindow().getInsetsController().setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); seen(true); }
    @Override protected void onStop() { super.onStop(); seen(false); host.stopListening(); }
    /** what Samsung's screen tells a widget when somebody swipes to it */
    void seen(boolean on) { Bundle o = m.getAppWidgetOptions(id); o.putBoolean("visible", on); m.updateAppWidgetOptions(id, o); }
}

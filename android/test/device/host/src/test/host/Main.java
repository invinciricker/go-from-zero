package test.host;

import android.app.Activity; import android.appwidget.*; import android.content.*; import android.os.Bundle; import android.util.Log; import android.view.*; import android.widget.FrameLayout;

/** Stands in for Samsung's outside screen: shows the widget over the whole display. */
public class Main extends Activity {
    AppWidgetHost host; int id; AppWidgetManager m;
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); getWindow().setDecorFitsSystemWindows(false); m = AppWidgetManager.getInstance(this); host = new AppWidgetHost(this, 7); SharedPreferences p = getSharedPreferences("h", 0); id = p.getInt("id", 0);
        ComponentName w = new ComponentName("io.github.invinciricker.gofromzero", "io.github.invinciricker.gofromzero.CoverWidget");
        if (id == 0 || m.getAppWidgetInfo(id) == null) { id = host.allocateAppWidgetId(); Log.i("HOST", "bound " + m.bindAppWidgetIdIfAllowed(id, w)); p.edit().putInt("id", id).apply(); }
        AppWidgetProviderInfo i = m.getAppWidgetInfo(id); Log.i("HOST", "category " + i.widgetCategory + " min " + i.minWidth + "x" + i.minHeight);
        FrameLayout f = new FrameLayout(this); AppWidgetHostView v = host.createView(getApplicationContext(), id, i); v.setPadding(0, 0, 0, 0); f.addView(v, new FrameLayout.LayoutParams(-1, -1)); setContentView(f);
    }
    @Override protected void onStart() { super.onStart(); host.startListening(); getWindow().getInsetsController().hide(WindowInsets.Type.systemBars()); getWindow().getInsetsController().setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); seen(true); }
    @Override protected void onStop() { super.onStop(); seen(false); host.stopListening(); }
    /** what Samsung's screen tells a widget when somebody swipes to it */
    void seen(boolean on) { Bundle o = m.getAppWidgetOptions(id); o.putBoolean("visible", on); m.updateAppWidgetOptions(id, o); }
}

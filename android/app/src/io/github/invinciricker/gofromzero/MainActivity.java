package io.github.invinciricker.gofromzero;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.Display;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.Surface;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The web app in a window of its own. It always shows the current version of the page, and works without a connection once it has been open. */
public final class MainActivity extends Activity {
    static final String HOME = "https://invinciricker.github.io/go-from-zero/";
    private static final Pattern TABLE = Pattern.compile("#table-([A-Za-z0-9_-]{20,64})(?![A-Za-z0-9_-])"), PAGE = Pattern.compile("[a-z0-9-]{1,40}|table-[A-Za-z0-9_-]{20,64}");

    private FrameLayout window;
    private WebView web;
    private View sorry;
    private TextView why;
    private Button again;
    private long stoppedAt = -60000;
    private boolean failed, there;
    private TextToSpeech voice;
    private int voiceState;                                                         // 0 not needed yet, 1 starting, 2 ready, 3 there is none on this phone
    private Runnable whenReady;
    private boolean wants = true;                                                   // whether the app should take all of the outside screen: yes, until somebody presses the arrows
    private volatile boolean whole;                                                 // whether it has all of it right now

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        wants = getPreferences(MODE_PRIVATE).getBoolean("whole", true);
        window = new FrameLayout(this);
        window.addView(sorry());
        setContentView(window);
        spread(getIntent());
        fresh();
        holdPicture(window);
        String to = where(getIntent());
        if (saved == null || web.restoreState(saved) == null) go(HOME + (to.isEmpty() ? "" : "#" + to));
    }

    /** keeps the picture with the stones up until the page is there, but never longer than four seconds */
    private void holdPicture(View v) {
        long since = SystemClock.elapsedRealtime();
        v.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
            @Override public boolean onPreDraw() {
                if (!there && !failed && SystemClock.elapsedRealtime() - since < 4000) return false;
                v.getViewTreeObserver().removeOnPreDrawListener(this);
                return true;
            }
        });
    }

    /* ---- all of the outside screen ---- */

    /** The phone's own buttons take a tenth of the outside screen, and beside the cameras there would be an empty strip. The page can use both: it knows where the cameras are. */
    private void fill() {
        Display d = getDisplay();
        DisplayMetrics m = new DisplayMetrics();
        if (d != null) d.getRealMetrics(m);
        boolean on = wants && d != null && Math.max(m.widthPixels, m.heightPixels) < 560 * m.density && !isInMultiWindowMode();
        WindowManager.LayoutParams a = getWindow().getAttributes();
        int beside = on && camerasBelow(d, m) ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT;
        if (a.layoutInDisplayCutoutMode != beside) { a.layoutInDisplayCutoutMode = beside; getWindow().setAttributes(a); }
        WindowInsetsController c = getWindow().getInsetsController();
        if (c != null && on) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
        else if (c != null && whole) c.show(WindowInsets.Type.systemBars());
        whole = on;
    }

    /** the page expects the cameras where they are on a Flip 5 or 6 that isn't standing on its head: at the bottom, on the right */
    private static boolean camerasBelow(Display d, DisplayMetrics m) {
        DisplayCutout k = d.getCutout();
        return d.getRotation() == Surface.ROTATION_0 && Math.abs(m.widthPixels / (float) m.heightPixels - Picture.W / (float) Picture.WHOLE.h) < 0.012f && (k == null || k.getSafeInsetTop() == 0);
    }

    private void want(boolean all) { wants = all; getPreferences(MODE_PRIVATE).edit().putBoolean("whole", all).apply(); }

    /** the arrows on the widget ask for the whole screen, whatever was chosen before */
    private void spread(Intent i) {
        if (i != null && i.getData() != null && "gofromzero".equals(i.getData().getScheme()) && "full".equals(i.getData().getQuery())) want(true);
        fill();
    }

    @Override public void onMultiWindowModeChanged(boolean in, Configuration n) { super.onMultiWindowModeChanged(in, n); fill(); }
    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) fill(); }

    /** Folding the phone, moving to the other screen or getting dark never loads the page again, so nobody loses the move they were thinking about. */
    @Override public void onConfigurationChanged(Configuration n) {
        super.onConfigurationChanged(n);
        getWindow().setStatusBarColor(getColor(R.color.bar));
        getWindow().setNavigationBarColor(getColor(R.color.bar));
        getWindow().setBackgroundDrawableResource(R.color.mat);
        web.setBackgroundColor(getColor(R.color.mat));
        dress();
        light();
        fill();
    }

    /** tells the page whether it is day or night, in case it hasn't noticed; it changes its colours by itself */
    private void light() {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (there) web.evaluateJavascript("(n=>{const r=document.documentElement;if(r.dataset.theme||matchMedia('(prefers-color-scheme: dark)').matches!==n)r.dataset.theme=n?'dark':'light'})(" + night + ")", null);
    }

    private void fresh() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.mat));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);                                                        // the page has its own layout for small screens; browsers don't scale it either
        s.setUserAgentString(s.getUserAgentString() + " GoFromZero/1");
        web.addJavascriptInterface(new Bridge(), "GoPhone");
        web.setWebViewClient(new Client());
        window.addView(web, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    /** shown when the page can't be fetched the very first time, or keeps stopping */
    private View sorry() {
        LinearLayout l = new LinearLayout(this);
        int d = Math.round(24 * getResources().getDisplayMetrics().density);
        l.setOrientation(LinearLayout.VERTICAL); l.setGravity(Gravity.CENTER); l.setPadding(d, d, d, d); l.setVisibility(View.GONE);
        why = new TextView(this);
        why.setTextSize(17); why.setGravity(Gravity.CENTER); why.setPadding(0, 0, 0, d);
        again = new Button(this);
        again.setText(R.string.again); again.setTextSize(17); again.setAllCaps(false); again.setTypeface(Typeface.DEFAULT_BOLD); again.setPadding(d, 0, d, 0); again.setStateListAnimator(null);
        again.setOnClickListener(v -> go(HOME));
        l.addView(why); l.addView(again, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        sorry = l;
        dress();
        return l;
    }

    /** the colours of the hour, for the parts that aren't the page itself */
    private void dress() {
        int mat = getColor(R.color.mat), ink = getColor(R.color.ink);
        GradientDrawable g = new GradientDrawable();
        g.setColor(ink); g.setCornerRadius(7 * getResources().getDisplayMetrics().density);
        sorry.setBackgroundColor(mat); why.setTextColor(ink); again.setBackground(g); again.setTextColor(mat);
    }

    private void go(String url) { failed = false; web.loadUrl(url); }
    private void say(int text) { failed = true; there = false; why.setText(text); sorry.setVisibility(View.VISIBLE); }

    /** the page an intent asks for: from the widget, from a link, or from a chat message that holds a table link */
    private static String where(Intent i) {
        if (i == null) return "";
        String to = "";
        Uri u = i.getData();
        if (Intent.ACTION_SEND.equals(i.getAction())) { Matcher m = TABLE.matcher(String.valueOf(i.getStringExtra(Intent.EXTRA_TEXT))); if (m.find()) to = "table-" + m.group(1); }
        else if (u != null && "gofromzero".equals(u.getScheme()) && u.getLastPathSegment() != null) to = ("table".equals(u.getHost()) ? "table-" : "") + u.getLastPathSegment();
        else if (u != null && u.toString().startsWith(HOME) && u.getFragment() != null) to = u.getFragment();
        return PAGE.matcher(to).matches() ? to : "";
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        spread(i);
        String to = where(i);
        if (to.isEmpty()) return;
        if (there) web.evaluateJavascript("location.hash='" + to + "'", null); else go(HOME + "#" + to);      // only letters, digits, - and _ get this far
    }

    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }
    @Override protected void onPause() { super.onPause(); web.onPause(); if (voice != null) voice.stop(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { if (voice != null) voice.shutdown(); window.removeView(web); web.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

    private void leave(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException e) { /* nothing on this phone can open it */ } }

    private final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
            if (r.getUrl().toString().startsWith(HOME) && !r.getUrl().toString().endsWith(".apk")) return false;
            if ("https".equals(r.getUrl().getScheme())) leave(new Intent(Intent.ACTION_VIEW, r.getUrl()));               // everything else belongs in a browser
            return true;
        }
        @Override public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) say(R.string.offline); }
        @Override public void onPageFinished(WebView w, String url) { if (!failed) { there = true; sorry.setVisibility(View.GONE); light(); } }
        @Override public boolean onRenderProcessGone(WebView w, RenderProcessGoneDetail d) {
            there = false; window.removeView(w); w.destroy(); fresh();
            long now = SystemClock.elapsedRealtime();                                      // the phone stopped the page, usually to get memory back. Twice in a minute is no coincidence, so ask before trying again.
            if (now - stoppedAt < 60000) say(R.string.stopped); else go(HOME);
            stoppedAt = now;
            return true;
        }
    }

    /** What the page may ask of the phone, as window.GoPhone. Only the app's own page ever runs in here. */
    private final class Bridge {
        private final Context c = getApplicationContext();

        /** how things stand: the table, the player, the games. The widget shows it at once. */
        @JavascriptInterface public void state(String json) {
            Object o;
            try { o = Json.read(json); } catch (RuntimeException e) { return; }
            Widget.change(c, null, m -> { m.told(Json.map(o)); if (!Json.str(m.s, "code").isEmpty()) Widget.soon(c, false); });
        }

        /** puzzles solved on the widget */
        @JavascriptInterface public String results() { return Widget.results(c); }

        /** the arrows on the page: take all of the outside screen, or give the phone's buttons their place back. Also out of a pop-up window. */
        @JavascriptInterface public void full(boolean on) {
            runOnUiThread(() -> {
                want(on);
                if (on && isInMultiWindowMode() && Build.VERSION.SDK_INT >= 34) try { requestFullscreenMode(FULLSCREEN_MODE_REQUEST_ENTER, null); } catch (RuntimeException e) { Log.w(Widget.TAG, "still a window: " + e); }
                fill();
            });
        }
        @JavascriptInterface public boolean filled() { return whole; }

        /** which version of the app this is, so that the page can say when there is a newer one */
        @JavascriptInterface public int version() { try { return (int) c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode(); } catch (PackageManager.NameNotFoundException e) { return 0; } }

        @JavascriptInterface public void share(String text) { runOnUiThread(() -> leave(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))); }

        /** reads a caption aloud; the page hears back through Phone.said(id) */
        @JavascriptInterface public void say(String text, String lang, String id) { runOnUiThread(() -> speak(text, lang, id)); }
        @JavascriptInterface public void hush() { runOnUiThread(() -> { whenReady = null; if (voice != null) voice.stop(); }); }
    }

    private void said(String id, boolean ok) { if (id != null && id.matches("[0-9]{1,9}")) runOnUiThread(() -> { if (there) web.evaluateJavascript("window.Phone&&Phone.said(" + id + "," + ok + ")", null); }); }

    private void speak(String text, String lang, String id) {
        if (voiceState == 3) { said(id, false); return; }
        if (voiceState < 2) whenReady = () -> speak(text, lang, id);
        if (voiceState == 0) {
            voiceState = 1;
            voice = new TextToSpeech(this, st -> web.post(() -> { voiceState = st == TextToSpeech.SUCCESS ? 2 : 3; Runnable r = whenReady; whenReady = null; if (r != null) r.run(); }));
            voice.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String u) { }
                @Override public void onDone(String u) { said(u, true); }
                @Override public void onError(String u) { said(u, false); }
                @Override public void onStop(String u, boolean begun) { said(u, false); }
            });
        }
        if (voiceState < 2) return;
        int k = voice.setLanguage("fr".equals(lang) ? Locale.FRANCE : Locale.UK);
        if (k == TextToSpeech.LANG_MISSING_DATA || k == TextToSpeech.LANG_NOT_SUPPORTED) { said(id, false); return; }
        voice.setSpeechRate(0.98f);
        if (voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) said(id, false);
    }
}

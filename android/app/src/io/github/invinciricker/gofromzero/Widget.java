package io.github.invinciricker.gofromzero;

import android.app.ActivityOptions;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.appwidget.AppWidgetManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.hardware.display.DisplayManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.AtomicFile;
import android.util.Log;
import android.util.SizeF;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Where the Android side of the widget comes together: remembering, drawing, asking the table, and planning the next look. */
final class Widget {
    static final String TAG = "GoFromZero";
    private static final Object LOCK = new Object(), ASKING = new Object();                     // what is remembered; the conversation with the table, which can take a while
    private static final ExecutorService ONE = Executors.newSingleThreadExecutor();
    private static final int SOON = 1, NOW_AND_THEN = 2;
    private static final PendingIntent[] TAPS = new PendingIntent[81];

    interface Change { void on(Model m); }

    private Widget() { }

    /* ---- remembering ---- */

    static String read(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
            return o.toString("UTF-8");
        }
    }

    private static AtomicFile file(Context c) { return new AtomicFile(new File(c.getFilesDir(), "widget.json")); }

    private static Model open(Context c) {
        String s = "";
        try { s = read(file(c).openRead()); } catch (FileNotFoundException e) { /* the first time */ } catch (IOException e) { Log.w(TAG, "could not read", e); }
        boolean french = "fr".equals(c.getResources().getConfiguration().getLocales().get(0).getLanguage());
        return new Model(n -> read(c.getAssets().open("data/" + n)), s, french, System.currentTimeMillis());
    }

    private static void keep(Context c, Model m) {
        AtomicFile f = file(c);
        FileOutputStream o = null;
        try { o = f.startWrite(); o.write(m.save().getBytes(StandardCharsets.UTF_8)); f.finishWrite(o); } catch (IOException e) { Log.w(TAG, "could not write", e); f.failWrite(o); }
    }

    /** changes something and shows it; what has to go to the table is planned, not waited for */
    static void change(Context c, BroadcastReceiver.PendingResult r, Change what) {
        ONE.execute(() -> {
            try {
                synchronized (LOCK) {
                    Model m = open(c);
                    what.on(m);
                    if (m.unsent()) {
                        boolean move = !Json.map(Json.map(m.s, "out"), "match").isEmpty();
                        if (move && !online(c)) m.v.put("note", "offline");
                        soon(c, move);
                    }
                    show(c, m);                                      // drawing can still choose the next puzzle, so it comes before keeping
                    keep(c, m);
                }
            } catch (RuntimeException e) { Log.e(TAG, "a tap went wrong", e); } finally { if (r != null) r.finish(); }
        });
    }

    /** what the app has to tell; answers with what was solved on the widget and hasn't reached the app yet */
    static String results(Context c) { synchronized (LOCK) { Model m = open(c); return m.results(); } }

    /* ---- the shared table ---- */

    private static boolean online(Context c) {
        ConnectivityManager n = c.getSystemService(ConnectivityManager.class);
        Network a = n.getActiveNetwork();
        NetworkCapabilities k = a == null ? null : n.getNetworkCapabilities(a);
        return k != null && k.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) && k.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    }

    /** hands in and takes in, one at a time. False when it has to be tried again later. */
    static boolean ask(Context c) { synchronized (ASKING) { return hand(c); } }

    private static boolean hand(Context c) {
        try {
            for (int i = 0; i < 4; i++) {
                Map<String, Object> q;
                synchronized (LOCK) { q = Table.request(open(c)); }
                if (q == null) return true;
                String reply = post(Json.write(q));
                boolean again;
                synchronized (LOCK) { Model m = open(c); again = Table.answer(m, q, reply); show(c, m); keep(c, m); plan(c, m); }
                if (!again) return true;
            }
            return false;
        } catch (IOException | RuntimeException e) {
            Log.w(TAG, "the table did not answer: " + e);
            synchronized (LOCK) { Model m = open(c); if (!Json.map(Json.map(m.s, "out"), "match").isEmpty()) { m.v.put("note", "offline"); show(c, m); keep(c, m); } }
            return false;
        }
    }

    private static String post(String body) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(Table.ADDRESS).openConnection();
        try {
            h.setConnectTimeout(8000); h.setReadTimeout(12000); h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("apikey", Table.KEY);
            try (OutputStream o = h.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            if (h.getResponseCode() != 200) throw new IOException("status " + h.getResponseCode());
            return read(h.getInputStream());
        } finally { h.disconnect(); }
    }

    /* ---- when to look again ---- */

    /** as soon as there is a connection; at once for a move in a game, a moment later for the rest */
    static void soon(Context c, boolean quick) {
        JobInfo.Builder b = new JobInfo.Builder(SOON, new ComponentName(c, Refresh.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setBackoffCriteria(15000, JobInfo.BACKOFF_POLICY_EXPONENTIAL);
        JobScheduler j = c.getSystemService(JobScheduler.class);
        try { if (quick && j.schedule(b.setExpedited(true).build()) == JobScheduler.RESULT_SUCCESS) return; } catch (RuntimeException e) { Log.w(TAG, "not at once: " + e); }
        j.schedule(new JobInfo.Builder(SOON, new ComponentName(c, Refresh.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setBackoffCriteria(15000, JobInfo.BACKOFF_POLICY_EXPONENTIAL).setMinimumLatency(quick ? 0 : 1500).setOverrideDeadline(quick ? 1000 : 6000).build());
    }

    /** while somebody else has to move: every quarter of an hour, which is as often as Android allows */
    private static void plan(Context c, Model m) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        boolean want = m.waiting() && ids(c).length > 0, have = j.getPendingJob(NOW_AND_THEN) != null;
        if (want && !have) j.schedule(new JobInfo.Builder(NOW_AND_THEN, new ComponentName(c, Refresh.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(15 * 60000L).build());
        if (!want && have) j.cancel(NOW_AND_THEN);
    }

    /* ---- drawing ---- */

    private static int[] ids(Context c) { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, CoverWidget.class)); }

    /**
     * The outside screen of a Flip 6 is 352 by 339 dp. Some versions of Samsung's software give a widget all of it, others keep a frame around it, so there
     * is a picture for each, and the phone takes the one that fits: Android compares these sizes with the room the widget really has. The first one is
     * for a phone that doesn't say; it is safe anywhere, because it keeps clear of the cameras.
     */
    private static final SizeF ANY = new SizeF(10, 10), FRAME = new SizeF(200, 150), WHOLE = new SizeF(344, 331);

    private static void show(Context c, Model m) {
        int[] ids = ids(c);
        if (ids.length == 0) return;
        AppWidgetManager w = AppWidgetManager.getInstance(c);
        Model.Screen q = m.screen();
        for (int id : ids) {
            SizeF room = room(w.getAppWidgetOptions(id));
            try { w.updateAppWidget(id, views(c, q, room)); } catch (IllegalArgumentException e) { Log.w(TAG, "only one picture: " + e.getMessage()); w.updateAppWidget(id, one(c, q, room)); }      // Android limits how large all pictures of a widget may be together
        }
    }

    /** how much room the phone says the widget has, in dp; null when it says nothing useful */
    static SizeF room(Bundle o) {
        if (o == null) return null;
        ArrayList<SizeF> l = Build.VERSION.SDK_INT >= 33 ? o.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES, SizeF.class) : o.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
        SizeF s = l != null && !l.isEmpty() ? l.get(0) : new SizeF(o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH), o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT));
        float a = s.getWidth() < 1 ? 0 : s.getHeight() / s.getWidth();
        return s.getWidth() < 200 || s.getWidth() > 700 || a < 0.7f || a > 1.4f ? null : s;
    }

    private static boolean framed(SizeF room) { return room != null && (room.getWidth() < WHOLE.getWidth() || room.getHeight() < WHOLE.getHeight() || Math.abs(room.getHeight() / room.getWidth() - 720 / 748f) > 0.03f); }

    private static RemoteViews views(Context c, Model.Screen q, SizeF room) {
        Map<SizeF, RemoteViews> all = new HashMap<>();
        Bitmap whole = draw(c, q, Picture.W, Picture.WHOLE);
        all.put(ANY, views(c, q, whole, Picture.WHOLE)); all.put(WHOLE, views(c, q, whole, Picture.WHOLE));
        all.put(FRAME, views(c, q, draw(c, q, Picture.W, Picture.FRAME), Picture.FRAME));
        if (framed(room)) all.put(new SizeF(room.getWidth() - 3, room.getHeight() - 3), one(c, q, room));
        return new RemoteViews(all);
    }

    /** the picture for exactly this room: sharp, and round stones stay round */
    private static RemoteViews one(Context c, Model.Screen q, SizeF room) {
        Picture.Room p = framed(room) ? Picture.Room.of(room.getWidth(), room.getHeight()) : Picture.WHOLE;
        return views(c, q, draw(c, q, framed(room) ? Math.round(room.getWidth() * Picture.DP) : Picture.W, p), p);
    }

    /** the picture, as many pixels wide as it will be on the screen */
    private static Bitmap draw(Context c, Model.Screen q, int pixels, Picture.Room room) {
        boolean night = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        float z = pixels / (float) Picture.W;
        Bitmap b = Bitmap.createBitmap(pixels, Math.round(room.h * z), Bitmap.Config.ARGB_8888);
        Canvas on = new Canvas(b);
        on.scale(z, z);
        new Picture(new AndroidPen(c, on), night, room).draw(q);
        return b;
    }

    private static RemoteViews views(Context c, Model.Screen q, Bitmap picture, Picture.Room room) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        shares(v, room.h, room.board);
        v.setImageViewBitmap(R.id.picture, picture);
        v.setContentDescription(R.id.picture, q.said());
        v.setViewVisibility(R.id.points, q.play ? View.VISIBLE : View.GONE);
        if (q.play) for (int p = 0; p < 81; p++) v.setOnClickPendingIntent(POINTS[p], TAPS[p] != null ? TAPS[p] : (TAPS[p] = tap(c, "tap:" + p)));
        place(c, v, R.id.board, q.play ? "" : q.boardId, q.main);
        place(c, v, R.id.logo, q.face.isEmpty() ? q.logoId : "", c.getString(R.string.app_name));
        place(c, v, R.id.face, q.face.isEmpty() ? "" : "game", q.face);
        place(c, v, R.id.wide, q.wideId + "?full", c.getString(R.string.whole));
        place(c, v, R.id.main, q.mainId, q.main);
        place(c, v, R.id.one, q.oneId, q.one);
        place(c, v, R.id.two, q.twoId, q.two);
        place(c, v, R.id.strip, q.stripId, q.link.isEmpty() ? q.main : q.link);
        return v;
    }

    /** lays the areas to tap over the parts of the picture. Setting the sizes again, to the nothing they had, makes Android measure them anew. */
    private static void shares(RemoteViews v, int h, int board) {
        v.setFloat(R.id.down, "setWeightSum", h / (float) board); v.setViewLayoutHeight(R.id.upper, 0, TypedValue.COMPLEX_UNIT_PX);
        v.setFloat(R.id.under, "setWeightSum", h / (float) (h - board)); v.setViewLayoutHeight(R.id.strip, 0, TypedValue.COMPLEX_UNIT_PX);
        v.setFloat(R.id.across, "setWeightSum", Picture.W / (float) board); v.setViewLayoutWidth(R.id.wood, 0, TypedValue.COMPLEX_UNIT_PX);
        v.setFloat(R.id.beside, "setWeightSum", Picture.W / (float) (Picture.W - board)); v.setViewLayoutWidth(R.id.rail, 0, TypedValue.COMPLEX_UNIT_PX);
    }

    /** one tappable area; an id that starts with @ opens that page of the app */
    private static void place(Context c, RemoteViews v, int area, String id, String said) {
        v.setViewVisibility(area, id.isEmpty() ? View.INVISIBLE : View.VISIBLE);
        if (id.isEmpty()) return;
        v.setContentDescription(area, said);
        v.setOnClickPendingIntent(area, id.startsWith("@") ? page(c, id.substring(1)) : tap(c, "press:" + id));
    }

    private static PendingIntent tap(Context c, String what) { return PendingIntent.getBroadcast(c, 0, new Intent(c, Taps.class).setAction(what).addFlags(Intent.FLAG_RECEIVER_FOREGROUND), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }

    private static PendingIntent page(Context c, String hash) {
        Intent i = new Intent(c, MainActivity.class).setAction(Intent.ACTION_VIEW).setData(Uri.parse("gofromzero://go/" + hash)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int d = coverDisplay(c);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT, d < 0 ? null : ActivityOptions.makeBasic().setLaunchDisplayId(d).toBundle());
    }

    /** the outside screen of a Flip is display 1; the app has to be told to open there and not on the screen inside */
    static int coverDisplay(Context c) {
        DisplayManager d = c.getSystemService(DisplayManager.class);
        return d.getDisplay(1) != null || "samsung".equalsIgnoreCase(Build.MANUFACTURER) && Build.MODEL.startsWith("SM-F7") ? 1 : -1;
    }

    private static final int[] POINTS = {
            R.id.p0, R.id.p1, R.id.p2, R.id.p3, R.id.p4, R.id.p5, R.id.p6, R.id.p7, R.id.p8,
            R.id.p9, R.id.p10, R.id.p11, R.id.p12, R.id.p13, R.id.p14, R.id.p15, R.id.p16, R.id.p17,
            R.id.p18, R.id.p19, R.id.p20, R.id.p21, R.id.p22, R.id.p23, R.id.p24, R.id.p25, R.id.p26,
            R.id.p27, R.id.p28, R.id.p29, R.id.p30, R.id.p31, R.id.p32, R.id.p33, R.id.p34, R.id.p35,
            R.id.p36, R.id.p37, R.id.p38, R.id.p39, R.id.p40, R.id.p41, R.id.p42, R.id.p43, R.id.p44,
            R.id.p45, R.id.p46, R.id.p47, R.id.p48, R.id.p49, R.id.p50, R.id.p51, R.id.p52, R.id.p53,
            R.id.p54, R.id.p55, R.id.p56, R.id.p57, R.id.p58, R.id.p59, R.id.p60, R.id.p61, R.id.p62,
            R.id.p63, R.id.p64, R.id.p65, R.id.p66, R.id.p67, R.id.p68, R.id.p69, R.id.p70, R.id.p71,
            R.id.p72, R.id.p73, R.id.p74, R.id.p75, R.id.p76, R.id.p77, R.id.p78, R.id.p79, R.id.p80,
    };
}

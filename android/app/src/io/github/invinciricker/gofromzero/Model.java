package io.github.invinciricker.gofromzero;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;

/**
 * What the widget knows, what it shows and what a tap does. There is no Android in here, so all of it can be tried out on a computer.
 *
 * Everything is kept in one JSON object:
 *   code, me, lang   the shared table, the player on this phone, the language
 *   rev, docs        what the table held when we last asked: "match/m1" -> {r: revision, d: record}
 *   mine, games      what the app on this phone last told us (it may be ahead of the table)
 *   out              what was done here and still has to be handed in: puz {id: result}, match {id: record}
 *   v                what is on the screen
 */
final class Model {
    interface Files { String text(String name) throws IOException; }

    static final int RING = 1, SMALL_RING = 2, CROSS = 3, DOT = 4, LIBERTY = 5, SQUARE = 6;
    private static final long DAY = 86400000L, HALF_HOUR = 1800000L;
    private static final long[] GAPS = {0, DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY};      // a solved puzzle comes back later and later

    final Map<String, Object> s;
    final Map<String, Object> v;
    long now;
    private final Files files;
    private final boolean french;                                                           // the phone's own language
    private List<Object> path, puzzles;
    private Map<String, Object> words, open;

    Model(Files files, String saved, boolean french, long now) {
        this.files = files; this.french = french; this.now = now;
        Map<String, Object> m;
        try { m = Json.map(Json.read(saved == null || saved.isEmpty() ? "{}" : saved)); } catch (RuntimeException e) { m = new LinkedHashMap<>(); }
        s = m; v = Json.make(s, "v");
    }

    String save() { return Json.write(s); }

    /* ---- words ---- */

    private static final String[][] OWN = {
        {"open once", "Open the app once and pick your bowl. After that, your lessons, puzzles and games turn up here.", "Ouvre l’appli une fois et prends ton bol. Ensuite, tes leçons, tes exercices et tes parties arrivent ici."},
        {"open", "Open", "Ouvrir"},
        {"answer", "Answer", "Réponse"},
        {"goes on", "What next?", "Et après ?"},
        {"next lesson", "Next lesson: ", "Leçon suivante : "},
        {"next game", "Next up: ", "Ensuite : "},
        {"move it", "Tap somewhere else to move the stone.", "Touche ailleurs pour déplacer la pierre."},
        {"they played", "{0} played {1}.", "{0} a joué {1}."},
        {"offline", "No connection right now. Your move goes out as soon as there is one.", "Pas de connexion pour l’instant. Ton coup part dès qu’elle revient."},
        {"changed", "The board has changed in the meantime. Have another look.", "Le plateau a changé entre-temps. Regarde encore une fois."},
        {"count", "You’ve both passed. Open the game to count.", "Vous avez passé tous les deux. Ouvre la partie pour compter."},
        {"too big", "This board has too many points for the little screen. Open it to play.", "Ce plateau a trop de points pour le petit écran. Ouvre-le pour jouer."},
        {"gone", "That table isn’t there any more. Open the app to sit down at another one.", "Cette table n’existe plus. Ouvre l’appli pour en choisir une autre."},
    };

    boolean isFrench() {
        String l = Json.str(person(), "lang");
        if (l.isEmpty()) l = Json.str(s, "lang");
        return l.isEmpty() ? french : l.equals("fr");
    }

    /** a fixed text in the player's language; {0} and {1} are filled in */
    String w(String key, Object... a) {
        String t = null;
        int k = isFrench() ? 1 : 0;
        for (String[] o : OWN) if (o[0].equals(key)) t = o[1 + k];
        if (t == null) {
            if (words == null) words = Json.map(read("words.json"));
            List<Object> l = Json.list(words.get(key));
            t = l.size() > k ? String.valueOf(l.get(k)) : key;
        }
        for (int i = 0; i < a.length; i++) t = t.replace("{" + i + "}", String.valueOf(a[i]));
        return t;
    }

    private String pick(Object pair) { List<Object> l = Json.list(pair); int k = isFrench() ? 1 : 0; return l.size() > k ? String.valueOf(l.get(k)) : ""; }

    private Object read(String name) { try { return Json.read(files.text(name)); } catch (IOException | RuntimeException e) { return null; } }

    /* ---- the player ---- */

    String me() { return Json.str(s, "me"); }
    Map<String, Object> doc(String key) { return Json.map(Json.map(s, "docs"), key); }
    private Map<String, Object> record(String key) { return Json.map(doc(key), "d"); }
    String nameOf(String id) {
        String n = Json.str(record("person/" + id), "name");
        if (n.isEmpty()) n = Json.str(Json.map(s, "names"), id);
        return n.isEmpty() ? "?" : n;
    }

    /** the player as known at the table, in the app and here, put together */
    Map<String, Object> person() {
        Map<String, Object> a = record("person/" + me()), b = Json.map(s, "mine");
        if (!Json.str(b, "id").equals(me())) b = new LinkedHashMap<>();
        Map<String, Object> late = Json.num(b, "at") >= Json.num(a, "at") ? b : a, o = new LinkedHashMap<>();
        o.put("name", Json.str(late, "name")); o.put("lang", Json.str(late, "lang"));
        Map<String, Object> done = new LinkedHashMap<>(Json.map(a, "done")); done.putAll(Json.map(b, "done")); o.put("done", done);
        Map<String, Object> puz = new LinkedHashMap<>(Json.map(a, "puz")); newer(puz, Json.map(b, "puz")); newer(puz, Json.map(Json.map(s, "out"), "puz")); o.put("puz", puz);
        return o;
    }

    /** results of puzzles: of two results for the same one, the later counts */
    static void newer(Map<String, Object> into, Map<String, Object> from) {
        for (Map.Entry<String, Object> e : from.entrySet())
            if (Json.num(Json.map(e.getValue()), "t") > Json.num(Json.map(into, e.getKey()), "t") || !into.containsKey(e.getKey())) into.put(e.getKey(), e.getValue());
    }

    /** the app reports: which table, who is playing here, and how far they are. What it already counts needn't be handed over again. */
    void told(Map<String, Object> t) {
        String me = Json.str(t, "me");
        if (!Json.str(t, "code").equals(Json.str(s, "code"))) { s.remove("docs"); s.remove("rev"); s.remove("out"); s.remove("gone"); }      // another table: nothing from the old one counts
        else if (!me.equals(me()) && s.containsKey("out")) Json.make(s, "out").remove("puz");
        if (!me.equals(me())) v.clear();
        for (String k : new String[]{"code", "me", "lang", "names", "games"}) s.put(k, t.get(k) == null ? "" : t.get(k));
        s.put("mine", Json.map(t.get("person")));
        Map<String, Object> had = Json.map(Json.map(t.get("person")), "puz"), out = Json.map(Json.map(s, "out"), "puz");
        out.entrySet().removeIf(e -> Json.str(s, "code").isEmpty() && Json.num(Json.map(had, e.getKey()), "t") >= Json.num(Json.map(e.getValue()), "t"));   // at a table they still have to be handed in there
    }

    /** what the app may not know yet */
    String results() {
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("me", me()); o.put("code", Json.str(s, "code")); o.put("puz", Json.map(person(), "puz")); o.put("match", Json.map(Json.map(s, "out"), "match"));
        return Json.write(o);
    }

    private boolean did(String item) { return Json.map(person(), "done").containsKey(item); }

    /* ---- the learning path ---- */

    List<Object> path() { if (path == null) path = Json.list(read("path.json")); return path; }
    Map<String, Object> step() { Map<String, Object> done = Json.map(person(), "done"); for (Object o : path()) if (!done.containsKey(Json.str(Json.map(o), "id"))) return Json.map(o); return null; }
    private String goTo(Map<String, Object> step) { String id = Json.str(step, "id"); return Json.str(step, "kind").equals("lesson") ? "@lesson-" + id : Json.str(step, "kind").equals("page") ? "@" + id : "@path"; }

    /* ---- games between two people ---- */

    /** every game I'm in that is still going, the one that waits for me first */
    List<Map<String, Object>> games() {
        Map<String, Map<String, Object>> all = new LinkedHashMap<>();
        for (String k : Json.map(s, "docs").keySet()) if (k.startsWith("match/")) all.put(k.substring(6), record(k));
        for (Map.Entry<String, Object> e : Json.map(s, "games").entrySet()) later(all, e.getKey(), Json.map(e.getValue()));
        for (Map.Entry<String, Object> e : Json.map(Json.map(s, "out"), "match").entrySet()) all.put(e.getKey(), Json.map(e.getValue()));
        List<Map<String, Object>> l = new ArrayList<>();
        for (Map<String, Object> g : all.values()) if (sound(g) && Json.num(g, "over") == 0 && side(g) != 0) l.add(g);
        l.sort((a, b) -> mine(a) != mine(b) ? (mine(a) ? -1 : 1) : Long.compare(Json.num(b, "t"), Json.num(a, "t")));
        return l;
    }

    private static void later(Map<String, Map<String, Object>> all, String id, Map<String, Object> g) { Map<String, Object> o = all.get(id); if (o == null || Json.num(g, "t") > Json.num(o, "t")) all.put(id, g); }

    static boolean sound(Map<String, Object> g) {
        long n = Json.num(g, "n"), f = Json.num(g, "first");
        String m = Json.str(g, "moves");
        if (!(n == 9 || n == 13 || n == 19) || f < 1 || f > 2 || m.length() % 2 != 0) return false;
        for (int i = 0; i < m.length(); i += 2) { int x = m.charAt(i) - 'a', y = m.charAt(i + 1) - 'a'; if (!(x == 25 && y == 25) && (x < 0 || y < 0 || x >= n || y >= n)) return false; }
        return true;
    }
    static int count(Map<String, Object> g) { return Json.str(g, "moves").length() / 2; }
    static int turn(Map<String, Object> g) { return 1 + (int) ((Json.num(g, "first") - 1 + count(g)) % 2); }
    int side(Map<String, Object> g) { return me().isEmpty() ? 0 : Json.str(g, "b").equals(me()) ? 1 : Json.str(g, "w").equals(me()) ? 2 : 0; }
    static boolean passed(Map<String, Object> g) { return Json.str(g, "moves").endsWith("zzzz"); }
    private boolean mine(Map<String, Object> g) { return turn(g) == side(g) || passed(g); }
    static Board board(Map<String, Object> g, int k) { return Board.of((int) Json.num(g, "n"), (int) Json.num(g, "hc"), (int) Json.num(g, "first"), Json.str(g, "moves"), k); }
    private Map<String, Object> game() { List<Map<String, Object>> l = games(); return l.isEmpty() ? null : l.get(0); }
    /** somebody else has to move, so it is worth looking for news now and then */
    boolean waiting() { for (Map<String, Object> g : games()) if (!mine(g)) return true; return false; }
    boolean unsent() { Map<String, Object> o = Json.map(s, "out"); return !Json.map(o, "puz").isEmpty() || !Json.map(o, "match").isEmpty(); }

    /* ---- puzzles ---- */

    private boolean canPractise() { return did("atari") || !Json.map(person(), "puz").isEmpty(); }
    private List<Object> puzzles() { if (puzzles == null) puzzles = Json.list(read("puzzles.json")); return puzzles; }

    /** only what the lessons have covered so far */
    private List<String> pool() {
        Set<String> sets = new HashSet<>(Arrays.asList("take", "save"));
        if (did("eyes")) sets.add("life");
        if (did("plan1")) sets.add("big");
        List<String> l = new ArrayList<>();
        for (Object o : puzzles()) { List<Object> p = Json.list(o); if (p.size() > 1 && sets.contains(String.valueOf(p.get(1)))) l.add(String.valueOf(p.get(0))); }
        return l;
    }

    /** the ones that are due again, then new ones from easy to hard, as in the app */
    private String nextPuzzle(String not) {
        Map<String, Object> puz = Json.map(person(), "puz");
        Random r = new Random(now);
        List<String> fresh = new ArrayList<>(), due = new ArrayList<>(), rest = new ArrayList<>();
        for (String id : pool()) {
            if (id.equals(not)) continue;
            Map<String, Object> o = Json.map(puz, id);
            if (o.isEmpty()) fresh.add(id); else { rest.add(id); if (now - Json.num(o, "t") > GAPS[(int) Math.max(0, Math.min(5, Json.num(o, "b")))]) due.add(id); }
        }
        java.util.Comparator<String> old = (a, b) -> Long.compare(Json.num(Json.map(puz, a), "t"), Json.num(Json.map(puz, b), "t"));
        due.sort(old); rest.sort(old);
        if (!due.isEmpty() && (fresh.isEmpty() || r.nextBoolean())) return due.get(0);
        if (!fresh.isEmpty()) return fresh.get(r.nextInt(Math.min(3, fresh.size())));
        return rest.isEmpty() ? "" : rest.get(0);
    }

    Map<String, Object> puzzle() {
        String id = Json.str(v, "z");
        if (id.isEmpty() || (Json.str(v, "st").isEmpty() && !pool().contains(id))) { id = nextPuzzle(""); ask(id); }
        if (open == null || !Json.str(open, "id").equals(id)) open = Json.map(read("p/" + id + ".json"));
        return open;
    }

    private void ask(String id) { v.put("z", id); v.put("st", "ask"); v.put("h", 0L); v.put("tried", false); v.put("aim", -1L); v.put("mv", -1L); v.put("note", ""); }

    private void score(String id, boolean good) {
        Map<String, Object> o = new LinkedHashMap<>(Json.map(Json.map(person(), "puz"), id));
        o.put("b", good ? Math.min(5, Json.num(o, "b") + 1) : 0L);
        o.put("r", Json.num(o, "r") + (good ? 1 : 0)); o.put("w", Json.num(o, "w") + (good ? 0 : 1)); o.put("t", now);
        Json.make(Json.make(s, "out"), "puz").put(id, o);
    }

    private static boolean has(Map<String, Object> m, String list, int p) { for (Object o : Json.list(m.get(list))) if (Json.num(o) == p) return true; return false; }
    private static Board boardOf(Map<String, Object> z) { Board b = new Board((int) Json.num(z, "n"), Json.str(z, "c")); if (z.containsKey("ko")) b.ko = (int) Json.num(z, "ko"); return b; }

    /* ---- what a tap does ---- */

    /**
     * lesson, puzzle, game, or start while nobody has picked a bowl yet. What was chosen by hand holds for half an hour after the last
     * tap, but only for three minutes when somebody has moved in the meantime: nobody loses a puzzle they are busy with, and whoever
     * looks at the widget later sees the game that waits for them.
     */
    String mode() {
        if (me().isEmpty() || Json.str(person(), "name").isEmpty()) return "start";
        Map<String, Object> g = game();
        long since = now - Json.num(v, "t");
        String m = since >= 0 && since < (g != null && mine(g) ? 3 * 60000L : HALF_HOUR) ? Json.str(v, "mode") : "";
        if (m.equals("game") && g != null || m.equals("puzzle") && canPractise()) return m;
        if (g != null && mine(g)) return "game";
        if (canPractise()) return "puzzle";
        return step() != null ? "lesson" : g != null ? "game" : "puzzle";
    }

    /** a point kept in v, or -1 */
    private int spot(String k) { return v.containsKey(k) ? (int) Json.num(v, k) : -1; }
    private void stay(String mode) { v.put("mode", mode); v.put("t", now); }

    /** a point on the board; the same point again plays it */
    void tap(int p) {
        String m = mode();
        Screen q = screen();
        if (!q.play || p < 0 || p >= 81) return;
        stay(m); v.put("note", "");
        if (q.cells.charAt(p) != '0') { v.put("aim", -1L); return; }
        if (p == q.ghost) { press("play"); return; }
        v.put("aim", (long) p);
    }

    void press(String id) {
        String m = mode();
        if (m.equals("start") || id.startsWith("@")) return;
        if (id.equals("practise")) { stay("puzzle"); v.put("aim", -1L); v.put("note", ""); return; }
        if (id.equals("game")) { stay("game"); v.put("aim", -1L); v.put("note", ""); return; }
        stay(m);
        int aim = spot("aim");
        if (m.equals("game")) { if (id.equals("play") && screen().play && aim >= 0) move(aim); return; }
        if (!m.equals("puzzle")) return;
        Map<String, Object> z = puzzle();
        String st = Json.str(v, "st");
        switch (id) {
            case "hint": if (st.equals("ask")) { v.put("h", Math.min(3, Json.num(v, "h") + 1)); v.put("aim", -1L); v.put("note", ""); } break;
            case "skip": case "next": ask(nextPuzzle(Json.str(z, "id"))); break;
            case "again": v.put("st", "ask"); v.put("mv", -1L); v.put("aim", -1L); v.put("tried", true); v.put("h", 0L); break;
            case "why": if (st.equals("wrong")) v.put("st", "why"); break;
            case "answer": if (st.equals("wrong") || st.equals("why")) v.put("st", "answer"); break;
            case "line": if (st.equals("right")) v.put("st", "line"); break;
            case "play":
                if (!st.equals("ask") || aim < 0) break;
                String no = boardOf(z).illegal(aim, 1);
                v.put("aim", -1L);
                if (!no.isEmpty()) { v.put("note", no); break; }
                boolean good = has(z, "ok", aim), tried = Boolean.TRUE.equals(v.get("tried"));
                if (!tried && (!good || Json.num(v, "h") < 3)) score(Json.str(z, "id"), good);
                if (!good) v.put("tried", true);
                v.put("mv", (long) aim); v.put("st", good ? "right" : "wrong"); v.put("note", "");
                break;
            default:
        }
    }

    private void move(int p) {
        Map<String, Object> g = Json.copy(game());
        int k = count(g), col = turn(g);
        Board b = board(g, k);
        String no = b.illegal(p, col);
        v.put("aim", -1L);
        if (no.isEmpty()) {
            Board a = b.copy(); a.play(p, col);
            for (int i = 0; i <= k; i++) if (board(g, i).key().equals(a.key())) no = "again";
        }
        v.put("note", no);
        if (!no.isEmpty()) return;
        g.put("moves", Json.str(g, "moves") + b.code(p)); g.put("t", now);
        Json.make(Json.make(s, "out"), "match").put(Json.str(g, "id"), g);
    }

    private String note() {
        switch (Json.str(v, "note")) {
            case "ko": return w("That's the ko. Play somewhere else first, and then you can take it back.");
            case "suicide": return w("That stone wouldn't have any liberties, so the rules don't allow it.");
            case "again": return w("That would bring back an earlier position. Play somewhere else first.");
            case "offline": return w("offline");
            case "changed": return w("changed");
            default: return "";
        }
    }

    /* ---- what is on the screen ---- */

    static final class Screen {
        String mode = "";
        int n = 9, last = -2, ghost = -2, ghostColour = 1;
        String cells = "";
        int[] crop;                                                    // x0, y0, x1, y1
        final List<int[]> marks = new ArrayList<>();                   // point, kind
        final List<int[]> zones = new ArrayList<>();                   // point, colour
        final Map<Integer, String> numbers = new TreeMap<>();
        boolean play;                                                  // points can be tapped
        String mark = "", title = "", bold = "", text = "", link = "", linkText = "";
        String main = "", mainId = "", one = "", oneId = "", two = "", twoId = "";
        boolean red;
        String face = ""; int faceColour; boolean faceHot;             // the other player's stone, top right
        String[] seats; int seatTurn; int[] caps;
        String count = "";
        String stripId = "", boardId = "", logoId = "@path", wideId = "@path";                  // wide: what the arrows open on the whole screen
        String said() { String t = (title + ". " + bold + " " + text + " " + linkText + link).trim(); return t.startsWith(". ") ? t.substring(2) : t; }
    }

    Screen screen() {
        Screen q = new Screen();
        q.mode = mode();
        if (q.mode.equals("start")) {
            q.cells = new Board(9).key(); q.text = w(Boolean.TRUE.equals(s.get("gone")) ? "gone" : "open once"); q.main = w("open"); q.mainId = q.boardId = q.stripId = "@path"; q.red = true;
            return q;
        }
        Map<String, Object> g = game();
        if (q.mode.equals("game")) { playing(q, g); return q; }
        if (g != null) { int me = side(g); q.face = nameOf(Json.str(g, me == 1 ? "w" : "b")); q.faceColour = 3 - me; q.faceHot = mine(g); }
        if (q.mode.equals("lesson")) lesson(q); else puzzle(q);
        return q;
    }

    private void lesson(Screen q) {
        Map<String, Object> t = step();
        q.n = (int) Json.num(t, "n"); q.cells = Json.str(t, "c"); q.last = t.containsKey("last") ? (int) Json.num(t, "last") : -2;
        List<Object> c = Json.list(t.get("crop"));
        if (c.size() == 4) { q.crop = new int[4]; for (int i = 0; i < 4; i++) q.crop[i] = (int) Json.num(c.get(i)); }
        for (Object o : Json.list(t.get("m"))) { List<Object> m = Json.list(o); q.marks.add(new int[]{(int) Json.num(m.get(0)), kind(String.valueOf(m.get(1)))}); }
        for (Object o : Json.list(t.get("z"))) { List<Object> m = Json.list(o); q.zones.add(new int[]{(int) Json.num(m.get(0)), (int) Json.num(m.get(1))}); }
        q.title = pick(t.get("t")); q.text = pick(t.get("l"));
        q.count = w("{0} of {1} done", Json.map(person(), "done").size(), path().size());
        q.main = w(Json.str(t, "kind").equals("game") ? "Play" : "Start"); q.red = true; q.mainId = q.boardId = q.stripId = q.wideId = goTo(t);
    }

    private static int kind(String t) { switch (t) { case "ring": return RING; case "x": return CROSS; case "dot": return DOT; case "lib": return LIBERTY; case "sq": return SQUARE; default: return DOT; } }

    private void puzzle(Screen q) {
        Map<String, Object> z = puzzle();
        if (z.isEmpty()) { q.cells = new Board(9).key(); q.title = w("You finished the path"); q.main = w("open"); q.mainId = q.boardId = "@path"; return; }
        Board b = boardOf(z);
        String st = Json.str(v, "st");
        int h = (int) Json.num(v, "h"), mv = spot("mv"), ok = (int) Json.num(Json.list(z.get("ok")).get(0));
        Map<String, Object> wrong = Json.map(Json.map(z, "w"), String.valueOf(mv));
        q.n = b.n; q.logoId = "@practice"; q.wideId = "@puzzle-" + Json.str(z, "id");
        if (st.equals("ask")) {
            int aim = spot("aim");
            q.cells = b.key(); q.play = true; q.last = z.containsKey("last") ? (int) Json.num(z, "last") : -2;
            q.one = w("Skip"); q.oneId = "skip";
            if (h >= 3) q.marks.add(new int[]{ok, SMALL_RING});
            if (aim >= 0) { q.ghost = aim; q.main = w("Play here"); q.mainId = "play"; q.red = true; q.bold = b.name(aim); q.text = w("move it"); return; }
            if (h < 3) { q.main = w("Hint"); q.mainId = "hint"; }
            String note = note();
            if (!note.isEmpty()) { q.text = note; return; }
            if (h > 0) { q.text = pick(Json.list(z.get("h")).get(h - 1)); return; }
            q.bold = w("Black to play.");
            Map<String, Object> t = step();
            if (t != null) { q.linkText = w(Json.str(t, "kind").equals("lesson") ? "next lesson" : "next game"); q.link = pick(t.get("t")); q.stripId = goTo(t); }
            return;
        }
        if (st.equals("answer")) { q.cells = b.key(); q.marks.add(new int[]{ok, SMALL_RING}); q.ghostColour = 1; q.text = pick(z.get("a")); q.main = w("Next"); q.mainId = "next"; return; }
        if (st.equals("line")) { b = numbered(q, b, Json.list(z.get("pv")), 1); q.cells = b.key(); q.mark = "best"; q.text = pick(Json.map(z, "g").get(String.valueOf(mv))); q.main = w("Next"); q.mainId = "next"; return; }
        b.play(mv, 1); q.last = mv;
        if (st.equals("right")) {
            q.cells = b.key(); q.mark = "best"; q.text = pick(Json.map(z, "g").get(String.valueOf(mv))); q.main = w("Next"); q.mainId = "next"; q.red = true;
            if (Json.list(z.get("pv")).size() > 1 && mv == ok) { q.one = w("goes on"); q.oneId = "line"; }
            return;
        }
        q.mark = "mistake"; q.text = wrong.isEmpty() ? w("Not this one.") : pick(wrong.get("t")); q.main = w("Try again"); q.mainId = "again";
        if (st.equals("why")) {
            List<Object> l = new ArrayList<>(); int c = 2;
            for (Object o : Json.list(wrong.get("y"))) { List<Object> m = Json.list(o); if (l.isEmpty()) c = (int) Json.num(m.get(1)); l.add(m.get(0)); }
            b = numbered(q, b, l, c); q.cells = b.key(); q.one = w("answer"); q.oneId = "answer";
            return;
        }
        q.cells = b.key();
        for (Object o : Json.list(wrong.get("m"))) if (b.c[(int) Json.num(o)] != 0) q.marks.add(new int[]{(int) Json.num(o), RING});
        if (!Json.list(wrong.get("y")).isEmpty()) { q.one = w("Why?"); q.oneId = "why"; q.two = w("answer"); q.twoId = "answer"; } else { q.one = w("answer"); q.oneId = "answer"; }
    }

    /** plays a line on the board and numbers the stones, as in a Go book */
    private Board numbered(Screen q, Board b, List<Object> line, int col) {
        q.last = -2;
        for (int i = 0; i < line.size(); i++) {
            int p = (int) Json.num(line.get(i));
            if (p >= 0 && b.c[p] != 0) break;
            b.play(p, col); col = 3 - col;
            if (p >= 0) q.numbers.put(p, String.valueOf(i + 1));
            for (Integer k : new ArrayList<>(q.numbers.keySet())) if (b.c[k] == 0) q.numbers.remove(k);
        }
        return b;
    }

    private void playing(Screen q, Map<String, Object> g) {
        int k = count(g), t = turn(g), me = side(g), aim = spot("aim");
        Board b = board(g, k);
        String them = nameOf(Json.str(g, me == 1 ? "w" : "b"));
        q.n = b.n; q.cells = b.key(); q.last = k > 0 ? b.move(Json.str(g, "moves"), k - 1) : -2;
        q.seats = new String[]{nameOf(Json.str(g, "b")), nameOf(Json.str(g, "w"))}; q.seatTurn = t; q.caps = b.caps; q.logoId = q.wideId = "@duo";
        boolean my = t == me;
        if (canPractise()) { q.two = w("Practice"); q.twoId = "practise"; }
        if (passed(g)) { q.text = w("count"); q.main = w("open"); q.mainId = q.stripId = "@duo"; q.red = true; q.seatTurn = 0; return; }
        q.bold = my ? w("Your move") : w("Waiting for {0}", them);
        String note = note();
        if (!my) { if (!note.isEmpty()) q.text = note; q.one = w("open"); q.oneId = "@duo"; return; }
        if (b.n != 9) { q.text = w("too big"); q.main = w("open"); q.mainId = q.boardId = q.stripId = "@duo"; q.red = true; return; }
        q.play = true;
        if (aim >= 0 && aim < 81 && b.c[aim] == 0) { q.ghost = aim; q.ghostColour = me; q.main = w("Play here"); q.mainId = "play"; q.red = true; q.bold = b.name(aim); q.text = w("move it"); return; }
        q.one = w("open"); q.oneId = "@duo";
        q.text = !note.isEmpty() ? note : k == 0 ? w("You start.") : q.last < 0 ? w("{0} passes", them) + "." : w("they played", them, b.name(q.last));
    }
}

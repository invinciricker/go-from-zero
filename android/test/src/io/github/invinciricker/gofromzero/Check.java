package io.github.invinciricker.gofromzero;

import java.io.*; import java.nio.file.*; import java.util.*;

/** Checks that can fail: the rules against the web app's own games, every puzzle played through, every text fitting its place. */
final class Check {
    static int bad = 0, n = 0;
    static void is(boolean ok, String what) { n++; if (!ok) { bad++; if (bad < 25) System.out.println("  WRONG: " + what); } }
    /** a pen that only measures and notes what was written */
    static final class Ruler implements Pen {
        final StringBuilder said = new StringBuilder(); final List<float[]> at = new ArrayList<>(); final List<String> t = new ArrayList<>();
        public void image(String a, int b, int c, int d, int e, float f, float g, float h, float i, float j) { is(b >= 0 && c >= 0 && b + d <= AwtPen.load(a).getWidth() && c + e <= AwtPen.load(a).getHeight(), "piece outside of " + a); }
        public void rect(float a, float b, float c, float d, int e) { } public void box(float a, float b, float c, float d, float e, float f, int g) { } public void circle(float a, float b, float c, float d, int e) { } public void line(float a, float b, float c, float d, float e, int f) { }
        public float width(String s, int f, float z) { return s.isEmpty() ? 0 : (float) AwtPen.F[f].deriveFont(z).getStringBounds(s, AwtPen.CTX).getWidth(); }
        public void text(String s, float x, float y, int f, float z, int al, int c) { if (s.isEmpty()) return; float w = width(s, f, z), l = al == CENTRE ? x - w / 2 : x; at.add(new float[]{l, y - z * 0.8f, l + w, y + z * 0.24f, z}); t.add(s); if (y > Picture.BOARD) said.append(s).append(' ');
            is(l >= -1 && l + w <= Picture.W + 1 && y <= Picture.H, "outside the picture: " + s); if (y > Picture.BOARD && y + z * 0.24f > Picture.CAMERA_TOP) is(l + w <= 378, "under the cameras: " + s + " to " + (l + w)); if (x > Picture.BOARD) is(l >= Picture.BOARD + 4 && l + w <= Picture.W - 4, "too wide for the mat: " + s); is(z >= 22 || y < Picture.BOARD, "too small: " + s + " " + z);
            for (int i = 0; i < s.length(); i++) is(AwtPen.F[f].canDisplay(s.charAt(i)), "no letter for '" + s.charAt(i) + "' in " + s); }
    }
    static String squeeze(String s) { return s.replaceAll("\\s+", " ").trim(); }
    static float least = 99;
    static void fits(Model m, String what) { Model.Screen q = m.screen(); Ruler r = new Ruler(); new Picture(r, false).draw(q); String all = squeeze(r.said.toString()); for (String part : new String[]{q.title, q.bold, q.link}) is(part.isEmpty() || all.contains(squeeze(part)), what + ": lost \"" + part + "\""); if (!q.text.isEmpty()) { boolean whole = all.contains(squeeze(q.text)); if (!whole && !q.mode.equals("lesson")) is(false, what + ": cut \"" + q.text + "\" shows \"" + all + "\""); if (!whole && q.mode.equals("lesson")) System.out.println("  shortened (" + (m.isFrench() ? "fr" : "en") + "): " + all); } for (int i = 0; i < r.t.size(); i++) if (r.at.get(i)[1] > Picture.BOARD - 5) least = Math.min(least, r.at.get(i)[4]); }

    public static void main(String[] a) throws Exception {
        // the rules: positions the web app's code made, move by move
        int games = 0, moves = 0; for (String line : Files.readAllLines(Paths.get(AwtPen.OUT + "rules.txt"))) { String[] w = line.split(" "); int size = Integer.parseInt(w[0]); Board b = new Board(size); int col = 1; for (int i = 1; i < w.length; i++) { String[] k = w[i].split(":"); int p = b.move(k[0], 0); is(b.code(p).equals(k[0]), "code"); if (p >= 0) is(b.illegal(p, col).isEmpty(), "said illegal: " + line.substring(0, 40) + " move " + i); b.play(p, col); is(Integer.toHexString(b.key().hashCode()).equals(k[1]) && b.ko == Integer.parseInt(k[2]) && b.caps[1] + "," .length() > 0 && (b.caps[1] + "/" + b.caps[2]).equals(k[3]), "different after move " + i + " of game " + games); StringBuilder no = new StringBuilder(); for (int q = 0; q < size * size; q++) { String why = b.illegal(q, 3 - col); no.append(why.isEmpty() ? '.' : why.charAt(0)); } is(Integer.toHexString(no.toString().hashCode()).equals(k[4]), "other points allowed after move " + i + " of game " + games); col = 3 - col; moves++; } games++; }
        System.out.println(games + " games, " + moves + " moves compared with the web app's rules");
        for (boolean fr : new boolean[]{false, true}) {
            for (int k = 0; k <= 35; k++) { Model m = Look.table(fr, k); fits(m, "step " + k); if (k < 3) is(m.mode().equals("lesson"), "beginners get lessons"); else is(m.mode().equals("puzzle"), "then puzzles"); Model.Screen q = m.screen(); if (k < 35 && k < 3) is(q.mainId.startsWith("@"), "goes somewhere"); }
            Model m = Look.table(fr, 35); int wrongs = 0, solved = 0;
            for (Object o : m.path().isEmpty() ? new ArrayList<>() : Json.list(Json.read(Look.FILES.text("puzzles.json")))) {
                String id = String.valueOf(Json.list(o).get(0)); Look.open(m, id); Map<String, Object> z = m.puzzle(); fits(m, id); for (int h = 0; h < 3; h++) { m.press("hint"); fits(m, id + " hint " + h); }
                Board b = new Board(9, Json.str(z, "c")); if (z.containsKey("ko")) b.ko = (int) Json.num(z, "ko"); List<Object> ok = Json.list(z.get("ok"));
                for (int p = 0; p < 81; p++) {
                    Look.open(m, id); Json.make(m.s, "out").remove("puz"); m.tap(p); boolean stone = b.c[p] != 0; is((m.screen().ghost == p) == !stone, "aim at " + p); if (stone) continue; if (p % 7 == 0) fits(m, id + " aim"); m.tap(p); String st = Json.str(m.v, "st"); boolean good = false; for (Object x : ok) good |= Json.num(x) == p; String no = b.illegal(p, 1);
                    is(st.equals(!no.isEmpty() ? "ask" : good ? "right" : "wrong"), id + " " + b.name(p) + " gave " + st); fits(m, id + " " + st + " " + b.name(p)); Map<String, Object> r = Json.map(Json.map(Json.map(m.s, "out"), "puz"), id); if (!no.isEmpty()) { is(r.isEmpty(), "scored an illegal move"); continue; } is(Json.num(r, good ? "r" : "w") == 1 && Json.num(r, "b") == (good ? 1 : 0), "score");
                    if (good) { solved++; if (!m.screen().oneId.isEmpty()) { m.press("line"); fits(m, id + " line"); is(m.screen().numbers.size() > 0, "no numbers in the line of " + id); } m.press("next"); is(!Json.str(m.v, "z").equals(id) && Json.str(m.v, "st").equals("ask"), "next is another one"); }
                    else { wrongs++; if (m.screen().oneId.equals("why")) { m.press("why"); fits(m, id + " why " + b.name(p)); is(m.screen().numbers.size() > 0, "no numbers in why " + id + " " + b.name(p)); } m.press("answer"); fits(m, id + " answer"); is(m.screen().marks.size() == 1, "answer shown"); Look.open(m, id); m.tap(p); m.tap(p); m.press("again"); is(m.screen().play, "again"); int g = (int) Json.num(ok.get(0)); m.tap(g); m.press("play"); is(Json.str(m.v, "st").equals("right") && Json.num(Json.map(Json.map(Json.map(m.s, "out"), "puz"), id), "r") == 0, "a second try doesn't score"); }
                }
            }
            System.out.println((fr ? "French" : "English") + ": " + solved + " right and " + wrongs + " wrong answers played through; smallest letters " + least + " px = " + Math.round(least / 2.125 * 10) / 10.0 + " dp");
        }
        System.out.println(n + " checks, " + bad + " wrong"); if (bad > 0) System.exit(1);
    }
}

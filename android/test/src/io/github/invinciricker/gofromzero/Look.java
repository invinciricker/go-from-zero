package io.github.invinciricker.gofromzero;

import java.awt.*; import java.awt.image.BufferedImage; import java.io.File; import java.nio.file.*; import java.util.*; import java.util.List; import javax.imageio.ImageIO;

/** Pictures of the widget in every state, side by side. */
final class Look {
    static final Model.Files FILES = n -> new String(Files.readAllBytes(Paths.get(AwtPen.ASSETS + "data/" + n)), "UTF-8");
    static final long NOW = 1798210700000L;
    static final List<BufferedImage> SHOTS = new ArrayList<>(); static final List<String> NAMES = new ArrayList<>();
    static Picture.Room room = Picture.WHOLE;                                                      // "Look 312 299": the way they look in a frame that leaves 312 by 299 dp
    static void shot(Model m, boolean night, String name) { AwtPen p = new AwtPen(room.h); new Picture(p, night, room).draw(m.screen()); SHOTS.add(p.out); NAMES.add(name); }
    /** a table with two people; done = the first k steps of the path */
    static Model table(boolean fr, int done) {
        Model m = new Model(FILES, "", fr, NOW); m.s.put("code", "x".repeat(22)); m.s.put("me", "p1");
        Map<String, Object> d = new LinkedHashMap<>(), dn = new LinkedHashMap<>(); d.put("id", "p1"); d.put("name", "Mina"); d.put("lang", fr ? "fr" : "en"); d.put("at", 1L);
        for (Object o : m.path().subList(0, done)) { Map<String, Object> t = new LinkedHashMap<>(); t.put("t", 1L); t.put("m", 0L); dn.put(Json.str(Json.map(o), "id"), t); } d.put("done", dn); d.put("puz", new LinkedHashMap<>());
        Map<String, Object> o = new LinkedHashMap<>(); o.put("name", "Otto"); doc(m, "person/p1", d); doc(m, "person/p2", o); return m;
    }
    static void doc(Model m, String k, Map<String, Object> d) { Map<String, Object> e = new LinkedHashMap<>(); e.put("r", 1L); e.put("d", d); Json.make(m.s, "docs").put(k, e); }
    static Map<String, Object> game(int n, int hc, String moves, String b, String w) { Map<String, Object> g = new LinkedHashMap<>(); g.put("id", "m1"); g.put("n", (long) n); g.put("hc", (long) hc); g.put("komi", 7L); g.put("first", hc > 1 ? 2L : 1L); g.put("b", b); g.put("w", w); g.put("moves", moves); g.put("t", 5L); g.put("over", 0L); return g; }
    static String moves(int n, String... names) { Board b = new Board(n); StringBuilder s = new StringBuilder(); for (String k : names) s.append(k.equals("pass") ? "zz" : b.code(at(n, k))); return s.toString(); }
    static int at(int n, String k) { return Board.COLS.indexOf(k.charAt(0)) + (n - Integer.parseInt(k.substring(1))) * n; }
    static void open(Model m, String id) { m.v.put("z", id); m.v.put("st", "ask"); m.v.put("h", 0L); m.v.put("tried", false); m.v.put("aim", -1L); m.v.put("mv", -1L); m.v.put("note", ""); }
    static void sheet(String out, int cols) throws Exception { int gap = 24, w = Picture.W, h = room.h, rows = (SHOTS.size() + cols - 1) / cols; BufferedImage o = new BufferedImage(cols * (w + gap) + gap, rows * (h + gap + 22) + gap, BufferedImage.TYPE_INT_RGB); Graphics2D g = o.createGraphics(); g.setColor(new Color(0x55, 0x55, 0x5a)); g.fillRect(0, 0, o.getWidth(), o.getHeight()); g.setFont(new Font("SansSerif", Font.PLAIN, 20)); for (int i = 0; i < SHOTS.size(); i++) { int x = gap + i % cols * (w + gap), y = gap + i / cols * (h + gap + 22); g.drawImage(SHOTS.get(i), x, y, null); if (room.low < h) { g.setColor(new Color(0x18, 0x18, 0x1a)); g.fillRoundRect(x + (int) room.left + 12, y + (int) room.low, 748 - (int) room.left + 12, 100, 50, 50); g.setColor(new Color(0x55, 0x55, 0x5a)); g.fillRect(x + 360, y + h, 412, 100); } if (room != Picture.WHOLE) { java.awt.geom.Area k = new java.awt.geom.Area(new Rectangle(x, y, w, h)); k.subtract(new java.awt.geom.Area(new java.awt.geom.RoundRectangle2D.Float(x, y, w, h, 130, 130))); g.fill(k); } g.setColor(Color.WHITE); g.drawString(NAMES.get(i), x, y + h + 20); } ImageIO.write(o, "png", new File(out)); System.out.println(out + " " + o.getWidth() + "x" + o.getHeight()); SHOTS.clear(); NAMES.clear(); }

    public static void main(String[] a) throws Exception {
        if (a.length > 1) room = Picture.Room.of(Float.parseFloat(a[0]), Float.parseFloat(a[1]));
        for (boolean fr : new boolean[]{false, true}) {
            boolean n = fr; String l = fr ? "fr" : "en";
            Model m = new Model(FILES, "", fr, NOW); shot(m, n, "nobody yet");
            shot(table(fr, 0), n, "first lesson"); shot(table(fr, 1), n, "second"); shot(table(fr, 3), n, "after three");
            m = table(fr, 4); open(m, "z1daef4de5"); shot(m, n, "a puzzle"); m.tap(at(9, "G2")); shot(m, n, "aiming"); m.press("hint"); m.press("hint"); shot(m, n, "hint 2"); m.press("hint"); shot(m, n, "hint 3");
            open(m, "z1daef4de5"); m.tap(at(9, "G2")); m.tap(at(9, "G2")); shot(m, n, "wrong"); m.press("why"); shot(m, n, "why"); m.press("answer"); shot(m, n, "answer"); open(m, "z1daef4de5"); m.tap(at(9, "G3")); m.press("play"); shot(m, n, "right"); m.press("line"); shot(m, n, "goes on");
            sheet(AwtPen.OUT + "widget_" + l + "1.png", 4);
            m = table(fr, 4); doc(m, "match/m1", game(9, 0, moves(9, "E5", "C6", "G3", "C3", "E3", "G7"), "p1", "p2")); shot(m, n, "their move came"); m.tap(at(9, "G6")); shot(m, n, "aiming"); m.press("play"); shot(m, n, "played"); m.v.put("note", "offline"); shot(m, n, "no connection"); m.press("practise"); shot(m, n, "puzzle meanwhile"); System.out.println(Json.write(Json.map(m.s, "out")));
            m = table(fr, 4); doc(m, "match/m1", game(9, 0, moves(9, "E5", "E6", "D6", "C3", "F6", "G3", "E7"), "p2", "p1")); shot(m, n, "white, a stone taken");
            m = table(fr, 4); doc(m, "match/m1", game(13, 2, moves(13, "D4", "K4", "G7"), "p2", "p1")); shot(m, n, "13 by 13"); m = table(fr, 4); doc(m, "match/m1", game(19, 0, moves(19, "D4", "Q16", "Q4", "D16"), "p1", "p2")); shot(m, n, "19 by 19"); m = table(fr, 4); doc(m, "match/m1", game(9, 0, moves(9, "E5", "C6", "G3", "pass", "pass"), "p1", "p2")); shot(m, n, "both passed"); m = table(fr, 4); doc(m, "match/m1", game(9, 0, moves(9, "E5", "pass"), "p1", "p2")); shot(m, n, "they passed"); m = table(fr, 0); doc(m, "match/m1", game(9, 0, "", "p1", "p2")); shot(m, n, "you start"); 
            shot(table(fr, 8), n, "a game next"); sheet(AwtPen.OUT + "widget_" + l + "2.png", 4);
        }
    }
}

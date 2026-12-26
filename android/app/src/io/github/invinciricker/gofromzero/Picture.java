package io.github.invinciricker.gofromzero;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Draws the widget the way the web app looks on the same screen: the wooden board on the left, buttons on the mat beside it, words on
 * paper underneath. The picture is always 748 wide, and what doesn't fit beside or under the board goes to the board.
 */
final class Picture {
    static final int W = 748;
    static final float DP = 2.125f;

    /**
     * What the picture has to fill. The outside screen of a Flip 5 or 6 is 748 by 720 pixels, 352 by 339 dp, and the two cameras cover the last 66 pixels on the
     * right half. Some phones keep a frame around the widget. It is probably the same on all sides, so what the cameras still cover can be worked out from the size.
     */
    static final class Room {
        final int h, board; final float low, left;                     // the height; the board; from where on the cameras cover it, downwards and to the right
        Room(int h, float low, float left) {
            this.h = h; this.low = Math.min(h, low); this.left = left;
            float cut = h - this.low;
            board = Math.min(h - Math.round(cut <= 13 ? 108 : cut <= 39 ? cut + 95 : Math.max(134, cut + 78)), W - 138);              // three lines of small print above the cameras, or two and two short ones beside them
        }
        static Room of(float dpWide, float dpHigh) {
            float w = dpWide * DP, h = dpHigh * DP, z = W / w;
            return new Room(Math.round(h * z), (654 - (720 - h) / 2) * z, (366 - (W - w) / 2) * z);
        }
    }
    static final Room WHOLE = new Room(720, 654, 366), FRAME = new Room(720, 660, 366);

    private final Room room;
    private final int h, board;
    private final float mid, sx, sy, k;                        // the middle of the buttons beside the board; how much wider, higher and larger they are than beside a board of 559
    private final Pen pen;
    private final String t;                                    // "l" or "d": which set of images
    private final boolean night;
    private final int paper, ink, soft, onMat, onMatSoft, red, onRed, rule, wood;

    Picture(Pen pen, boolean night, Room room) {
        this.pen = pen; this.night = night; t = night ? "d" : "l"; this.room = room; h = room.h; board = room.board;
        mid = board + (W - board) / 2f + 1; sx = (W - board) / 189f; sy = board / 559f; k = Math.min(1, Math.min(sx, sy));
        paper = night ? 0xff25241e : 0xfffcfbf6; ink = night ? 0xffeee9da : 0xff24221c; soft = night ? 0xffaea893 : 0xff635f50;
        onMat = night ? 0xffe4e4cf : 0xff26291a; onMatSoft = night ? 0xffb3b597 : 0xff4b5034;
        red = night ? 0xffef7a63 : 0xffbd2f1c; onRed = night ? 0xff23110d : 0xffffffff; rule = night ? 0xff553916 : 0xff8a5f29; wood = night ? 0xeb1c1004 : 0xe02c1b08;
    }

    void draw(Model.Screen q) {
        pen.image("weave-" + t + ".jpg", 0, 0, Math.min(189, W - board), Math.min(559, board), board, 0, W - board, board, 1);
        pen.image("wood-" + t + ".jpg", 0, 0, 559, 559, 0, 0, board, board, 1);
        for (int i = 0; i < 9; i++) pen.rect(board + i * 2, 0, 2, board, (int) (62 * Math.pow(1 - i / 9f, 2)) << 24 | (night ? 0 : 0x2e2c12));      // the board stands a little above the mat
        pen.rect(board - 2, 0, 2, board, rule);
        board(q); rail(q); strip(q);
    }

    /* ---- the board ---- */

    private static double hash(int n) { int k = n + 0x6D2B79F5; k = (k ^ k >>> 15) * (1 | k); k = k + (k ^ k >>> 7) * (61 | k) ^ k; return ((k ^ k >>> 14) & 0xffffffffL) / 4294967296.0; }

    private void board(Model.Screen q) {
        int n = q.n, x0 = 0, y0 = 0, x1 = n - 1, y1 = n - 1;
        if (q.crop != null) { x0 = q.crop[0]; y0 = q.crop[1]; x1 = q.crop[2]; y1 = q.crop[3]; }
        float c = board / (x1 - x0 + 1.8f), m = 0.9f * c, lw = Math.max(1, c * 0.026f);
        for (int i = x0; i <= x1; i++) line(at(m, c, i - x0), y0 > 0 ? 0 : at(m, c, 0) - lw, at(m, c, i - x0), y1 < n - 1 ? board : at(m, c, y1 - y0) + lw, i == 0 || i == n - 1 ? lw * 1.9f : lw);
        for (int i = y0; i <= y1; i++) line(x0 > 0 ? 0 : at(m, c, 0) - lw, at(m, c, i - y0), x1 < n - 1 ? board : at(m, c, x1 - x0) + lw, at(m, c, i - y0), i == 0 || i == n - 1 ? lw * 1.9f : lw);
        int[] st = n == 9 ? new int[]{2, 4, 6} : n == 13 ? new int[]{3, 6, 9} : n == 19 ? new int[]{3, 9, 15} : n == 7 ? new int[]{3} : new int[0];
        for (int i : st) for (int j : st) {
            if (n == 9 && (i == 4) != (j == 4) || n == 13 && (i == 6) != (j == 6) || i < x0 || i > x1 || j < y0 || j > y1) continue;
            pen.circle(at(m, c, i - x0), at(m, c, j - y0), Math.max(4.2f, c * 0.095f), 0, wood);
        }
        float fs = Math.max(20, Math.min(27, c * 0.3f)) * (n > 13 ? 0.8f : 1);
        int fc = night ? 0xcc1c1004 : 0xd14a2e0e;
        if (n < 19 || q.crop != null) {
            for (int i = x0; i <= x1; i++) pen.text(String.valueOf(Board.COLS.charAt(i)), at(m, c, i - x0), board - m * 0.3f + fs * 0.36f, Pen.BOLD, fs, Pen.CENTRE, fc);
            for (int j = y0; j <= y1; j++) pen.text(String.valueOf(n - j), m * 0.3f, at(m, c, j - y0) + fs * 0.36f, Pen.BOLD, fs, Pen.CENTRE, fc);
        }
        for (int[] z : q.zones) if (seen(z[0], n, x0, y0, x1, y1)) stone(q, z[0], z[1], c, m, x0, y0, 0.42f, 0.92f, false);
        for (int p = 0; p < q.cells.length(); p++) if (q.cells.charAt(p) != '0' && seen(p, n, x0, y0, x1, y1)) shade(p, n, c, m, x0, y0);
        for (int p = 0; p < q.cells.length(); p++) if (q.cells.charAt(p) != '0' && seen(p, n, x0, y0, x1, y1)) stone(q, p, q.cells.charAt(p) - '0', c, m, x0, y0, 1, 1, true);
        if (q.ghost >= 0) {
            float u = at(m, c, q.ghost % n - x0), w = at(m, c, q.ghost / n - y0), k = c * 0.55f;
            int cross = 0xb3c8321f;
            pen.line(0, w, u - k, w, 3, cross); pen.line(u + k, w, board - 2, w, 3, cross); pen.line(u, 0, u, w - k, 3, cross); pen.line(u, w + k, u, board, 3, cross);
            stone(q, q.ghost, q.ghostColour, c, m, x0, y0, 1, 0.82f, false);
        }
        boolean marked = false;
        for (int[] k : q.marks) marked |= k[0] == q.last;
        if (q.last >= 0 && q.last < q.cells.length() && q.cells.charAt(q.last) != '0' && !q.numbers.containsKey(q.last) && !marked && seen(q.last, n, x0, y0, x1, y1)) {
            float[] o = place(q.last, n, c, m, x0, y0, true);
            pen.circle(o[0], o[1], c * 0.143f, 0, 0xebc8321f);
        }
        for (Map.Entry<Integer, String> e : q.numbers.entrySet()) {
            float[] o = place(e.getKey(), n, c, m, x0, y0, true);
            float s = c * (e.getValue().length() > 1 ? 0.42f : 0.5f);
            pen.text(e.getValue(), o[0], o[1] + s * 0.37f, Pen.BOLD, s, Pen.CENTRE, q.cells.charAt(e.getKey()) == '1' ? 0xffffffff : 0xff1c1a17);
        }
        for (int[] k : q.marks) if (seen(k[0], n, x0, y0, x1, y1)) mark(q, k[0], k[1], c, place(k[0], n, c, m, x0, y0, q.cells.charAt(k[0]) != '0'));
    }

    private static float at(float m, float c, int i) { return Math.round(m + i * c) + 0.5f; }
    private static boolean seen(int p, int n, int x0, int y0, int x1, int y1) { int x = p % n, y = p / n; return x >= x0 && x <= x1 && y >= y0 && y <= y1; }
    private void line(float a, float b, float c, float d, float w) { pen.line(a, b, c, d, w, wood); }

    /** stones never sit quite on the point */
    private static float[] place(int p, int n, float c, float m, int x0, int y0, boolean loose) {
        int x = p % n, y = p / n, k = (y + 1) * (n + 2) + x + 1;
        return new float[]{m + (x - x0) * c + (loose ? (float) (hash(k * 13 + n) - 0.5) * c * 0.05f : 0), m + (y - y0) * c + (loose ? (float) (hash(k * 29 + n) - 0.5) * c * 0.05f : 0)};
    }

    private void shade(int p, int n, float c, float m, int x0, int y0) {
        float[] o = place(p, n, c, m, x0, y0, true);
        float d = 88 * c / 57, r = c * 0.476f;
        pen.image("shade-" + t + ".png", 0, 0, 88, 88, o[0] - d / 2 + r * 0.1f, o[1] - d / 2 + r * 0.17f, d, d, 1);
    }

    private void stone(Model.Screen q, int p, int colour, float c, float m, int x0, int y0, float size, float alpha, boolean loose) {
        float[] o = place(p, q.n, c, m, x0, y0, loose);
        int k = (p / q.n + 1) * (q.n + 2) + p % q.n + 1;
        if (size < 1) { float d = 88 * c / 57 * size, r = c * 0.476f * size; pen.image("shade-" + t + ".png", 0, 0, 88, 88, o[0] - d / 2 + r * 0.1f, o[1] - d / 2 + r * 0.16f, d, d, alpha * 0.6f); }
        stone(colour, colour == 1 ? k % 3 : k % 11, o[0], o[1], 60 * c / 57 * size, alpha);
    }

    /** one of the painted stones: 3 of slate, 11 of shell */
    private void stone(int colour, int which, float x, float y, float d, float alpha) { pen.image("stones-" + t + ".png", (colour == 1 ? which : 3 + which) * 60, 0, 60, 60, x - d / 2, y - d / 2, d, d, alpha); }

    private void mark(Model.Screen q, int p, int kind, float c, float[] o) {
        int s = q.cells.charAt(p) - '0', which = p % 3;
        float d = 76 * c / 57;
        switch (kind) {
            case Model.RING: pen.image("ink.png", which * 76, 0, 76, 76, o[0] - d / 2, o[1] - d / 2, d, d, 1); break;
            case Model.SMALL_RING:
                if (s == 0) stone(q.ghostColour, 1, o[0], o[1], 60 * c / 57, 0.45f);
                pen.image("ink.png", (3 + which) * 76, 0, 76, 76, o[0] - d / 2, o[1] - d / 2, d, d, 1); break;
            case Model.CROSS: pen.image("ink.png", (6 + p % 2) * 76, 0, 76, 76, o[0] - d / 2, o[1] - d / 2, d, d, 1); break;
            case Model.LIBERTY: pen.circle(o[0], o[1], c * 0.2f, 0, 0xc7ffffff); pen.circle(o[0], o[1], c * 0.2f, Math.max(2.5f, c * 0.045f), 0xff5e4a2c); break;
            case Model.SQUARE: { float k = c * 0.17f; pen.box(o[0] - k, o[1] - k, k * 2, k * 2, 0, Math.max(3.4f, c * 0.068f), s == 1 ? 0xffffffff : 0xff1c1a17); break; }
            default: pen.circle(o[0], o[1], c * 0.15f, 0, 0xffc8321f);
        }
    }

    /* ---- the buttons beside it. Their places are fixed shares of the height and the width, so a tap always lands where the picture says ---- */

    private float x(float v) { return board + v * sx; }
    private float y(float v) { return v * sy; }

    private void rail(Model.Screen q) {
        if (q.face.isEmpty()) { stone(2, 4, x(47) + 9 * k, y(46) - 5 * k, 40 * k, 1); stone(1, 1, x(47) - 9 * k, y(46) + 5 * k, 40 * k, 1); }      // the app's sign: opens the app
        else {
            if (q.faceHot) pen.circle(x(47), y(46), 33 * k, 6 * k, night ? 0xffe2553e : 0xffc8321f);
            face(q.faceColour, q.face, x(47), y(46), 58 * k);
        }
        arrows(x(142), y(46), 17 * Math.max(k, 0.9f));
        if (q.seats != null) for (int i = 0; i < 2; i++) {
            float y = y(128 + i * 74), x = x(44);
            if (q.seatTurn == i + 1) pen.circle(x, y, 33 * k, 6 * k, night ? 0xffe2553e : 0xffc8321f);
            face(i + 1, q.seats[i], x, y, 58 * k);
            lid(x(131), y, q.caps[i + 1], 2 - i);
        }
        if (!q.count.isEmpty()) { String[] l = wrap(q.count, Pen.BOLD, 27, 150 * sx); for (int i = 0; i < l.length; i++) pen.text(l[i], mid, y(206) + i * 33 - (l.length - 1) * 16, Pen.BOLD, 27, Pen.CENTRE, onMatSoft); }
        if (!q.main.isEmpty()) {
            float w = 168 * sx, h = Math.min(100, 92 * sy), x = mid - w / 2, y = y(336) - h / 2;
            if (q.red) pen.box(x, y, w, h, 14, 0, red); else pen.box(x + 2, y + 2, w - 4, h - 4, 13, 4, onMat);
            label(q.main, mid, y(336), w - 18 * k, q.red ? onRed : onMat);
        }
        under(q.one, y(432)); under(q.two, y(504));
    }

    /** the way to the whole screen: the app opens there with the same thing, and nothing around it */
    private void arrows(float x, float y, float r) {
        float w = 5, a = r * 0.86f, b = r * 0.24f;
        for (int d = -1; d < 2; d += 2) {
            float u = x + d * r, v = y - d * r;
            pen.line(x + d * b, y - d * b, u, v, w, onMat); pen.line(u, v, u - d * a, v, w, onMat); pen.line(u, v, u, v + d * a, w, onMat);
            for (float[] e : new float[][]{{u, v}, {u - d * a, v}, {u, v + d * a}, {x + d * b, y - d * b}}) pen.circle(e[0], e[1], w / 2, 0, onMat);
        }
    }

    private void face(int colour, String name, float x, float y, float d) {
        pen.image("shade-" + t + ".png", 0, 0, 88, 88, x - d * 0.73f + 3, y - d * 0.73f + 5, d * 1.46f, d * 1.46f, 0.7f);
        stone(colour, 1, x, y, d, 1);
        pen.text(name.substring(0, name.offsetByCodePoints(0, 1)).toUpperCase(java.util.Locale.ROOT), x, y + d * 0.172f, Pen.BOLD, d * 0.483f, Pen.CENTRE, colour == 1 ? 0xffffffff : 0xff24221c);
    }

    /** the lid of a bowl with the stones taken so far */
    private void lid(float x, float y, int taken, int colour) {
        pen.image("lid.png", 0, 0, 98, 49, x - 49 * k, y - 23 * k, 98 * k, 49 * k, 1);
        float f = 98 * k / 92f;
        int n = Math.min(taken, 14);
        for (int i = 0; i < n; i++) {
            int row = i % 2;
            double u = ((i >> 1) - (Math.ceil(n / 2.0) - 1) / 2) * 10.4 + row * 4 + (hash(i) - .5) * 2.4, w = 18.5 + row * 7 + (hash(i + 9) - .5) * 2.4 - 23;
            stone(colour, i % 3, x + (float) u * f, y + (float) w * f, 17 * k, 1);
        }
        if (taken > 14) pen.text("×" + taken, x, y + 9 * k, Pen.BOLD, 28 * k, Pen.CENTRE, 0xffffffff);
    }

    /** the words on a button: one line, or two if one would get too small */
    private void label(String s, float x, float y, float w, int colour) {
        float z = 31;
        while (z > 27 && pen.width(s, Pen.BOLD, z) > w) z -= 1;
        String[] l = pen.width(s, Pen.BOLD, z) > w ? wrap(s, Pen.BOLD, 28, w) : new String[]{s};
        if (l.length > 1) z = 28;
        for (String i : l) while (z > 20 && pen.width(i, Pen.BOLD, z) > w) z -= 1;
        for (int i = 0; i < l.length; i++) pen.text(l[i], x, y + z * 0.36f + (i - (l.length - 1) / 2f) * z * 1.12f, Pen.BOLD, z, Pen.CENTRE, colour);
    }

    private void under(String s, float y) {
        if (s.isEmpty()) return;
        float z = 29;
        while (z > 20 && pen.width(s, Pen.BOLD, z) > W - board - 27 * k) z -= 1;
        float w = pen.width(s, Pen.BOLD, z);
        pen.text(s, mid, y + z * 0.36f, Pen.BOLD, z, Pen.CENTRE, onMat);
        pen.rect(mid - w / 2, y + z * 0.36f + 8, w, 3.4f, onMat);
    }

    /* ---- the words underneath ---- */

    private void strip(Model.Screen q) {
        pen.rect(0, board, W, h - board, paper); pen.rect(0, board, W, 2.5f, rule);
        final float LEFT = room == WHOLE ? 20 : 26, TOP = board + 2;                                    // the corners of a frame are rounder than those of the screen
        float x = LEFT, y = TOP;
        if (!q.mark.isEmpty()) { int k = "best good slow mistake blunder".indexOf(q.mark); k = k <= 0 ? 0 : k < 10 ? 1 : k < 15 ? 2 : k < 23 ? 3 : 4; pen.image("marks-" + t + ".png", k * 64, 0, 64, 64, LEFT - 3, TOP + 12, 50, 50, 1); x = LEFT + 58; }
        if (!q.title.isEmpty()) {
            float z = 34;
            while (z > 26 && pen.width(q.title, Pen.TITLE, z) > W - LEFT * 2) z -= 1;
            pen.text(q.title, LEFT, TOP + 35, Pen.TITLE, z, Pen.LEFT, ink);
            flow("", q.text, LEFT, LEFT, TOP + 41, soft, 27);
            return;
        }
        if (!q.link.isEmpty()) {
            pen.text(q.bold, LEFT, TOP + 32, Pen.BOLD, 28, Pen.LEFT, ink);
            float z = 27, a = pen.width(q.linkText, Pen.PLAIN, z), b = pen.width(q.link, Pen.BOLD, z);
            while (z > 22 && a + b > W - LEFT * 2) { z -= 1; a = pen.width(q.linkText, Pen.PLAIN, z); b = pen.width(q.link, Pen.BOLD, z); }
            pen.text(q.linkText, LEFT, TOP + 66, Pen.PLAIN, z, Pen.LEFT, soft); pen.text(q.link, LEFT + a, TOP + 66, Pen.BOLD, z, Pen.LEFT, ink); pen.rect(LEFT + a, TOP + 72.5f, b, 2.6f, ink);
            return;
        }
        flow(q.bold, q.text, x, LEFT, y + 3, ink, 29);
    }

    /** as large as fits above the cameras; if that gets too small, with shorter lines beside them as well. Too long for that, and it ends at an earlier full stop. */
    private void flow(String bold, String text, float first, float left, float top, int colour, float most) {
        for (String s = text; ; ) {
            for (float i = most * 2; i >= 23; i -= 1) {
                float z = i > most ? i - most : i;                                                      // from the largest letters down to 24 above the cameras, then the same beside them
                if (i > most && z < 24) continue;
                List<String> l = lines(bold, s, first, left, top, z, i > most ? Math.min(room.low, h) : h);
                if (l == null) continue;
                float y = top + z * 1.12f, x = first;
                for (int j = 0; j < l.size(); j++) {
                    String k = l.get(j);
                    x = j < 2 ? first : left;
                    if (j == 0 && !bold.isEmpty()) { pen.text(bold, x, y, Pen.BOLD, z, Pen.LEFT, ink); x += pen.width(bold + "  ", Pen.BOLD, z); }
                    pen.text(k, x, y, Pen.PLAIN, z, Pen.LEFT, colour); y += z * 1.24f;
                }
                return;
            }
            int cut = s.lastIndexOf(". ", s.length() - 3);
            if (cut < 0) return;
            s = s.substring(0, cut + 1);
        }
    }

    private List<String> lines(String bold, String text, float first, float left, float top, float z, float low) {
        List<String> l = new ArrayList<>();
        String[] w = text.trim().split(" +");
        int i = 0;
        for (int k = 0; i < w.length; k++) {
            float base = top + z * 1.12f + k * z * 1.24f;
            if (base + z * 0.28f > h - (room == WHOLE ? 4 : 11) || base + z * 0.24f > low) return null;
            float x = k < 2 ? first : left, end = base + z * 0.24f > room.low ? room.left : W - (room == WHOLE ? 16 : 22);
            if (k == 0 && !bold.isEmpty()) x += pen.width(bold + "  ", Pen.BOLD, z);
            StringBuilder b = new StringBuilder();
            while (i < w.length && x + pen.width(b + (b.length() > 0 ? " " : "") + w[i], Pen.PLAIN, z) <= end) { if (b.length() > 0) b.append(' '); b.append(w[i++]); }
            if (b.length() == 0 && !(k == 0 && !bold.isEmpty())) return null;
            l.add(b.toString());
        }
        return l;
    }

    private String[] wrap(String s, int font, float z, float w) {
        List<String> l = new ArrayList<>();
        String cur = "";
        for (String k : s.split(" ")) { String n = cur.isEmpty() ? k : cur + " " + k; if (!cur.isEmpty() && pen.width(n, font, z) > w) { l.add(cur); cur = k; } else cur = n; }
        l.add(cur);
        return l.toArray(new String[0]);
    }
}

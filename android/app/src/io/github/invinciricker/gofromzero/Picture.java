package io.github.invinciricker.gofromzero;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Draws the widget the way the web app looks on the same screen: the wooden board on the left, buttons on the mat beside it, words on
 * paper underneath. 748 by 720 pixels, one for one on the outside screen of a Flip 5 or 6. The two cameras cover the last 66 pixels
 * at the bottom right, so nothing that matters is put there.
 */
final class Picture {
    static final int W = 748, H = 720, BOARD = 559, CAMERA_TOP = 654, CAMERA_LEFT = 366;
    static final float DP = 2.125f;

    private final Pen pen;
    private final String t;                                    // "l" or "d": which set of images
    private final boolean night;
    private final int paper, ink, soft, onMat, onMatSoft, red, onRed, rule, wood;

    Picture(Pen pen, boolean night) {
        this.pen = pen; this.night = night; t = night ? "d" : "l";
        paper = night ? 0xff25241e : 0xfffcfbf6; ink = night ? 0xffeee9da : 0xff24221c; soft = night ? 0xffaea893 : 0xff635f50;
        onMat = night ? 0xffe4e4cf : 0xff26291a; onMatSoft = night ? 0xffb3b597 : 0xff4b5034;
        red = night ? 0xffef7a63 : 0xffbd2f1c; onRed = night ? 0xff23110d : 0xffffffff; rule = night ? 0xff553916 : 0xff8a5f29; wood = night ? 0xeb1c1004 : 0xe02c1b08;
    }

    void draw(Model.Screen q) {
        pen.image("weave-" + t + ".jpg", 0, 0, 189, 559, BOARD, 0, 189, BOARD, 1);
        pen.image("wood-" + t + ".jpg", 0, 0, 559, 559, 0, 0, BOARD, BOARD, 1);
        for (int i = 0; i < 9; i++) pen.rect(BOARD + i * 2, 0, 2, BOARD, (int) (62 * Math.pow(1 - i / 9f, 2)) << 24 | (night ? 0 : 0x2e2c12));      // the board stands a little above the mat
        pen.rect(BOARD - 2, 0, 2, BOARD, rule);
        board(q); rail(q); strip(q);
    }

    /* ---- the board ---- */

    private static double hash(int n) { int k = n + 0x6D2B79F5; k = (k ^ k >>> 15) * (1 | k); k = k + (k ^ k >>> 7) * (61 | k) ^ k; return ((k ^ k >>> 14) & 0xffffffffL) / 4294967296.0; }

    private void board(Model.Screen q) {
        int n = q.n, x0 = 0, y0 = 0, x1 = n - 1, y1 = n - 1;
        if (q.crop != null) { x0 = q.crop[0]; y0 = q.crop[1]; x1 = q.crop[2]; y1 = q.crop[3]; }
        float c = BOARD / (x1 - x0 + 1.8f), m = 0.9f * c, lw = Math.max(1, c * 0.026f);
        for (int i = x0; i <= x1; i++) line(at(m, c, i - x0), y0 > 0 ? 0 : at(m, c, 0) - lw, at(m, c, i - x0), y1 < n - 1 ? BOARD : at(m, c, y1 - y0) + lw, i == 0 || i == n - 1 ? lw * 1.9f : lw);
        for (int i = y0; i <= y1; i++) line(x0 > 0 ? 0 : at(m, c, 0) - lw, at(m, c, i - y0), x1 < n - 1 ? BOARD : at(m, c, x1 - x0) + lw, at(m, c, i - y0), i == 0 || i == n - 1 ? lw * 1.9f : lw);
        int[] st = n == 9 ? new int[]{2, 4, 6} : n == 13 ? new int[]{3, 6, 9} : n == 19 ? new int[]{3, 9, 15} : n == 7 ? new int[]{3} : new int[0];
        for (int i : st) for (int j : st) {
            if (n == 9 && (i == 4) != (j == 4) || n == 13 && (i == 6) != (j == 6) || i < x0 || i > x1 || j < y0 || j > y1) continue;
            pen.circle(at(m, c, i - x0), at(m, c, j - y0), Math.max(4.2f, c * 0.095f), 0, wood);
        }
        float fs = Math.max(20, Math.min(27, c * 0.3f)) * (n > 13 ? 0.8f : 1);
        int fc = night ? 0xcc1c1004 : 0xd14a2e0e;
        if (n < 19 || q.crop != null) {
            for (int i = x0; i <= x1; i++) pen.text(String.valueOf(Board.COLS.charAt(i)), at(m, c, i - x0), BOARD - m * 0.3f + fs * 0.36f, Pen.BOLD, fs, Pen.CENTRE, fc);
            for (int j = y0; j <= y1; j++) pen.text(String.valueOf(n - j), m * 0.3f, at(m, c, j - y0) + fs * 0.36f, Pen.BOLD, fs, Pen.CENTRE, fc);
        }
        for (int[] z : q.zones) if (seen(z[0], n, x0, y0, x1, y1)) stone(q, z[0], z[1], c, m, x0, y0, 0.42f, 0.92f, false);
        for (int p = 0; p < q.cells.length(); p++) if (q.cells.charAt(p) != '0' && seen(p, n, x0, y0, x1, y1)) shade(p, n, c, m, x0, y0);
        for (int p = 0; p < q.cells.length(); p++) if (q.cells.charAt(p) != '0' && seen(p, n, x0, y0, x1, y1)) stone(q, p, q.cells.charAt(p) - '0', c, m, x0, y0, 1, 1, true);
        if (q.ghost >= 0) {
            float u = at(m, c, q.ghost % n - x0), w = at(m, c, q.ghost / n - y0), k = c * 0.55f;
            int cross = 0xb3c8321f;
            pen.line(0, w, u - k, w, 3, cross); pen.line(u + k, w, BOARD - 2, w, 3, cross); pen.line(u, 0, u, w - k, 3, cross); pen.line(u, w + k, u, BOARD, 3, cross);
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

    /* ---- the buttons beside it. Their places are fixed, so a tap always lands where the picture says ---- */

    static final float MID = BOARD + (W - BOARD) / 2f + 1, MAIN_Y = 336, ONE_Y = 432, TWO_Y = 504;

    private void rail(Model.Screen q) {
        stone(2, 4, BOARD + 60, 40, 40, 1); stone(1, 1, BOARD + 42, 50, 40, 1);                                                   // the app's sign: opens the app
        if (!q.face.isEmpty()) {
            float x = BOARD + 142, y = 46;
            if (q.faceHot) pen.circle(x, y, 33, 6, night ? 0xffe2553e : 0xffc8321f);
            face(q.faceColour, q.face, x, y, 58);
        }
        if (q.seats != null) for (int i = 0; i < 2; i++) {
            float y = 128 + i * 74, x = BOARD + 44;
            if (q.seatTurn == i + 1) pen.circle(x, y, 33, 6, night ? 0xffe2553e : 0xffc8321f);
            face(i + 1, q.seats[i], x, y, 58);
            lid(BOARD + 131, y, q.caps[i + 1], 2 - i);
        }
        if (!q.count.isEmpty()) { String[] l = wrap(q.count, Pen.BOLD, 27, 150); for (int i = 0; i < l.length; i++) pen.text(l[i], MID, 206 + i * 33 - (l.length - 1) * 16, Pen.BOLD, 27, Pen.CENTRE, onMatSoft); }
        if (!q.main.isEmpty()) {
            float w = 168, h = 92, x = MID - w / 2, y = MAIN_Y - h / 2;
            if (q.red) pen.box(x, y, w, h, 14, 0, red); else pen.box(x + 2, y + 2, w - 4, h - 4, 13, 4, onMat);
            label(q.main, MID, MAIN_Y, w - 18, q.red ? onRed : onMat);
        }
        under(q.one, ONE_Y); under(q.two, TWO_Y);
    }

    private void face(int colour, String name, float x, float y, float d) {
        pen.image("shade-" + t + ".png", 0, 0, 88, 88, x - d * 0.73f + 3, y - d * 0.73f + 5, d * 1.46f, d * 1.46f, 0.7f);
        stone(colour, 1, x, y, d, 1);
        pen.text(name.substring(0, name.offsetByCodePoints(0, 1)).toUpperCase(java.util.Locale.ROOT), x, y + 10, Pen.BOLD, 28, Pen.CENTRE, colour == 1 ? 0xffffffff : 0xff24221c);
    }

    /** the lid of a bowl with the stones taken so far */
    private void lid(float x, float y, int taken, int colour) {
        pen.image("lid.png", 0, 0, 98, 49, x - 49, y - 23, 98, 49, 1);
        float f = 98 / 92f;
        int k = Math.min(taken, 14);
        for (int i = 0; i < k; i++) {
            int row = i % 2;
            double u = ((i >> 1) - (Math.ceil(k / 2.0) - 1) / 2) * 10.4 + row * 4 + (hash(i) - .5) * 2.4, w = 18.5 + row * 7 + (hash(i + 9) - .5) * 2.4 - 23;
            stone(colour, i % 3, x + (float) u * f, y + (float) w * f, 17, 1);
        }
        if (taken > 14) pen.text("×" + taken, x, y + 9, Pen.BOLD, 28, Pen.CENTRE, 0xffffffff);
    }

    /** the words on a button: one line, or two if one would get too small */
    private void label(String s, float x, float y, float w, int colour) {
        float z = 31;
        while (z > 27 && pen.width(s, Pen.BOLD, z) > w) z -= 1;
        String[] l = pen.width(s, Pen.BOLD, z) > w ? wrap(s, Pen.BOLD, 28, w) : new String[]{s};
        if (l.length > 1) z = 28;
        for (String k : l) while (z > 22 && pen.width(k, Pen.BOLD, z) > w) z -= 1;
        for (int i = 0; i < l.length; i++) pen.text(l[i], x, y + z * 0.36f + (i - (l.length - 1) / 2f) * z * 1.12f, Pen.BOLD, z, Pen.CENTRE, colour);
    }

    private void under(String s, float y) {
        if (s.isEmpty()) return;
        float z = 29;
        while (z > 22 && pen.width(s, Pen.BOLD, z) > 162) z -= 1;
        float w = pen.width(s, Pen.BOLD, z);
        pen.text(s, MID, y + z * 0.36f, Pen.BOLD, z, Pen.CENTRE, onMat);
        pen.rect(MID - w / 2, y + z * 0.36f + 8, w, 3.4f, onMat);
    }

    /* ---- the words underneath ---- */

    private static final float LEFT = 20, TOP = BOARD + 2;

    private void strip(Model.Screen q) {
        pen.rect(0, BOARD, W, H - BOARD, paper); pen.rect(0, BOARD, W, 2.5f, rule);
        float x = LEFT, y = TOP;
        if (!q.mark.isEmpty()) { int k = "best good slow mistake blunder".indexOf(q.mark); k = k <= 0 ? 0 : k < 10 ? 1 : k < 15 ? 2 : k < 23 ? 3 : 4; pen.image("marks-" + t + ".png", k * 64, 0, 64, 64, 17, TOP + 12, 50, 50, 1); x = 78; }
        if (!q.title.isEmpty()) {
            float z = 36;
            while (z > 26 && pen.width(q.title, Pen.TITLE, z) > W - LEFT * 2) z -= 1;
            pen.text(q.title, LEFT, TOP + 39, Pen.TITLE, z, Pen.LEFT, ink);
            flow("", q.text, LEFT, LEFT, TOP + 47, soft, 27);
            return;
        }
        if (!q.link.isEmpty()) {
            pen.text(q.bold, LEFT, TOP + 36, Pen.BOLD, 29, Pen.LEFT, ink);
            float z = 27, a = pen.width(q.linkText, Pen.PLAIN, z), b = pen.width(q.link, Pen.BOLD, z);
            while (z > 22 && a + b > W - LEFT * 2) { z -= 1; a = pen.width(q.linkText, Pen.PLAIN, z); b = pen.width(q.link, Pen.BOLD, z); }
            pen.text(q.linkText, LEFT, TOP + 73, Pen.PLAIN, z, Pen.LEFT, soft); pen.text(q.link, LEFT + a, TOP + 73, Pen.BOLD, z, Pen.LEFT, ink); pen.rect(LEFT + a, TOP + 80, b, 2.6f, ink);
            return;
        }
        flow(q.bold, q.text, x, LEFT, y + 3, ink, 29);
    }

    /** as large as fits: full lines above the cameras, a shorter one beside them. Too long for that, and it ends at an earlier full stop. */
    private void flow(String bold, String text, float first, float left, float top, int colour, float most) {
        for (String s = text; ; ) {
            for (float z = most; z >= 23; z -= 1) {
                List<String> l = lines(bold, s, first, left, top, z);
                if (l == null) continue;
                float y = top + z * 1.12f, x = first;
                for (int i = 0; i < l.size(); i++) {
                    String k = l.get(i);
                    x = i < 2 ? first : left;
                    if (i == 0 && !bold.isEmpty()) { pen.text(bold, x, y, Pen.BOLD, z, Pen.LEFT, ink); x += pen.width(bold + "  ", Pen.BOLD, z); }
                    pen.text(k, x, y, Pen.PLAIN, z, Pen.LEFT, colour); y += z * 1.24f;
                }
                return;
            }
            int cut = s.lastIndexOf(". ", s.length() - 3);
            if (cut < 0) return;
            s = s.substring(0, cut + 1);
        }
    }

    private List<String> lines(String bold, String text, float first, float left, float top, float z) {
        List<String> l = new ArrayList<>();
        String[] w = text.trim().split(" +");
        int i = 0;
        for (int k = 0; i < w.length; k++) {
            float base = top + z * 1.12f + k * z * 1.24f;
            if (base + z * 0.28f > H - 4) return null;
            float x = k < 2 ? first : left, end = base + z * 0.24f > CAMERA_TOP ? CAMERA_LEFT : W - 16;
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

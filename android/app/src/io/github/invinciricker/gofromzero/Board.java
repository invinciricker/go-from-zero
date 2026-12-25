package io.github.invinciricker.gofromzero;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** The rules of Go, the same as in the web app's go-core.js. Points are numbered row by row from the top left. */
final class Board {
    static final String COLS = "ABCDEFGHJKLMNOPQRST";
    static final int PASS = -1;

    final int n;
    int[] c;                     // 0 empty, 1 black, 2 white
    int ko = -2;                 // the point that may not be taken back at once
    final int[] caps = new int[3];

    Board(int n) { this.n = n; c = new int[n * n]; }

    Board(int n, String cells) { this(n); for (int i = 0; i < c.length && i < cells.length(); i++) c[i] = cells.charAt(i) - '0'; }

    Board copy() { Board b = new Board(n); b.c = c.clone(); b.ko = ko; System.arraycopy(caps, 0, b.caps, 0, 3); return b; }

    String name(int p) { return p < 0 ? "pass" : "" + COLS.charAt(p % n) + (n - p / n); }

    int[] near(int p) {
        int x = p % n, y = p / n, k = 0;
        int[] r = new int[4];
        if (y > 0) r[k++] = p - n;
        if (x > 0) r[k++] = p - 1;
        if (x < n - 1) r[k++] = p + 1;
        if (y < n - 1) r[k++] = p + n;
        return Arrays.copyOf(r, k);
    }

    List<Integer> chain(int p) {
        List<Integer> st = new ArrayList<>();
        boolean[] seen = new boolean[c.length];
        st.add(p); seen[p] = true;
        for (int i = 0; i < st.size(); i++) for (int q : near(st.get(i))) if (!seen[q] && c[q] == c[p]) { seen[q] = true; st.add(q); }
        return st;
    }

    int liberties(int p) {
        boolean[] seen = new boolean[c.length];
        int k = 0;
        for (int s : chain(p)) for (int q : near(s)) if (c[q] == 0 && !seen[q]) { seen[q] = true; k++; }
        return k;
    }

    /** why a move isn't allowed, or "" when it is */
    String illegal(int p, int col) {
        if (p == PASS) return "";
        if (c[p] != 0) return "occupied";
        if (p == ko) return "ko";
        for (int q : near(p)) if (c[q] == 0) return "";
        for (int q : near(p)) { int k = liberties(q); if (c[q] == 3 - col && k == 1) return ""; if (c[q] == col && k > 1) return ""; }
        return "suicide";
    }

    void play(int p, int col) {
        ko = -2;
        if (p == PASS) return;
        c[p] = col;
        int taken = 0, one = -2;
        for (int q : near(p)) if (c[q] == 3 - col && liberties(q) == 0) for (int s : chain(q)) { c[s] = 0; taken++; one = s; }
        if (taken == 1 && chain(p).size() == 1 && liberties(p) == 1) ko = one;
        caps[col] += taken;
    }

    String key() { StringBuilder b = new StringBuilder(); for (int v : c) b.append(v); return b.toString(); }

    /* two letters for a move, "zz" for a pass */
    String code(int p) { return p < 0 ? "zz" : "" + (char) ('a' + p % n) + (char) ('a' + p / n); }
    int move(String moves, int k) { String m = moves.substring(k * 2, k * 2 + 2); return m.equals("zz") ? PASS : m.charAt(0) - 'a' + (m.charAt(1) - 'a') * n; }

    private static final int[][] STARS_9 = {{2, 6}, {6, 2}, {6, 6}, {2, 2}, {4, 4}}, STARS_13 = {{3, 9}, {9, 3}, {9, 9}, {3, 3}, {6, 6}, {3, 6}, {9, 6}, {6, 3}, {6, 9}},
            STARS_19 = {{3, 15}, {15, 3}, {15, 15}, {3, 3}, {9, 9}, {3, 9}, {15, 9}, {9, 3}, {9, 15}};

    /** a two-player game after its first k moves */
    static Board of(int n, int extra, int first, String moves, int k) {
        Board b = new Board(n);
        int[][] st = n == 9 ? STARS_9 : n == 13 ? STARS_13 : STARS_19;
        if (extra > 1) for (int i = 0; i < extra && i < st.length; i++) b.c[st[i][0] + st[i][1] * n] = 1;
        int col = first;
        for (int i = 0; i < k; i++) { b.play(b.move(moves, i), col); col = 3 - col; }
        return b;
    }
}

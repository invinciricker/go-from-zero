package io.github.invinciricker.gofromzero;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Just enough JSON. Objects become maps, lists become lists, numbers are Long or Double. */
final class Json {
    private final String s;
    private int i;

    private Json(String s) { this.s = s; }

    static Object read(String s) {
        Json j = new Json(s);
        Object o = j.value();
        j.space();
        if (j.i < s.length()) throw new IllegalArgumentException("more after the end at " + j.i);
        return o;
    }

    private void space() { while (i < s.length() && s.charAt(i) <= ' ') i++; }

    private char next() { if (i >= s.length()) throw new IllegalArgumentException("cut short"); return s.charAt(i); }

    private Object value() {
        space();
        char c = next();
        if (c == '{') {
            Map<String, Object> m = new LinkedHashMap<>();
            i++; space();
            if (next() == '}') { i++; return m; }
            while (true) {
                space();
                if (next() != '"') throw bad();
                String k = string();
                space();
                if (next() != ':') throw bad();
                i++;
                m.put(k, value());
                space();
                char e = next(); i++;
                if (e == '}') return m;
                if (e != ',') throw bad();
            }
        }
        if (c == '[') {
            List<Object> l = new ArrayList<>();
            i++; space();
            if (next() == ']') { i++; return l; }
            while (true) {
                l.add(value());
                space();
                char e = next(); i++;
                if (e == ']') return l;
                if (e != ',') throw bad();
            }
        }
        if (c == '"') return string();
        if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
        if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
        if (s.startsWith("null", i)) { i += 4; return null; }
        int from = i;
        while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
        if (i == from) throw bad();
        String n = s.substring(from, i);
        try { return Long.valueOf(n); } catch (NumberFormatException e) { return Double.valueOf(n); }
    }

    private IllegalArgumentException bad() { return new IllegalArgumentException("not JSON at " + i); }

    private String string() {
        StringBuilder b = new StringBuilder();
        i++;
        while (true) {
            char c = next(); i++;
            if (c == '"') return b.toString();
            if (c != '\\') { b.append(c); continue; }
            c = next(); i++;
            switch (c) {
                case 'n': b.append('\n'); break;
                case 't': b.append('\t'); break;
                case 'r': b.append('\r'); break;
                case 'b': b.append('\b'); break;
                case 'f': b.append('\f'); break;
                case 'u':
                    if (i + 4 > s.length()) throw bad();
                    b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break;
                default: b.append(c);
            }
        }
    }

    static String write(Object o) { StringBuilder b = new StringBuilder(); write(o, b); return b.toString(); }

    private static void write(Object o, StringBuilder b) {
        if (o == null) b.append("null");
        else if (o instanceof Map) {
            b.append('{');
            boolean first = true;
            for (Map.Entry<?, ?> e : ((Map<?, ?>) o).entrySet()) {
                if (!first) b.append(',');
                first = false;
                quote(String.valueOf(e.getKey()), b);
                b.append(':');
                write(e.getValue(), b);
            }
            b.append('}');
        } else if (o instanceof Iterable) {
            b.append('[');
            boolean first = true;
            for (Object x : (Iterable<?>) o) { if (!first) b.append(','); first = false; write(x, b); }
            b.append(']');
        } else if (o instanceof Double) {
            double d = (Double) o;
            if (d == Math.rint(d) && Math.abs(d) < 1e15) b.append((long) d); else b.append(d);
        } else if (o instanceof Number || o instanceof Boolean) b.append(o);
        else quote(o.toString(), b);
    }

    private static void quote(String s, StringBuilder b) {
        b.append('"');
        for (int k = 0; k < s.length(); k++) {
            char c = s.charAt(k);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < ' ' || c == '\u2028' || c == '\u2029') b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        b.append('"');
    }

    /* reading without surprises: whatever is missing or of the wrong kind counts as empty */
    @SuppressWarnings("unchecked")
    static Map<String, Object> map(Object o) { return o instanceof Map ? (Map<String, Object>) o : new LinkedHashMap<>(); }
    static Map<String, Object> map(Map<String, Object> m, String k) { return map(m.get(k)); }
    @SuppressWarnings("unchecked")
    static List<Object> list(Object o) { return o instanceof List ? (List<Object>) o : new ArrayList<>(); }
    static String str(Map<String, Object> m, String k) { Object o = m.get(k); return o instanceof String ? (String) o : ""; }
    static long num(Map<String, Object> m, String k) { return num(m.get(k)); }
    static long num(Object o) { return o instanceof Number ? ((Number) o).longValue() : 0; }
    /** the map kept under a key, made if it isn't there yet */
    static Map<String, Object> make(Map<String, Object> m, String k) {
        Object o = m.get(k);
        if (o instanceof Map) return map(o);
        Map<String, Object> n = new LinkedHashMap<>();
        m.put(k, n);
        return n;
    }
    static Map<String, Object> copy(Map<String, Object> m) { return map(read(write(m))); }
}

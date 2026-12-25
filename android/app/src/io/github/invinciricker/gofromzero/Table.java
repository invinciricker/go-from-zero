package io.github.invinciricker.gofromzero;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Keeps the widget in step with the shared table, the way table.js does in the web app: hand in what was done here, take in what the
 * others did. Every change says which revision it was made on, so nobody's move can be overwritten.
 */
final class Table {
    static final String ADDRESS = "https://lowazqfccvzciuennado.supabase.co/rest/v1/rpc/gz_sync";
    static final String KEY = "sb_publishable_C-m7k_iE0tK_LZTv1zzJLw_TrJztbU3";                  // the public key, the same one the page uses

    private Table() { }

    /** what to send, or null when this phone doesn't sit at a table */
    static Map<String, Object> request(Model m) {
        String code = Json.str(m.s, "code"), me = "person/" + m.me();
        if (code.isEmpty()) return null;
        List<Object> put = new ArrayList<>();
        Map<String, Object> mine = m.doc(me), out = Json.map(m.s, "out"), puz = Json.map(out, "puz");
        boolean known = Json.map(mine, "d").containsKey("done");
        if (known && !puz.isEmpty()) {
            Map<String, Object> d = Json.copy(Json.map(mine, "d"));
            Model.newer(Json.make(d, "puz"), puz);
            put.add(item("person", m.me(), Json.num(mine, "r"), d));
        }
        for (Map.Entry<String, Object> e : Json.map(out, "match").entrySet()) put.add(item("match", e.getKey(), Json.num(m.doc("match/" + e.getKey()), "r"), Json.copy(Json.map(e.getValue()))));
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("p_code", code); r.put("p_since", known || m.me().isEmpty() ? Json.num(m.s, "rev") : 0L); r.put("p_put", put); r.put("p_make", false);
        return r;
    }

    private static Map<String, Object> item(String kind, String id, long base, Map<String, Object> data) {
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("kind", kind); o.put("id", id); o.put("base", base); o.put("data", data);
        return o;
    }

    /** takes in the answer. True when it is worth asking again at once, because somebody else had just changed the same record. */
    static boolean answer(Model m, Map<String, Object> asked, String reply) {
        Map<String, Object> r = Json.map(Json.read(reply));
        if (!Json.str(m.s, "code").equals(Json.str(asked, "p_code"))) return true;                 // another table was chosen while this one was asked
        if (Boolean.TRUE.equals(r.get("none")) || Boolean.TRUE.equals(r.get("full"))) { m.s.put("gone", true); return false; }
        if (!(r.get("rev") instanceof Number)) throw new IllegalArgumentException("not an answer");
        m.s.remove("gone");
        Map<String, Object> docs = Json.make(m.s, "docs"), out = Json.make(m.s, "out"), puz = Json.make(out, "puz"), match = Json.make(out, "match"), done = Json.map(r, "done");
        List<Object> refused = Json.list(r.get("refused"));
        for (Object x : Json.list(asked.get("p_put"))) {
            Map<String, Object> p = Json.map(x), d = Json.map(p, "data");
            String kind = Json.str(p, "kind"), id = Json.str(p, "id"), key = kind + "/" + id;
            boolean took = done.containsKey(key);
            if (!took && !refused.contains(key)) continue;
            if (took) docs.put(key, entry(Json.num(done, key), d));
            if (kind.equals("match")) { if (Json.str(Json.map(match, id), "moves").equals(Json.str(d, "moves"))) match.remove(id); }
            else {
                if (!took) Model.newer(Json.make(Json.make(m.s, "mine"), "puz"), puz);                 // no room for it up there: keep it on this phone
                for (Map.Entry<String, Object> e : Json.map(d, "puz").entrySet()) if (puz.containsKey(e.getKey()) && Json.num(Json.map(puz, e.getKey()), "t") <= Json.num(Json.map(e.getValue()), "t")) puz.remove(e.getKey());
            }
        }
        boolean again = false;
        for (Object x : Json.list(r.get("docs"))) {
            Map<String, Object> d = Json.map(x);
            String kind = Json.str(d, "kind"), id = Json.str(d, "id"), key = kind + "/" + id;
            if (d.get("data") == null) { docs.remove(key); if (kind.equals("match")) { match.remove(id); Json.make(m.s, "games").remove(id); } continue; }
            Map<String, Object> data = Json.map(d, "data");
            if (kind.equals("person")) {
                if (id.equals(m.me())) { docs.put(key, entry(Json.num(d, "rev"), data)); again = !puz.isEmpty(); }
                else { Map<String, Object> n = new LinkedHashMap<>(); n.put("name", Json.str(data, "name")); docs.put(key, entry(Json.num(d, "rev"), n)); }      // of the others only the name is needed
                continue;
            }
            String before = Json.str(Json.map(docs, key).containsKey("d") ? Json.map(Json.map(docs, key), "d") : new LinkedHashMap<>(), "moves"), now = Json.str(data, "moves");
            if (match.containsKey(id)) { if (!Json.str(Json.map(match, id), "moves").equals(now)) m.v.put("note", "changed"); match.remove(id); }
            else if (!before.equals(now) && Json.str(m.v, "note").equals("changed")) m.v.put("note", "");
            if (!before.equals(now)) { if (m.mode().equals("game")) m.v.put("aim", -1L); Map<String, Object> g = Json.map(Json.map(m.s, "games"), id); if (Json.num(g, "t") <= Json.num(data, "t")) Json.make(m.s, "games").remove(id); }
            docs.put(key, entry(Json.num(d, "rev"), data));
        }
        m.s.put("rev", Json.num(r, "rev"));
        m.s.put("asked", m.now);
        if (match.isEmpty() && Json.str(m.v, "note").equals("offline")) m.v.put("note", "");
        return again;
    }

    private static Map<String, Object> entry(long rev, Map<String, Object> d) { Map<String, Object> o = new LinkedHashMap<>(); o.put("r", rev); o.put("d", d); return o; }
}

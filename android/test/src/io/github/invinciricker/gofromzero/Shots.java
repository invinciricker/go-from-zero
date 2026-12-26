package io.github.invinciricker.gofromzero;

import java.io.File; import javax.imageio.ImageIO;

/** The pictures of the widget that are shown elsewhere: on the web page (aiming at a point) and in the phone's list of widgets (a puzzle). */
final class Shots {
    public static void main(String[] a) throws Exception {
        for (boolean fr : new boolean[]{false, true}) {
            Model m = Look.table(fr, 4); Look.open(m, "z1daef4de5"); save(m, "preview", fr); m.tap(Look.at(9, "G3")); save(m, "page", fr);
        }
    }
    static void save(Model m, String name, boolean fr) throws Exception { AwtPen p = new AwtPen(); new Picture(p, false, Picture.WHOLE).draw(m.screen()); ImageIO.write(p.out, "png", new File(AwtPen.OUT + name + (fr ? "_fr" : "_en") + ".png")); }
}

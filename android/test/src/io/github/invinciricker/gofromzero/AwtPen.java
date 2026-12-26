package io.github.invinciricker.gofromzero;

import java.awt.*; import java.awt.font.FontRenderContext; import java.awt.geom.*; import java.awt.image.BufferedImage; import java.io.File; import java.util.HashMap; import java.util.Map; import javax.imageio.ImageIO;

/** The same drawing on a computer screen, for looking at the widget without a phone. */
final class AwtPen implements Pen {
    static final String ASSETS = System.getProperty("assets") + "/", OUT = System.getProperty("out") + "/";
    static final Map<String, BufferedImage> IM = new HashMap<>(); static final Font[] F = new Font[3];
    static { try { F[0] = Font.createFont(Font.TRUETYPE_FONT, new File(ASSETS + "fonts/ZenMaruGothic-Medium.ttf")); F[1] = Font.createFont(Font.TRUETYPE_FONT, new File(ASSETS + "fonts/ZenMaruGothic-Bold.ttf")); F[2] = Font.createFont(Font.TRUETYPE_FONT, new File(ASSETS + "fonts/KiwiMaru-Medium.ttf")); } catch (Exception e) { throw new RuntimeException(e); } }
    static final FontRenderContext CTX = new FontRenderContext(null, true, true);
    final BufferedImage out; final Graphics2D g;
    AwtPen() { this(720); }
    AwtPen(int h) { out = new BufferedImage(Picture.W, h, BufferedImage.TYPE_INT_RGB); g = out.createGraphics(); g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON); g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON); g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON); g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC); g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE); }
    static BufferedImage load(String n) { return IM.computeIfAbsent(n, k -> { try { return ImageIO.read(new File(ASSETS + "art/" + k)); } catch (Exception e) { throw new RuntimeException(k, e); } }); }
    void colour(int c) { g.setColor(new Color(c, true)); }
    public void image(String name, int sx, int sy, int sw, int sh, float x, float y, float w, float h, float a) { Composite o = g.getComposite(); g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, Math.min(1, a))); BufferedImage im = load(name).getSubimage(sx, sy, sw, sh); AffineTransform t = new AffineTransform(w / sw, 0, 0, h / sh, x, y); g.drawImage(im, t, null); g.setComposite(o); }
    public void rect(float x, float y, float w, float h, int c) { colour(c); g.fill(new Rectangle2D.Float(x, y, w, h)); }
    public void box(float x, float y, float w, float h, float r, float s, int c) { colour(c); Shape b = new RoundRectangle2D.Float(x, y, w, h, r * 2, r * 2); if (s == 0) g.fill(b); else { g.setStroke(new BasicStroke(s)); g.draw(b); } }
    public void circle(float x, float y, float r, float s, int c) { colour(c); Shape b = new Ellipse2D.Float(x - r, y - r, r * 2, r * 2); if (s == 0) g.fill(b); else { g.setStroke(new BasicStroke(s)); g.draw(b); } }
    public void line(float a, float b, float c, float d, float w, int k) { colour(k); g.setStroke(new BasicStroke(w, BasicStroke.CAP_BUTT, BasicStroke.JOIN_MITER)); g.draw(new Line2D.Float(a, b, c, d)); }
    public void text(String s, float x, float y, int f, float z, int al, int c) { if (s.isEmpty()) return; colour(c); Font k = F[f].deriveFont(z); g.fill(k.createGlyphVector(CTX, s).getOutline(al == CENTRE ? x - width(s, f, z) / 2 : x, y)); }
    public float width(String s, int f, float z) { return s.isEmpty() ? 0 : (float) F[f].deriveFont(z).getStringBounds(s, CTX).getWidth(); }
}

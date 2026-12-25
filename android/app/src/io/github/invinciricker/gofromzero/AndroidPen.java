package io.github.invinciricker.gofromzero;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Typeface;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Draws on an Android canvas, with the images and fonts that came with the app. */
final class AndroidPen implements Pen {
    private static final Map<String, Bitmap> IMAGES = new HashMap<>();
    private static Typeface[] fonts;

    private final Context c;
    private final Canvas canvas;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    private final Rect from = new Rect();
    private final RectF to = new RectF();

    AndroidPen(Context c, Canvas canvas) {
        this.c = c; this.canvas = canvas;
        if (fonts == null) fonts = new Typeface[]{font("ZenMaruGothic-Medium"), font("ZenMaruGothic-Bold"), font("KiwiMaru-Medium")};
    }

    private Typeface font(String name) { return Typeface.createFromAsset(c.getAssets(), "fonts/" + name + ".ttf"); }

    private Bitmap load(String name) {
        Bitmap b = IMAGES.get(name);
        if (b != null) return b;
        try (InputStream in = c.getAssets().open("art/" + name)) { b = BitmapFactory.decodeStream(in); } catch (IOException e) { throw new IllegalStateException(name, e); }
        IMAGES.put(name, b);
        return b;
    }

    @Override public void image(String name, int sx, int sy, int sw, int sh, float x, float y, float w, float h, float alpha) {
        from.set(sx, sy, sx + sw, sy + sh); to.set(x, y, x + w, y + h);
        p.setStyle(Paint.Style.FILL); p.setColor(0xff000000); p.setAlpha(Math.round(Math.min(1, alpha) * 255));
        canvas.drawBitmap(load(name), from, to, p);
    }

    private Paint with(int colour, float stroke) {
        p.setColor(colour); p.setStyle(stroke > 0 ? Paint.Style.STROKE : Paint.Style.FILL); p.setStrokeWidth(stroke);
        return p;
    }

    @Override public void rect(float x, float y, float w, float h, int colour) { canvas.drawRect(x, y, x + w, y + h, with(colour, 0)); }
    @Override public void box(float x, float y, float w, float h, float r, float stroke, int colour) { canvas.drawRoundRect(x, y, x + w, y + h, r, r, with(colour, stroke)); }
    @Override public void circle(float x, float y, float r, float stroke, int colour) { canvas.drawCircle(x, y, r, with(colour, stroke)); }
    @Override public void line(float x1, float y1, float x2, float y2, float w, int colour) { canvas.drawLine(x1, y1, x2, y2, with(colour, w)); }

    @Override public void text(String s, float x, float baseline, int font, float size, int align, int colour) {
        if (s.isEmpty()) return;
        with(colour, 0); p.setTypeface(fonts[font]); p.setTextSize(size);
        canvas.drawText(s, align == CENTRE ? x - p.measureText(s) / 2 : x, baseline, p);
    }

    @Override public float width(String s, int font, float size) { p.setTypeface(fonts[font]); p.setTextSize(size); return s.isEmpty() ? 0 : p.measureText(s); }
}

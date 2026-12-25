package io.github.invinciricker.gofromzero;

/** The few things needed to draw the widget. AndroidPen does it on the phone. Lengths are in pixels of a 748 by 720 picture. */
interface Pen {
    int PLAIN = 0, BOLD = 1, TITLE = 2;                      // Zen Maru Gothic Medium and Bold, Kiwi Maru Medium
    int LEFT = 0, CENTRE = 1;

    /** a piece of an image, placed in a rectangle */
    void image(String name, int sx, int sy, int sw, int sh, float x, float y, float w, float h, float alpha);
    void rect(float x, float y, float w, float h, int colour);
    /** a rounded box; stroke 0 fills it */
    void box(float x, float y, float w, float h, float r, float stroke, int colour);
    void circle(float x, float y, float r, float stroke, int colour);
    void line(float x1, float y1, float x2, float y2, float w, int colour);
    void text(String s, float x, float baseline, int font, float size, int align, int colour);
    float width(String s, int font, float size);
}

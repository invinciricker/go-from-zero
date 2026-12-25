#!/usr/bin/env python3
"""Writes app/res/layout/widget.xml: the widget's picture and, over it, the areas that can be tapped.
The numbers are the same ones Picture.java draws with (748 by 720: board 559, rail 189, strip 161)."""
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app', 'res', 'layout', 'widget.xml')
W, H = 'android:layout_width', 'android:layout_height'
ROW = f'{W}="match_parent" {H}="0dp"'                       # a share of the height
COL = f'{W}="0dp" {H}="match_parent"'                       # a share of the width
LAY = f'{H}="0dp" {W}="match_parent"'
share = lambda w: f'android:layout_weight="{w}"'

def points(pad):
    out = []
    for y in range(9):
        out.append(f'{pad}<LinearLayout {ROW} {share(1)} android:baselineAligned="false" android:orientation="horizontal">')
        out.append(f'{pad}    <FrameLayout {COL} {share(0.4)} />')
        for x in range(9):
            out.append(f'{pad}    <FrameLayout android:id="@+id/p{y * 9 + x}" {COL} {share(1)} android:contentDescription="{"ABCDEFGHJ"[x]}{9 - y}" />')
        out.append(f'{pad}    <FrameLayout {COL} {share(0.4)} />')
        out.append(f'{pad}</LinearLayout>')
    return '\n'.join(out)

XML = f'''<?xml version="1.0" encoding="utf-8"?>
<!-- Made by android/tools/layout.py. One picture, and over it invisible areas to tap. All sizes are shares of 748 by 720 like in Picture.java, so they match the picture at any size. -->
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android" android:id="@android:id/background" {W}="match_parent" {H}="match_parent" android:background="@color/mat">

    <ImageView android:id="@+id/picture" {W}="match_parent" {H}="match_parent" android:scaleType="fitXY" />

    <LinearLayout {W}="match_parent" {H}="match_parent" android:orientation="vertical">

        <LinearLayout {ROW} {share(559)} android:baselineAligned="false" android:orientation="horizontal">

            <FrameLayout {COL} {share(559)}>
                <FrameLayout android:id="@+id/board" {W}="match_parent" {H}="match_parent" />
                <LinearLayout android:id="@+id/points" {W}="match_parent" {H}="match_parent" android:orientation="vertical" android:visibility="gone">
                    <FrameLayout {LAY} {share(0.4)} />
{points(' ' * 20)}
                    <FrameLayout {LAY} {share(0.4)} />
                </LinearLayout>
            </FrameLayout>

            <LinearLayout {COL} {share(189)} android:orientation="vertical">
                <LinearLayout {ROW} {share(92)} android:baselineAligned="false" android:orientation="horizontal">
                    <FrameLayout android:id="@+id/logo" {COL} {share(1)} />
                    <FrameLayout android:id="@+id/face" {COL} {share(1)} />
                </LinearLayout>
                <FrameLayout {LAY} {share(184)} />
                <FrameLayout android:id="@+id/main" {LAY} {share(116)} />
                <FrameLayout android:id="@+id/one" {LAY} {share(76)} />
                <FrameLayout android:id="@+id/two" {LAY} {share(91)} />
            </LinearLayout>
        </LinearLayout>

        <FrameLayout android:id="@+id/strip" {LAY} {share(161)} />
    </LinearLayout>
</FrameLayout>
'''
if __name__ == '__main__':
    open(OUT, 'w', encoding='utf-8').write(XML)

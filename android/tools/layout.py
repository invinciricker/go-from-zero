#!/usr/bin/env python3
"""Writes app/res/layout/widget.xml: the widget's picture and, over it, the areas that can be tapped.
Everything is a share of the whole, so the areas match the picture at any size. How large the shares are depends on the picture:
Widget.shares() sets the four sums. The ones in here are those of the whole outside screen (748 by 720, board 559)."""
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

SUM = lambda n: f'android:weightSum="{n:.4f}"'
XML = f'''<?xml version="1.0" encoding="utf-8"?>
<!-- Made by android/tools/layout.py. One picture, and over it invisible areas to tap. Each part takes one share of its line, and Widget.shares() says how many shares the line has. -->
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android" android:id="@android:id/background" {W}="match_parent" {H}="match_parent" android:background="@color/mat">

    <ImageView android:id="@+id/picture" {W}="match_parent" {H}="match_parent" android:scaleType="fitXY" />

    <LinearLayout android:id="@+id/down" {W}="match_parent" {H}="match_parent" android:gravity="top" android:orientation="vertical" {SUM(720 / 559)}>
        <FrameLayout android:id="@+id/upper" {ROW} {share(1)}>

            <LinearLayout android:id="@+id/across" {W}="match_parent" {H}="match_parent" android:baselineAligned="false" android:gravity="left" android:orientation="horizontal" {SUM(748 / 559)}>
                <FrameLayout android:id="@+id/wood" {COL} {share(1)}>
                    <FrameLayout android:id="@+id/board" {W}="match_parent" {H}="match_parent" />
                    <LinearLayout android:id="@+id/points" {W}="match_parent" {H}="match_parent" android:orientation="vertical" android:visibility="gone">
                        <FrameLayout {LAY} {share(0.4)} />
{points(' ' * 24)}
                        <FrameLayout {LAY} {share(0.4)} />
                    </LinearLayout>
                </FrameLayout>
            </LinearLayout>

            <LinearLayout android:id="@+id/beside" {W}="match_parent" {H}="match_parent" android:baselineAligned="false" android:gravity="right" android:orientation="horizontal" {SUM(748 / 189)}>
                <LinearLayout android:id="@+id/rail" {COL} {share(1)} android:orientation="vertical">
                    <LinearLayout {ROW} {share(92)} android:baselineAligned="false" android:orientation="horizontal">
                        <FrameLayout {COL} {share(1)}>
                            <FrameLayout android:id="@+id/logo" {W}="match_parent" {H}="match_parent" />
                            <FrameLayout android:id="@+id/face" {W}="match_parent" {H}="match_parent" />
                        </FrameLayout>
                        <FrameLayout android:id="@+id/wide" {COL} {share(1)} />
                    </LinearLayout>
                    <FrameLayout {LAY} {share(184)} />
                    <FrameLayout android:id="@+id/main" {LAY} {share(116)} />
                    <FrameLayout android:id="@+id/one" {LAY} {share(76)} />
                    <FrameLayout android:id="@+id/two" {LAY} {share(91)} />
                </LinearLayout>
            </LinearLayout>
        </FrameLayout>
    </LinearLayout>

    <LinearLayout android:id="@+id/under" {W}="match_parent" {H}="match_parent" android:gravity="bottom" android:orientation="vertical" {SUM(720 / 161)}>
        <FrameLayout android:id="@+id/strip" {ROW} {share(1)} />
    </LinearLayout>
</FrameLayout>
'''
if __name__ == '__main__':
    open(OUT, 'w', encoding='utf-8').write(XML)

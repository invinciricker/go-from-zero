# The Android app and its widget

A widget for the outside screen of a Galaxy Z Flip 5 or 6, and a window that opens the web app on that same screen.

The widget shows the next lesson, or a puzzle that can be solved right there, and the board of a game as soon as it's your
move. It works without a connection: everything it needs is in the app, and what was done on it is handed in to the shared
table later. How to get it on a phone: https://invinciricker.github.io/go-from-zero/#widget

## How it works

There are no libraries in it. `app/src` holds:

- `Model.java`: what the widget knows, what it shows and what a tap does. `Board.java` has the rules, `Json.java` reads and
  writes, `Table.java` talks to the shared table. None of these know anything about Android.
- `Picture.java`: draws the widget as one picture through the small interface `Pen.java`, on the phone with `AndroidPen.java`.
  It fills any room: all of the outside screen (748 by 720 pixels, with the cameras in the lower right corner), or what is left
  of it inside a frame. Over the picture lies a layout with nothing but invisible areas to tap (`tools/layout.py`).
- `CoverWidget.java`, `Taps.java`, `Refresh.java`, `Widget.java`: the Android side of the widget.
- `MainActivity.java`: the window with the web app. The page finds `window.GoPhone` in there and uses it in `js/phone.js`. On the
  outside screen it takes the whole display, until somebody presses the arrows.

What Samsung wants from a widget for that screen is in `app/AndroidManifest.xml` and `app/res/xml`.

Whether there is a frame around the widget is up to the phone, and nothing in here can paint over it. Android's own margin of
8 dp also comes back whenever the app is updated. It goes away again when the widget is taken off the screen and put back.

`app/assets` is made from the web app, so both say the same thing. After changing lessons, puzzles or wording:

    python3 tools/judge.py     # only when there are new puzzles, or the coach or the engine changed
    python3 tools/data.py
    python3 tools/art.py       # only when the look changed

## Building it

    ANDROID_HOME=/path/to/sdk ./build.sh

It needs Java, the Android build tools 36 and the platform `android-36`. The app is signed with the key in `$KEYSTORE`. Phones
only accept a new version over the old one if it was signed with the same key, and that key isn't in this repository. `CODE` and
`NAME` are the version. `NEW` in `js/phone.js` has to be the same number as `CODE`: that is how older versions of the app find
out that there is a newer one.

## Trying it out

`test/run.sh Check` plays every answer to every puzzle and measures every text in rooms of seven shapes. `test/run.sh Look` draws
the widget in all its states, and `test/run.sh Look 312 299` does it for a frame that leaves 312 by 299 dp.
`test/device/make.sh` builds a copy for an emulator that doesn't touch any real table.

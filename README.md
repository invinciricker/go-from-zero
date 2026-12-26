# Go from zero

Learn the board game Go from nothing, in English or French: https://invinciricker.github.io/go-from-zero/

It starts with the rules in short animated lessons, lets you play against opponents who say why they go where they go and
what was wrong with your own move, and then sends you out to play real people. There are puzzles, two people can play each
other from two phones, and it fits the outside screen of a flip phone. Nothing to sign up for.

## How it's put together

Plain HTML, CSS and JavaScript, no framework and no build needed to run it. Serve the folder and open it.

- `js/lessons.js` and `js/lessons-fr.js`: the lessons. Positions and moves are in the first, the French words in the second.
- `js/coach.js`: works out what there is to say about a move. `js/coach-en.js` and `js/coach-fr.js` put it into words.
- `js/engine.js`, `js/net.js`, `js/nn-wasm.js`: a small search on top of a KataGo network, in a web worker, on the player's
  own device. `engine/nn.c` is the source of the WebAssembly part.
- `js/pocket.js` and `css/pocket.css`: the layout for very small screens.
- `android/`: a small Android app with a widget for the outside screen of a Galaxy Z Flip. `go-from-zero.apk` is that app,
  `js/phone.js` is the page's side of it. It has its own README.
- `flip/`: a page with one button that opens the Android app at your table. A link opens in the browser, but the app has a
  memory of its own, so the table has to be handed over.
- `js/table.js` and `server/go_zero.sql`: tables shared by a secret link. The database only ever sees a fingerprint of the
  link's code, and the only way in is one function that needs the code.
  What a link asks for is noted down until the device really sits at that table, so a lost connection can't lose it.
- `sw.js`: keeps everything on the phone so it works offline. Run `node tools/stamp.mjs` after changing any file, or
  phones that already have the app won't notice there's something new.
- `tools/check_french.js`: makes sure the French lessons say as much as the English ones and name the same points.

## Thanks to

- [KataGo](https://github.com/lightvector/KataGo) by David J. Wu and others. The opponent and the coach use its
  g170e-b10c128 network, which is in the public domain, stored here with 8-bit weights.
- Kiwi Maru and Zen Maru Gothic, two typefaces under the SIL Open Font License (see `licenses/`).
- Shuwa and Gennan Inseki, for the game on the front page (May 1842).

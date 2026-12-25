/* path.js: the order things are learnt in. Lessons are black stones, games are white ones. */
(function (root) {
  'use strict';
  const g = (id, title, line, o) => Object.assign({ kind: 'game', id, title, line }, o), l = id => ({ kind: 'lesson', id });
  const PATH = [
    { stage: 'rules', items: [l('goal'), l('capture'), l('atari'),
      g('g-race', 'First to three', 'A quick game on a tiny board. Take three stones before Pebble takes three of yours.', { mode: 'race', bot: 'pebble', n: 7, win: true }),
      l('cant'), l('eyes'), l('end'), l('plan1'),
      g('g-first', 'Your first real game', 'Against Sensei on 9 by 9. You get three stones to start with, and you talk through every move.', { bot: 'teacher', n: 9, hc: 3 }),
      l('ko'), g('g-pebble', 'Beat Pebble', 'Pebble is careless and misses things. Win one game on 9 by 9.', { bot: 'pebble', n: 9, win: true })] },
    { stage: 'fight', items: [l('ladder'), l('net'), l('double'), g('g-moss', 'Beat Moss', 'Moss loves taking stones and forgets about the rest of the board.', { bot: 'moss', n: 9, win: true }),
      l('connect'), l('snap'), l('false'), l('shapes'), l('race'), g('g-fence', 'Beat Fence', "Fence builds walls early on, so you'll have to go in somewhere.", { bot: 'fence', n: 9, win: true })] },
    { stage: 'plan', items: [l('nine'), l('corner'), l('lines'), l('base'), l('shape'), g('g-13', 'A bigger board', 'Sensei again, this time on 13 by 13. You start with three stones.', { bot: 'teacher', n: 13, hc: 3 }),
      l('weak'), l('sente'), l('joseki'), l('endgame'), g('g-heron', 'Beat Heron', 'Heron likes the middle. You play on 13 by 13 and start with two stones.', { bot: 'heron', n: 13, hc: 2, win: true })] },
    { stage: 'real', items: [g('g-19', 'The full board', 'Your first game on 19 by 19, against Sensei and with four stones to start with.', { bot: 'teacher', n: 19, hc: 4 }), g('g-badger', 'Beat Badger', 'Badger picks fights. 9 by 9, and no extra stones this time.', { bot: 'badger', n: 9, win: true }), { kind: 'page', id: 'people', title: 'Playing real people', line: 'Where to find them, what the ranks mean, and how to lose your first fifty games.' }] }
  ];
  let k = 0; const FLAT = []; for (const s of PATH) for (const it of s.items) {   // titles are read out in the language of the moment
    it.no = ++k; it.stage = s.stage; FLAT.push(it); const { title, line } = it, L = () => root.GoLessons.get(it.id);
    Object.defineProperties(it, it.kind === 'lesson' ? { title: { get: () => L().title }, line: { get: () => L().line } } : { title: { get: () => T(title) }, line: { get: () => T(line) } });
  }
  /* Shuwa (black) against Gennan Inseki (white), 16 to 18 May 1842. One move is played on the home board for every item finished. */
  const GAME = 'qd oc ec pf od nd oe pc qe qc qi de cd ce bd mf of gc fc gd ee do cj di ci dh cm fe ef ff eg fg eh fh ei dj dk ej fi dl ek fj gi dd dc ck el bk ch cg dg fl fk gj bg cf ed dm em dn'.split(' ');
  root.GoPath = { PATH, FLAT, GAME, next(p) { return FLAT.find(i => !p || !p.done[i.id]) || null; }, count(p) { return FLAT.filter(i => p.done[i.id]).length; } };
})(self);

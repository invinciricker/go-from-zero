/* lessons.js: everything taught in the app, as data.
   A lesson is a list of steps:
     clip   an animated board. Each frame is [caption, actions].
     tap    play a move. ok = right moves (text shown after), bad = wrong moves with the refutation played out.
     catch  capture (or save) a chain against a defender that reads properly. Any winning line is accepted.
     seq    a fixed exchange: your moves and the answers.
     count / choice / point   questions about a position.
   Actions: "b D4" play with captures, "+b D4 E4" just place, "- D4" lift, "libs D4", "dot", "x", "ring", "sq", "zone b|w",
   "score", "load name", "reset", "pass b", "ladder D4", "clear".
   Every position here was checked by the engine or by the capture solver (tools/check_lessons.js). */
(function (root) {
  'use strict';
  const FIN = { b: 'D9 C8 D8 D7 E7 E6 E5 F5 F4 E3 F3 E2 E1', w: 'E9 E8 F8 F7 F6 G6 G5 G4 G3 H3 F2 G2 F1' };
  const less = (s, drop) => s.split(' ').filter(x => !drop.split(' ').includes(x)).join(' ');
  const clip = (o, frames) => Object.assign({ t: 'clip', n: 9 }, o, { frames });
  const S = (t, o) => Object.assign({ t, n: 9 }, o);

  const STAGES = [
    { id: 'rules', name: 'The rules', line: 'What the game is about, and how stones live and die.' },
    { id: 'fight', name: 'Fighting', line: 'A handful of tricks that decide most beginner games.' },
    { id: 'plan', name: 'Openings and strategy', line: 'Where to play when nothing is on fire.' },
    { id: 'real', name: 'Real games', line: 'Full boards and stronger opponents, then real people.' }
  ];

  const LESSONS = [
    /* ------------------------------ rules ------------------------------ */
    { id: 'goal', stage: 'rules', title: "What you're trying to do", line: 'Two players split one board between them. The bigger half wins.', steps: [
      clip({ alts: { fin: FIN } }, [
        ["This is a small Go board, 9 by 9. People play on 19 by 19 when they've got an evening, but the rules are the same.", ''],
        ['Stones go where the lines cross, not in the squares. The edge and the corners are fine too.', 'dot A9 E9 J9 A5 E5 J5 A1 E1 J1'],
        ['Black starts, and from there you take turns, one stone at a time.', 'b D6; w F4'],
        ['Unlike chess pieces, stones never move. Once you put one down it stays there, unless it gets captured.', 'b G6; w D4; ring D6'],
        ["What you're after is space. Here's a finished game, so you can see how it ends up.", 'load fin'],
        ['Black walled off the left side of the board.', 'zone b'],
        ['White got the right side.', 'zone w'],
        ["Every empty crossing you've surrounded is a point, and so is every stone you have on the board. That's 46 for Black and 35 for White.", 'score']
      ]),
      S('tap', { b: 'D9 D8 D7 B6 A6', w: 'E9 E7 D5 B5', ask: "Black is walling off the top left corner, and there's one hole left. Close it.", ok: { C6: 'Closed. Six stones hold nine crossings in there, because the edge of the board does half the work.' }, after: 'zone b', miss: 'White can still walk in. Look for the hole in the wall.', hint: "Follow Black's wall from D7 round to A6." }),
      S('count', { n: 5, b: 'C5 C4 B3 C3 B2 B1', w: 'D5 D4 D3 C2 D2 C1', ask: "A tiny game, already over. How many points does Black have? Count the empty crossings Black surrounds and add Black's stones.", opts: [7, 12, 13, 15], answer: 13, show: 'score', why: 'Seven empty crossings and six stones make 13. White has 12, so Black wins by one.' })
    ] },
    { id: 'capture', stage: 'rules', title: 'Taking stones', line: 'A stone needs room to breathe. Take that away and you can pick it up.', steps: [
      clip({ w: 'E5' }, [
        ['A stone in the open has four empty crossings right next to it. Those are its liberties.', 'libs E5'],
        ["Black puts a stone on one of them. White's stone has three left.", '+b D5; libs E5'],
        ['Two left.', '+b E6; libs E5'],
        ['And now just one.', '+b F5; libs E5'],
        ['Black takes the last one, and the white stone comes off the board.', 'b E4']
      ]),
      S('tap', { b: 'C4 D5 E4', w: 'D4', ask: "White's stone has one liberty left. Take it.", ok: { D3: 'Got it. The stone is off the board and the crossing is free again.' }, miss: 'The stone still has a liberty. Look for the one empty crossing next to it.' }),
      clip({ w: 'E1 J9' }, [
        ['On the edge a stone only starts with three liberties.', 'libs E1'],
        ['In the corner it has two,', 'libs J9'],
        ['so Black needs just two stones to capture it.', '+b H9; b J8']
      ]),
      S('tap', { b: 'A2', w: 'A1', ask: 'Now you. Take the stone in the corner.', ok: { B1: "Two stones did it. That's why stones on the edge get into trouble so easily." }, miss: 'It still has a liberty right next to it.' }),
      clip({ w: 'D5 E5', alts: { diag: { w: 'D5 E6' } } }, [
        ['Two stones side by side on a line make a chain, and a chain shares its liberties. This one has six.', 'libs D5'],
        ['To capture it Black has to fill all six. Then both stones come off together.', '+b D6 E6 C5 F5 D4; b E4'],
        ["Diagonals don't count. These two look like neighbours, but they're separate, and each has its own liberties.", 'load diag; libs D5']
      ]),
      S('count', { b: 'F5 C5', w: 'D5 E5 E4', ask: "How many liberties does White's chain have?", opts: [4, 5, 6, 7], answer: 5, show: 'libs D5', why: 'Five. D4 touches two of the stones, but it still only counts once.' }),
      S('tap', { b: 'C7 D7 B6 C5 E6 D4', w: 'C6 D6 D5', ask: 'Three stones in one chain, with one liberty left. Take them.', ok: { E5: 'Three at once.' }, miss: 'Trace a line around the white chain until you hit an empty crossing.' }),
      S('tap', { b: 'A2 B1 B3 C1 D2 G8 H8 F7 J7', w: 'B2 C2 G7 H7', ask: 'There are two white chains here, and you can only take one of them this turn. Do it.', ok: { C3: 'That one had a single liberty left. The other still has two.' }, bad: { G6: ['', "This chain still has H6, so one move isn't enough."], H6: ['', "This chain still has G6, so one move isn't enough."] }, miss: 'Count the liberties of both white chains first.' })
    ] },
    { id: 'atari', stage: 'rules', title: 'One liberty left', line: 'That situation has a name, atari, and there are three ways out of it.', steps: [
      clip({ b: 'E5', w: 'D5 E6', alts: { join: { b: 'D5 F5 F6', w: 'C5 D6 D4' }, take: { b: 'D5 C6 D7', w: 'C5 D6 E5' } } }, [
        ["Black's stone has two liberties here.", 'libs E5'],
        ['White takes one of them, so White could capture on the next move. This is called atari.', 'w F5; libs E5'],
        ["If you play chess it feels a bit like check, except that you're allowed to ignore it.", 'ring E5'],
        ['The simplest answer is to add a stone. Now the chain has three liberties again.', 'b E4; libs E5'],
        ['You can also connect to a friend who has plenty of liberties.', 'load join; ring D5; b E5; libs D5'],
        ["Or take one of the attackers. White's stone at D6 is in atari as well, so Black captures it.", 'load take; ring D5; libs D6; b E6; libs D5']
      ]),
      S('tap', { b: 'D5 E6', w: 'E5', ask: "Put White's stone in atari.", ok: { E4: 'Now F5 is its last liberty.', F5: 'Now E4 is its last liberty.' }, after: 'libs E5', miss: 'It still has two liberties. Take one of them away.' }),
      S('tap', { b: 'D4', w: 'C4 D5 E4', ask: 'Your stone at D4 is in atari. Get it out.', ok: { D3: 'Now the chain has three liberties.' }, after: 'libs D4', bad: { '*': ['w D3', 'White takes it. D3 was the only way out.'] } }),
      S('tap', { b: 'C2 E2 D3', w: 'B2 C3 D2 B4', ask: "C2 is in atari, and if you run along the edge White just follows you. What else is there?", ok: { D1: 'You took D2, one of the stones that was chasing you, and C2 can breathe again.' }, bad: { C1: ['w D1; b B1; w A1', 'You run out of edge, and all three stones are gone.'], '*': ['w C1', 'White takes C2.'] }, hint: "One of White's stones is in atari too." })
    ] },
    { id: 'cant', stage: 'rules', title: "Where you can't play", line: 'Almost everywhere is allowed. This is the exception.', steps: [
      clip({ w: 'D5 E6 F5 E4', alts: { ex: { b: 'D4 F4 E3', w: 'D5 E6 F5 E4' } } }, [
        ['E5 is empty, but White has a stone on every side of it. A black stone there would have no liberties at all.', 'dot E5'],
        ["So the rules don't let Black play there.", 'x E5'],
        ["It's different if the move captures something. Here White's stone at E4 has one liberty left, and it's E5.", 'load ex; libs E4'],
        ['Black can play E5 now. The captured stone comes off first, and that gives the new stone a liberty.', 'b E5; libs E5']
      ]),
      S('point', { b: 'E2 G2 F1 B4', w: 'A8 B9 C8 B7 E3 F4 G3 F2 C5 D4 C3', labels: { A: 'B8', B: 'F3', C: 'C4' }, ask: "Three empty crossings are marked. Which one isn't Black allowed to play?", answer: 'A', why: 'A has no liberties and captures nothing. B takes the stone at F2, and C joins up with B4, so those are both allowed.' }),
      S('tap', { b: 'A3 B3 C2 C1', w: 'A2 B2 B1', ask: "White's last liberty is inside its own corner. Can you take the chain anyway?", ok: { A1: 'You can. The move captures three stones, so it’s legal.' }, miss: "White's chain has one liberty left. Play exactly there." })
    ] },
    { id: 'eyes', stage: 'rules', title: 'Two eyes', line: "How a group of stones gets so safe that nobody can ever take it.", steps: [
      clip({ b: 'C1 C2 D3 E3 F3 G2', w: 'D1 D2 E2 F2 F1', alts: { two: { b: 'B1 B2 C3 D3 E3 F3 G3 H2 H1', w: 'C1 C2 D2 E2 F2 G2 G1 E1' } } }, [
        ['Black has nearly surrounded this white group. The empty crossing inside it is called an eye.', 'dot E1'],
        ["Black can't play in the eye yet, because the stone would have no liberties.", 'x E1'],
        ['So Black fills the outside first.', 'b G1; libs D1'],
        ["Now the eye is White's last liberty. Playing there captures, so it's allowed, and the whole group comes off.", 'b E1'],
        ['Now look at this group. It has two eyes, and they don’t touch.', 'load two; dot D1 F1'],
        ["Black can't play in either one. Whichever Black tries, the other eye is still a liberty.", 'x D1 F1'],
        ["So a group with two eyes can never be captured. Players say it's alive. A surrounded group that can't make two is dead.", 'dot D1 F1']
      ]),
      S('tap', { b: 'C1 C2 D2 E2 F2 G2 G1', w: 'B1 B2 C3 D3 E3 F3 G3 H2 H1', ask: 'Your group is surrounded, with three empty crossings inside. Make two eyes.', ok: { E1: 'D1 and F1 are two separate eyes now, so nobody can take this group any more.' }, after: 'dot D1 F1', bad: { D1: ['w E1', "White plays the middle. There's only room for one eye now, and one isn't enough."], F1: ['w E1', "White plays the middle. There's only room for one eye now, and one isn't enough."], '*': ['w E1', 'White plays the middle, and there is only room for one eye now.'] } }),
      S('tap', { b: 'B1 B2 C3 D3 E3 F3 G3 H2 H1', w: 'C1 C2 D2 E2 F2 G2 G1', ask: "Same shape, but now it's White's group and your move. Stop it from making two eyes.", ok: { E1: "The same spot again. White can't split the space any more, so the group is dead, even though it's still sitting on the board." }, bad: { D1: ['w E1', 'White plays the middle and has two eyes.'], F1: ['w E1', 'White plays the middle and has two eyes.'], '*': ['w E1', 'White plays the middle and has two eyes.'] } }),
      S('point', { b: 'A3 B3 C3 D3 E2 E1 F9 F8 G7 H7 J7', w: 'A2 B2 C2 D2 D1 B1 G9 G8 H8 J8', groups: { A: 'A2', B: 'G8' }, ask: 'Both of these white groups are surrounded. Tap the one that is alive.', answer: 'A', after: 'dot A1 C1', why: "It has an eye at A1 and another one at C1. The group at the top has a single eye, two crossings wide, and there's no way to turn that into two." })
    ] },
    { id: 'end', stage: 'rules', title: 'How a game ends', line: 'Closing the borders, passing, and counting.', steps: [
      clip({ b: less(FIN.b, 'D9 E1'), w: less(FIN.w, 'E9 F1'), alts: { dead: { b: FIN.b + ' C5 B3', w: FIN.w + ' B7 A7' } } }, [
        ['This game is nearly over. The border between the two sides has two gaps left, one at the top and one at the bottom.', 'dot D9 E9 E1 F1'],
        ['Black closes the top one from this side, and White closes it from the other.', 'b D9; w E9'],
        ['Then the same thing at the bottom.', 'b E1; w F1'],
        ["Nobody has anything left to gain, so Black passes, and White passes too. That's the end of the game.", 'pass b; pass w'],
        ['Count the empty crossings you hold, plus your stones. Black has 46 and White has 35.', 'score'],
        ["Black got to go first, which is an advantage, so White gets some points to make up for it. That's called komi. Here it's 7, so Black wins by 4.", 'score'],
        ["In another game White might have two stones stuck in there like this. They'll never make two eyes.", 'load dead; ring B7 A7'],
        ["So they're dead. Black doesn't need to spend moves on capturing them. They just come off at the end.", '- B7 A7; score']
      ]),
      S('tap', { b: less(FIN.b, 'E7'), w: FIN.w, ask: 'Everything is settled apart from one last gap in the border. Close it.', ok: { E7: "That was the last one. This is where you'd both pass." }, bad: { '*': ['w E7', 'White takes it instead. The last gap was at E7, and it was worth a point.'] }, hint: 'Look between D7 and F7.' }),
      S('choice', { b: FIN.b + ' C5 B3', w: FIN.w + ' B7 A7', ring: 'B7 A7', ask: "Two white stones are stuck inside Black's area. Does Black have to capture them before the game ends?", opts: ['Yes, or White gets to keep them', 'No, they come off anyway'], answer: 1, why: "They can't make two eyes in there, so they're dead. If White doesn't believe it, White can play on and try." }),
      S('choice', { b: FIN.b, w: FIN.w, ask: 'When is it time to pass?', opts: ["When I'm losing", "When I can't find a move that gains anything", 'As soon as the other player does'], answer: 1, why: "A pass gives the other player a free move, so don't do it early. If they pass and you still see something, play it." })
    ] },
    { id: 'plan1', stage: 'rules', title: 'Three questions before every move', line: 'Enough of a plan to get through a first real game.', steps: [
      clip({ b: 'E5 E4 C4 G6 F3', w: 'D5 E6 F5 F4 D7 G4 C6 D4', alts: { two: { b: 'E5 E3 D4 F6 G5 C6', w: 'E4 D3 C3 F7 D7 G3' }, three: { b: 'C3 D4 E4', w: 'C7 D6 E6' } } }, [
        ["You know all the rules you need for a first game. What helps now is asking yourself three questions before every move.", ''],
        ["The first one is whether any of your stones are in atari. Black's two stones in the middle are down to one liberty here.", 'libs E5'],
        ["Then check theirs. White's stone at E4 has one liberty left, so Black can take it.", 'load two; libs E4'],
        ["If nothing is in danger, look for the biggest open space. Here that's the whole right side.", 'load three; dot G5 G4 G6 H5'],
        ["You don't have to see everything at once. The coach goes through each move with you when you play.", '']
      ]),
      S('tap', { b: 'E5 E4 G6 F3 C3', w: 'D5 E6 F5 D4 F4 D7 C6', ask: 'Are any of your stones in atari? Black to play.', ok: { E3: 'Your two stones had one liberty left. Now they’re connected to F3.' }, bad: { '*': ['w E3', 'White takes two stones. They had one liberty left.'] }, hint: 'Count the liberties of E5 and E4.' }),
      S('tap', { b: 'E5 E3 D4 F6 C6 G5', w: 'E4 D3 C3 F7 D7 G3', ask: "Nothing of yours is in atari. Is anything of White's?", ok: { F4: 'You took the stone at E4, and that also joined your own stones together.' }, miss: 'Look for a white stone with one liberty left, and play on that liberty.', hint: 'Look at E4.' }),
      S('tap', { b: 'C3 D4 E4', w: 'C7 D6 E6', ask: 'No atari anywhere this time. Where is the biggest open space?', ok: { G5: 'Right in the middle of the open side. This is the move the engine likes best too.', H5: 'Good. That claims a big part of the right side.', G6: 'Good. It takes the right side and keeps White from spreading over there.', G4: 'Good. It takes the right side, and it works together with your stone at E4.', F5: "That's fine. It takes a step towards the right side." }, miss: 'The left half already has stones in it. Look at the side where nobody has played yet.' })
    ] },
    { id: 'ko', stage: 'rules', title: 'Ko', line: 'The rule that stops two players from taking the same stone back forever.', steps: [
      clip({ b: 'C5 D6 D4 G3', w: 'E6 F5 E4 D5 F3 H3', alts: { mid: { b: 'C5 D6 D4 G3 E5', w: 'E6 F5 E4 F3 H3 G4', last: 'G4' } } }, [
        ["White's stone at D5 is in atari.", 'libs D5'],
        ['Black takes it.', 'b E5'],
        ["But now Black's stone is in atari too. White could take it straight back, then Black again, and you'd be there all night.", 'libs E5'],
        ["So there's a rule: you can't take back right away. This shape is called a ko.", 'x D5'],
        ["White has to play somewhere else first, and picks something Black would like to answer. Now G3 is in atari.", 'w G4; ring G3'],
        ['If Black saves G3, White is allowed to take the ko back.', 'b G2; w D5'],
        ['Black could also ignore it and fill in the ko. Then the ko is over, and White gets G3 in exchange.', 'load mid; b D5; w G2']
      ]),
      S('tap', { b: 'F4 E5 E3 G6', w: 'D5 C4 D3 E4 F7', ask: 'Take the ko.', ok: { D4: "You have it. White isn't allowed to take D4 back right away." }, miss: 'One white stone is in atari. Take it.' }),
      S('tap', { b: 'F4 E5 E3 G6 D4', w: 'D5 C4 D3 F7 G7', ask: 'White played somewhere else. End the ko for good.', ok: { E4: "Filled in. There's nothing left to take." }, bad: { '*': ['w E4', "White takes the ko back, and now you're the one who has to wait."] } }),
      S('choice', { b: 'C5 D6 D4 B3', w: 'E6 F5 E4 D5 G3', last: 'D5', ask: "White has just taken your stone in a ko and sits at D5 now. You want it back. What can you do?", opts: ['Take it back straight away', 'Play a threat somewhere else, then take it back'], answer: 1, why: 'You have to play somewhere else once. If White answers that, you can take the ko on your next turn.' })
    ] },

    /* ------------------------------ fighting ------------------------------ */
    { id: 'ladder', stage: 'fight', title: 'The ladder', line: 'A chase that runs all the way to the edge of the board.', steps: [
      clip({ b: 'C6 D7 C5', w: 'D6', alts: { brk: { b: 'C6 D7 C5', w: 'D6 G3' } } }, [
        ["White's stone has two liberties, and Black wants to catch it before it gets away.", 'libs D6'],
        ['Black puts it in atari from the right, so the only way out is down.', 'b E6; w D5'],
        ['White has two liberties again. Black takes the one in front, and White has to turn.', 'libs D5; b D4; w E5'],
        ['It keeps going like that, one step at a time, and the stones build a staircase.', 'ladder D6'],
        ['At the edge White runs out of board, and the whole chain comes off.', ''],
        ["Before you start one, look at where it's heading. This time White already has a stone at G3.", 'load brk; ring G3'],
        ['Black chases it down in the same way,', 'b E6; w D5; b D4; w E5; b F5; w E4; b E3; w F4; b G4; w F3'],
        ["but White reaches G3 and has liberties to spare. Black's stones are full of weak spots now. Chasing a ladder that doesn't work costs a lot.", 'libs D6']
      ]),
      S('catch', { b: 'G6 F7 G5', w: 'F6', target: 'F6', goal: 'capture', ask: 'Chase this stone to the edge. Leave it with one liberty after every move.', done: 'All the way to the edge, and the whole staircase comes off.', fail: "White has three liberties now and gets away. Take the liberty on the side it's running towards." }),
      S('choice', { b: 'C6 D7 C5', w: 'D6 F3', ladder: ['D6', false], ask: 'Black would like to start this ladder at E6. Would it work?', opts: ['Yes', 'No'], answer: 1, show: 'ring F3', why: 'F3 is right in the way. White runs into it, connects, and gets out.' }),
      S('choice', { b: 'C6 D7 C5', w: 'D6 H7', ladder: ['D6', true], ask: 'What about this one?', opts: ['Yes', 'No'], answer: 0, why: "H7 isn't anywhere near the path. This ladder runs down and to the right." })
    ] },
    { id: 'net', stage: 'fight', title: 'The net', line: 'Catching a stone without chasing it at all.', steps: [
      clip({ b: 'C5 C4 D6 E6', w: 'D5 G3' }, [
        ["A ladder won't work here, because White's stone at G3 is in the way. Black needs another way to catch D5.", 'ring D5 G3'],
        ["Black plays E4. It doesn't even touch the white stone.", 'b E4'],
        ['If White tries to get out this way, Black blocks, and White has nowhere to go.', 'w E5; b F5; w D4; b D3'],
        ['The other way ends the same.', 'reset; +b E4; w D4; b D3; w E5; b F5'],
        ["This is called a net. The nice thing about it is that it doesn't matter what's on the rest of the board.", '']
      ]),
      S('catch', { b: 'G5 G4 F6 E6', w: 'F5 C3', target: 'F5', goal: 'capture', ask: "Catch the stone at F5. A ladder won't work, because C3 is in the way.", done: 'Caught. It never had a way out.', fail: 'It got out. Try leaving a little distance instead of touching the stone.' }),
      S('catch', { b: 'C5 D6 E6 D4 F6', w: 'D5 E5 G3', target: 'D5', goal: 'capture', ask: 'Two stones this time, and one move is enough to shut them in.', done: 'You caught both of them.', fail: 'They got out. Look for the spot where their two ways out meet.' })
    ] },
    { id: 'double', stage: 'fight', title: 'Two threats at once', line: 'Double atari. They can only save one, so you take the other.', steps: [
      clip({ b: 'B5 C4 F5 E4', w: 'C5 E5' }, [
        ['White has two stones here with two liberties each, and they share one of them, D5.', 'libs C5 E5'],
        ["Black plays there. Now they're both in atari.", 'b D5; ring C5 E5'],
        ['White can only save one of them,', 'w C6'],
        ['so Black takes the other.', 'b E6'],
        ['When two enemy chains are both short of liberties, see if they have one in common.', '']
      ]),
      S('tap', { b: 'D4 E3 F6 E7', w: 'E4 E6', ask: 'Put both white stones in atari with one move.', ok: { E5: 'Both of them are down to one liberty.' }, then: 'w F4; b D6', thenText: 'White saves one and you take the other.', bad: { F4: ['w E5', 'White connects the two, and nothing is in atari any more.'], D6: ['w E5', 'White connects the two, and nothing is in atari any more.'] }, miss: 'Which empty crossing touches both white stones?' }),
      S('tap', { b: 'C4 D5 E5 E3 G5', w: 'D4 E4 F5', ask: 'This one is hidden a little better. One move puts two white chains in atari.', ok: { F4: 'The two stones at D4 and E4 are in atari, and so is F5.' }, then: 'w F6; b D3', thenText: 'White saves F5, so you take the other two.', bad: { D3: ['w F4', 'White connects everything at F4.'], F6: ['w F4', 'White connects everything at F4.'] }, miss: 'Count the liberties of both white chains. They share one.' })
    ] },
    { id: 'connect', stage: 'fight', title: 'Staying connected', line: 'Connected stones share their liberties. Once you cut them, each side is on its own.', steps: [
      clip({ b: 'D5 E4', alts: { jump: { b: 'D5 F5' }, cut: { b: 'C5 D5 E4 F4', w: 'C6 D6 E5 F5 C3' } } }, [
        ["These two stones aren't connected yet, but there are two crossings that would do it.", 'dot D4 E5'],
        ["If White takes one, Black takes the other. So in practice they're already connected.", 'w E5; b D4'],
        ["A one-space jump gets you further, and it's still hard to cut.", 'load jump; dot E5'],
        ["If White pushes in between, Black answers from below, and White's stone is in atari.", 'w E5; b E4; libs E5'],
        ['It gets dangerous when White already has one of the two crossings. Here only D4 is left.', 'load cut; dot D4'],
        ['If White gets there first, Black has two weak groups to worry about instead of one strong one.', 'w D4; ring C5 D5 E4 F4']
      ]),
      S('tap', { b: 'C5 D5 E4 F4', w: 'C6 D6 E5 F5 C3', ask: 'Protect the weak spot.', ok: { D4: "Solid. Nobody can cut that any more.", D3: "That works too. If White plays D4 now, you just take the stone. Players call this shape a tiger's mouth.", C4: "That works too. If White plays D4 now, you just take the stone. Players call this shape a tiger's mouth." }, bad: { '*': ['w D4', 'White cuts, and your four stones are two weak groups now.'] } }),
      S('tap', { b: 'C6 D6 E5 F5 G4 C3', w: 'C5 D5 E4 F4', ask: 'The same shape, but the stones are White’s this time. Cut them apart.', ok: { D4: 'Now White has two groups to look after and only one move at a time.' }, bad: { '*': ['w D4', 'White connects, and the chance is gone.'] } })
    ] },
    { id: 'snap', stage: 'fight', title: 'Give one, take three', line: 'The snapback. You throw in a stone and get paid back on the next move.', steps: [
      clip({ b: 'C3 D3 E3 B2 B1 E2', w: 'C2 D2 E1 F1 F2 B3' }, [
        ["White's two stones want to connect to the ones on the right. The gap between them is D1.", 'ring C2 D2; dot D1'],
        ['If Black takes a liberty from the outside, White connects. Too slow.', 'b C1; w D1'],
        ['So Black throws a stone into the gap instead.', 'reset; b D1'],
        ['White can take it,', 'w C1'],
        ["but that fills one of White's own liberties. Black plays the same spot again and takes three.", 'b D1'],
        ["This is a snapback. The ko rule doesn't stop it, because three stones came off and not just one.", '']
      ]),
      S('seq', { b: 'C3 D3 C2 C1 G3 F1', w: 'D2 D1 E3 F3 F2 G2', ask: 'Keep D1 and D2 from connecting to the rest, and take them.', line: ['E2', 'E1', 'E2'], notes: { 1: 'White takes your stone. Look at how many liberties White has now.' }, bad: { E1: ['w E2', 'White connects.'] }, done: 'You gave up one stone and took three.' }),
      S('seq', { b: 'D3 E3 F2 B1 F1', w: 'B3 C3 B2 D2 E2 D1 E1', ask: "Here's a bigger one. Black to play.", line: ['C2', 'C1', 'C2'], notes: { 1: 'White takes it. Count the liberties again.' }, bad: { C1: ['w C2', 'White connects.'] }, done: 'Five stones for one.' })
    ] },
    { id: 'false', stage: 'fight', title: 'Fake eyes', line: 'Some eyes disappear as soon as you push on them.', steps: [
      clip({ b: 'B2 C2 D3 E3 F3 G3 H2 H1', w: 'C1 D2 E2 E1 F2 G2 G1' }, [
        ['This white group looks safe. It has two eyes, D1 and F1.', 'dot D1 F1'],
        ["Look at C1 though. It isn't connected to the rest by a line, because Black has a stone at C2.", 'ring C1; sq C2'],
        ['Black puts it in atari,', 'b B1; libs C1'],
        ['and the only way to save it is to fill in the eye at D1.', 'w D1'],
        ['That leaves a single eye, so the group is dead.', 'dot F1'],
        ['An eye only counts if the stones around it stay connected without it. You can usually tell from its corners.', '']
      ]),
      S('point', { b: 'C8 D7 E7 F7 G7 H8 H9 B8', w: 'C9 D8 E8 E9 F8 G8 G9', labels: { A: 'D9', B: 'F9' }, ask: 'White has two eyes here, and one of them is fake. Which one?', answer: 'A', why: 'C9 is only joined to the others through D9, because Black has C8. Once C9 is in atari, White has to fill D9 to save it.' }),
      S('tap', { b: 'B1 B2 C3 D3 E3 F3 G3 H2 H1', w: 'C1 D2 E2 E1 F2 G2 G1', ask: 'White is one move away from two real eyes. Turn one of them into a fake.', ok: { C2: 'C1 is in atari now, and White can only save it by filling D1.' }, then: 'w D1', thenText: 'That leaves one eye, so the group is dead.', bad: { '*': ['w C2', 'White plays C2, and now both eyes are real.'] }, hint: 'The corners of the eye at D1 are C2 and E2.' })
    ] },
    { id: 'shapes', stage: 'fight', title: 'Which shapes live', line: "Three in a row, four in a row, four in a square. Knowing these saves you a lot of counting.", steps: [
      clip({ b: 'A1 A2 B3 C3 D3 E3 F3 G3 H2 H1', w: 'B1 B2 C2 D2 E2 F2 G2 G1', alts: { sq: { b: 'A1 A2 A3 B4 C4 D4 E4 F3 F2 F1', w: 'B1 B2 B3 C3 D3 E3 E2 E1' } } }, [
        ["With three in a row, whoever plays the middle decides. You've seen that one. This group has four in a row.", 'dot C1 D1 E1 F1'],
        ['If Black takes one of the two middle crossings, White takes the other and has two eyes.', 'b D1; w E1'],
        ["So four in a row is alive already, and White doesn't need to spend a move on it.", 'reset; dot C1 D1 E1 F1'],
        ["Four in a square looks roomier, but it's dead.", 'load sq; dot C1 D1 C2 D2'],
        ['Even if White starts, the three that are left form a bend, and Black takes the corner of it.', 'w C1; b D2'],
        ["So don't go by how big the space is. Ask yourself if it can be split in two.", '']
      ]),
      S('choice', { b: 'B1 B2 C3 D3 E3 F3 G3 H2 H1', w: 'C1 C2 D2 E2 F2 G2 G1', ask: 'How is this white group doing?', opts: ["It's alive", "It's dead", 'It depends on who plays first'], answer: 2, show: 'dot E1', why: 'Three in a row. Whoever gets the middle, E1, decides it.' }),
      S('choice', { b: 'A1 A2 A3 B4 C4 D4 E4 F3 F2 F1', w: 'B1 B2 B3 C3 D3 E3 E2 E1', ask: 'And this one?', opts: ["It's alive", "It's dead", 'It depends on who plays first'], answer: 1, why: "Four in a square. No single move splits that into two eyes, so White can't save it." }),
      S('choice', { b: 'A1 A2 B3 C3 D3 E3 F3 G3 H2 H1', w: 'B1 B2 C2 D2 E2 F2 G2 G1', ask: 'One more.', opts: ["It's alive", "It's dead", 'It depends on who plays first'], answer: 0, why: 'Four in a row. There are two middle crossings, so White always gets one of them.' }),
      S('tap', { b: 'A1 A2 B3 B4 C4 D4 E4 F4 F3 G2 G1', w: 'B1 B2 C2 C3 D3 E3 E2 F2 F1', ask: "Three along the edge and one above. It's your move, so kill it.", ok: { D1: 'D1 touches all three of the others, so White has no way to split the space.' }, bad: { '*': ['w D1', 'White takes D1 and has more eyes than it needs.'] }, hint: 'Which of the four crossings touches all the others?' })
    ] },
    { id: 'race', stage: 'fight', title: 'Capturing races', line: 'Two trapped groups, and only one of them gets out.', steps: [
      clip({ b: 'D1 D2 D3 F3 E4 B2', w: 'E1 E2 E3 C3 D4 G4' }, [
        ["Black's three stones and White's three stones are both cut off here. Neither side can make an eye, so one of them is going to die.", 'ring D1 D2 D3; ring E1 E2 E3'],
        ['The way to find out is to count liberties. Black has two,', 'libs D1'],
        ['and so does White.', 'libs E1'],
        ["When it's even, whoever moves first wins the race.", 'b F2; w C2; b F1'],
        ["If you're behind in the count, don't start. Play somewhere bigger, because every stone you add there is another one you lose.", '']
      ]),
      S('choice', { b: 'D1 D2 D3 E4 F4 G3 G2 G1 B4', w: 'E1 E2 E3 C3 D4 B2 C5', ask: "Your three stones are at D1 to D3, and it's your move. Count the liberties on both sides. Can you win this race?", opts: ['Yes', 'No'], answer: 1, show: 'libs D1 E1', why: "You have two liberties and White has three, so White gets there first, even though it's your move." }),
      S('catch', { b: 'F1 F2 F3 D3 E4 H2', w: 'E1 E2 E3 G3 F4 C4', target: 'E2', goal: 'capture', ask: "Now it's close. Your stones are at F1 to F3, and you have the move. Win the race.", done: 'You got there first.', fail: "White was quicker. In a race, take away White's liberties and don't stop to add your own." })
    ] },

    /* ------------------------------ openings and strategy ------------------------------ */
    { id: 'nine', stage: 'plan', title: 'Starting on a small board', line: 'Where the first few stones go on 9 by 9.', steps: [
      clip({}, [
        ["An empty board can feel like too much choice, but on 9 by 9 the first moves are quite forgiving.", ''],
        ['The first stone usually goes somewhere around the middle, because from there it can help in every direction.', 'dot D4 E4 F4 D5 E5 F5 D6 E6 F6'],
        ['White takes one side, so Black takes the other. Nobody is ahead yet.', 'b E5; w C5; b G4'],
        ["What you want to avoid is the edge. On the second line there's almost nothing underneath a stone for it to surround.", '+b D2; ring D2'],
        ["And don't put your stones right up against White's this early. That starts a fight, and it's nicer to have a few friends around before you get into one.", '- D2; ring C5'],
        ["Think of your first stones as fence posts. Leave a space or two between them, and fill in the gaps when somebody tries to walk through.", 'ring E5 G4']
      ]),
      S('tap', { ask: 'Your turn. The board is empty, so where would you like to start?', rule: 'open9', hint: 'Anywhere near the middle is good.' }),
      S('tap', { b: 'E5', w: 'C5', ask: 'White answered on the left. Take a good place for your second stone.', ok: { G4: 'White has the left, so you take the right. Your two stones already work together.', G5: 'White has the left, so you take the right. Your two stones already work together.', G6: 'White has the left, so you take the right. Your two stones already work together.', F3: 'Good. That leans towards the lower right, where White has nothing.', F7: 'Good. That leans towards the upper right, where White has nothing.' }, also: 'D3 D7 C4 C6 D4 D6 E3 E7 F6 F4 C7 C3', alsoText: "That's a good move too. It goes for White's side of the board, so expect a fight there.", low: true, miss: "That's a bit too close. Try somewhere with more open space around it." })
    ] },
    { id: 'corner', stage: 'plan', title: 'Corners, sides, middle', line: 'The same nine crossings can cost you six stones or twelve.', steps: [
      clip({ n: 13 }, [
        ['Say you want to fence off nine crossings. In the corner that takes six stones, because two edges of the board are already walls.', '+b D1 D2 D3 C4 B4 A4; flood A1 b'],
        ['On the side it takes nine.', '+b F1 F2 F3 K1 K2 K3 G4 H4 J4; flood H1 b'],
        ['Out in the middle you need twelve for the same nine.', '+b F8 F9 F10 K8 K9 K10 G7 H7 J7 G11 H11 J11; flood H9 b'],
        ['So on a bigger board people take the corners first, then the sides, and the middle last.', '']
      ]),
      S('tap', { n: 13, ask: "This is a 13 by 13 board, and it's empty. Where do you start?", rule: 'opening', hint: 'Pick a corner, three or four lines in from both edges.' }),
      S('tap', { n: 13, b: 'D4 K10', w: 'K4 G11', ask: "It's your move again. What's the biggest thing left on the board?", ok: { D10: 'That was the last empty corner.', C10: 'That was the last empty corner.', C11: 'That was the last empty corner.', D11: 'That was the last empty corner.' }, also: 'D9 C9 E10 E11', alsoText: "That's the corner to go for. One line closer in would hold it a little better, but it's fine.", miss: "There's still a corner nobody has touched. Everything else can wait." })
    ] },
    { id: 'lines', stage: 'plan', title: 'Third line, fourth line', line: 'How far from the edge your stones should be.', steps: [
      clip({ n: 13 }, [
        ['Count the lines in from the edge. Six stones on the second line hold the six crossings underneath them, which is poor pay for six moves.', '+b C2 D2 E2 F2 G2 H2; flood2 C1 D1 E1 F1 G1 H1 b'],
        ['The same six stones on the third line hold twelve.', 'reset; +b C3 D3 E3 F3 G3 H3; flood2 C1 D1 E1 F1 G1 H1 C2 D2 E2 F2 G2 H2 b'],
        ['On the fourth line it would be even more, except that White can still slip in underneath.', 'reset; +b C4 D4 E4 F4 G4 H4; w F2; ring F2'],
        ["What the fourth line is good for is the middle. It's a wall you can build something in front of.", 'flood2 C6 D6 E6 F6 G6 H6 C7 D7 E7 F7 G7 H7 b'],
        ['Early in the game nearly every good move is on the third or the fourth line, and people mix the two.', '']
      ]),
      S('point', { n: 13, b: 'D4', w: 'K10 K4 D10', labels: { A: 'G2', B: 'G3', C: 'G6' }, ask: 'Black wants to stretch out along the bottom. Which of these fits best?', answer: 'B', why: "A is so low that it hardly surrounds anything. C is so high that White can walk in underneath." })
    ] },
    { id: 'base', stage: 'plan', title: 'Give every group a home', line: "A group on the side needs room for two eyes, or it spends the whole game running.", steps: [
      clip({ n: 13, b: 'C7 K4', w: 'D10 E9 E3 K10 G11' }, [
        ["Black has a single stone on the left side, with White above it and below it. It couldn't make two eyes if White attacked it now.", 'ring C7'],
        ['The usual way out is to stretch two spaces along the third line.', 'b C4'],
        ["Now there's enough room along the edge for two eyes. That's what players call a base.", 'flood2 A3 A4 A5 A6 A7 A8 B3 B4 B5 B6 B7 B8 C5 C6 b'],
        ['It can’t really be cut either. If White jumps in between, Black shuts the stone in.', 'w C6; b D6; w D7; b B6; libs C6'],
        ["Two spaces is right for a single stone. If you have two stones standing on top of each other, you can stretch three.", '']
      ]),
      S('tap', { n: 13, b: 'L7 D4', w: 'K10 J9 J3 D10 G11', ask: 'The same problem on the other side. Your stone at L7 is alone. Give it some room.', ok: { L4: 'Two spaces along the third line. Now it can make eyes along the edge.' }, also: 'L3', alsoText: "That works, though it's one step further than a single stone can comfortably hold. Two spaces would be L4.", bad: { L5: ['', "It's safe, but it's cramped. You can go one step further."], L6: ['', "That's still nearly a single stone. Stretch further down the side."] }, miss: 'Stay on the third line, and stretch down the side from L7.', hint: 'Count two empty crossings down from L7.' }),
      S('point', { n: 13, b: 'C4 C7 K7 E10', w: 'F3 K10 K4 L5 H8', groups: { A: 'C4', B: 'C7', C: 'K7', D: 'E10' }, ask: 'Which of these black stones is in the most trouble? Tap it.', answer: 'C', why: "K7 has white stones above it, below it and in front of it, so there's nowhere to make eyes. The two on the left already have a base between them." })
    ] },
    { id: 'shape', stage: 'plan', title: 'Good shape, bad shape', line: 'The same number of stones can do more or less work.', steps: [
      clip({ b: 'D4 E4 D5', alts: { row: { b: 'D4 E4 F4' }, tiger: { b: 'D5 F5 E4' }, bam: { b: 'C5 C6 E5 E6' }, head: { b: 'D4 D5', w: 'E4 E5' } } }, [
        ["Three stones bent around an empty crossing. It's called the empty triangle, and players avoid it. It has seven liberties.", 'libs D4'],
        ['In a straight line the same three stones have eight, and they reach further.', 'load row; libs D4'],
        ["This one is a tiger's mouth. If White steps into it, Black takes the stone straight away.", 'load tiger; dot E5; w E5; b E6'],
        ['And this is a bamboo joint. If White plays on one side of the gap, Black plays on the other, so it can’t be cut.', 'load bam; w D6; b D5'],
        ['When two rows run side by side, try to be the one who gets in front. Black bends around here, and White has to slow down.', 'load head; b E6'],
        ['If two moves do the same job, take the one that leaves your stones with more liberties.', '']
      ]),
      S('point', { b: 'D5 D6', w: 'E5 E6 G4', labels: { A: 'E7', B: 'C6', C: 'D3' }, ask: "It's Black's move. Which one gets in front of White?", answer: 'A', why: "It bends around White's two stones, so they can't push up any further." })
    ] },
    { id: 'weak', stage: 'plan', title: 'Attack from a distance', line: 'Why touching a weak stone tends to help it.', steps: [
      clip({ n: 13, b: 'D10 D4 K4 G3', w: 'K10 C7' }, [
        ["White has one lonely stone on Black's side of the board. This is a good time to put some pressure on it.", 'ring C7'],
        ['The first idea most people have is to touch it.', 'b D7'],
        ['But that gives White something to push against. Two moves later White has three stones that help each other.', 'w D8; b D6; w E8; ring C7 D8 E8'],
        ["Compare that with C5. It keeps a little distance, takes the space White needed for eyes, and makes Black's corner bigger.", 'reset; b C5'],
        ['White has to run for the middle now, and Black gets to follow.', 'w E7; b D8'],
        ["The point of attacking isn't really to catch the stone. You make territory with your moves while the other player is busy escaping.", '']
      ]),
      S('point', { n: 13, b: 'K10 D10 D4 L7', w: 'K4 G11', labels: { A: 'G10', B: 'J11', C: 'G8' }, ask: "White's stone at G11 is alone. How should Black go after it?", answer: 'B', why: "J11 takes away the room it needs and builds up Black's corner on the way. A gives White something to push against, and after C White just settles down along the top." }),
      S('choice', { n: 13, b: 'D10 D4 K4 G3', w: 'K10 C7', last: 'C7', ask: "What if it's your own stone that is alone, with the other player's stones around it?", opts: ['Look after it before you go attacking', 'Leave it and attack something, that keeps them busy'], answer: 0, why: "While you have a weak group, every move they make near it threatens something. Give it a base or get it out into the open first." })
    ] },
    { id: 'sente', stage: 'plan', title: 'Do you have to answer?', line: 'The question that stops you following the other player around the board.', steps: [
      clip({ b: 'F4 D3 E3', w: 'D6 F5 E4', alts: { small: { b: 'C6 E6 C5 G5 G3', w: 'B5 E4 F3 H2' } } }, [
        ["White is about to play G4, and it's worth asking what happens if Black doesn't answer.", 'w G4; ring F4'],
        ["Black plays somewhere else, and White takes a stone and breaks through. That's a lot.", 'b C7; w F3'],
        ['So this one has to be answered.', 'reset; w G4; b F3'],
        ['White got to play G4, and it’s White’s turn again. Players call that sente: you choose where the game goes next.', 'ring G4'],
        ['Now a different game. White plays B7. Would anything bad happen if Black ignored it?', 'load small; w B7; ring B7'],
        ["Not really. Nothing of Black's is in danger up there, so Black takes the big open corner instead.", 'b C3'],
        ["Beginners tend to answer every single move. Before you do, look at what you'd lose, and if it isn't much, go and play the move you wanted.", '']
      ]),
      S('tap', { b: 'E6 G5 F3', w: 'H6 E4 H4 G4', last: 'G4', ask: 'White has just played G4. Answer it, or play somewhere else?', ok: { F4: 'Answering was right. Without F4, White would have cut F3 off from G5.' }, bad: { '*': ['w F4', 'White cuts, and your stones on the right are split in two. This one needed an answer.'] }, hint: 'What would White do next if you went somewhere else?' }),
      S('tap', { n: 13, b: 'D4 C6 C3 D10', w: 'F3 D2 K4 G3', last: 'G3', ask: 'On a bigger board now. White has just played G3. Answer it, or play somewhere else?', ok: { K10: 'The last empty corner. White was tidying up down there, and nothing of yours needed help.', L10: 'The last empty corner. White was tidying up down there, and nothing of yours needed help.', K11: 'The last empty corner. White was tidying up down there, and nothing of yours needed help.', L11: 'The last empty corner. White was tidying up down there, and nothing of yours needed help.' }, also: 'K9 L9 J10 J11 F11 H4 L4 L3 K3 J4', alsoText: 'You were right to leave it alone. The biggest spot is the empty corner at the top right, though.', miss: "You don't need to add a move there, because nothing of yours is in danger. Look for something bigger.", hint: 'One corner is still empty.' })
    ] },
    { id: 'joseki', stage: 'plan', title: 'Two corner patterns', line: 'You’ll keep running into these two on a big board.', steps: [
      clip({ n: 19, crop: [0, 8, 10, 18], b: 'D4 Q16', w: 'D16 Q4', alts: { inv: { b: 'D4 K4 Q16', w: 'D16 Q4 K17' } } }, [
        ['This is the lower left corner of a full 19 by 19 board. Black is on the four-four point.', 'ring D4'],
        ['White comes closer from the side. A lot of corners start like this.', 'w F3'],
        ['Black backs off on the other side. Now the corner and the left side work together.', 'b C6'],
        ['White slides in underneath to get some room, and Black takes the corner.', 'w D2; b C3'],
        ['White stretches along the bottom and has a base. Black has the corner. Both players are happy with this.', 'w J3']
      ]),
      S('seq', { n: 19, crop: [0, 8, 10, 18], b: 'D4 Q16', w: 'D16 Q4 F3', last: 'F3', ask: 'White has just come in at F3. Play Black’s side of that pattern.', line: ['C6', 'D2', 'C3', 'J3'], same: { 0: ['D6'] }, notes: { 1: 'White slides under. Now take the corner.' }, done: 'White has a base along the bottom, you have the corner, and it’s your turn to choose where to play next.' }),
      clip({ n: 19, crop: [0, 8, 10, 18], b: 'D4 K4 Q16', w: 'D16 Q4 K17' }, [
        ['The other one you’ll see all the time is when White jumps straight into your corner, on the three-three point.', 'w C3'],
        ['Black has to choose which side to block on. K4 is on the right, so Black blocks here and keeps White away from it.', 'b D3; ring K4'],
        ['White stretches up the other side, and Black goes along with it.', 'w C4; b D5'],
        ['White gets a small corner. Black gets a wall that faces K4 and the middle, and it’s Black’s turn again.', 'w B6; ring D3 D4 D5 K4']
      ]),
      S('tap', { n: 19, crop: [0, 8, 10, 18], b: 'D4 C10 Q16', w: 'D16 Q4 K3 C3', last: 'C3', ask: 'This time your other stone is at C10, up on the left side. White jumps in at C3. On which side do you block?', ok: { C4: 'Right, on the side where your own stone is.' }, then: 'w D3; b E4', thenText: 'Now your wall faces C10, and White gets the side where White already had a stone.', bad: { D3: ['w C4', 'White moves up the left side now, and your stone at C10 is worth a lot less.'] }, miss: 'Block right next to the white stone, at C4 or at D3.' })
    ] },
    { id: 'endgame', stage: 'plan', title: 'The last twenty points', line: 'Small moves along the borders, and why they decide close games.', steps: [
      clip({ b: 'D9 C8 D8 D7 E7 E6 E5 F5 F4 E3 F3', w: 'E9 E8 F8 F7 F6 G6 G5 G4 G3 H3' }, [
        ['The fighting is over here, and only one border is still open, down at the bottom.', 'dot E2 F2 G2 H2'],
        ['If Black gets there first, it goes about like this.', 'b G2; w H2; b F2; w G1; b F1; w H1'],
        ['That comes to 49 for Black and 32 for White.', 'score'],
        ['Now the same position, except that White goes first.', 'reset; w F2; b E2; w F1; b E1; w G2'],
        ["This time it's 46 to 35. One quiet little border, and it was worth six points.", 'score'],
        ['So when the board fills up, look around for the borders that are still open, and take the biggest one first.', '']
      ]),
      S('tap', { b: 'C8 D8 D7 E7 E6 E5 F5 F4 E3 F3', w: 'E8 F8 F7 F6 G6 G5 G4 G3 H3', ask: 'Two borders are still open, one at the top and one at the bottom. Take the bigger one.', ok: { G2: 'The bottom is the big one, and G2 goes as far in as you can get.' }, also: 'F2 G1 F1', alsoText: "That's the border to go for. G2 would have gone one step further in.", bad: { E9: ['w F2', 'That one is only worth a couple of points. White gets the bottom, which was much bigger.'], D9: ['w F2', 'That one is only worth a couple of points. White gets the bottom, which was much bigger.'] }, miss: 'The borders are the places where black and white areas still meet with empty crossings in between. There’s one at D9 and E9, and one along the bottom.', hint: 'At the top only the first line is open. At the bottom two lines are.' })
    ] }
  ];
  /* a lesson in the language of the moment: the words of lessons-fr.js laid over the positions above */
  const spread = (one, all) => { const o = {}; for (const k of Object.keys(all)) o[k] = typeof one === 'string' ? one : one[k]; return o; };
  function get(id) {
    const L = LESSONS.find(x => x.id === id), F = root.Lang && root.Lang.cur === 'fr' && root.GoLessonsFr && root.GoLessonsFr.LESSONS[id]; if (!L || !F) return L;
    return Object.assign({}, L, { title: F[0], line: F[1], steps: L.steps.map((s, i) => { const f = F[2][i]; if (s.t === 'clip') return Object.assign({}, s, { frames: s.frames.map((q, k) => [f[k], q[1]]) }); const o = Object.assign({}, s, f); if (s.ok) o.ok = spread(f.ok, s.ok); if (s.bad) { o.bad = {}; for (const k of Object.keys(s.bad)) o.bad[k] = [s.bad[k][0], f.bad[k]]; } return o; }) });
  }
  const stage = id => { const s = STAGES.find(x => x.id === id), f = root.Lang && root.Lang.cur === 'fr' && root.GoLessonsFr && root.GoLessonsFr.STAGES[id]; return f ? { id, name: f[0], line: f[1] } : s; };
  const api = { STAGES, LESSONS, get, stage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.GoLessons = api;
})(typeof self !== 'undefined' ? self : globalThis);

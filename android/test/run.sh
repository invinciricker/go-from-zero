#!/bin/sh
# Tries out the part of the widget that has no Android in it. Needs Java and Node.
#   test/run.sh Check   plays every answer to every puzzle and 160 games, and compares the rules with the web app's
#   test/run.sh Look    pictures of the widget in every state, in test/out; Look 312 299 for a frame that leaves 312 by 299 dp
#   test/run.sh Shots   the pictures for the web page and for the phone's list of widgets, in test/out
set -e
cd "$(dirname "$0")"; mkdir -p out/classes
A=../app/src/io/github/invinciricker/gofromzero
javac -nowarn -d out/classes $A/Json.java $A/Board.java $A/Model.java $A/Table.java $A/Pen.java $A/Picture.java src/io/github/invinciricker/gofromzero/*.java
[ "$1" != Check ] || node rules.js out/rules.txt
java -Djava.awt.headless=true -Dassets=../app/assets -Dout=out -cp out/classes io.github.invinciricker.gofromzero."$@"

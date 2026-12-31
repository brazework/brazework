import assert from "node:assert/strict";
import { test } from "node:test";
import { guessProject, linksIn, nameFrom, restAfter, resultIn, soundsLikeResult } from "@/lib/add-work";

const mine = [{ id: "a", title: "A bracket that holds a NEMA 17 motor on our winch" }, { id: "b", title: "Soil moisture logger for the greenhouse" }];
test("words go to the project they name, and to none when unsure", () => {
  assert.equal(guessProject("Tested the bracket, it held", mine)?.id, "a");
  assert.equal(guessProject("logging moisture for a week", mine)?.id, "b");
  assert.equal(guessProject("Started a robot arm", mine), null);
  assert.equal(guessProject("", mine), null);
  assert.equal(guessProject("bracket for the logger", mine), null, "a tie asks instead of guessing");
});
test("links come out of the words", () => {
  assert.deepEqual(linksIn("New board. https://github.com/me/board, thoughts?"), { links: ["https://github.com/me/board"], rest: "New board. , thoughts?" });
});
test("a result is something that happened", () => {
  assert.ok(soundsLikeResult("It held 40 kg")); assert.ok(soundsLikeResult("ran 200 passes")); assert.ok(!soundsLikeResult("Ordered the parts"));
});
test("a name comes from their words, then a file that has one", () => {
  assert.equal(nameFrom("A camera slider. It moves 60 cm.", []), "A camera slider");
  assert.equal(nameFrom("", ["motor_bracket-v2.stl"]), "Motor bracket v2");
  assert.equal(nameFrom("", ["IMG_2041.jpg"]), "");
  assert.equal(nameFrom("", ["Screenshot 2026-12-31 at 2.38.png"]), "");
});
test("the title isn't said twice, and a sentence cut short keeps all its words", () => {
  assert.equal(restAfter("Rebuilt the gearbox", "Rebuilt the gearbox\nIt held 40 N·m."), "It held 40 N·m.");
  assert.equal(restAfter("Rebuilt the gearbox", "Rebuilt the gearbox. It held."), "It held.");
  assert.equal(restAfter("I grew mushrooms", "I grew mushrooms on coffee grounds"), "I grew mushrooms on coffee grounds");
  assert.equal(restAfter("A bracket", "A bracket"), "A bracket");
});
test("a result is found in their own words, and nothing is made up when there isn't one", () => {
  assert.equal(resultIn("A hard hit sheared teeth. I cut a new one in steel and it held 40 N·m for two hours."), "It held 40 N·m for two hours");
  assert.equal(resultIn("Ordered 4 parts. It works now."), "");
  assert.equal(resultIn("Still building it"), "");
});

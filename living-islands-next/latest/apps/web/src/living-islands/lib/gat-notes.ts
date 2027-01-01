/* ------------------------------------------------------------------------------------------------
 * The teaching notes of the GAT lessons (4 Dec 2026). One note a lesson: the big idea, something like it in real life,
 * how to spot it, the steps, the usual traps, a short line to remember and 3 quick questions.
 * Written from the research of 4 Dec 2026 (vault: design/gat-research-2026-12). Short sentences, for students who read
 * English as a second language. Shown inside each lesson and together in the Pattern guide on GAT home.
 * Nothing here says what the real test will contain: MOE does not publish it.
 * ---------------------------------------------------------------------------------------------- */

export interface GatNote {
  idea: string;
  life: string;
  spot: string;
  steps: string[];
  traps: [string, string][];
  hook: string;
  /** Quick check: question, 3 answers, index of the right one, why. */
  quiz: { q: string; a: [string, string, string]; right: 0 | 1 | 2; why: string }[];
}

export const GAT_NOTES = {
  look: {
    idea: "A grid looks hard, but you solve it one small thing at a time.",
    life: "Before a trip you don't ask \"Is my whole bag OK?\" You check shirt, shoes, book, money. One thing, then the next.",
    spot: "Look only at the top row first. Ask: what is different from picture 1 to picture 2?",
    steps: ["Pick one thing from the list: shape, size, shading, number, direction or position.", "Follow only that thing along the top row.", "Check row 2. Does the same thing happen?", "Do it in row 3. Then go to the next thing on the list."],
    traps: [["Looking at everything", "If you look at the whole picture, nothing stands out. One thing at a time."], ["A new change", "A choice changes something that never changes in the grid, like the shading. Cross it out."], ["One step too many", "Rows can start in different places, but the step is the same size."]],
    hook: "One thing. One row. One more.",
    quiz: [
      { q: "Which row do you look at first?", a: ["The top row", "The bottom row", "All of them together"], right: 0, why: "The top row is complete, so it shows you the rule." },
      { q: "Full rows show 1, 3, 5 dots. Row 3 shows 2, 4 and a gap. How many dots?", a: ["5", "6", "8"], right: 1, why: "The step is 2 more each time: 2, 4, 6." },
      { q: "Nothing in the grid changes shading. One choice has a new shading. What do you do?", a: ["Pick it, it is different", "Cross it out", "Count its sides"], right: 1, why: "If the grid never changes it, the answer doesn't either." },
    ],
  },
  say: {
    idea: "Make the answer in your head before you look at the choices.",
    life: "When you shop with a list, you walk straight to the rice. With no list, everything in the shop looks good.",
    spot: "Are your eyes jumping between the grid and the choices? Stop. Go back to the grid and say the answer.",
    steps: ["Cover the choices with your hand, or just don't look.", "Say each part of the missing picture: \"big, black, circle\".", "Now look down and find it.", "If it isn't there, one part of what you said is wrong. Check the parts again."],
    traps: [["Choices first", "All four choices look possible until you have a rule."], ["Half an answer", "If you only say \"a circle\", two choices may fit. Say the size and the shading too."]],
    hook: "Say it, then find it.",
    quiz: [
      { q: "When do you look at the choices?", a: ["First", "After you say the answer", "Never"], right: 1, why: "The wrong choices are made to look right. Know the answer before you meet them." },
      { q: "Shape says star. Shading says grey. Number says two. What do you say?", a: ["Two grey stars", "A star", "Something grey"], right: 0, why: "Say every part, so only one choice fits." },
      { q: "What you said is not in the choices. What now?", a: ["Pick the closest one", "Start again from the choices", "Check each part again"], right: 2, why: "Usually just one part is wrong. Find which one." },
    ],
  },
  check: {
    idea: "A rule is only a rule if it works in another row too.",
    life: "A key that turns in one door may be the wrong key. Try it in the next door before you trust it.",
    spot: "You found something in the top row and feel sure. That is the moment to test it once.",
    steps: ["Say your rule: \"it gets one more each time\".", "Test it on row 2.", "Put your answer in the gap and look down the last column too.", "If one thing is wrong, fix that one thing. Don't start again."],
    traps: [["Copied a neighbour", "A choice that is the same as a picture already in the grid looks familiar. It is often a trap."], ["One thing wrong", "The choice has the right shape but the wrong size. Check every part you said."], ["Checking too much", "One quick check is enough. Three checks cost you the next question."]],
    hook: "Works in one row? Try one more.",
    quiz: [
      { q: "Your rule works in row 1 but not in row 2. What does that mean?", a: ["Row 2 is a mistake", "The rule is wrong", "Use it anyway"], right: 1, why: "The same rule works in every row." },
      { q: "A choice is exactly the same as the picture beside the gap. What is it, most often?", a: ["A trap", "The answer", "A rule"], right: 0, why: "Copies look familiar. Trust your rule, not the feeling." },
      { q: "How many times should you check?", a: ["Never", "Once", "Until you feel sure"], right: 1, why: "One quick check catches most mistakes and keeps you on time." },
    ],
  },
  each: {
    idea: "Every row has the same three things, in a different order. Find the one that is missing.",
    life: "Three friends share three jobs: cook, wash, sweep. They change every day, but every day still has one cook, one washer and one sweeper.",
    spot: "Take picture 1 of the top row. Can you find the same thing in row 2, but in a different place? Then it is probably one of each.",
    steps: ["List the three things in row 1.", "Find the same three in row 2.", "See which two are already in row 3.", "The missing one goes in the gap. Then do the same for the next part, like the shading."],
    traps: [["Copied a neighbour", "The things already in row 3 can't be used again."], ["Looking for a step", "Train, car, bicycle does not get bigger or turn. There is no step, only a set of three."], ["Checking only one thing", "The picture can be one of each, and the shading can be one of each too, in another order."], ["Making up a story", "\"The car goes to the train\" is not a rule. Look only at what you can see."]],
    hook: "Same three, new order. Who is missing?",
    quiz: [
      { q: "Full rows have a train, a car and a bicycle. Row 3 has a bicycle and a train. What is missing?", a: ["A bicycle", "A bus", "A car"], right: 2, why: "Row 3 needs one of each, and the car isn't there yet." },
      { q: "Row 1 goes 1 dot, 2 dots, 3 dots. Row 2 goes 3 dots, 1 dot, 2 dots. Which rule?", a: ["Step by step", "One of each", "No rule"], right: 1, why: "Row 2 does not go up by the same step, but it has the same three." },
      { q: "You don't know the English word for a picture. What do you do?", a: ["Give it your own name", "Skip the question", "Guess"], right: 0, why: "\"The thing with two wheels\" is a fine name. You only need to tell the pictures apart." },
    ],
  },
  turn: {
    idea: "A small part moves round the main shape by the same number of stops each time.",
    life: "A bus on a roundabout with 8 stops. It goes 2 stops, then 2 stops, then 2 stops. If you know where it is now, you know where it goes next.",
    spot: "The main shape stays still, but a triangle, a dot or the black half is in a new place in every picture. Put your finger on it and follow it.",
    steps: ["Choose one part. Forget the others.", "Count the stops from picture 1 to picture 2. Which way round is it: with the clock, or against it?", "Picture 2 to 3 is the same move. Row 2 is the same move too.", "Make that move in row 3. Then do the next part. It may go the other way, or be one of each."],
    traps: [["Wrong way round", "Right number of stops, wrong direction. Turn your finger, not only your eyes."], ["It didn't move", "A choice with the part in the same place as the picture before."], ["Thinking all parts move together", "Often they don't. Follow each part alone."]],
    hook: "One part. Count the stops. Which way?",
    quiz: [
      { q: "A dot is at the top. It moves 2 stops clockwise. Where is it now?", a: ["On the right", "On the left", "At the bottom"], right: 0, why: "One stop is top right. Two stops is right. That is a quarter turn." },
      { q: "A dot goes right, bottom right, bottom. What is the move?", a: ["2 stops clockwise", "1 stop clockwise", "1 stop anticlockwise"], right: 1, why: "Each place is the next stop on the way round, with the clock." },
      { q: "The triangle turns, but the circle's shading doesn't. It is white, black, half, and in row 2 black, half, white. What is the shading rule?", a: ["It turns too", "One of each", "It gets darker"], right: 1, why: "The same three shadings in a new order. Two parts can follow two different kinds of rule." },
    ],
  },
  grids: {
    idea: "A hard grid is two or three easy grids on top of each other.",
    life: "Ordering a drink: which drink, what size, how much ice? You answer three small questions, not one big one.",
    spot: "Two things change from picture 1 to picture 2, like the shape and the shading. Say \"two rules\" to yourself.",
    steps: ["Start with the easiest thing. Find its rule and say the answer for it.", "Cross out every choice that breaks it.", "Ask: is there one more? Find the next rule and cross out again.", "Two choices left? Look at how they are different. That is the rule you still need."],
    traps: [["Stopped early", "The most common mistake. The wrong choices follow one rule and break another."], ["Mixing the rules", "Shape can be one of each while the size goes step by step. Keep them apart."], ["Forgetting your first answer", "Say all the parts again at the end: \"big, black, circle\"."]],
    hook: "Found one? Look for one more.",
    quiz: [
      { q: "You found the rule for the shading. What next?", a: ["Pick an answer", "Look for one more rule", "Check the shading again"], right: 1, why: "Many grids have two or three rules." },
      { q: "Two choices are left. One is big and one is small. What do you check?", a: ["The size rule", "The shape rule", "Both choices again"], right: 0, why: "The difference between them shows you what to look at." },
      { q: "Can the size go step by step while the shape is one of each?", a: ["No", "Yes"  , "Only in colour"], right: 1, why: "Each thing has its own rule." },
    ],
  },
  overlays: {
    idea: "Picture 3 is made from pictures 1 and 2. Count the dots, or put one picture on top of the other.",
    life: "Two friends each bring a list of snacks. Join: buy everything on both lists. Keep: buy only what is on both lists. Cancel: if it is on both lists, don't buy it, buy the rest.",
    spot: "Nothing turns and nothing grows step by step. Dots: is picture 3 the two numbers added, or one taken away? Lines: find one line that is in both picture 1 and picture 2, then look for it in picture 3.",
    steps: ["Dots? Count them, not where they are. 3 and 2 make 5: add. 5 and 2 make 3: take away.", "Lines? In row 1, find a line that is in both pictures.", "Is it gone in picture 3? The rule is cancel.", "Is it still there? Look at the other lines. All there: join. All gone: keep.", "Test it on row 2. Then do row 3 one line at a time: \"stay\" or \"go\"."],
    traps: [["Wrong line rule", "The join answer, the keep answer and the cancel answer are often all in the choices."], ["Forgetting picture 2", "Lines that are only in picture 2 count too."], ["No shared line", "If no line is in both, join and cancel look the same. Use another row."]],
    hook: "Count the dots. Follow the shared line.",
    quiz: [
      { q: "Picture 1: flat line, slanting line. Picture 2: flat line, standing line. The rule is keep. What is in picture 3?", a: ["Only the flat line", "All three lines", "The slanting and the standing line"], right: 0, why: "Keep means only the lines that are in both." },
      { q: "The same two pictures, but the rule is cancel. What is in picture 3?", a: ["Only the flat line", "All three lines", "The slanting and the standing line"], right: 2, why: "The flat line is in both, so it goes. The others stay." },
      { q: "The shared line is in picture 3, and so is every other line. Which rule?", a: ["Keep", "Join", "Cancel"], right: 1, why: "Everything stays, so it is join." },
    ],
  },
  space: {
    idea: "In a few grids, the place of the box or a small sign tells you what to do.",
    life: "Write a big b on paper and hold it to a mirror. You see a d. The round part is on the other side, but still at the bottom.",
    spot: "Picture 3 is picture 1 facing the other way: mirror. The middle pictures look like signs: instruction. One small square in a new place each time: moving square.",
    steps: ["Mirror: swap left and right. The height stays the same.", "Instruction: find the same sign in another row. What did it do there? Do that.", "Moving square: the row gives the height, the column gives left, middle or right.", "One long row: find the step, then take one more."],
    traps: [["Mirror, not turn", "A mirror swaps only left and right. A half turn also swaps top and bottom."], ["Wrong sign", "Use the sign in row 3, not the sign in the row above it."], ["Half an answer", "The right height but the wrong side. You need both."]],
    hook: "Mirror: swap the sides. Sign: do what it did. Square: row and column.",
    quiz: [
      { q: "A flag is at the top left. What does the mirror show?", a: ["Top right", "Bottom left", "Bottom right"], right: 0, why: "Left and right swap. Top stays top." },
      { q: "A sign changed a white star into a black star. Row 3 has the same sign and a white moon. What is the answer?", a: ["A white moon", "A black moon", "A black star"], right: 1, why: "The same sign does the same thing to the new picture." },
      { q: "Row 3 is always at the bottom. Column 3 is always on the right. Where is the square?", a: ["Top right", "Bottom middle", "Bottom right"], right: 2, why: "Put the two together." },
    ],
  },
  speed: {
    idea: "Every question is worth a try, so don't lose three easy ones to save one hard one.",
    life: "Picking mangoes. Take the low ones first. Come back for the high ones if there is time.",
    spot: "You are reading the same grid again and you have no new idea. That is the sign to move on.",
    steps: ["100 questions in 60 minutes is 36 seconds each. Easy ones take 15 to 20, and that buys time for the hard ones.", "Stuck? Try rows, then columns, then one small part.", "About 45 seconds and no idea? Cross out what you can, pick the best one left, flag it and go on.", "Look at the clock after each part: question 20 by minute 8, 40 by 17, 60 by 27, 80 by 38.", "Finish question 100 by about minute 50. Put an answer on every empty question first. Then use the last 10 minutes to go back to your flags."],
    traps: [["\"I already used a minute, so I must finish it\"", "That minute is gone. Save the next one."], ["Skipping Say to go faster", "Then you read the choices again and again, which is slower."], ["Changing answers for no reason", "Change an answer only if you can say why the old one breaks a rule."], ["Empty boxes", "With 4 choices a guess is right about 1 time in 4. An empty box is never right."]],
    hook: "Stuck? Best guess, flag it, move on.",
    quiz: [
      { q: "It is minute 27 and you have finished question 60. Are you on time?", a: ["Yes", "No, too slow", "No, too fast"], right: 0, why: "60 questions by about minute 27 leaves time for the harder ones, and for your flags." },
      { q: "You have looked at one grid for 45 seconds. No idea. What now?", a: ["One more minute", "Best guess, flag it, move on", "Leave it empty for good"], right: 1, why: "You can come back to a flag. You can't get the minute back." },
      { q: "Two minutes left and 6 questions are empty. What first?", a: ["Solve the hardest one", "Check question 1", "Put an answer on all 6"], right: 2, why: "Six guesses give you about one or two more right. If the rules on the day say wrong answers lose marks, guess only where you can cross some out." },
    ],
  },
} satisfies Record<string, GatNote>;

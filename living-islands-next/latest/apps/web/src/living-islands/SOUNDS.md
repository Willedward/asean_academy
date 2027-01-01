---
title: Living Islands sound effects
tags: [nextscholar, living-islands, sound]
approved: 2026-11-06 (open question A100)
code: lib/sfx.ts (recipes), lib/audio.ts (shared AudioContext, effects bus, Sounds switch)
---

# Sound effects

13 small sounds, ported from the prototype's `snd()` recipes. Every sound is made in code with Web Audio: nothing is recorded, nothing to license, no files to download.

## Rules

- **Off to start.** The Sounds switch (Me > Settings, the Demo menu "Sounds: off/on", and the Music button, which also turns Sounds on) controls them. Turning Sounds on plays "pop" so you hear that it worked.
- **Silent while the tab is hidden.** The AudioContext also sleeps then (lib/audio.ts).
- **Never stings on a mistake.** "wrong" is one soft low note, never a buzzer.
- **Reduced motion does not mute sound**, and neither does the Celebrations switch. Only the Sounds switch does.
- **Lite mode keeps sounds.** They are tiny. (Lite mode still turns music off.)
- **No sound where marking comes at the end:** mocks (maths, English, GAT), checkpoints and the readiness check give no right or wrong sounds.
- `playSfx(name)` never throws and does nothing on the server or in a browser without Web Audio.

## The 13 sounds

| Name | What it sounds like | Where it plays |
| --- | --- | --- |
| right | Two quick rising notes | A right answer when checked: maths practice paper, maths lesson questions (active recall), Try again and mixed review, recheck, English questions in lessons and practice, Word review, GAT practice and GAT lessons |
| wrong | One soft low note, never a buzzer | A wrong answer when checked, in the same places as "right" (an English first miss with a second go counts) |
| hint | A tiny three-note sparkle (the prototype's "clue") | A hint opened: maths papers and review, English questions, GAT practice and GAT lessons |
| showMe | A soft page turn (the prototype's "give") | "Show me how" on the maths paper and review; "Show the answer" on an English question |
| lesson | A short four-note tune | A maths lesson finished (practice paper Done, or "Pretend I finished it"); an English lesson finished |
| level | A bright rising fanfare | The level up card, and the island or stop done card after a passed checkpoint (the prototype's "unit" card) |
| badge | A shimmer of high notes | The new badge card |
| streak | A warm whoosh with a low note | The streak milestone card |
| mastered | Two bell strikes | A Try again question cleared (250 ms after it is marked); a recheck passed (on the result) |
| hatch | Two little cracks, then a chirp | The egg hatching on the first visit (1.4 s after "Hatch the egg", as the shell opens) |
| chirp | Two short chirps | Tapping the hornbill on the map (laptop map). The tap still reaches whatever is under the bird |
| sail | A soft wave swell | Sailing on after a passed checkpoint: maths "Sail on" (also in Lite mode, where there is no boat scene) and English "Sail on" |
| pop | One soft pop | Small confirmations: Make or Update my plan, a question report sent, Sounds switched on (Settings or the Demo menu) |

The celebration cards play their sound once when they open (screens/celebrate/cele-parts.tsx `CeleLayer`), whichever screen opened them.

## How it is built

- `lib/sfx.ts`: `playSfx(name: SfxName)`, `playSfxLater(name, ms)`, the recipes (`SFX_RECIPES`) and the prototype's three helpers: `tone` (sTone), `bell` (sBell, a tone plus two quiet overtones) and `noise` (sNoise, filtered white noise).
- Sounds go through a gain of 0.5 into the shared effects bus (`fxOut()`, gain 0.22), the same loudness as the prototype (0.22 x 0.5).
- `lib/audio.ts`: `soundsOn()` (switch on and tab visible), `soundsStore` and `useSoundsSetting()` for the switch.
- Tests: `lib/sfx.test.ts` (every name has a recipe, safe no-op without a window or an AudioContext, silent when off or hidden, "wrong" is one soft note).

## Not wired yet

- The rail avatar (the prototype also chirped when you tapped it): in the app it is a picture, not a button.
- The phone map: the hornbill sits on the "you are here" stop, so a tap there opens the island instead.
- GAT "Show me" (lighting up the rows after an answer) has no sound: it is not giving up.

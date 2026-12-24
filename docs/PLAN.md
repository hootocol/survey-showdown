# Survey Showdown — Project Plan

> **This file is the source of truth for the project.** Conversation context gets
> summarized and lost; this file does not. Every decision, requirement, and the
> build checklist lives here. Tick `- [x]` as items land. When a decision changes,
> update this file in the same commit.

Last updated: 2026-12-07

**Status:** Phases 0–5 done — a full game, including the bonus round, plays on the
TV with sound, both themes, undo/redo and saved games, from the sample sets or your
own (question set library with an editor; no files, D26). Claude writes question
sets (Phase 7), and with the mic Claude judges what players say (Phase 6, D29).
Not tried against the real API or a real mic yet: both need the host's key and Chrome.

---

## 1. What this is

A survey-style party game played on a TV. Two families compete to guess the most
popular answers to survey questions ("we asked 100 people…"). The app is run by a
host on a laptop that is connected to a TV by HDMI or casting.

**Personal project.** Not a Clinekt project. No Jira, no Clinekt conventions,
no `CD-` ticket keys. Repo: `github.com/hootocol/survey-showdown` (public).

---

## 2. Decisions log

| #   | Decision                                                                            | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **Name: Survey Showdown**, repo `survey-showdown`                                   | Kebab-case is the GitHub convention.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D2  | **Original identity — no TV-show branding**                                         | The game uses the well-known survey-game _mechanics_ (rules aren't owned), but must NOT use the TV show's name, logo, board look, theme music, sound effects, or catchphrases. Board, colors, fonts and sounds are our own original designs. See §9.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D3  | **Public repo** under the personal account `hootocol`                               | Never commit API keys (see §7.4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| D4  | **Free hosting: GitHub Pages**                                                      | Static site, deployed by GitHub Actions from `main`. HTTPS is required for microphone access, and Pages provides it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D5  | **Stack: Vite + React + TypeScript**                                                | No backend. Everything runs in the browser.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D6  | **Branching: `main` only**                                                          | Solo project. Feature branches + PRs optional; no `dev` branch.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| D7  | **AI model: Claude Haiku 5.5 (`claude-haiku-5-5`) from the start**                  | Used for answer matching and survey generation. ~$0.00015 per match check, ~$0.01 per game (list price $0.10 / $0.50 per 1M input/output tokens as of Nov 2026).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| D8  | **API key entered by the user in Settings, stored in browser `localStorage`**       | Billed to the user's own Anthropic Console account (prepaid credit; separate from a Claude.ai subscription).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| D9  | **Speech-to-text: browser Web Speech API** (Chrome/Edge)                            | Free. Claude only judges the _text_.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D10 | ~~**Local fuzzy matching runs first; Claude is the fallback**~~ (superseded by D29) | Game is fully playable with no key and with mic turned off (host clicks answers manually).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D11 | **Undo is built into the game engine** (event log), not bolted on                   | Any number of steps back, plus redo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D12 | **Two windows: Host Console + Game Board**, synced via `BroadcastChannel`           | Works with HDMI as an extended display (board window full-screen on the TV) or by casting just the board tab.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| D13 | **AI-generated surveys are labeled as AI-generated**                                | Point values are Claude's estimates, not real 100-person polls. All values editable before play.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| D14 | **Hash-based routing** (`#/host`, `#/board`, `#/library`, `#/settings`)             | GitHub Pages has no SPA fallback; hash routes avoid 404s on refresh.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D15 | **Themes: "Classic" (year-round, default) and "Holiday" (switchable)**              | Holiday = an original CSS/SVG stage built from the user's reference image (2026-12-07): neon side panels with holly / snowflake / gift icons, red-green-blue bulb rows, garland with gold star and red bow, presents and ornaments, reflective red floor. The reference image itself is **not** used or committed (it shows the TV show's name, and its rights are unknown); our centre marquee says **SURVEY SHOWDOWN**. Theme is a host setting, saved in the browser and sent to the board window.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| D16 | **A board holds 4 to 10 answers** (user, 2026-12-07)                                | Replaces the earlier 3–8. The engine refuses a round outside 4–10; the board lays out 8 slots (two columns of 4) for up to 8 answers and 10 slots (two columns of 5) for 9–10. A sudden-death board shows its single tile in the 4-slot column.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| D17 | **A wrong answer plays the crowd's "oooo"** (user, 2026-12-07)                      | Original Web Audio synthesis of a disappointed crowd, played right after the strike buzz on every wrong answer: main-round strikes, face-off misses and a failed steal. Not a recording.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| D18 | **AI question sets load straight into the library** (user, 2026-12-07)              | From the survey library: give a topic and how many questions; Claude's questions are added to a new (or the chosen) question set immediately, no copy/paste. Remove any question you don't want; ask for N more for the same set, and Claude is told the questions already in it so it doesn't repeat them. Every question stays editable (D13).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| D19 | **Always show whose turn it is** (user, 2026-12-07)                                 | Both the TV and the host console label each family: **Face-off** (both), **Play or pass?** (face-off winner), **Playing** (the family answering), **Steal!** (the other family after three strikes). The family with the turn glows (red and pulsing for a steal); the other dims. One engine rule (`turnRole`) drives both screens.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D20 | **Bonus round: the host clicks, the clock never cuts them off** (2026-12-07)        | Host clicks the survey answer given, "Not on the survey", or Pass; passed questions come back. Time-up only sounds and shows — the host ends the turn, so an answer given before the buzzer still counts. Unanswered questions score 0. Words of an answer not on the survey can be typed at reveal (optional). Each pack carries 5 `bonusQuestions`; a pack without them uses unplayed main questions. The bonus total is a prize, not added to the family's game score.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| D21 | **A repeated answer gets a quick "dn-dn" buzzer** (user, 2026-12-07)                | When player 2 repeats player 1's survey answer, the board plays two quick, low buzzer hits and the host sees "ask them to try again"; nothing is recorded, the question stays open.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| D22 | **Bonus answers show as they're given; points wait** (user, 2026-12-07)             | Each answer's words appear on the board the moment the host records it (for one not on the survey, a dash; with the AI listening, its summary of what was said, D24). After the clock, **Reveal** turns over the points one answer at a time. Player 1's answers and points stay up after their last reveal; the host clicks **Hide player 1's answers** before player 2 comes back. Replaces the earlier words-then-points reveal.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| D23 | **Bold, forceful sounds** (user, 2026-12-07)                                        | Every sound is louder and carries a low-end layer (a diving "thump" or a sub-bass note) for weight, except the clock tick and the points chime. The mix runs hot through a soft saturator (grit), a fast compressor, then make-up gain: peaks sit near 0.9 of full scale, never clipping; 10–24 dB louder than before.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D24 | **Fast money: the host picks, the AI summarises** (user, 2026-12-07)                | The host never types what was said. Collecting answers by hand, the host clicks the survey answer given, or **Not on the survey**; the board shows the survey's words (or a dash). When the AI is listening (§7.1), it matches what was said to a listed answer or none, and the board shows a short summary of what the player said; the host can still override. **Not on the survey**, **Pass** and **End turn** sit above the answer list.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| D25 | **An intro tune when a game starts** (user, 2026-12-07)                             | About 7 s of electronic game-show music: synth brass stabs, an arpeggiated lead, an octave-bouncing bass and drums over an original I–vi–IV–V in D, ending on one big chord. The user asked for something resembling the show's theme, "just different enough": declined, a deliberate near-copy of a copyrighted melody is still a copy (§9). It is original, in the same spirit. Anything on the board cuts it short, so play never waits for it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| D26 | **No question set files** (user, 2026-12-07)                                        | Sets are never imported or exported: they are made in the app, by the AI (Phase 7). The library keeps the editor for fixing a set and the samples; the import/export built in Phase 2 was removed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D27 | **Sets are generated, never started blank** (user, 2026-12-07)                      | The library's **Generate a question set** (topic, optional; 2–15 questions) replaces **New question set**; in a set, **Generate more** (1–15) and **New bonus questions** replace adding blank questions. The editor stays for fixing what Claude wrote. Requests use low effort so the host waits less; spare bonus questions are asked for (7 for 5) in case some aren't usable.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D28 | **Your own question, Claude's answers** (user, 2026-12-07)                          | Before a game, the host can type a question into a set (**Your own question** → **Add it, with answers**); Claude writes its answers and points, keeping the host's wording, and it opens in the editor to check. A question the set already has is refused before asking Claude. A game in progress is unaffected: it plays the copy of the set it started with.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| D29 | **Claude judges what the mic hears; no word matcher** (user, 2026-12-07)            | Everything the mic hears goes to Claude, which says which answer it is, or none, or a pass (bonus round), with a short summary of what was said. There is no local word matching. So the mic needs an API key; without one (or in a browser without speech recognition) the host clicks, as before. Claude's call is shown as a suggestion (**Accept** / **Not it**). A switch beside **Listen**, **Accept Claude's call automatically**, applies it without a click; it is remembered in this browser. A call that arrives after the game has moved on is dropped, and a call on screen is withdrawn once the host does anything else.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| D30 | **Bonus round clocks: 40 and 50 seconds** (user, 2026-12-07)                        | 20 and 25 seconds was too short to read each question aloud, hear the answer and (with the mic) let Claude judge it. The defaults are now 40 s for player 1 and 50 s for player 2, set per game on the New game form (**Player 1's bonus seconds**, **Player 2's bonus seconds**).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D31 | **Hands-free bonus round** (user, 2026-12-07)                                       | Reading each question and then clicking **Listen** was clunky. With the mic available (a key, and Chrome or Edge), once the host starts the clock the bonus round runs itself. The current question shows on the TV board for the player to read. The mic listens straight away, and each answer Claude hears is recorded as it comes, with no **Accept**. The game then moves to the next question and listens again. Silence, no answer caught, or Chrome stopping the mic by itself just means listening again; the host sees **Listening…** while the mic is on. A repeat of player 1's answer gets "try again" and is listened for again. At time-up, words already being said are judged and recorded, then the turn ends by itself. A failed call or mic (or one that keeps stopping the moment it starts) stops listening until the game moves on or the host clicks **Listen**; there is no **Stop listening** while it runs, but the host can start the mic afresh with **Restart mic** (**Listen** when it's off, as in a turn brought back by an undo with no time left; user, 2026-12-08). It's hidden while an answer is judged and at the buzzer. Space doesn't press it, so a stray tap can't cut off an answer. The host can still click any answer, **Pass** or **End turn**, and undo. A turn brought back by an undo with its time already gone is ended by the host, not by itself. Without the mic, the host reads and clicks as before (D20), with the question on the board too.                                                                                                                                                                                                                               |
| D32 | **Space bar presses Listen** (user, 2026-12-07)                                     | So the host can start the mic without looking for the button. Space presses whichever of **Listen** / **Stop listening** is showing, whenever those buttons show (main rounds; in the bonus round only after an error stopped the mic). It's ignored while typing in a field and on key repeat, and while the key works it no longer presses the button last clicked (a second strike by accident). The cost: there, the host can't press other buttons with space (Enter still does).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D33 | **A script for the host before each bonus turn** (user, 2026-12-08)                 | While a bonus turn waits for **Start the clock**, the host screen shows a script to read aloud, in the user's own words: the rules for player 1, and for player 2 the partner's points, the points still needed and the repeat-answer buzzer (the user dropped its "remind everybody… cover 'em up" line, since the answers are already hidden by then). The seconds come from the settings; player 1 "did pretty good" from half the goal up, else "had a tough round"; at or past the goal, "That's already enough to win." The user chose this wording knowing it is close to the TV show's host patter: a deliberate exception to D2 for this text only (`src/views/host/bonusIntro.ts`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| D34 | **Family members by name, and who's up** (user, 2026-12-08)                         | Setup takes each family's members (optional, up to 8, captain first, comma-separated, each name once). The game then says who's up on the host screen and the TV, by the show's order (`src/engine/lineup.ts`): each round's face-off sends each family's next member in line (wrapping), and, when both face-off players miss, one player at a time (D48); the family in control answers down its line from the member after the last of its own sent up in the face-off (its opening player, or the last sent up one at a time: D48), one turn per answer, right or wrong; a steal is talked over, then given by the captain. In the bonus round the family picks its two players by name (player 1 first in line, player 2 the first who isn't player 1, until it picks), and the host's prompts and the TV name them. A family with no names plays as before. Names follow one rule in setup and the engine (`isMemberList`): not blank, no two the same ignoring case.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D35 | **Whose turn in the face-off**, ~~and the two-mic buzz-in~~ (user, 2026-12-08)      | The face-off knows who answers first (`FACEOFF_BUZZ`, undoable): the host clicks **⟨family⟩ answer first** (the two-mic buzz-in that once entered it by itself came out with D49). That family's panel lights up as **Answering** on the host screen and the TV, the other dims; after a miss or an answer below the top one, the other family answers; the top answer, or both having answered, ends the turns (the host picks the winner); both missing goes one player at a time (D48). The host clicks **Listen** for each face-off answer (D49 dropped the mic starting by itself as the question goes up).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| D36 | **The first question waits for Start round** (user, 2026-12-08)                     | **Start game** no longer shows round 1's question: the host opens the board window, drags it onto the TV, then clicks **Start round**. Until then the board shows the families and the title, and the host sees "Open the board window and put it on the TV, then start the round." The face-off is fair from its first word: the question goes up on both screens at once.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D37 | **The mic doesn't go deaf** (user, 2026-12-08)                                      | Seen in play: the bonus round missed answers after question 1, and a mic would hear sound but never speech, and ignore Stop. Three fixes. (1) Hands-free, the mic is back on the moment it hands words over; words wait in line for Claude, each judged on the question it was said for: words finished before the last answer was recorded are left out (the next question hadn't been read out), and a recorded answer no longer restarts the mic (which cut the next answer off). The turn doesn't end at the buzzer while words wait. (2) A new mic waits for the old one to end (up to 1 s) before starting: started meanwhile, Chrome's can lock up. (3) Stop listening always stops: if Chrome hasn't ended the mic 1.5 s later, it's switched off and what was heard is judged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| D38 | **Reveal the rest** (user, 2026-12-08)                                              | Once a round is won, **Reveal the rest** shows every answer nobody gave on the board, for no points, in one step (one undo). The host can still click them one by one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D39 | **The top answers after the bonus round** (user, 2026-12-08)                        | Once both players are done, the host clicks **Show the top answer to question N** for each question in turn; the TV adds a gold third column with that question's #1 answer and its points beside the players' answers, which stay up with the total. Each one flips up with its sound; undo takes one back.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| D40 | **Thanksgiving board theme** (user, 2026-12-08)                                     | A third TV theme beside Classic and Holiday, picked in the same Board theme setting: a harvest table at dusk. Plum-walnut stage, a vine of autumn leaves with amber lights strung beneath, walnut-plank floor with pumpkins, gourds and wheat at each end, a pumpkin on a cranberry-and-gold garland topping the title marquee, sage answer tiles with cranberry ranks, and neon leaf, pumpkin and wheat on the side panels. All original SVG/CSS; the leaves' sway stops under reduced motion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| D41 | **Each round opens with a title card** (user, 2026-12-09)                           | As a round starts, the TV shows its title across the stage for about 2.4 s, with a rising sting that lands on a chord: **Round N**, then **Double points** / **Triple points** (any other multiplier: **×N points**, as on the board's badge; none for ×1), or **Sudden death** with **Top answer only**. Undoing the round start takes the card away. `src/views/board/roundTitle.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D42 | **The bank goes to the winners** (user, 2026-12-09)                                 | When a round is won, its bank shows under the bank box as the points the family gets: **+65** on a single round, **65 × 2 = 130** when it counts extra. It grows, then flies down to the winning family's score and fades as it lands; that score holds for a second, then counts up to its new total. An undo drops a score at once; a board window opened mid-game shows the score as it is. Reduced motion: the award fades in place and scores change at once. `src/views/board/bankAward.ts`, `useCountUp.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D43 | **Is the TV ready?** (user, 2026-12-09)                                             | The board window tells the host its state as it opens, whenever it goes full screen or sound goes on or off, and when asked; the host asks every 2 s (the host, because Chrome slows a hidden window's timers but still delivers its messages). A board says goodbye as it closes, and 6 s without a word counts as closed. Until the first round starts, the host screen lists **Board window open**, **Board full screen**, **Sound on** and **Mic ready** (optional: a Claude key and Chrome or Edge), each with how to fix it. During play, only the first thing wrong on the TV shows, as one **TV:** warning line. Known limit: two board windows open at once (a duplicated tab) both answer, so the list shows whichever spoke last. `src/views/host/readiness.ts`, `ReadyList.tsx`, `src/sync/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| D44 | **Play again** (user, 2026-12-09)                                                   | Once a game is won, unless the bonus round is under way, a **Play again** section sits under it: the next game keeps the families, members and settings, on the question set picked there, or on one Claude writes there (**Have Claude write a new set**, which picks it). It's the main button once the bonus round is over (or there's none to play) and the last answers are up; before the bonus round it's offered but not pushed. (Play the bonus round likewise waits for Reveal the rest.) Undo after it goes back to the setup screen, not into the old game. The generate form is the library's, loaded on first use so the console still loads without the Claude SDK. `src/views/host/PlayAgain.tsx`, `packFit.ts`, `PackPicker.tsx`, `src/views/library/GenerateSetForm.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D45 | **New Year's, Independence Day and Beach board themes** (user, 2026-12-09)          | Three more TV themes in the same Board theme setting, each original SVG/CSS. **New Year's**: midnight navy, gold bead swags, gold/silver/violet fireworks blooming along the top, confetti drifting behind the board, a glitter floor with champagne and party hats, a clock at midnight topping the title, violet tiles with gold ranks. **Independence Day**: night sky with red/white/blue fireworks, pleated bunting fans and swags along the top, a gingham picnic blanket for the floor with watermelon and sparklers, a star over a bunting fan topping the title, blue tiles with red ranks. **Beach**: a sunset sky with the sun setting behind the board, a teal sea, palm silhouettes leaning in at the top corners, gulls, surf on a sand floor with a beach ball, starfish, shell and sandcastle, a beach ball on a rope of shells topping the title, turquoise tiles with coral ranks. Each theme's artwork (stage, side-panel icons, title topper) is listed once in `themeArt.ts`. Under reduced motion the fireworks hold still, the sparklers and palm fronds stop moving, and the confetti is left out.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D46 | **The face-off ends by itself** (user, 2026-12-10)                                  | The face-off is over once the top answer is up, or both players have answered and one of them is on the board: the top answer wins; of two answers, the higher wins (a tie goes to whoever answered first); a single answer on the board wins over a miss, either way round. When the host recorded who answered first (D35), the engine then names the winner and moves straight to **Play or pass?** (in sudden death it awards the round), so a decided face-off can't be left running with later answers counted as face-off answers. When nobody said who answered first, the engine can't tell who won: it takes no more face-off answers, and the host is told "The face-off is over: pick who won it." (an answer the mic hears then is refused with the same words) (`isFaceoffOver` in `src/engine/engine.ts`). A face-off now reveals at most two answers. Saves from before this (format 1) load with their face-off buzz-ins and undone events dropped, so each of their face-offs waits for the host's click as it did then; (since D48, one with a double miss can't replay and starts fresh); a save whose face-off took more answers after it was decided can't be replayed and starts fresh.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| D47 | ~~**Face-off players lock in their mics**~~ (user, 2026-12-10; taken out by D49)    | With the two-mic face-off on, each face-off pair locks in its mics before buzzing in, since the mics change hands: the host screen and the TV ask family 1's player to say their family's name into their mic, and whichever mic is clearly the louder (6 dB, two frames in a row) is locked to that family; then family 2's player, who must use the other mic (talking into family 1's says so). Each step, and the buzz, waits for about a third of a second of quiet first, so the end of a name or the round's opening sting isn't taken for the next; the TV asks for a name only once the mics are listening for it. The TV shows **Say “⟨family⟩”** and then **Mic locked in** on each family's panel. Once both are locked, the first mic to talk buzzes its family in (D35); after the face-off anyone can use the mics. The question goes up on the TV only once the first pair has locked in and the mics are listening for the buzz, and the mic's listening (D35, D36) waits for it too; after a double miss they lock in again, with the question already up, only when nobody said who answered first (D48). The host sees a live meter for each mic and whose it is, can skip the lock-in and click who answers first, and is told when both mics carry the same sound for a second of talking in one go while they're listening (the receiver not in stereo), during the lock-in and while waiting for the buzz, in case the channels merge once play starts. This replaces mic 1 always being family 1's: the mic check no longer records which channel mic 1 came in on, and a setting saved with it still reads. `src/speech/faceoffMics.ts`, `src/views/host/useFaceoffMics.ts`, `src/views/host/MicLockIn.tsx`. |
| D48 | **After a double miss, one player at a time** (user, 2026-12-24)                    | When both face-off players miss, the face-off doesn't bring up a new pair: it goes one player at a time, back and forth, each family down its own line (wrapping round to its first member), starting with the next player of the family whose player answered first. When one of them gets an answer on the board, the other family's next player gets one try to beat it: a higher answer wins, a miss or a lower one leaves it with the first, a tie goes to the first; the top answer wins at once. The family that plays then starts with the member after the last of its own sent up in the face-off: its opening player, or the last sent up one at a time; a challenger the host ended the face-off before isn't counted (`faceoffSteps`, `src/engine/lineup.ts`). When nobody said who answered first, the host is told "Both missed: pick which family answers next" and clicks **⟨family⟩ answer next**; nothing is taken until then. The host's status names whose try it is ("Face-off: Al (Smiths) to answer.") and the miss button names them too (**✕ Al (Smiths) missed**); the TV lights that family's panel with the name, as before. Nothing moves on by itself: only an answer or a miss going in passes the turn, entered as before (the host clicks Listen and repeats the answer, or taps). Saves keep their format: a game saved before this with a double miss in any of its rounds mostly can't replay under the new order and starts fresh when reloaded; a few replay, read the new way, so who's up can differ from what was played.                                                                                                                                                                    |
| D49 | **The host repeats every answer; no two-mic face-off** (user, 2026-12-24)           | In every phase but the bonus round, the contestant tells the host, the host clicks **Listen** and says the answer, and Claude judges it and turns it over. So the two-mic face-off (mic check, lock-in, buzz-in: D35's mics, D47) came out, and so did the face-off mic starting by itself when the question goes up (D35); the host clicks who answers first. Built: the mic check in Settings, the lock-in on the host screen and the TV, and the stereo input are gone (the files Phase 9 and D47 name no longer exist); a two-mic setting saved before is ignored and left in the browser, harmless.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| D50 | **Phones as face-off buzzers** (user, 2026-12-24)                                   | For each question's opening face-off pair, a phone at each family's end of the table is its buzzer. The TV shows a QR code; each family scans it once per game with that phone and taps its family name; a phone that locks or reloads rejoins the same game by itself. The whole screen is one button in the family's colour, kept awake. The buttons go live as the face-off question goes up; a press before that is ignored. The first press wins and enters who answers first (`FACEOFF_BUZZ`, as the host's **⟨family⟩ answer first** does); the TV beeps (only the TV) and flashes that family's panel; the other phone shows the other family got there first. Only for the opening pair (user): after a double miss the order is known, or, if nobody buzzed in, the host picks who goes next (D48). The host's buttons always still work. The presses go through a small Cloudflare Worker of the user's own (the account bmxtrackstatus.com deploys from, as its own Worker), one room per game, first press to arrive wins. To build (Phase 10), after D49, starting with a test from two real phones.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

---

## 3. Requirements (from the user)

1. **Surveys** are defined with **header information**, **questions**, and **answers**.
2. Answers come from **100-person surveys**; each answer's **points = number of people who gave it**.
3. Game flow follows the **standard rules of the TV survey game** (see §4).
4. **Single, double and triple point rounds.**
5. **Tracks points** for both families.
6. **Undo / back up** on any action, so a wrong click is easy to fix during play.
7. **Fast-money-style bonus round** (§4.4).
8. Played on a **TV** via HDMI or casting from a laptop.
9. **Microphone answer capture** in main rounds: host clicks "Listen", contestant speaks,
   AI processes the answer, and the matching tile is revealed if it exists (else a strike).
10. **Microphone in the bonus round**: listens to the question + answer, then reveals the answer.
11. **No paid hosting.**
12. **AI survey generation**, two modes:
    - generate **both** questions and answers, or
    - user enters a **question** and AI generates **just the answers**.
13. **Board with tiles that flip/roll down** to reveal answers, with a **reveal sound**
    (original design and sound — see D2/§9).
14. **A crowd "oooo" sound** when an answer isn't on the board (D17).
15. **4 to 10 answers** on a board (D16).
16. **Manage a list of game question sets**; give a **topic** and the **number of
    questions** and have AI generate them **straight into a set**; **remove** unwanted
    questions and **request more** for the same set (D18).
17. **Runs on a MacBook** as well as Windows (any modern browser; §8).
18. **It is always clear which family is answering**, on the TV and the host console:
    the playing family after play/pass, then the stealing family after three strikes (D19).
19. **Bonus round: a repeated answer** from player 2 plays a **quick "dn-dn" buzzer** (D21).
20. **AI also writes bonus-round questions** (user, 2026-12-07): a generated set comes
    with its 5 bonus questions, and AI judges spoken/typed answers in the bonus round
    as well as the main rounds (§7.1, §7.2).
21. **Bonus answers appear as they're given**, points at the reveal; player 1's column
    stays up until the host hides it (D22).

---

## 4. Game rules (standard survey-game format)

These are the well-known public rules of the format. Defaults are configurable in a
**Game Setup** screen.

**Rules check (2026-12-07):** cross-checked against the show's Wikipedia article and
several published rule summaries. Findings:

- **Confirmed:** face-off mechanics; play/pass; three strikes; one-answer steal;
  target **300**; **sudden death** after four rounds (one triple-value question, only the
  #1 answer on the board, the face-off winner takes the points _and the game_);
  bonus round with 2 players × 5 questions, P1 may pass and return, duplicates get
  "try again", combined **200** wins; every answer needs ≥ 2 respondents.
- **Sources disagree** on which rounds are double/triple (×1,×1,×2,×3 vs ×1,×2,×3,×3)
  → kept ×1,×1,×2,×3 as the default, **configurable** (`GameConfig.multipliers`).
- **Era-dependent:** whether a successful steal adds the stolen answer's points to the
  bank → default **yes**, configurable (`GameConfig.stealAddsAnswerPoints`).
- **Bonus timers:** 20 s / 25 s are the values since 1994; the current show's exact
  value wasn't stated → keep 20/25, configurable.

Sources: [Wikipedia – the show's article](https://en.wikipedia.org/wiki/Family_Feud),
[ultraboardgames rules](https://ultraboardgames.com/family-feud/game-rules.php),
[Arkadium rules guide](https://www.arkadium.com/blog/family-feud-rules/).
(Linked for rule research only — nothing from them is reused in the product.)

### 4.1 Setup

- Two families (teams), each with a name and up to 5 players (player names optional).
- Target score to win: **300** (configurable).
- Host picks a survey pack; the game draws questions in order (or shuffled).

### 4.2 Main round flow

1. **Face-off.** One player from each family steps up. The question is read. The first
   to buzz in answers.
   - If their answer is the **#1 answer**, their family wins control immediately.
   - Otherwise the other player answers; the **higher-ranked** answer wins control
     (a tie goes to whoever answered first).
   - If **neither** answer is on the board, the remaining players answer one at a time,
     alternating families, starting with the family whose player answered first. Once an
     answer is on the board, the other family's next player gets one try to beat it (D48).
   - **In the app** the face-off ends by itself once it is decided, when the game knows
     who answered first (the host clicks **⟨family⟩ answer first**: D46); if nobody
     said, the host clicks
     **"Family A/B won the face-off"**, which needs at least one revealed answer. After a
     double miss with nobody said to have answered first, the host clicks **⟨family⟩ answer next**, and from
     then on the face-off ends by itself (D48). Wrong face-off answers
     are recorded as face-off misses (shown on the board, not counted as strikes).
   - Answers revealed during the face-off **count toward the round bank**.
2. **Play or pass.** The family that won the face-off chooses to **play** or **pass**
   control to the other family.
3. **Playing.** Players on the controlling family answer in turn. Each correct answer
   reveals its tile and adds to the round bank. Each wrong answer is a **strike**.
4. **Three strikes** → the **other family gets one steal attempt** (they confer, one answer).
   - Steal **correct**: the stealing family wins the **entire bank** (including the stolen answer's points).
   - Steal **wrong**: the controlling family wins the bank.
5. **Board cleared** (all answers revealed before 3 strikes): controlling family wins the bank.
6. Remaining unrevealed answers are then revealed **for show** (no points).
7. **Bank × round multiplier** is added to the winning family's score.

### 4.3 Round multipliers (default schedule, configurable)

| Round                                 | Multiplier                                                                                                       |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1                                     | ×1 (single)                                                                                                      |
| 2                                     | ×1 (single)                                                                                                      |
| 3                                     | ×2 (double)                                                                                                      |
| 4                                     | ×3 (triple)                                                                                                      |
| 5+ (if no one has reached the target) | **Sudden death**: ×3, only the **#1 answer** counts; face-off only — whoever names the top answer wins the round |

First family to reach the target score (after a round is banked) wins and goes to the bonus round.

### 4.4 Bonus round ("fast money" style)

- Two players from the winning family. **5 questions**.
- **Player 1**: 40 seconds (set on the New game form; D30) to answer all 5. May **pass** and return if time remains.
- Player 1's answers are **hidden** from the board while Player 2 plays (Player 2 is offstage).
- **Player 2**: 50 seconds (set on the New game form; D30) on the same 5 questions.
  **Duplicate answers** (same as Player 1's) are rejected with a "try again" sound;
  Player 2 must give a different answer.
- Each answer scores the points of its matching survey answer (0 if not on the survey).
- Combined total ≥ **200** (configurable) = **win**.
- Reveal flow: each answer's words show as it's given; after the clock the host reveals
  the points one answer at a time (for drama) (D22).
- **Hands-free (D31):** with the mic available, **Start the clock** is the host's only
  click. Each question shows on the board, the mic hears and records each answer and moves
  on, and at time-up the turn ends by itself once the last answer is in. The host can
  still click anything below.
- **In the app (D20):** after the game is won the host clicks **Play the bonus round**.
  For each player: **Start the clock** (as the first question is read) → click the
  answer given (its words appear on the TV at once), **Not on the survey** (D24), or
  **Pass** (passed questions come back) →
  the turn ends when all five are answered or the host clicks **End turn**. The clock
  ticks through its last 5 seconds and sounds time-up but, clicking by hand, never ends
  the turn itself (hands-free it does, once the last answer is in: D31).
  Then **Reveal** turns over each answer's points. Player 1's full column stays up until
  the host clicks **Hide player 1's answers**; while player 2 plays they stay covered
  (the total stays). Every step can be undone.

### 4.5 Undo

- **Every** state change is an event. Undo steps back one event, redo re-applies it.
- Undo must cover: reveal, strike, play/pass choice, control changes, steal result,
  bank awards, round advance, bonus-round answers and timer start/stop.
- Undo is always available on the Host Console (button + `Ctrl+Z`; redo `Ctrl+Shift+Z`).
- Redo replays the event exactly, so redoing **Start the clock** brings back the original
  start time (the clock may already have run down). To restart the clock, undo and click
  Start again rather than redo.

---

## 5. Architecture

```
┌──────────────────────── Laptop browser ────────────────────────┐
│  Host Console (#/host)            Game Board (#/board)         │
│  - controls, undo/redo            - full-screen on TV          │
│  - mic "Listen" button            - tiles, scores, strikes     │
│  - sees ALL answers (cheat view)  - shows only revealed info   │
│         │   dispatch(event)              ▲                      │
│         ▼                                │ state snapshot       │
│   Game engine (pure reducer) ──► BroadcastChannel ─────────────┘
│         │
│         ├─ Speech (Web Speech API) → transcript
│         ├─ Judge: Claude Haiku decides what was said (D29)
│         └─ Storage: localStorage (saved game, theme, pack; surveys in Ph. 2)
└────────────────────────────────────────────────────────────────┘
```

- **Game engine**: a pure, fully-unit-tested reducer: `state = events.reduce(apply, initial)`.
  Undo = drop the last event from the log and replay; redo = re-push it.
  Pure functions → easy TDD, deterministic, serializable (saved games survive refresh).
- **Sync**: the Host Console owns the event log. On every change it broadcasts a
  **board-safe projection** of state (unrevealed answer text is never sent to the board
  window). The board window renders it and sends nothing back except "ready".
- **Persistence**: the in-progress game (event log) is saved to `localStorage` after every
  event, so an accidental refresh resumes exactly where play stopped. A second host
  tab adopts the other's saves (the `storage` event), so two consoles can't drift
  apart. If the browser refuses to save, play continues and the host is told.
- **Cues**: the board window compares each snapshot with the previous one
  (`src/cues/boardCues.ts`) to decide what just happened — answer found, answer shown
  for show, strike (with how many marks), steal, round win, game win; in the bonus
  round, words and points turned over, a repeated answer, reaching (or missing) the
  goal. The board window also runs the bonus clock and its ticks. Anything that
  goes backwards (undo), a change of round, and the first snapshot after opening are
  silent; an undo also cuts off any sound the undone action was still playing.
  Cues drive the strike flash and the sounds; the host sends nothing extra.
- **Audio**: sounds are **synthesized with the Web Audio API** (original tones,
  `src/sound/sounds.ts`), played by the board window so they come out of the TV
  speakers, queued after anything still playing so they never talk over each other.
  Off until a click or key press in the board window (browser rule); turning sound
  off closes the audio so nothing queued plays later.

### Source layout

Built so far (Phases 0–5):

```
src/
  app/           # hash routes (#/host, #/board)
  engine/        # pure game reducer, events, rules, undo/redo history, board-safe
                 #   view, save/load; bonus.ts = bonus-round rules
                 #   (+ tests; testFixtures.ts for tests)
  game/          # useGame (host-side state, saving, multi-tab) + question pickers
  clock/         # bonus clock: useCountdown, tick/time-up cues
  cues/          # boardCues: what just happened, from two board views
  sound/         # Web Audio synth (sounds.ts), useSound, fakeAudioContext (tests)
  sync/          # BroadcastChannel host/board bridge + hooks
  settings/      # theme + persisted choices
  surveys/       # survey types, validation (editor checks, playablePack), storedPack
                 #   (reading stored sets back safely), library storage +
                 #   useLibrary, samples/ (two original packs)
  ai/            # Claude: client (browser, user's key), useClaude (key in
                 #   localStorage), generate (structured output), questions (tidy
                 #   Claude's output), errors (plain messages)
  storage.ts     # localStorage keys
  views/
    host/        # Host Console: setup, game controls, bonus round, undo shortcuts
    board/       # Game Board (TV): stage, panel, tiles, bonus board, marquee, decor
    library/     # Question sets (#/library): generate, list, set editor, question editor
    settings/    # Settings (#/settings): the Anthropic API key
```

`speech/` is the browser's speech recognition; `ai/judge.ts` is Claude judging it.

---

## 6. Survey data model

```ts
interface SurveyPack {
  id: string
  title: string // header info
  description?: string
  author?: string
  createdAt: string // ISO
  source: 'manual' | 'ai' | 'mixed'
  questions: SurveyQuestion[]
}

interface SurveyQuestion {
  id: string
  text: string // "Name something people bring to a picnic"
  surveyed: number // default 100
  source: 'manual' | 'ai'
  answers: SurveyAnswer[] // sorted by points desc; 4–10 answers (D16)
}

interface SurveyAnswer {
  id: string
  text: string // shown on the tile, e.g. "Sandwiches"
  points: number // people who gave this answer
  aliases: string[] // accepted alternates, given to Claude when judging ("sandwich", "subs", "hoagies")
}
```

Validation rules:

- 4–10 answers per question (D16; `MIN_ANSWERS`/`MAX_ANSWERS` in `src/surveys/types.ts`,
  enforced by the engine at round start); points are integers ≥ 2 (the show's minimum: an answer
  needs at least two respondents); sum ≤ `surveyed`.
- Answers are displayed ranked by points (ties keep entry order).
- Bonus-round questions use the same model (only points matter, not board position).
  A pack's optional `bonusQuestions` holds them (5 are used); without five, the bonus
  round uses main questions not played in this game.

Storage:

- Your sets live in browser storage (`survey-showdown:survey-library`), made in the app
  (by the AI, Phase 7); there are no question set files (D26). A stored set that can't
  be read is skipped, after the stored text is copied to a backup key.
- A set is played as it was when the game started: the START_GAME event carries a copy
  (`GameState.pack`), so editing or switching sets can't change a game under way.
- Unfinished questions are left out of play; a set needs 2 complete questions to start.
  A missing title or 1–4 bonus questions are notes, not blockers.
- A few **original** sample packs ship in `src/surveys/samples/` (written by us / AI —
  never copied from the TV show). Each mixes board sizes from 4 to 10 answers, with at
  least three big boards (8+), so games don't all look alike (user, 2026-12-07).

---

## 7. AI features (Claude Haiku 5.5)

### 7.1 Answer judging (main rounds and bonus round, D29)

1. The mic's transcript goes to **Claude**, with the question and its answers by number.
   Claude replies (structured output, low effort, small `max_tokens`) with the answer's
   number or 0, whether the player passed (bonus round only), and a 1–4 word summary of
   what was said. Synonyms, things the survey would group together and likely
   mishearings count; things only related don't. — `src/ai/judge.ts`
   Chrome's other guesses at the words go too (it's asked for 3): a short word is
   easily misheard, and in play "pens" came back as "pins" with "pens" a lesser guess.
   Chrome writes "star" said on its own as `*` ("a star" came back as "A _"), which
   Claude can't read as the word: a lone `*` is written back as "star" before anything
   sees it. A `*` inside a word is Chrome hiding a swear word ("s_**") and stays.
   — `src/speech/useSpeech.ts`
2. No local word matching: without a key the mic isn't offered, and the host clicks.
3. Claude's call is shown to the host as a suggestion with **Accept** / **Not it**, or
   applied by itself when **Accept Claude's call automatically** is on. An answer
   already on the board is never applied. The host can always click the right tile or
   call a strike instead.
4. Bonus round, Player 2: an answer the same as Player 1's gets "try again" from the
   engine, as with a click.
5. Bonus round (D24): the board shows Claude's summary of what was said.

### 7.2 Survey generation

- **Mode A — full**: input a topic (optional) and how many questions (answers per
  question 4–10, D16) → Claude returns questions + answers + estimated points
  (sum ≤ 100) + aliases.
- **Into the library (D18)**: the generated questions are saved straight into a question
  set (a new one named after the topic, or the set being edited) — they appear in the
  survey library ready to play.
- **Curate**: each question in a set has Remove; the set has "Generate more" with a
  count. The request includes the set's existing question texts (and the topic) so
  Claude adds new questions rather than repeats; returned near-duplicates of existing
  questions are dropped before saving.
- **Bonus questions (requirement 20)**: a generated set also gets its 5 `bonusQuestions`
  (short, quick-answer prompts), and a set can ask for new bonus questions on their own.
- **Mode B — answers only (D28)**: the host types a question into a set → Claude returns
  answers + points + aliases, keeping the host's wording.
- AI questions are marked `source: 'ai'` and stay fully editable in the editor (D13).
- Prompt asks for family-friendly content and realistic popular answers.

### 7.3 Mic flow

- **Main rounds** (face-off, play, steal): the contestant tells the host, who clicks
  **Listen** and says the answer (D49) → Web Speech API
  captures one utterance (words shown as they come; **Stop listening** ends it early) →
  (the **space bar** presses Listen / Stop listening, D32) →
  Claude's call → reveal or strike. — `src/speech/useSpeech.ts`, `views/host/MicPanel.tsx`
- **Bonus round (D31)**: hands-free. While the clock runs, the mic listens for the current
  question (shown on the board) and each call is recorded as it comes; the next question
  is listened for at once, and silence or no answer caught means listening again. Claude
  is told the transcript may start with the question read aloud (by the host or the
  player), and leaves it out. A **pass** is recognised. At time-up, **stop** hands over
  the words being said, they're judged and recorded, then the turn ends.
  The judging takes a moment (about a second) between questions, while the mic is off.
  The host sees **Listening…** while the mic is on. Chrome sometimes stops the mic by
  itself (its "aborted" error, seen in play as a mic gone quiet with nothing on screen):
  that counts as a pause (words already heard are judged), so it listens again, and a
  console warning notes it. A recognizer that's been replaced is never heard from again.
  **Restart mic** (or **Listen**, when the mic is off) starts it afresh. It's hidden
  while an answer is judged (a new listen would drop it) and at the buzzer of a turn
  the clock ran, while that turn ends itself.
- A **Mic log** under the mic (closed until opened) lists each step with its time: mic
  on, Chrome hearing sound and speech, the words, Chrome's errors and stops, Claude's
  call, whether the game took it, and the host's Restart/Listen clicks (last 40). Added
  to find why the mic sometimes stops hearing mid-turn with no error (2026-12-08).
- When speech isn't supported (not Chrome or Edge) or fails, the host is told why and
  clicks the answer.

### 7.4 API key safety (public repo)

- The key is entered in Settings and stored in `localStorage` on the user's laptop only.
- **Never** committed, never in `.env` files that get built into the bundle, never logged.
- Calls go directly from the browser to the Anthropic API using the official
  `@anthropic-ai/sdk` with browser access explicitly enabled (acceptable because it is the
  user's own key on their own machine; never deploy with a baked-in key).
- Settings shows: key set/not set, a "Test key" button, and "Clear key".
- An account out of credit is told as such: the API sends it as a 400 (not a 402),
  recognised by its "credit balance is too low" wording. — `src/ai/errors.ts`
- Caveat: the site is served from `hootocol.github.io`, an address every GitHub Pages
  project on that account shares, so any of them could read the key from browser
  storage. Fine while they're all the user's own; otherwise use a spending-limited key.

---

## 8. Display / TV

- Board window: `#/board`, button "Open board window" on the Host Console.
- **HDMI (extended display)**: drag the board window to the TV, press `F11` / click
  "Full screen". Host keeps the console on the laptop screen.
- **HDMI (mirrored) or casting the whole screen**: works but the host's answer view
  would be visible — use extended display or cast only the board tab.
- **Chrome "Cast tab"**: cast the board window's tab only.
- Board is designed at 16:9, scales to any resolution, readable from across a room.
- Sound plays from the board window so it comes out of the TV. Browsers only allow
  audio after a click or key press in that window, so it has a "Turn sound on"
  button; "Full screen" and the `F` key turn sound on too — unless the host has
  already turned it on or off themselves. `F` toggles full screen; the pointer is hidden
  while full screen.
- **Mac**: runs in Chrome, Edge or Safari (⌘Z / ⌘⇧Z undo and redo). TV options: a
  USB-C/HDMI adapter as an extended display (System Settings → Displays → "Extended"),
  AirPlay to an Apple TV / AirPlay TV choosing "Use as Separate Display", or Chrome's
  "Cast tab". The mic (Phase 6) is most reliable in Chrome; Safari's speech
  recognition is partial.

---

## 9. Visual & audio design (original — not the TV show)

**Must not use:** the TV show's name, logo, board design/colour scheme, theme music,
"ding"/buzzer recordings, or catchphrases. **Must** be our own look and sound. (One exception, the user's choice: the host's bonus-turn script, D33.)

Design (Phase 4 pass, 2026-12-07):

- **Classic tokens**: night `#140c30` (stage), board well `#1f1550`, hidden tile teal
  `#14a195→#0a5550`, magenta `#ff3fa4` (rank discs, frames, multiplier badge), card
  cream `#fff3d6` with ink `#26153f`, score yellow `#ffd86b`, strike red `#ff2d4b`.
- **Type** (self-hosted via `@fontsource`, OFL): **Bungee** for numbers (ranks, bank,
  scores, points, strike marks), **Bungee Inline** for the title only, **Barlow
  Condensed** 600/700 for answers, questions and names. Answers in sentence case.
  Long answers step down a size and wrap to two lines (`tileText.ts`).
- **Signature**: a revealed answer is a tear-off survey card — cream card, rank on a
  perforated stub, points in magenta. Classic stage is lit by one soft studio
  spotlight (the earlier coloured neon haze was the stock "synthwave game" look,
  replaced in the review of the design plan). Classic shows a small title above the
  board during play.
- **Motion**: only on events — tile roll-down, a full-stage flash of big ✕ marks for
  each wrong answer (marks = strikes so far; one for a face-off miss or failed steal),
  scores pop when they change. Bulbs twinkle on the title screen. `prefers-reduced-motion`
  removes the zoom/twinkle/pop and shortens the flip.

Original direction (as first planned):

- **Themes (D15):** _Classic_ (year-round default) and _Holiday_. The Holiday stage is
  original artwork in code, inspired by the user's reference image: red neon side
  panels (holly, snowflake, gift outlines), rows of twinkling red/green/blue bulbs,
  a blue-bulb oval marquee reading **SURVEY SHOWDOWN** under a gold star and red bow
  with garland, presents and ornaments along the bottom, reflective red floor. During
  play the side panels hold the family scores and the board sits in the centre.

- Its own palette and typography (to be chosen in Phase 4, deliberately distinct from the show).
- Answer tiles: numbered slots showing the rank number; on reveal the tile **flips/rolls
  down** (CSS 3D transform) to show answer text + points.
- Score panels for both families, round bank, multiplier badge (×1/×2/×3), strike
  indicators (big ✕ overlay animation).
- Sounds (Web Audio synthesis, original): correct-answer chime, strike buzz followed by the
  crowd's "oooo" (D17), tile flip
  whoosh, steal tension, round win fanfare; bonus round: points chime, 0-points buzz and
  "oooo", clock tick (last 5 s), time-up horn, quick low "dn-dn" buzzer for a repeated
  answer (D21), falling notes for a missed goal, victory when the goal is reached.
  All bold and forceful: loud, with bass weight, through saturation and compression (D23).
  An original intro tune plays as a game starts (D25); the next board event cuts it off.

---

## 10. Build plan / checklist

Commit per checklist item. Tests first (TDD) for engine, answer judging, and survey validation.

### Phase 0 — Setup

- [x] Scaffold Vite + React + TS (`create-vite`, react-ts template)
- [x] Plan file (`docs/PLAN.md`) and `CLAUDE.md`
- [x] Public GitHub repo `hootocol/survey-showdown`, push `main`
- [x] GitHub Pages deploy via Actions (`vite.config.ts` `base: '/survey-showdown/'`)
      → https://hootocol.github.io/survey-showdown/
- [x] Vitest + Testing Library + Prettier set up (`npm test`, `npm run test:run`, `npm run format`)

### Phase 1 — Game engine (pure, tested)

- [x] Verify rules against official published rules; update §4
- [x] Event types + reducer: setup, face-off, play/pass, reveal, strike, steal, bank, next round
      (`src/engine/engine.ts`). One `reveal` event; its meaning depends on the round
      phase (bank it / steal it / show it).
- [x] Multiplier schedule + sudden death + win detection
- [x] Undo / redo over the event log (`src/engine/history.ts`)
- [x] Board-safe projection selector, no hidden answer text (`src/engine/boardView.ts`)
- [x] Save / load game history to `localStorage` (`src/engine/persistence.ts`);
      wiring it into the UI is part of Phase 3

### Phase 2 — Surveys

- [x] Types + validation (4–10 answers per question, D16 — the engine already refuses
      rounds outside it) — `src/surveys/validation.ts`
- [x] Survey library: a list of question sets (create, rename, edit, delete, duplicate;
      remove individual questions) — also the home for AI-generated sets (D18).
      `#/library`, linked from the host bar as "Question sets"
- [x] Editor (header, questions, answers, points, aliases) with validation feedback
- [x] ~~Import / export JSON~~ — built, then removed: sets are made in the app (D26)
- [x] Save the chosen survey pack with the game (START_GAME carries it)
- [ ] Follow-up (from the Phase 2 review): keyboard focus after editor buttons that
      remove what had focus (Delete confirm, Done, Remove question/answer); an undo or
      confirm for Remove question
- [x] Original sample packs (2–3 packs) — a General pack and a Holiday pack land in
      Phase 3 so a game can be played; more later

### Phase 3 — Host Console + Board window + sync

- [x] Hash routes: host, board (surveys and settings arrive with Phases 2 and 7)
- [x] BroadcastChannel bridge (host → board snapshot; board "ready" handshake)
- [x] Host Console: answer cheat-sheet, click-to-reveal, strike, play/pass, steal, award, next round, undo/redo + shortcuts
- [x] Game Setup screen (team names, survey pack, theme, target, multipliers;
      bonus timers arrive with Phase 5)
- [x] Saved game resumes on refresh; "New game" clears it
- [x] Board window renders the board view (first pass; Phase 4 polishes)

### Phase 4 — Board visuals & sound

- [x] Holiday theme stage (D15) — first version built with Phase 3's board window
      (`src/views/board/HolidayDecor.tsx`, `Marquee.tsx`, `board.css`); checked in
      Chrome on 2026-12-07 with both themes
- [x] Classic theme: original visual design (palette, type, layout) — design pass before coding
- [x] Tile flip/roll-down reveal animation
- [x] Scores, bank, multiplier badge, strike overlay
      (decide how face-off misses display: `faceoffMisses` keeps counting up while
      players alternate, so show one ✕ flash per miss rather than a growing row) —
      done: one-mark flash per face-off miss
- [x] Web Audio sound set (original): tile flip, correct chime, strike buzz + crowd
      "oooo" (D17), steal tension, round fanfare, game-win victory
      (`src/sound/sounds.ts`; cues from `src/cues/boardCues.ts`, silent on undo).
      Bonus-round sounds landed with Phase 5.
- [x] Full-screen + scaling for TV

### Phase 5 — Bonus round

- [x] Engine: two players, timers, pass, hidden P1 answers, duplicate rejection, 200 target
      (`src/engine/bonus.ts`; goal and both clocks set at game setup)
- [x] Host bonus-round console + board reveal sequence (`HostBonus.tsx`,
      `BonusPanel.tsx`, clock in `src/clock/countdown.ts`); 5 original bonus questions
      per sample pack; checked in Chrome on both themes with the sounds firing

### Phase 6 — Speech, judged by Claude (D29)

- [x] ~~Normalizer + fuzzy matcher~~ — dropped: Claude judges everything heard (D29)
- [x] Web Speech wrapper; Listen button; transcript display
- [x] Main-round mic flow with Accept / Not it, and the auto-accept switch
- [x] Bonus-round mic flow (Claude leaves out the question read aloud, and hears a pass)
- [x] Hands-free bonus round: question on the board, listens by itself, records and
      moves on, ends the turn at time-up (D31)
- [ ] Try it with a real mic and key: how well Chrome hears players across a room

### Phase 7 — Claude (Haiku 5.5)

- [x] Settings: API key entry, test, clear (localStorage only) — `#/settings`; the
      test asks for the model's details (no tokens spent)
- [x] Claude judging answers (structured output, D29) — `src/ai/judge.ts`
- [x] Survey generation, Mode A: topic + number of questions → a new question set saved
      to the library (D18, D27) — `src/ai/generate.ts`; Claude's output is tidied and
      checked like any question (`src/ai/questions.ts`) before it's saved
- [x] "Generate more" for an existing set: count in, existing questions sent so none
      repeat; near-duplicates dropped
- [x] Bonus questions: generated with each set, and "new bonus questions" for a set
- [x] Survey generation, Mode B: answers for a question you typed (D28) — in a set's
      editor, **Your own question**
- [x] Error handling for generation: no key, invalid key, no credit, offline, rate
      limit, busy, refusal, cut short, unusable reply → a plain message, nothing saved
      (`src/ai/errors.ts`). The reply is parsed after its stop reason is checked.

### Phase 9 — Two-mic face-off (user, 2026-12-08; taken out by D49)

- [x] **Mic check** (Settings, 2026-12-08): tests the room, not the players: whether
      Chrome gets the DJI receiver's two channels (stereo mode) separately, and whether
      each mic picks up little enough of the other one's voice at this table. Live left
      and right levels while two people talk into the two mics, one at a time, then
      a verdict: is the separation good enough? Built: raw stereo input (Chrome's echo,
      noise and level processing off, which can mix to mono), levels every 50 ms, a
      4-second recording per mic; talking frames only (either channel ≥ 0.02 RMS, at
      least 15), the median left-minus-right dB per step, the weaker step decides.
      Verdicts: one channel; a mic not heard; both mics on one channel or under 3 dB
      apart (set the receiver to stereo); the other mic switched off (it sends digital
      zeros, so no bleed was measured: levels are floored at -80 dB); too close
      (< 10 dB); good enough (≥ 10 dB; swapped channels noted, not yet saved: the
      face-off will need it). Each step's result shows as soon as it's recorded. `src/speech/micCheck.ts`,
      `src/speech/stereoInput.ts`, `src/views/settings/MicCheck.tsx`. The 10 dB bar is
      a first guess, to tune with real play.
- [x] (D35, 2026-12-08) The face-off listens on both mics: whoever's mic gets loud
      first is entered as answering first; the other family answers after a miss; the
      next pair is called by the turn order (D34) and buzzes in afresh (D48 replaced the
      next pair with one player at a time). The host clicks
      Listen for each player after the first, and can always undo. (The 5-second
      timeout first floated was dropped: the user chose the host's Listen instead.)
- [x] (D47, 2026-12-10) Each face-off pair locks in its mics by saying its family's
      name, one family at a time, with live meters on the host screen and the lock-in on
      the TV; the question waits for the first pair. Replaces mic 1 = family 1.
- [x] (D48, 2026-12-24) After a double miss, one player at a time, back and forth, from
      the family that answered first; the first answer on the board gets one try against
      it; the round starts after each family's last face-off player; the host's status and
      miss button name whose try it is.
- [x] (D49, 2026-12-24) Take out the two-mic face-off (mic check, lock-in, buzz-in) and
      the face-off mic starting by itself: the host clicks who answers first, and Listen
      for every answer but the bonus round's.

### Phase 10 — Phone buzzers (user, 2026-12-24)

- [ ] (D50) Try the relay first: a Cloudflare Worker room, two real phones on the same
      Wi-Fi, tap to the host's laptop and back.
- [ ] (D50) The buzzer page: QR join on the TV, pick the family once per game, one
      full-screen button, kept awake, rejoins by itself.
- [ ] (D50) The first press enters who answers first; the TV beeps and flashes that
      family; the other phone says who got there first.

### Phase 8 — Polish

- [ ] Keyboard shortcuts reference
- [ ] Offline support (PWA) so the game works without internet (AI/mic excepted)
- [ ] README: how to play on a TV, how to get an API key

---

## 11. Open questions

- ~~Exact default multiplier schedule and sudden-death rule~~ — settled in Phase 1
  (§4.3: ×1, ×1, ×2, ×3, then sudden death; all configurable at game setup).
- Should the Host Console show the transcript on the board too (fun) or only to the host?
- Team player names: needed, or just family names?
- ~~Do we want a "buzzer" input for the face-off (e.g. two keyboard keys), or does the host
  just click who buzzed first?~~ The host clicks (D49); phones as buzzers are planned (D50).

---

## 12. How to resume cold

1. Read this file top to bottom.
2. Find the first unchecked item in §10.
3. `git log --oneline` to see what landed.
4. Run `npm install && npm test && npm run dev`.
5. Before committing: `npm run lint`, `npm run format:check`, `npm run test:run`,
   `npm run build`; for UI work, check the host and board windows in a browser
   (both themes). An independent review runs before each phase's commit.

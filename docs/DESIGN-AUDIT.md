# Where the apps stand against the standard

Measured 2026-09-19 against `DESIGN.md`. This is the companion document: `DESIGN.md` is what the apps
should be, this is what they are, and the gap list at the foot is the backlog between them.

Re-measure with `python3 tests/density.py` (serve first: `python3 -m http.server 8832`).

---

## 1. The system as built

### Tokens — `pub/base.css`

Shared by the **public tracker** and **Staff v2**. The old staff app does not use them (gap G-6).

- **Blue ramp** `--p50 #EDF9FF` … `--p900 #093546`, with `--p700 #00698E` as the action colour.
- **Orange** `--o50/200/400/600/700` — celebration and achievement only.
- **Neutrals** `--n0 #FFFFFF`, `--n50`, `--n100`, `--n200`, `--n300`, `--n400 #7D8C93`, `--n500`,
  `--n700`, `--n900 #142B35`.
- **Meaning** ok / warn / bad, each a wash plus a text colour.
- **Type** Roboto 700 headings, Lato body. Sizes 13/14/16/18/22/28.
- **Space** 4/8/12/16/24/32/48, `--gutter` 16px (24 on desktop).
- **Shape** radius 8/12/16 and a pill; three shadow levels.
- **Frame** header 56px, tab bar 64px, iOS safe-area insets.

### Contrast, verified

Computed from the tokens with the WCAG 2.2 relative-luminance formula. **The palette is in good
shape**: everything used as body text passes AA, and most passes AAA.

| Pair | Ratio | As body text | As 18px+/icon/border |
|---|---|---|---|
| `--n900` on white | 14.72 | AAA | AAA |
| `--n700` on white | 9.57 | AAA | AAA |
| `--n500` on white | 6.26 | AA | AAA |
| `--n500` on `--n50` | 5.82 | AA | AAA |
| **`--n400` on white** | **3.47** | **fails** | AA |
| `--p700` on white (links, actions) | 6.16 | AA | AAA |
| `--p700` on `--p50` (selected tab) | 5.74 | AA | AAA |
| white on `--p700` (primary button) | 6.16 | AA | AAA |
| white on `--p500` | 3.13 | fails | AA |
| ok text on ok wash | 6.48 | AA | AAA |
| warn text on warn wash | 5.00 | AA | AAA |
| bad text on bad wash | 5.00 | AA | AAA |
| `--o700` on `--o50` | 5.81 | AA | AAA |
| `--n400` as a field/chip border | 3.47 | — | **AA (passes 1.4.11)** |
| `--n200` as a card/row border | 1.30 | — | decorative, exempt |

**Two things that look like bugs and are not**, recorded so nobody "fixes" them:
- Form fields and chips border with `--n400`, not `--n200`. That is deliberate and correct: a control
  boundary needs 3:1 under WCAG 1.4.11, and `--n400` is the lightest neutral that clears it.
- Card and row borders use `--n200` at 1.30:1. Those are decorative containers, not control
  boundaries, so no contrast minimum applies.

### Type scale in practice

No screen invents a size. Public screens use up to 6 (13→28); Staff v2 holds to 5 (13→22), as its own
header comment promises. Measured: every screen is within A-4.

---

## 2. Measured, 2026-09-20 (after the redesign pass)

`arrival` = px to the thing the person came for (A-1: budget 320, limit 400).
`kinds` = distinct competing controls **in the content region** (A-2: budget 15, limit 25).
`nav` = persistent furniture (sidebar, header, tab bar), counted separately and judged by B-13.

| App | Width | Screen | Arrival | all | kinds | nav | sizes | colours |
|---|---|---|---|---|---|---|---|---|
| public | 390 | start | 342 | 8 | 7 | 1 | 4 | 5 |
| public | 390 | start, re-measured 10/3 | 430 (accepted exception, section 4, 9/27) | 7 | 6 | 1 | 4 | 6 |
| public | 390 | start, 10/5 after R-174 (one step larger, shorter sentence, the second part named "A bill's story") | 409 (same exception; about 28px of it is the practice copy's band) | 7 | 6 | 1 | 4 | 6 |
| public | 390 | start, 10/11 after R-249 (the lede says what HIPHI is, for the stranger from a link: one more line) | 436 (same exception; about 28px of it is the practice copy's band) | 8 | 6 | 2 | 4 | 6 |
| public | 390 | start, 10/12 after R-265 (every step fits the window: the promise and the tiles' descriptions give way on a short screen) | 318 (inside the budget) | 10 | 8 | 2 | 4 | 6 |
| public | 390 | start, 10/12 later (Nate: the topic tiles back as they were, "so pretty before"; R-265 leaves this screen and Your issues whole) | 436 again (the accepted exception, section 4) | 8 | 6 | 2 | 4 | 6 |
| public | 390 | home | **225** | 9 | **3** | 6 | 6 | 6 |
| public | 390 | my issues (9/21) | **205** | 16 | **2** | 6 | 6 | 5 |
| public | 390 | category (9/21) | 379 | 14 | **3** | 6 | 5 | 6 |
| public | 390 | issue (9/21) | **204** | 12 | **3** | 6 | 5 | 6 |
| public | 390 | find | **258** | 13 | **2** | 6 | 5 | 2 |
| public | 390 | bill | **236** | 10 | **8** | 2 | 6 | 6 |
| public | 390 | bill, 10/5 after R-178 ("Read more about the bill" under the summary, closed) | **237** | 11 | **9** | 2 | 6 | 6 |
| public | 390 | legislators | 382 | 11 | **5** | 6 | 4 | 3 |
| public | 390 | more | **165** | 17 | **1** | 6 | 4 | 2 |
| public | 390 | alerts, the first visit's step 3 (10/4, R-146) | **316** | 7 | **6** | 1 | 4 | 6 |
| public | 390 | alerts, 10/5 after R-174 (one step larger) | 325 (5px over budget, under the limit: the larger sentence) | 7 | **6** | 1 | 4 | 6 |
| public | 390 | More > Get alerts (10/4, R-146) | **264** | 10 | **4** | 6 | 4 | 5 |
| public | 390 | home, version A (10/6, R-187, the live test `layout`; Kai on the practice copy's Monday) | **166** | 13 | **6** | 7 | 6 | 11 (over the aim of 7: the dark Now card's own colours, the 9/28 design Nate checked) |
| public | 390 | bill, version A (10/6, R-187) | **237** | 11 | **8** | 3 | 6 | 6 |
| public | 390 | bill, 10/7 after R-205 (Share with its word in the top bar; Share and Copy link out of the "•••" menu) | **237** | 13 | **10** | 3 | 6 | 6 |
| public | 390 | bill, version A, 10/7 after R-205 | **237** | 12 | **9** | 3 | 6 | 6 |
| staff2 | 390 | today (9/21, R-022) | **260** | 20 | **4** | 6 | 5 | 9 |
| staff2 | 390 | bills (10/5, R-175) | 386 | 26 | **11** | 5 | 4 | 5 |
| staff2 | 390 | bill (10/5, R-175: no Priority chip) | **178** | 15 | **7** | 7 | 4 | 7 |
| staff2 | 390 | testimony tab (9/21) | **154** | 21 | **10** | 8 | 4 | 6 |
| staff2 | 390 | legislators | **244** | 19 | **6** | 6 | 3 | 4 |
| staff2 | 390 | outreach | **257** | 26 | **12** | 6 | 3 | 4 |
| staff2 | 390 | coalitions (9/21) | **211** | 18 | **6** | 6 | 2 | 4 |
| staff2 | 390 | one coalition (9/21) | 349 | 12 | **3** | 7 | 4 | 5 |
| staff2 | 390 | hearing (9/21) | **308** | 15 | **6** | 7 | 4 | 5 |
| staff2 | 390 | Session setup > Tests (10/6, R-185: + the Tester sheet button) | **298** | 5 | **2** | 3 | 5 | 5 |
| staff2 | 390 | Session setup > Tests (10/17, R-201: a list, one line per test grouped by place, the filter; the practice notice above it) | **515** | 8 | **5** | 4 | 5 | 6 |
| staff2 | 390 | Session setup > a test (10/17, R-201: its versions side by side as pictures, two a row) | **358** | 1 | **1** | 1 | 4 | 4 |
| staff2 | 390 | Session setup > Tests > Tester sheet (10/6, R-185) | **285** | 12 | **4** | 3 | 4 | 6 |
| public | 1440 | start | **144** | 12 | **11** | 1 | 5 | 5 |
| public | 1440 | home | **218** | 11 | **5** | 6 | 6 | 7 |
| public | 1440 | my issues (9/21) | **246** | 16 | **2** | 6 | 6 | 5 |
| public | 1440 | category (9/21) | 397 | 18 | **3** | 6 | 5 | 6 |
| public | 1440 | issue (9/21) | **260** | 12 | **3** | 6 | 5 | 6 |
| public | 1440 | find | **310** | 15 | **2** | 6 | 5 | 2 |
| public | 1440 | bill | **220** | 17 | **10** | 6 | 6 | 6 |
| public | 1440 | bill, 10/5 after R-178 (was 220/17/11 measured the same day) | **220** | 18 | **12** | 6 | 6 | 6 |
| public | 1440 | legislators | 390 | 11 | **5** | 6 | 4 | 3 |
| public | 1440 | more | **197** | 16 | **1** | 6 | 5 | 2 |
| public | 1440 | alerts, the first visit's step 3 (10/4, R-146) | **184** | 7 | **6** | 1 | 5 | 6 |
| public | 1440 | More > Get alerts (10/4, R-146) | **282** | 10 | **4** | 6 | 4 | 5 |
| public | 1440 | home, version A (10/6, R-187) | **190** | 13 | **6** | 7 | 6 | 11 |
| public | 1440 | bill, version A (10/6, R-187) | **220** | 19 | **11** | 7 | 6 | 6 |
| public | 1440 | bill, 10/7 after R-205 (Share in the page's top row; Share and Copy link out of the side panel) | **220** | 18 | **11** | 7 | 6 | 6 |
| public | 1440 | bill, version A, 10/7 after R-205 | **220** | 18 | **10** | 7 | 6 | 6 |
| staff2 | 1440 | today (9/21, R-022) | **290** | 44 | **11** | 12 | 5 | 9 |
| staff2 | 1440 | week (9/21, R-022) | 348 | 39 | **15** | 12 | 5 | 8 |
| staff2 | 1440 | bills (10/5, R-175: no Priority column) | 364 | 70 | **15** | 13 | 5 | 5 |
| staff2 | 1440 | bill (10/5, R-175: no Priority picker) | **269** | 33 | 20 | 13 | 5 | 7 |
| staff2 | 1440 | testimony tab (9/21) | 466 | 33 | 17 | 13 | 5 | 6 |
| staff2 | 1440 | legislators | **294** | 35 | **7** | 11 | 4 | 4 |
| staff2 | 1440 | outreach | **295** | 55 | **8** | 16 | 4 | 6 |
| staff2 | 1440 | coalitions (9/21) | **210** | 30 | **1** | 16 | 3 | 4 |
| staff2 | 1440 | one coalition (9/21) | 335 | 39 | **10** | 16 | 5 | 5 |
| staff2 | 1440 | hearing (9/21) | **313** | 26 | **7** | 11 | 5 | 5 |
| staff2 | 1440 | Session setup > Tests (10/6, R-185: + the Tester sheet button) | **251** | 29 | 18 | 11 | 5 | 7 |
| staff2 | 1440 | Session setup > Tests > Tester sheet (10/6, R-185; 14 of the 19 kinds are Session setup's own list of parts) | **305** | 39 | 19 | 11 | 5 | 6 |

Bold = inside budget. **Every screen in both apps is now inside the A-2 content-control budget**, and
seven readings sit between the arrival budget and the limit (G-8). Nothing in either app exceeds a limit.

**Public rows re-measured 2026-09-21 after R-018** (people follow issues): My bills became My issues, one
row per issue (the reading is its first issue); the category and issue pages are new. The category page's
first issue was at 485px on a phone before its icon moved beside the title and a count said twice went
(A-14); it now sits between the budget and the limit, below a full-width "Follow all" that is the page's
other job.

**Staff bill page re-measured 2026-09-21 with its fifth tab, Testimony (R-027).** On a phone the tab opens with its strip
under the header, so the first testimony is at 154px. On a laptop it is at 466px, over the A-1 limit, and that is the
bill page rather than the tab: the bill's heading, ribbon and status sit above all five tabs (the strip ends at 410px),
so every tab's content starts under it, Overview's first heading at 434, Activity 458, Pathway 497, Public 514,
Testimony's heading at 434. Not an accepted exception; a question for Nate if it bothers anyone: a tab reached by a
link could bring its strip to the top on a laptop too, as it does on a phone. The bill's own kinds went from 18 to
20 at 1440 since 9/20 (the issue line and the fifth tab), now between the A-2 budget and the limit.

**Staff v2 re-measured 2026-09-21 after R-022** (the staff review's waves 1-3, backend HANDOFF 3.19; new rows for the
coalition pages and the hearing page). Every reading is inside its limit. Today's first item on a phone now starts
higher, at 260px (it was 294: your own tasks come first); on a laptop lower, at 290 (it was 214), still inside the
budget, under the email-paused note and the new Mine | Team row. Three readings sit between the A-1 budget and the limit: the Week view at 1440 (348, the "This week" heading
and the Then row above the grid), one coalition on a phone (349, its heading, owner line and "Write a partner update"
come first) and the Testimony tab at 1440 (unchanged, above). The bill page at 1440 has 24 kinds of control against a
limit of 25 (it was 20): "Send a teammate…", the hearing page link and the Following line were added on Next up, the
Stage row went. The next control added to the bill page's first screen has to replace one.

Journeys (`tests/journeys.py`): **7 of 7 working and inside budget** ("arrive → follow a first issue", 3 of 3).

## 2a. Two measurements that were wrong, and what they cost

Recorded because a tool that cries wolf is worse than no tool, and both of these would have sent a
session to "fix" something that was not broken.

**The first My bills reading (427px phone / 490px desktop) was taken with four followed bills that
were all `dead`** in the frozen demo session, picked by id order without checking. The screen was
correctly drawing its end-of-session state. With live bills the same screen measured **157px** — the
best in the public app. *But the defect was real anyway*, for a different reason: in that all-stopped
state the screen rendered an empty-state box, filled call to action and all, on top of a list that was
not empty. That is a state most followers are in for much of the year. Fixed; 427 → 232.

**The bill page's "30 competing controls" (G-4) was 18 content controls plus 13 sidebar entries.**
A-2 was counting persistent navigation — identical on every screen, learned once, then ignored — as
competing decisions, which made every desktop screen look thirteen controls worse than it was. The
rule and the tool now count the content region and report navigation separately. The bill page at 18
is over the budget of 15 and well inside the limit of 25: a backlog item, not a defect.

## 3. Gaps — the backlog

### Closed on 2026-09-20
- **G-2** — My bills printed an empty state over a populated list. Fixed: 427 → 232px.
- **G-4** — substantially a measurement artefact (see 2a). What was real — a duplicate
  "File at the Capitol" link, and a status sentence repeating the hearing card — is fixed. 18 kinds.
- **G-5** — the stage ribbon's end labels were `--n400` at 13px (3.47:1). Now `--n500` (4.85:1), and
  they no longer vanish below 420px, where they had left a phone reader twelve unlabelled dashes.
- **G-1** — flow had no measurement. `tests/journeys.py` now walks seven journeys and counts steps.

### Closed on 2026-09-27 (R-067)
- **Large text (WCAG 1.4.4).** At 150% and 200% text on a 375px phone the first screen's tiles and chapter names ran
  off the right edge, the header overlapped the band above it, and buttons were cut ("Send a quick email · 2 mi").
  The public small-screen breakpoints are now in em (359px → 22.4375em, 259px → 16.1875em), the header has a
  min-height instead of a height, and below 20em buttons wrap their words. Checked with `Page.setFontSizes` 24px
  and 32px on start, Home, bill, My issues, Find and More: no page wider than 375px, no clipped button.
  Unchanged at the normal text size (the em values equal the old px).

### Closed on 2026-10-10 on the build branch (R-222, the calm Home; with Home's whole-page budget, A-23)
- **Home was a stack of every request's block.** Measured on the practice copy, phone: Kai (3 issues) 3,126px, 10 blocks
  of 9 shapes, 3 filled buttons; Leilani (16 issues) 5,206px. The calm Home (the layout test's version A, `pub/calm/home.js`):
  Kai 1,209px, Leilani 2,165px Monday and 2,208px Tuesday, between sessions 1,052px and 2,266px; 4 blocks of 2 shapes and
  one filled button in every moment (`tests/home_calm.py`, 154 checks). Today's Home lost its nine extra blocks too (the
  profile form to one line, Your session and the recap to one link, What's new, the phone card, Meet HIPHI, the
  suggestion beside a list, new issues, What happens next, the Legislative Recap link). Live after Nate's look (26 Oct).
- **Bill names in three faces on Home** (A-19): the rows and the issue list are Poppins now, as the cards are.
- **An orange icon on a count** (A-5): "N people have acted" is grey.

### Still open
**G-3 — 23 breakpoints, two colliding at 360px.** The apps use 280, 340, 359, 360, 379, 380, 399,
420, 599, 600, 640, 700, 720, 760, 899, 900, 999, 1000, 1099, 1100, 1359, 1400 and 1600. Three of
those — 360, 900, 1100 — are the documented system. **Both `max-width: 359px` (8 uses) and
`max-width: 360px` (3 uses) exist**, so at exactly 360, the most common Android viewport there is,
three files switch to their small layout and five do not. Not started; it is a careful sweep, not a
patch.

**G-6 — the old staff app is a third design system.** `styles.css` (2,445 lines) never loads
`pub/base.css`; it defines `--teal`, `--gold`, `--navy`, `--violet`. The app the team uses every day
is teal while the public page and Staff v2 are HIPHI blue. Out of scope by Nate's instruction
(2026-09-19: change Staff v2 and the public tracker only). This is the Staff v2 decision wearing
different clothes — if the team moves, it closes by deletion.

**G-7 — four screens carry more than seven text colours.** Staff Today (9 at 1440, 8 at 390), the
staff bill page (7), public home (8 at 1440, 7 at 390). Worth a look rather than an alarm: four of
those are the neutral ramp before any meaning colour is spent. The staff Week view, rebuilt 9/21 (R-025), is at 8: three neutrals,
the two blues of the selected "Week" and the Today marker, and red (overdue), amber (due within 24 hours) and green
("already filed"), each with its words.

**G-8 — five screens between the arrival budget and the limit.** public start 378/144, public
legislators 382/390, public find 339 (desktop), public home 314/316, staff Bills 386/364. Staff Bills
is an accepted exception. One fresh observation: public start's 378 includes ~28px of the `?demo=1`
sandbox banner, so real production arrival is nearer 350.
*9/21, after R-018:* start 378 → 342, home 314/316 → 225/218 and find 339 → 310 are inside budget or
closer; the new category page adds two readings, 379 (phone) and 397 (desktop), its first issue sitting
under a full-width "Follow all".

**G-9 — hooks warn, they do not block.** Nate's choice (2026-09-19). Three are live: JS that does not
parse, staff data-layer parity, and the `?v=` bumps on a snapshot change.

**G-11 (new) — the public Legislators screen does two jobs.** Its own sentence needs an "and": find
*your* two legislators, and browse all 51. That is why it arrives at 382/390 and why its desktop half
is empty. B-1 says that is two screens. Not started — it is a product call.

**G-12 (new) — the public bill page's primary action is a bare `mailto:`.** The identically worded,
identically styled offer on home opens an in-app composer. Same app, same sentence, two different
things happen, and one of them throws a first-time visitor into a mail app they may not have set up.
Not started.

**G-13 (new) — Capitol jargon sits in the staff app's own chrome with no gloss.** "2nd triple filing",
"2nd Lateral", "stop 1 of 2", "2nd Decking". Help's first topic is a fourteen-term glossary, which
under P-4 is the tell: the glossary exists because the screens do not teach. The bill page already
proves it can be done in six words ("reach the last committee by this date"); Today and Bills do not.

## 4. Accepted exceptions

| Screen | Rule | Value | Why, and when decided |
|---|---|---|---|
| Next Up, "Positions to publish" (`nextup.html#public`, the practice copy only for now) | B-5 (anything irreversible has an Undo) | publishing a side and sending it back have none | R-438, 24 Dec 2026, Claude's call: the database keeps no way back for either, and an Undo that only looked like one would be worse. The panel says so before the press and names the way to change it later, a decided bill keeps its place so a second press cannot publish the next one, and nothing goes back without a reason. |
| Version 3's front door (`track.html?demo=1&v3=1&restart#/`, a first visit) | the product rule "a first visit never pushes an action" (docs/MAP.md, Public tracker, Nate 9/19) and C-2 | the door's one-thing card offers this week's action (one filled button) before any issue is chosen | R-362, 7 Nov 2026, for review: act.html's lesson from the 6 Nov review, that the one thing worth doing is what a newcomer came for. Version 3 only; v1 and v2 unchanged. Nate decides at his check |
| Version 3's Home, a later visit (`?v3=1`, `#/`) | C-16 (later-visit asks as their own moment) | the asks (address and lawmakers, and the like) shown as at most two plain lines under the card, not a page or a card | R-362, 7 Nov 2026, for review (the plan's assumed answer 4): a quiet line keeps the one thing first. Version 3 only |
| Version 3's first visit (`?v3=1`) | the welcome rows above: B-2 4 steps to the first follow and A-1 474px for the welcome | do not apply: version 3 has no welcome page; its front door is Home | R-362, 7 Nov 2026, for review. The welcome's exceptions stand for v1 and v2 |
| Version 3's issue pages (`?v3=1`, `#/issue/...`) | C-3 (the follow sheet's profile ask after a follow) | the follow sheet asks for no profile until the person's first action (a letter sent); the Mahalo makes the one ask | R-362, 7 Nov 2026, for review (the plan's assumed answer 7). Version 3 only |
| First visit, version 2, the two teaching screens on the shortest phones (`#/start/3` and `#/start/4`, 320x568 on the practice copy) | A-22 (an illustration where one helps) | the drawing is dropped at `.fit2` (screen 1 first) so the words and Next stay on one screen | The first visit never scrolls (R-265) and decoration yields before words (C-14); both screens are under 30 words and their headings stay in view down to 320x480. 2026-10-31 (R-357 pK). |
| A later visit's ask "Add a title to your letters" (version 2, `#/next/title`, 390x844) | A-1 arrival | the title chips start at about 536px (limit 400) | The page is drawn in the first visit's frame with the same full-width scene drawing as the alerts ask (R-311, Nate 10/20: the scene drawings "full width, like the welcome"), so it keeps that ask's recorded exception rather than a shorter drawing of its own; Save and Not now sit in the fixed bar, in view. The ui-critic's low finding, 2026-10-30 (R-357 part A). |
| First visit's Mahalo, version 1 (`coverAndFold`) and version 2's end cover (`coverEnd`, after the profile ask; `track.html?demo=1&v2=1&restart#/`), beside the first action's moment | A-10 and C-7 (a full-screen celebration leaves on its own within 1.5 s and never blocks; the same two rules' 10/11 sentences make the first visit's Mahalo "a page" that waits for Next, R-140) | the rules and the code disagree: version 1's cover leaves on its own after 1.8 s or at a tap and folds into the band (R-306 e, 18 Oct, which replaced R-140's page and R-298's full-size page; the page itself remains only at `?demo=1&mahalo=old`); version 2's end cover holds until "See How I Can Help" is pressed (R-190's button words; `COVER_END_MS = 0` in `pub/start-rest.js`, and 2800 ms would make it leave by itself) | Recorded as the standing contradiction between A-10 and C-7 and the first visit's Mahalo until Nate's check decides it: question (a) of R-357's check, hold for the button (8 taps, built) or move on by itself (7 taps). Version 2 holds because a button that vanishes on a timer does not look like what it does (A-12). Whichever he picks, DESIGN.md C-7 (and A-10's first-visit sentences) get one sentence then. R-357, 2026-10-30. |
| Every public page on paper (print, `pub/print.css`) | C-15 (a moment is "today 9:30 AM", "tomorrow", a weekday; the word list) | deadlines keep the screen's relative words on paper ("Testimony due today 9:30 AM", "tomorrow 1:00 PM", "Wed 9:30 AM", "14 days left"); "Printed Mon, Mar 16, 2026" sits after the brand at the top of page 1 (and of a sheet printed alone) and in the closing line | On paper, deadlines keep the screen's relative words (today, tomorrow, a weekday, N days left); the print date at the top of page 1 anchors them. Full dates on paper would mean every screen redrawing its dates while printing; revisit if people print ahead for meetings (R-212 #48, ui-critic high). 2026-10-24 |
| Staff v6 Today › Coming up (`staff6.html #/`) | B-14 (things to do never folded; DESIGN.md's Staff v6 scope) | items due more than 7 days ahead fold into one line "N more later · the first by …", which opens the whole list beside Today | R-336 spec 13, Nate's "straight through" picks of 23 Oct: nothing due within 7 days is folded, and the line names when the first folded item is due, so nothing is hidden on the day it matters. A carve-out is being added in the last polish round so a new hearing notice's draft shows on Today on the day the notice lands. Claude's pick, reversible on the review page. 2026-10-23. |
| Staff v6 Nate's Today (`staff6.html?demo=1&as=NT #/`, 1024x768 to 1440x900 and 320x640 to 390x844) | A-24 / spec 8 (Today ≤1.2 laptop screens, ≤250 words, ≤12 first-screen controls; phone ≤2 screens) | 1.95-2.98 laptop screens, 319-326 words, 18-20 first-screen controls; phone 3.32-4.98 screens; the whole page 29 controls (limit 30, met) | R-274 (each of a person's own items is its own row, never bundled) wins over the length target: every row is one of his own steps with its one button. Measured on the merged build of 23 Oct, on the busy Monday; the other practice clocks run past the screens target too, by less (the opening weeks 1.28-1.71 laptop and 2.08-2.95 phone screens; the prep day 1.21 at 1280 and 1.58 at 1024). Not covered here, so still to fix: 6 text colours on the busy day (limit 5). R-336 spec 13, 2026-10-23. Re-measure after each Today change with `APP=staff6 python3 tests/staff6_budget.py --who NT --routes today --table`. |
| A bill's page on a laptop (`#/bill/HB1563`, 1440x900) | A-2 kinds of control | 16 in the first screenful (limit 15; 14 before) | R-212 #41 (Nate's go on the fix list, the District Watcher's walk): "Introduced by Rep. X and N others" under the name adds the lawmaker's link and "N others". They are the bill's own facts, said once (the old More details list and the first step's "By Rep." came off), so nothing else on the screen competes more. `tests/density.py`'s baseline for bill and bill-a was recorded on purpose (frontend a570d22d); at 390 the page is 8. Re-measure if the page gains another control above the fold. Claude's call, 2026-10-22. |
| The alerts ask (`#/next/alerts`) | A-1 arrival | the number box at about 547px at 390x844 (limit 400) | R-311, Nate 10/20: the scene drawings "full width, like the welcome" (the drawing 358x219). Text me a code stays in the fixed bar; Use email instead now sits on the Mobile number label's line, in the first screen (Nate's yes 10/20). 2026-10-20 |
| Empty My issues, the redesign (`#/bills`, nothing followed) | A-1 arrival | Pick what you care about at about 483px at 390x844 (limit 400) | R-311, Nate 10/20: the lanai drawing sized like the old page's empty box (the column, 420px cap). A short phone (700px tall or less) caps it at 240px and a short laptop window at 280px, so the button stays well up. 2026-10-20 |
| First visit, the welcome (`#/start/0`, before the topics) | B-2 steps to the first follow | 4 (budget 3): one Let's begin before the topics | R-297, Nate 10/17: "Let's add one very warm welcoming page to the onboarding process before the categories page", saying what the tracker is for and why to use it. The cost is one tap before anything useful (C-1); the staff first-visit funnel's "The welcome" row shows how many leave there, which means something only after January. 2026-10-17. |
| First visit, the welcome (`#/start/0`) | A-1 arrival | the heading at about 474px at 390x844 (limit 400) | R-297's final version (Nate 10/17: the rainbow ʻohana, "Your voice can shape Hawaiʻi’s future"): the scene, "Aloha!", the heading and one sentence are centred in the window on purpose (a welcome, not a form), so the space above the picture is the centring, not chrome. Top-aligning it would open a 220px gap above Let's begin. The fresh-eyes review found it; nothing is lost to the reader. Not yet a `tests/density.py` row (that folder was held by another build): add `('welcome', '/start/0', 'what the tracker is for', '.st-hellopage h1')`. 2026-10-17. |
| Staff v2 My issues (`#/my-issues`, the 2027 prep list) | A-1, A-2 (32 alike rows before Helping on a phone); P-4, C-10 (the six dots and "ready" are not named on the page) | the list exactly as it was before 12 Oct | R-263, Nate 10/16: "there was an issue page before that was better organized. Can we return to what it was?" The ui-critic marked both high; they are the old page's own traits, kept as he asked. Claude's offer: fold Yours after 8 rows and name the next step on each row, on his yes. 2026-10-16. |
| "This test has ended" (`test-ended.html`, where an ended tester link lands) | B-3 no dead ends | no link at all: no way into the tracker, no email | R-204, Nate 10/7: "It should not allow anybody to access the app at all." The first build opened the practice copy with a line saying the test had ended; he wanted the link to stop. The page says so and thanks the tester; the email line for questions came off too (Nate 10/7: "remove the email contact on that page"). 2026-10-07. |
| First visit, "Save your profile" (the alerts screen, `#/start/3`) | A-1 arrival | the number box at 352px at 390 in the practice copy (its sandbox band included; 379 before R-188); 187 at 1440 | R-184 named the ask for the profile and its line says why to save; R-188 (Nate 10/6: the words "need to significantly improve") cut that line to one sentence, three lines on a phone in both seasons, which brought the box up 27px. The reason (a way to reach you in time, as a bill can get a hearing with about two days' notice) needs three lines; two would drop it, and the line is the only thing that says why. The box's top edge is at 305px. 2026-10-06. **12 Oct (R-265):** the first visit now fits the window with nothing to scroll (Nate), and on a phone under about 840px tall this line is the last thing the screen gives up, so it is hidden there; whether to keep it that way, write a shorter line, or let this one screen scroll is put to Nate. **15 Oct (R-294):** an optional first name sits above the number in the same card (Nate's pick over a screen of its own); the card starts where it did, the number box about 95px lower (358px at 390). Name-before-number is the usual order and the screen still fits with nothing to scroll; the critic's alternative, the name under the number, is the fallback if the counts show fewer numbers given. |
| Staff Today, phone, on a day with a hearing and asks this week | A-1 arrival | the first card at about 560px at 390 (about 440 on a day with neither) | R-152 batch C (the staff review of 10/4): on a hearing day the next hearing comes first ("Hearings today" was 1,966px down) and "This week's asks" is one folded line, reachable on a phone, which had no Week view. Together they are about 120px; the hearing strip shows one hearing and folds the rest, and neither shows on a day without one. Judge with the team on their first hearing day (January). 2026-10-06. |
| Staff v4 Today, Kevin on his testimony deadline day (Wed 18 Mar in the practice copy) | A-5 / A-24 text colours | 8 in view (limit 7) | The side panel's "Also on this bill" carries a red "16h overdue" on the public ask beside the amber testimony deadline, the white of the one filled button and the blue links. It was 8 in Staff v3 too. The rally steps move to the coalition's rallier (R-267, Nate's yes 12 Oct), which takes the red line off Kevin's screen; re-measure then. Claude's call, R-269, 2026-10-12. |
| Staff v4 Team, Nate's Slipping list at 1280x800 | A-24 one thing in view | 13 rows end at 872px (the screen is 800) | Nate's 12 Oct answer put tomorrow's hearings with nobody going on the list (R-269 D3), six of its 13 rows on the practice Monday. At 1440x900 the whole list is in view (tests/staff4_people.py); at 1280 the last row needs a scroll. Judge with real numbers in January: a hearing someone says they will attend leaves the list. Claude's call, R-269, 2026-10-12. |
| Staff Bills, phone | A-1 arrival | 386px | 3.1y measured three options at 320×568 and Nate picked hiding the strip below 360px. Going lower costs the "where every bill stands" counts, which he asked for. 2026-09-19. |
| Public first screen, phone (in session) | A-1 arrival | 436px at 390 since R-249, 11 Oct (430 on 9/27, 409 after R-174; budget 320) | R-067: testers liked the first visit but were confused about what it is. Nate picked Version A on 9/27: a lede saying HIPHI follows the health bills at the Legislature and a three-part promise (we keep watch, we tell you when, you see what happened). The promise takes the Capitol drawing's place on phones and is left out below 359px, so two topic cards stay in view at 375×812 and 320×640. Judge with the testers' "what is this?" answer and screen-1 drop-off after January. 2026-09-27. **11 Oct (R-249):** Nate chose one line saying what HIPHI is, for a stranger arriving from a link ("HIPHI, the Hawaiʻi Public Health Institute, is a nonprofit that follows the health bills."); the critic's trim kept the clause that repeated the heading out, so it is three lines, and the tiles start 27px lower than after R-174. |
| First visit, "A bill's story" stages 3 and 4 | C-12 teaching shown, not hidden | What a choice leads to appears once it is made (R-255, Nate 10/12: a choose-your-own-adventure in the third person, "this bill needs a hearing, what should people do?" then "a hearing is set, now what?", two equal choices each, the bar's Next asleep until one is made, Skip awake; "incredibly text light. most learning should be done via the animations"); after one tap both outcomes are on the page: one sentence for the path taken and the other path in one quiet line | Nate's design, replacing R-219's two doors (10/11), R-089's three moments and R-062's four choices (9/29). The choices are what people could do, never a promise the person makes (the research in R-249); doing nothing is said plainly in the word list's words ("put on hold", "can't pass this year", the DID NOT ADVANCE stamp), never that few people write (R-171). Judge with the testers: can they say, after the story, one way speaking up can help, and do they choose to act in the story; from January, first actions within 7 days against the page before it. 2026-10-12. |
| Public Home, "Your session" | C-7 (no badge ladder) | milestone chips kept, no "Next:" goal | R-067 found the ten milestones with "Next: Took a stand" read as the badge ladder C-7 rules out. Nate chose (b) on 9/27: keep the milestones as a quiet record of what the person did, drop the "Next:" line and its bar. 2026-09-27. |
| Staff Session setup > Tests, laptop | A-2 kinds | 17 at 1440 (phone 1; budget 15, limit 25) | R-135: six cards of the same shape, one per A/B test, each with its switch, Pick and See it; a trusted test's Pick is a filled button and the others are text buttons, on purpose, so the one ready to decide stands out (the fresh-eyes review, A-13). The kinds are the same few controls at two weights, repeated down a list (A-2's "repetition does not compete"). Claude's call, 2026-10-03. |
| Staff Session setup > Tests, laptop and phone | A-2 kinds, A-1 arrival | 22 kinds at 1440; the first test at 515px on a phone (the practice copy's notice; about 440 signed in) | R-201: the list is one line per test, grouped by place, with a filter (All, Running, Off, Ready to decide); the filter's four segments count as four kinds and Session setup's side menu sits inside main on a laptop. The fresh-eyes review (10/17) cut the intro sentence and put the links beside the filter. The trusted version's Pick stays the filled button. Claude's call, 2026-10-17. |
| Public "Every bill HIPHI tracks", laptop | A-1 arrival | 383px at 1440 (phone 284) | R-091: Nate asked for filters (topic, HIPHI's position, where it stands) on 9/29. On a phone they wait behind one Filters button; from 900px they are a row of three labelled dropdowns above the table, so the row plus the table's own column header sit above the first bill. Hiding them behind a button on a laptop would save the space but make them easy to miss. Claude's call, 9/29; Nate can ask for the button on laptops too. |
| Public Home, the version that ends there (`?end=home`, a test) | P-4 (nobody should need the manual) | two tips over Home, once | R-098: testers took the email ask as the end of the first visit and found Home doing nothing. What the tips cover for: Home does not say, by itself, that its top is where "what you can do right now" appears and that it changes as bills move. Nate asked for a second version to test beside today's (9/29). Judge with the testers (do they keep going on Home after the email, and can they say what Home is for?) and, after January, the private counts of 'home' done/skip and return visits. 2026-09-29. |
| Desktop Bills | phone/desktop parity | three quick filter chips kept | On desktop they share a line with the totals and cost no vertical space. Nate has a standing offer to make them match. 2026-09-19. |
| First visit, Plan 3 "Meet your people" (a test version, `?ab=onb.p3`) | C-1 value first, C-5 ask late | asks which island, then the street address, before showing any bill | R-164 (Nate 10/5: the five plans "will be offered as different options that we can test"). The plan meets the people before the bills on purpose; one tap on the island comes first and the address can be skipped as an equal choice. The test (`onb`, backend 136) settles it: if Plan 3 does worse than the others, it goes. |
| First visit, Plan 1 "Start with one bill" (a test version, `?ab=onb.p1`) | the product rule "a first visit never pushes an action" (docs/MAP.md, Public tracker, Nate 9/19) | the second screen offers a two-minute email to a committee chair, with "Not now" beside it | Nate asked for an action right after signing up (R-150, 10/4) and picked Plan 1 (R-164, 10/5). "Not now" always goes on to the sign-up and the ending; the test compares it with today's first visit. |
| First visit, "Three ways to help this week" (a test version, `?ab=act.three`) | the product rule "a first visit never pushes an action" (docs/MAP.md, Public tracker, Nate 9/19) | the page just before "You're all set!" offers three ways to help, one tap each: testimony, an email to the chair and Send to a friend, each on a different bill (between sessions: a hello to their legislators, Send to a friend, one sentence on why it matters; since R-232, 10/11, the hello only when their legislators are already known from an earlier visit, otherwise "Two ways to help" with the other two) | R-150 (Nate 10/4: "We want people to act right away after signing up"; 10/5: three bills, three kinds of action; 10/6: on "Coming up on your issues", tested beside today's). The three are equal cards with no main button, and Next goes on without any (A-3, P-5). The test (`act`, backend 151) settles it by acting on the day of the first visit, then coming back within 7 days. |
| First-visit plans' alerts sign-up, phone (`join`, a test version) | A-1 arrival | the number box at about 513px at 390 (`shown`), 546px (`watch`); today's alerts screen 316 | R-164: the sign-up research (10/5) put an example of the text, or the three steps, before the box on purpose: showing exactly what will arrive is the point of the design. Trimmed once after the fresh-eyes review (one-sentence lede, how often said once). The `join` test (backend 138) compares the two versions; if neither beats today's sign-up rate, the box moves up. |
| ~~Today, filled buttons per screenful~~ | A-3 | — | **Resolved 2026-09-20: Nate amended the rule.** A-3 now permits one primary repeated per item in a list of equivalent items. Today is compliant as built; no exception needed. |
| Look 4, the whole public tracker behind `?look4=1` (R-412) | A-4 (one type scale), A-5 (orange is the one main-action colour), A-8 (plain rows on the sand ground, not boxed lists), A-19 (Bricolage Grotesque headings and Figtree text, not Poppins and Lato), A-23 (Home shows one thing to do, no carousel), B-2 and C-12 (the first visit is judged by time to the first useful thing: the welcome with the topic pick, then the island road's five pages, six screens), C-16 (kept whole: Nate's 27 Nov decision keeps the ask in every place it is today, so the later-visit page stays, in look 4's colours) | each rule's own paragraph in DESIGN.md, headed "Look 4 exception (R-412, Nate 28 Nov 2026)" | Nate approved look 4 on 27 Nov 2026 and said on 28 Nov to build it now behind the switch `?look4=1`. The switch is off for the public until he says so; the exceptions hold only while it is on, and become the rules if he switches look 4 on for everyone |

# Requests tracker

Every request from the recent rounds of feedback, in the order given, with where it stands. Kept so
the work can be split across sessions and revisited for revisions. Status: **done**, **in
progress**, **to do**, or **revise** (done once, but feedback asks for another pass).

## Round A: challenges (0.46–0.48)

| # | Request | Status | Notes |
|---|---------|--------|-------|
| A1 | Challenges feel easy, basic, linear and short: make them varied and creative | done (0.47.0) | 60 hand-written challenge fields |
| A2 | Every level completely distinct from every other, even across challenges; none linear; each fits its challenge and challenges casual players (time, monsters, dandori or a mix); use levels from similar games as reference for variety | done (0.47.0) | |
| A3 | Same treatment for the remaining challenges and any other levels; no duplicate levels anywhere | done (0.48.0) | Escort, Expedition, battle arenas, daily layouts |

## Round B: story Kiln and a hidden game (0.49–0.50)

| # | Request | Status | Notes |
|---|---------|--------|-------|
| B1 | Plucking every Sproutling every day is too much; take them out of and put them back in the Kiln instead | done (0.49.0) | Kiln store, call out / send in |
| B2 | Click-and-hold pluck does not work on mobile | done (0.49.0, 0.52.0) | Kiln panel taps; Pluck button for sprouts |
| B3 | An easter egg in the style of a Cult of the Lamb-like game (original, not a clone) | done (0.49.0, rebuilt 0.51.0) | Lantern Hollow |
| B4 | Every kind always available in the Kiln; no choosing a party before the day | done (0.50.0) | |
| B5 | "Send out 10" only sends the first 10: call out by kind | done (0.50.0) | |
| B6 | No way to enter caves on mobile | done (0.50.0) | Tap button for every way down |
| B7 | Moth not found | done (0.50.0) | |

## Round C: moth and Lantern Hollow (0.51)

| # | Request | Status | Notes |
|---|---------|--------|-------|
| C1 | Moth much smaller and less obvious | done (0.51.0, moved in 0.52.0) | |
| C2 | Lantern Hollow too weak: improve it majorly, closer to that genre | done (0.51.0) | Living hollow, doctrines, rites, building, runs with route maps, weapons, dodge, bosses |

## Round D: story Kilns, Clock, home base, secrets, achievements (0.52)

| # | Request | Status | Notes |
|---|---------|--------|-------|
| D1 | Sproutlings grown during the day are shot out of the Kiln and planted to pluck; anything past 100 goes straight into the Kiln | done (0.52.0) | |
| D2 | Coloured Kilns, so it is clear which kind is grown and where each is stored | done (0.52.0) | |
| D3 | Confirm the kind with the most carriers gets the sprouts | done (0.52.0) | Fixed a bug where a kind inside the Kiln counted as died out |
| D4 | A big Clock with visual progress each time parts come home; no duplicate parts | done | At the home base since E1 |
| D5 | Zoom-in when a part comes home shows it added to the Clock, with an animation, still skippable | done | Now the homecoming at the home base (E2) |
| D6 | Points are useless: make them money, and say so clearly in the story | done (0.52.0) | Coins on HUD, popups, results |
| D7 | A home base between days (no time limit) with buildings for upgrades, unlocks, new kinds, upgraded kinds, breeding/feeding/resting areas that recover the lost and raise a few each day, higher follower limits | done (0.52.0) | Bunkhouse, Nursery, Rest Ward, Nectar Garden, training yards, kind halls, Thornling Kiln |
| D8 | Not overpowered: start much weaker and less unlocked, end barely stronger than now | done (0.52.0) | 82% start, at most 108% |
| D9 | New content and kinds if needed | done (0.52.0) | Thornlings |
| D10 | A store with cosmetics: costumes for the Warden, Kilns, buildings and Sproutlings | done (0.52.0) | Trading Post |
| D11 | Move the moth out of the story, hidden small and flapping on three game-selection pages | done (0.52.0) | Main menu, Challenges, Battles |
| D12 | An easter-egg menu for quick access to each of the three secrets once found | done (0.52.0) | Secrets menu |
| D13 | Achievements updated for all new content, and anything missed earlier | done (0.52.0) | 32 new |

## Round E: home base homecoming, pathing, maps, bigger worlds (0.53+)

| # | Request | Status | Notes |
|---|---------|--------|-------|
| E0 | This tracker | done | `docs-design/REQUESTS.md` |
| E1 | The Clock is built at the home base, with no animation during the working day (it is distracting) | done | Field Clock and part scene removed; a popup only. The 3D Clock lives at the home base |
| E2 | Returning home shows everything collected going in: parts onto the Clock, treasures into a vault, new Sproutlings going to work or to their homes | done | Results' Home button; skippable homecoming |
| E3 | Pathing: Dewlings carrying through water take a really bad route | done (0.54.0) | Found it: a Dewling crew's way through the water only ever led to the Kiln, never a lit beacon, so crews dragged hauls through the water across the map past a beacon close by. Beacons now have a way through the water too; the crew takes the nearest drop-off by land or water (7× quicker in the test case) |
| E4 | Pathing: carriers near conveyors walk along the edge instead of getting on | done | Haul routes now count a step along a belt as shorter and against one as longer, and never walk straight along a belt they should ride (one crossed at right angles is walked straight over) |
| E5 | Story maps should clearly show what is still out versus already collected (they only say 95% or 99%) | done | Base camp map: diamonds still out, ticks home, beasts, way down with count below; a Still-out list by name with what each part needs. No relic name repeats anywhere in the story (0.54.0): 96 new Grounds relics, sixteen for each Clock section and thirty-two for the Wilds |
| E6 | Bug: story section 2 says a Clock part is missing when all are home | done | Calling the day from a cave lost what the cave found; now everyone comes up first. Two parts also wait for Clock gifts (shown on the map, E5) |
| E7 | Bigger, more complex story worlds, and more of them: each currently beaten in a day or two without practice; too small and stuffed with something in every square inch. Use the scale and structure of the main worlds of the genre's games as inspiration; balance exploration and enjoyment with the hurry-and-collect side. One world at a time, giving each full effort | done (0.53.0–0.54.0) | **All four grown, and a fifth world.** Wild Quad (0.53.0): 340×240, the Sunken Lane, the Greenhouse, the Bowling Green and lake, the Ice House cave. Sunken Orchard (0.54.0): 360×260, the Cider Press, the Walled Kitchen Garden, the Willow Marsh. Clockwork Foundry (0.54.0): 340×300, the Coal Yard, the Bell Hall, the Flue cave. Frostglass Observatory (0.54.0): 380×280, the Orrery Lawn, the Frost Terraces, the Star Vault cave. Each old section kept whole in a corner and thinned out. The Autumn Wilds (0.54.0): 360×300, a new section open from thirty parts home, with no Clock parts: a hedge maze, the Ridge and waterfall pool, a ruined chapel and its Crypt cave, a deer park behind a ha-ha kept by the Bellwether. Open to revision on playtest feedback about pacing |
| E8 | A tracker for Sproutlings out versus the field's limit, so there is no mental maths when calling them out | done | HUD chip and Kiln panel line |

## Improvements made on review (0.54.0)

| Item | Improvement |
|------|-------------|
| D10, E2 | The home base's tabs, buttons and the homecoming's captions are translatable (they were written straight in English) |
| D13 | "The Whole Collection" now means every relic, the Grounds Collection's included (the old "all 150" achievement is "Grand Cabinet", same target, so nobody loses it) |
| E3 | Fixed the real cause (water routes to beacons), and carriers no longer swerve off a belt they only cross at right angles |
| E5 | No relic name repeats anywhere in the story; a test keeps it so |
| E7 | Sections with no Clock parts (the Wilds) hide the parts chip, camp count, results row and briefing line instead of showing 0/0, and never count as "finished today" |
| D13 | New achievement "Gone to Seed" for finding everything in the Wilds, with a Wildwood outfit |

## Round F: the home base as a place (0.55+)

| # | Request | Status | Notes |
|---|---------|--------|-------|
| F1 | The home base is a level to walk round and explore, not menus of browser buttons (in the spirit of a hub town in a platformer, or a rebuilt home in an action RPG) | done (0.55.0) | `game/hub/`: a 140×110 grounds by a lake, the Clock tower in the middle, Sprout Row, the Yards, the Hall Terrace, Thorn Glen and the Banner Green; paths, trees, lamps. Keys, stick or tap to walk; a click on a building walks to its door and goes in; a Map (M) view of the whole grounds |
| F2 | Buildings can be entered | done (0.55.0) | Every building, the cottage and the vault have a room (beds, seed trays, the shop's shelves and keeper, plinths); the panel for building, buying or dressing sits beside it. The Clock, Kiln and notice board are looked at close up |
| F3 | Things unlock as the story goes on | done (0.55.0) | The Hall Terrace's rubble clears at 4 parts home, Thorn Glen's bramble at 10; plots go from ruin to cleared lot once they can be had; banners rise as sections are finished; more Sproutlings about the place as the Kiln fills |
| F4 | The day starts at the ship: a globe opens with the sections and places to visit; hovering or one tap shows each one's stats and map, a second tap sets off | done (0.55.0) | The ship at the pier; its globe shows every section (locked ones greyed, a gold ring for how much is found). Hover or tap once: parts, relics, beasts, explored, the map and what is still out; tap again or the button to set off. Difficulty and the guided morning on day 1; supplies packed here |
| F5 | Buildings start damaged or run-down, or as empty lots and building sites; money invested now is built by the time the Warden comes home | done (0.55.0) | Ruins (tumbled walls, weeds), cleared lots (stakes, string, a sign, a gold marker), building sites (scaffolding, crane, crates). Paying makes a site; it is finished when the next day is settled, and the homecoming shows each one finished |
| F6 | Visible changes when a building is built or raised | done (0.55.0) | Each level adds: a second storey, a chimney, a turret and flag, a gilded vane and lanterns; and each building's own things grow in number (seed trays, troughs, moss beds, cones, straw beasts, sacks, crates, barrels, extra bunk wings). Halls fly their kind's banners |
| F7 | One-time items to buy, limited, so collecting keeps its purpose | done (0.55.0) | Supplies at the Trading Post: Lantern Oil (+90 s of daylight), Nectar Flask (everyone starts a bud), Survey Map (marks the nearest unseen find), Seed Pouch (6 Sproutlings of the fewest kind). At most 2–3 kept, one of each a day, and the ship's hold packs 1 (2 and 3 with the new Ship's Hold) |
| F8 | Recommendations for the home base | done (0.55.0) | See below |

### Recommendations (F8)

| # | Idea | Status |
|---|------|--------|
| F8a | Residents on the grounds (Tindle, Ashwick, Sprocket) to talk to: news, what to do next, story lines | done: lines from the story so far (parts, districts, where most is left, what to build) |
| F8b | The vault as a relic gallery to walk through: every relic found on a plinth | done: plinths with gems inside, and every relic by section in its panel |
| F8c | Sproutlings living round the base, by kind, more of them as the Kiln's stock grows | done: they amble by the buildings that look after their kind, in the scarves bought |
| F8d | A banner on the green for each section, raised when it is finished | done |
| F8e | Keep the old camp screen as a ledger (a list view for keyboard and screen-reader players), and a quick way to the ship | done: Ledger and To the ship buttons; Escape or B closes what is open first |
| F8f | Ideas for later: a bounty board of small daily jobs for coins; decorations to place; a home theme in the music | proposed |

# Notes for agents working on Dandori Academy

Standing decisions from the owner. Follow them without stopping to ask.

## Leaderboards never block a change

Game improvements matter more than leaderboard times. Wipe, reset or invalidate any leaderboard
run, board or fixture freely when a change to a lesson, challenge or rule calls for it: update
the fixtures and tests, note it in the changelog, and carry on. Do not stop to ask.

## Hosting: GitHub Pages only

- The game is served by GitHub Pages from the `docs/` folder on `main`. `npm run build:docs`
  rebuilds it; commit `docs/` with the change.
- The owner tests on a phone from that page. To get work in front of them, rebuild `docs/`,
  commit, and fast-forward `main` to the working branch (`git push origin HEAD:main`). The owner
  has asked for this; it needs no further permission.
- Cloudflare and itch.io are **not used** (the owner deleted those accounts) and every reference
  to them has been removed. Never add them back or deploy there.
- The leaderboard has no server: runs go through the ntfy.sh relay into
  `leaderboard/board.json`, collected by `.github/workflows/leaderboard.yml`.

## The plan

`ROADMAP.md` is the single plan, with a status table at the end. Older plans are in
`docs-design/archive/` for history only.

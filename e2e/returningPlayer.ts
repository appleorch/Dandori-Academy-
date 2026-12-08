/**
 * A player one story day in, as the game saves it: Begin the story then goes to the home base
 * (a new story goes straight onto the field, J2). Captured from the game; saves are versioned
 * and parsed leniently, so it keeps loading as the save grows.
 */
export const RETURNING_SAVE =
  '{"version":"1","stage":1,"score":0,"workerCounts":{},"treasuresCollected":[],"bestRanks":{},"bestScores":{},"bestRanksHard":{},"bestScoresHard":{},"achievements":{},"totals":{"days":0,"treasures":0,"enemies":0,"workersLost":0,"grown":0,"rescued":0,"glowcaps":0,"caveTrips":0,"plucked":0},"discovered":[],"bestSplits":{},"runs":{},"outbox":[],"posted":[],"story":{"day":0,"cleared":[]},"medals":{},"bests":{},"battles":{},"campaign":{"difficulty":"normal","tutorial":"pending","day":1,"section":"quad","stock":{"ember":10,"dew":0,"stone":0,"spark":0,"thorn":0},"growth":{"ember":[0,0,0,0,0,0,0,0,0,0],"dew":[],"stone":[],"spark":[],"thorn":[]},"done":[],"wear":{},"parts":{},"finished":null,"totals":{"grown":0,"lost":0,"leftBehind":0},"seen":"","others":{},"ending":null,"endingShown":false,"log":[],"items":{"emberbrew":0,"stillwater":0},"plan":null,"history":[],"pins":{},"form":[],"money":0,"earned":0,"rangeBest":0,"garden":[],"buildings":{},"owned":[],"looks":{},"homecoming":null,"sites":{},"supplies":{},"packed":[]},"bossIntros":[],"scenesSeen":[],"secrets":[],"beastsBeaten":[],"ghosts":{}}';

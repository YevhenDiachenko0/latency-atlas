// Starts the map, step by step. The lessons and lists are on a page of their own, which src/deck.ts starts.
import { setFacts } from './data/facts.ts';
import { moveSatellites } from './model/satellites.ts';
import { sunAt } from './model/sun.ts';
import { ownRoute, readAddress } from './ui/address.ts';
import { restoreChoices } from './ui/choose.ts';
import { nextFrame, startFrames, wait } from './ui/frames.ts';
import { connectInputs } from './ui/input.ts';
import { fitStage, watchLayout } from './ui/layout.ts';
import { loadMap, startEarth } from './ui/load.ts';
import { tick } from './ui/loop.ts';
import { showPlayButtons } from './ui/playback.ts';
import { drawRace } from './ui/race.ts';
import { live, S } from './ui/state.ts';
import { aimAtStill } from './ui/still.ts';
import { chooseView, solve, update } from './ui/update.ts';

function moveSun(): void {
  S.sun = sunAt(Date.now());
  live.dirty = true;
}

// What to show
restoreChoices();
readAddress(ownRoute);
readAddress();
chooseView();
// Only the offline file has the sources already.
setFacts(window.FACTS);
moveSatellites(0);

// The map
fitStage();
solve();
aimAtStill();
connectInputs();
showPlayButtons();
update();
live.booted = true;

// Everything that happens later
watchLayout();
// The graphics card comes after the first frame, because a weak device needs long to start it. A page in the background has no frames.
Promise.race([nextFrame().then(() => wait(0)), wait(300)]).then(() => {
  startEarth();
  loadMap();
});
document.fonts.ready.then(() => {
  drawRace();
  live.dirty = true;
});
startFrames(tick);
setInterval(moveSun, 60_000);

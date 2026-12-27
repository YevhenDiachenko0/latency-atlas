// Starts the map, step by step. The lessons and lists are on a page of their own, which src/deck.ts starts.
import { setFacts } from './data/facts.ts';
import { wholeEarth } from './map/camera.ts';
import { cam } from './map/projection.ts';
import { city } from './model/routes.ts';
import { moveSatellites } from './model/satellites.ts';
import { sunAt } from './model/sun.ts';
import { readAddress } from './ui/address.ts';
import { restoreChoices } from './ui/choose.ts';
import { nextFrame, startFrames } from './ui/frames.ts';
import { connectInputs } from './ui/input.ts';
import { fitStage, watchLayout } from './ui/layout.ts';
import { loadMap, startEarth } from './ui/load.ts';
import { tick } from './ui/loop.ts';
import { showPlayButtons } from './ui/playback.ts';
import { drawRace } from './ui/race.ts';
import { live, S } from './ui/state.ts';
import { chooseView, solve, update } from './ui/update.ts';

/** The first flight of the camera starts 60 degrees west of the city, with the whole Earth in view. */
function aimCamera(): void {
  cam.m = S.view;
  cam.r = 0;
  Object.assign(cam, wholeEarth(), { lon: city[S.a].lon - 60 });
}

function moveSun(): void {
  S.sun = sunAt(Date.now());
  live.dirty = true;
}

// What to show
restoreChoices();
readAddress();
chooseView();
// Only the offline file has the sources already.
setFacts(window.FACTS);
moveSatellites(0);

// The map
fitStage();
solve();
aimCamera();
connectInputs();
showPlayButtons();
update();
live.booted = true;

// Everything that happens later
watchLayout();
// The graphics card comes after the first frame, because a weak device needs long to start it.
nextFrame().then(() => {
  startEarth();
  loadMap();
});
document.fonts.ready.then(() => {
  drawRace();
  live.dirty = true;
});
startFrames(tick);
setInterval(moveSun, 60_000);

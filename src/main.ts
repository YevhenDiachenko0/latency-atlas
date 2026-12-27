// Starts the page, step by step.
import { setFacts } from './data/facts.ts';
import { wholeEarth } from './map/camera.ts';
import { cam } from './map/projection.ts';
import { city } from './model/routes.ts';
import { moveSatellites } from './model/satellites.ts';
import { sunAt } from './model/sun.ts';
import { readAddress } from './ui/address.ts';
import { restoreChoices } from './ui/choose.ts';
import { startFrames } from './ui/frames.ts';
import { connectInputs } from './ui/input.ts';
import { arrange, fitStage, watchLayout } from './ui/layout.ts';
import { loadMap, startEarth } from './ui/load.ts';
import { tick } from './ui/loop.ts';
import { showPlayButtons } from './ui/playback.ts';
import { drawRace } from './ui/race.ts';
import { startSections } from './ui/sections.ts';
import { live, S } from './ui/state.ts';
import { showTimes } from './ui/times.ts';
import { chooseView, solve, update } from './ui/update.ts';

/** The first flight of the camera starts 60 degrees west of the city, with the whole Earth in view. */
function aimCamera(): void {
  cam.m = S.view;
  cam.r = 0;
  Object.assign(cam, wholeEarth(), { lon: city[S.a].lon - 60 });
}

/** The page is complete now, so it can scroll to the section that the address names. */
function goToSection(): void {
  live.section?.scrollIntoView({ behavior: 'instant' });
  live.section = null;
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
arrange();
startEarth();
fitStage();
solve();
aimCamera();
connectInputs();
showPlayButtons();
showTimes();
update();

// The lessons and lists below the map
startSections();
goToSection();
live.booted = true;

// Everything that happens later
watchLayout();
loadMap();
document.fonts.ready.then(() => {
  drawRace();
  live.dirty = true;
});
startFrames(tick);
setInterval(moveSun, 60_000);

// Starts the deck, the page with the lessons and lists: every section, then the sources behind its numbers.
import { startBandwidth } from './deck/bandwidth.ts';
import { mediaRace, timeScale } from './deck/charts.ts';
import { startContents } from './deck/contents.ts';
import { startCosts } from './deck/costs.ts';
import { startLesson } from './deck/lesson.ts';
import { sourcesLoaded } from './deck/load.ts';
import { startMetro } from './deck/metro.ts';
import { gloss, showAllNotes } from './deck/notes.ts';
import { startOrb } from './deck/orb.ts';
import { startRadio } from './deck/radio.ts';
import { startSources } from './deck/sources.ts';
import { startSpace } from './deck/space.ts';
import { startPausing } from './deck/still.ts';
import { startTimes } from './deck/times.ts';
import { startWeather } from './deck/weather.ts';

/** The texts in which the first use of a trading word becomes a button that opens its meaning. */
const WITH_WORDS =
  '.story .trio p,#st-p li,.cost .lede,.cost .trio p,.media .lede,#tracks p,#bandwidth .trio p,.metro .lede,.rainy p,.sunny p,.facts p';

startLesson();
startCosts();
timeScale();
mediaRace();
startTimes();
startBandwidth();
startWeather();
startMetro();
startRadio();
startSpace();
startOrb();
startPausing();
startSources();
for (const text of document.querySelectorAll(WITH_WORDS)) gloss(text);
startContents();

sourcesLoaded.then(showAllNotes);

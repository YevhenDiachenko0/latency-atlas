// Everything that the visitor can choose: cities, mode, view, weather and layers. Each function changes S and shows the result.
import { flyToTarget } from '../map/camera.ts';
import { WEATHERS } from '../model/routes.ts';
import type { Mode, WeatherId } from '../types.ts';
import { startNewsIn } from './address.ts';
import { save, saved } from './dom.ts';
import { hideTip } from './input/tip.ts';
import { keepClock, restartClock } from './playback.ts';
import { live, S, type View } from './state.ts';
import { nameButton, showCity, showHint } from './status.ts';
import { showTimes } from './times.ts';
import { chooseView, farApart, refresh, update } from './update.ts';

/** Takes over what the visitor chose on an earlier visit. */
export function restoreChoices(): void {
  const modes: Mode[] = ['trade', 'shock', 'radio'];
  for (const mode of modes) {
    // `view` without a mode comes from a time when the page kept one view for all modes.
    const view = saved(`view-${mode}`) ?? (mode === 'trade' ? saved('view') : null);
    if (view !== null) S.views[mode] = Number(view) ? 1 : 0;
  }
  S.satellites = saved('sats') !== '0';
  S.sideView = saved('deep') === '1';
  S.radio = saved('air') !== '0';
}

/** Shows one message from a to b. */
export function setPair(a: string, b: string): void {
  if (a === b) return;
  S.mode = 'trade';
  S.a = a;
  S.b = b;
  S.viewOfPair = null;
  update();
}
/** The same for a pair as the buttons of the page name it, such as nyc-lon. */
export function showPair(pair: string): void {
  const [a, b] = pair.split('-');
  setPair(a, b);
}

/** Forgets what the visitor chose for one pair or one part of the world. */
export function startMode(): void {
  S.region = 'world';
  S.viewOfPair = null;
}
export function setMode(mode: Mode): void {
  if (mode === S.mode) return;
  S.mode = mode;
  startMode();
  update();
}

/** Globe or flat map. The choice stays for this mode. For cities that are too far apart for the globe it counts only once. */
export function setView(view: View): void {
  if (farApart()) S.viewOfPair = view;
  else {
    S.views[S.mode] = view;
    S.viewOfPair = null;
    save(`view-${S.mode}`, view);
  }
  chooseView();
  flyToTarget(1700);
}

/** Checks the name of a weather that a button carries. */
export const isWeather = (id: string | undefined): id is WeatherId => id !== undefined && id in WEATHERS;
export function setWeather(weather: WeatherId): void {
  S.weather = weather;
  S.weatherSince = performance.now();
  refresh();
  restartClock();
  showTimes();
}

export function toggleRadio(): void {
  S.radio = !S.radio;
  save('air', Number(S.radio));
  live.hold = 0;
  refresh();
  showTimes();
  keepClock();
}
export function toggleSatellites(): void {
  S.satellites = !S.satellites;
  save('sats', Number(S.satellites));
  live.hold = 0;
  refresh();
  keepClock();
}

/** A tap on a city: the news starts there, or the city becomes the first or the second one of a new route. */
export function pickCity(id: string): void {
  if (S.mode === 'shock') {
    startNewsIn(id);
    update();
  } else if (!S.pick) {
    hideTip();
    S.pick = id;
    showCity('from', id);
    nameButton('to', 'pick a city');
    showHint();
    live.dirty = true;
  } else if (id !== S.pick) setPair(S.pick, id);
  else unpick();
}
/** Gives up a new route after its first city and goes back to the route before. */
export function unpick(): void {
  if (!S.pick) return;
  S.pick = null;
  showCity('from', S.a);
  showCity('to', S.b);
  showHint();
  live.dirty = true;
}

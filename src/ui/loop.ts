// Draws the map again for every frame while it is on the screen.
import { go, home, stepFly, target } from '../map/camera.ts';
import { earth, LIT } from '../map/earth.ts';
import { drawFx } from '../map/effects.ts';
import { drawNet } from '../map/network.ts';
import { C, RE, wrap } from '../model/geometry.ts';
import { at, city, SCEN } from '../model/routes.ts';
import type { LinkLeg, LinkRoute } from '../types.ts';
import { calm } from './dom.ts';
import { drawCoarser } from './layout.ts';
import { handover, runClock, showClock, showSlowness } from './playback.ts';
import { drawJfx, J } from './race.ts';
import { live, S } from './state.ts';
import { showSatelliteNews } from './status.ts';

// ---------- light on the ground

/** A front of light around a city: its distance from there in radians, its strength and its gain. */
function lightFront(id: string, distance: number, strength: number, gain: number): void {
  LIT.lon = city[id].lon;
  LIT.lat = city[id].lat;
  LIT.w = distance;
  LIT.a = strength;
  LIT.g = gain;
}

/** The longest leg that rain can stop. */
function longestTowerLeg(route: LinkRoute): LinkLeg | null {
  let longest: LinkLeg | null = null;
  for (const leg of route.legs) {
    if (leg.m !== 'mw' && !leg.E.hy) continue;
    if (!longest || leg.len > longest.len) longest = leg;
  }
  return longest;
}
let rainyLeg: LinkLeg | null = null;
/** The ground under towers turns dark while rain blocks them. True if there is such a place. */
function rainOnTowers(): boolean {
  const { R } = live;
  if (R.mode !== 'trade' || S.pick || !R.dead || SCEN[S.sc].mw) return false;
  const leg = longestTowerLeg(R.dead);
  if (leg && leg !== rainyLeg) {
    rainyLeg = leg;
    Object.assign(LIT, { p: at(leg.from), q: at(leg.to) });
  }
  return leg !== null;
}

/** A value on its way to another one. The whole way from 0 to 1 takes 0.6 seconds. */
function approach(value: number, end: number, dt: number): number {
  if (calm) return end;
  return value + Math.sign(end - value) * Math.min(Math.abs(end - value), dt / 600);
}

/** Sets what the news and the weather do to the ground in this frame. True if the Earth has to be drawn again. */
function lightGround(now: number, dt: number): boolean {
  const { a, st, ti, rn } = LIT;
  LIT.a = 0;
  if (!calm && S.mode === 'shock') {
    // The front of the news at the speed of light.
    const distance = (S.t * C) / RE;
    if (distance > 0 && distance < 3) lightFront(S.a, distance, 0.8, 2);
  }
  if (!calm && S.mode === 'trade' && !S.pick && S.arr) {
    // A short flash around the city where the message has arrived.
    const share = (now - S.arr) / 1400;
    if (share < 1) lightFront(S.b, 0.16 * (1 - (1 - share) ** 3), 0.7 * (1 - share), 0.8);
  }
  LIT.st = approach(LIT.st, SCEN[S.sc].hf ? 0 : 1, dt);
  const stormAge = (now - S.wxT) / 4000;
  if (LIT.st && !calm && stormAge < 1) LIT.ti = 3 * (1 - (1 - stormAge) ** 2);
  LIT.rn = approach(LIT.rn, rainOnTowers() ? 1 : 0, dt);
  return LIT.a > 0 || LIT.a !== a || LIT.st !== st || LIT.ti !== ti || LIT.rn !== rn;
}

// ---------- loop

/** Usual time between two frames in ms, and the number of frames that it covers. */
let usual = 16;
let frames = 0;
/** Lowers the resolution when a device can't keep up. */
function checkPace(sinceLast: number): void {
  // A long gap says nothing about the device: the page was in the background.
  if (sinceLast > 90) return;
  usual += (sinceLast - usual) * 0.04;
  frames++;
  if (frames > 90 && usual > 27 && drawCoarser()) {
    frames = 0;
    usual = 16;
  }
}

/** The globe turns once with the light, never against the hand of the reader. */
function followNews(): void {
  if (S.mode !== 'shock' || !S.view || calm || S.own) return;
  const far = S.t > 33 && S.t < live.R.T * 1.1;
  if (far === S.far) return;
  S.far = far;
  const { lon, lat } = city[S.a];
  go(far ? { ...home(), lon: wrap(lon + 165), lat: -lat * 0.2 } : target(), 2200);
  if (live.fly) live.fly.dip = 0.06;
}

let last = 0;
/** The satellites were moving in the last frame. */
let changing = false;
/** Draws one frame and asks for the next one. */
export function tick(now: number): void {
  requestAnimationFrame(tick);
  const sinceLast = now - last || 16;
  const dt = Math.min(60, sinceLast);
  last = now;
  if (!live.seen) return;
  checkPace(sinceLast);
  if (live.fly) stepFly(dt);
  if (lightGround(now, dt) || live.dirty) earth.draw(S.sun);
  if (live.dirty) {
    drawNet();
    live.dirty = false;
  }
  runClock(now, dt);
  followNews();
  if (S.play) S.rt += dt;
  drawFx(now);
  if (J) drawJfx();
  const change = handover();
  showSatelliteNews(change);
  if ((change !== null) !== changing) {
    changing = change !== null;
    showSlowness();
  }
  showClock();
}

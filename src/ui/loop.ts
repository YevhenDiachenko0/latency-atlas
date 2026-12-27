// Draws the map again for every frame while it is on the screen.
import { flyHomeAround, flyTo, stepFlight, target, wholeEarth } from '../map/camera.ts';
import { earth, groundLight } from '../map/earth.ts';
import { drawEffects } from '../map/effects.ts';
import { showLand } from '../map/land.ts';
import { drawStillLayer, showNetwork } from '../map/network.ts';
import { EARTH_RADIUS, LIGHT } from '../model/geometry.ts';
import { city, pointOf, WEATHERS } from '../model/routes.ts';
import { type Turn, turnOf } from '../model/tour.ts';
import type { LinkLeg, LinkRoute } from '../types.ts';
import { calm } from './dom.ts';
import { awake, wake } from './frames.ts';
import { drawCoarser, drawSharper } from './layout.ts';
import { handover, runClock, showClock, showSlowness } from './playback.ts';
import { currentRace, drawRaceMessages } from './race.ts';
import { live, S, type ShockResult } from './state.ts';
import { showProgress } from './status.ts';
import { isHeld, moveSunlight, sunlight } from './still.ts';

// ---------- light on the ground

/** A front of light around a city: its distance from there in radians, its strength and its gain. */
function lightFront(id: string, distance: number, strength: number, gain: number): void {
  groundLight.newsLon = city[id].lon;
  groundLight.newsLat = city[id].lat;
  groundLight.newsReach = distance;
  groundLight.newsLight = strength;
  groundLight.newsOnGround = gain;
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
  if (R.mode !== 'trade' || S.pick || !R.dead || WEATHERS[S.weather].mw) return false;
  const leg = longestTowerLeg(R.dead);
  if (leg && leg !== rainyLeg) {
    rainyLeg = leg;
    groundLight.rainFrom = pointOf(leg.from);
    groundLight.rainTo = pointOf(leg.to);
  }
  return leg !== null;
}

/** A value on its way to another one. The whole way from 0 to 1 takes 0.6 seconds. */
function approach(value: number, end: number, dt: number): number {
  if (calm) return end;
  return value + Math.sign(end - value) * Math.min(Math.abs(end - value), dt / 600);
}

/** Sets what the news and the weather do to the ground in this frame. True if that changes, so that the Earth has to be drawn again. */
function lightGround(now: number, dt: number): boolean {
  const { newsReach, newsLight, storm, stormTime, rain } = groundLight;
  groundLight.newsLight = 0;
  let flash = false;
  if (!calm && S.mode === 'shock') {
    // The front of the news at the speed of light.
    const distance = (S.t * LIGHT) / EARTH_RADIUS;
    if (distance > 0 && distance < 3) lightFront(S.a, distance, 0.4, 1.2);
  }
  if (!calm && S.mode === 'trade' && !S.pick && S.arrivedAt) {
    // A short flash around the city where the message has arrived.
    const share = (now - S.arrivedAt) / 1400;
    flash = share < 1;
    if (flash) lightFront(S.b, 0.16 * (1 - (1 - share) ** 3), 0.7 * (1 - share), 0.8);
  }
  groundLight.storm = approach(groundLight.storm, WEATHERS[S.weather].hf ? 0 : 1, dt);
  const stormAge = (now - S.weatherSince) / 4000;
  if (groundLight.storm && !calm && stormAge < 1) groundLight.stormTime = 3 * (1 - (1 - stormAge) ** 2);
  groundLight.rain = approach(groundLight.rain, rainOnTowers() ? 1 : 0, dt);
  return (
    flash ||
    groundLight.newsReach !== newsReach ||
    groundLight.newsLight !== newsLight ||
    groundLight.storm !== storm ||
    groundLight.stormTime !== stormTime ||
    groundLight.rain !== rain
  );
}

// ---------- loop

/** Usual time between two frames in ms, and the number of frames that it covers. */
let usual = 16;
let frames = 0;
/** The usual time before the last step to fewer pixels, until it's clear whether that step has helped. */
let slowest = 0;
/** Fewer pixels don't help on this device. */
let hopeless = false;
/** Lowers the resolution when a device can't keep up. */
function checkPace(now: number, sinceLast: number): void {
  // At the start the page is slow because it loads, and a map with fewer pixels would stay blurry for nothing.
  if (hopeless || (!live.loaded && now < 10_000)) return;
  // A long gap says nothing about the device: the page was in the background.
  if (sinceLast > 90) return;
  usual += (sinceLast - usual) * 0.04;
  frames++;
  if (frames <= 90) return;
  if (slowest && usual > slowest * 0.9) {
    // The pixels are not the reason.
    hopeless = true;
    drawSharper();
    return;
  }
  slowest = 0;
  // A phone that saves power shows only 30 frames a second, one every 33 ms. Fewer pixels wouldn't change that.
  if (usual > 36 && drawCoarser()) {
    slowest = usual;
    frames = 0;
    usual = 16;
  }
}

/** Time that the globe takes to turn, in ms. */
const TURN = 2200;
/** The turn for the news that spreads now. */
let turn: (Turn & { R: ShockResult }) | null = null;
/** The globe turns to the cities that still wait and comes home around the Earth, never against the hand of the reader. */
function followNews(): void {
  const { R } = live;
  if (R.mode !== 'shock' || !S.view || calm || S.turnedByHand) return;
  if (turn?.R !== R) {
    const { lon, lat } = target();
    const arrivals = R.hits.map(({ id, r }) => ({ id, ms: r.ms }));
    turn = { ...turnOf(arrivals, [lon, lat]), R };
  }
  const over = S.t >= R.T * 1.1;
  const far = S.t > turn.at && !over;
  if (far === S.farSide) return;
  S.farSide = far;
  if (over) {
    flyHomeAround(turn.onward);
    return;
  }
  flyTo(far ? { ...wholeEarth(), lon: turn.lon, lat: turn.lat } : target(), TURN);
  if (live.flight) live.flight.dip = 0.06;
}

/** Time of the last frame, or null after a rest. */
let last: number | null = null;
/** The satellites were moving in the last frame. */
let changing = false;
/** Draws one frame. It asks for the next one as long as something moves. */
export function tick(now: number): void {
  const sinceLast = last === null ? 16 : now - last || 16;
  const dt = Math.min(60, sinceLast);
  last = null;
  if (!live.seen) return;
  checkPace(now, sinceLast);
  if (!isHeld()) stepFlight(dt);
  if (showLand(dt)) live.dirty = true;
  if (showNetwork(dt)) live.dirty = true;
  const sunMoves = moveSunlight(dt);
  const sharpens = earth.sharpen(dt);
  const changedLight = lightGround(now, dt) || sunMoves || sharpens;
  const changedMap = live.dirty;
  if (changedLight || changedMap) earth.draw(sunlight);
  if (changedMap) {
    drawStillLayer();
    live.dirty = false;
  }
  runClock(now, dt);
  followNews();
  if (S.play) S.radioTime += dt;
  drawEffects(now);
  if (currentRace) drawRaceMessages();
  const change = handover();
  showProgress(change);
  if ((change !== null) !== changing) {
    changing = change !== null;
    showSlowness();
  }
  showClock();
  // One more frame after each change of the map shows how long the device needed for it.
  if (S.play || changedLight || changedMap) wake();
  if (awake()) last = now;
}

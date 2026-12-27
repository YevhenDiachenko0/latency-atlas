// The layer of the map that stands still: links, routes, towers, cities and names. It's drawn again only when the camera or a choice changes.
import { EARTH_RADIUS } from '../model/geometry.ts';
import { allLinks, isChosen, MEDIA, positionAt, WEATHERS, works } from '../model/routes.ts';
import type { Leg, PathPoint, Route } from '../types.ts';
import { networkPen, type Pen, sharedSpot } from '../ui/canvas.ts';
import { live, type RadioResult, S, type TradeResult } from '../ui/state.ts';
import { wishBlocked } from '../ui/update.ts';
import { relief } from './earth.ts';
import { DARK, drawMast, drawTower, FULL_CIRCLE } from './icons.ts';
import { drawLand } from './land.ts';
import { IN_THEORY, NO_DASH, trace } from './lines.ts';
import { drawNames } from './names.ts';
import { cam, project } from './projection.ts';
import { shoreOf } from './shore.ts';

export function drawStillLayer(): void {
  const pen = networkPen;
  const R = live.R;
  pen.setTransform(live.dpr, 0, 0, live.dpr, 0, 0);
  pen.clearRect(0, 0, cam.w, cam.h);
  pen.lineJoin = 'round';
  pen.lineCap = 'round';
  drawLand(pen);
  drawAllLinks(pen);
  if (R.mode === 'trade') drawTrade(pen, R);
  if (R.mode === 'radio') drawRadio(pen, R);
  pen.globalAlpha = 1;
  drawNames(pen);
}

/** Every link of the chosen kind as a thin line, fainter while a route or the news runs over them. Cables alone are bright. */
function drawAllLinks(pen: Pen): void {
  const { R } = live;
  if (!R.mode) return;
  const trade = R.mode === 'trade';
  const radio = R.mode === 'radio';
  const onlyCables = radio && R.medium === 'fib';
  if (trade && !S.actual) return;
  for (const link of allLinks) {
    // A link with stops runs over other links, which are drawn anyway.
    if (link.stops || !isChosen(link, R.medium)) continue;
    const cable = link.m === 'fib';
    // The mode radio draws its radio links in full.
    if (!cable && radio) continue;
    if (trade && link.m === 'hf') continue;
    let opacity = cable ? 0.3 : 0.55;
    if (!works(link, WEATHERS[S.weather])) opacity = 0.1;
    if (onlyCables) opacity = 0.75;
    pen.globalAlpha = opacity * (radio ? 1 : 0.62);
    pen.strokeStyle = MEDIA[link.m].c;
    pen.lineWidth = cable && !onlyCables ? 1 : 1.2;
    trace(pen, link.pts);
    pen.stroke();
  }
  pen.globalAlpha = 1;
}

/** How strong a route is drawn: faint while another lane of the race or a second city is being chosen. */
function strength(lane: 'wish' | 'light' | 'glass' | 'air'): number {
  const choosing = S.pick ? 0.22 : 1;
  return choosing * (S.lane && S.lane !== lane ? 0.18 : 1);
}

function drawTrade(pen: Pen, R: TradeResult): void {
  if (R.wish) drawWish(pen, R.wish, strength('wish') * (wishBlocked(R.wish) ? 0.3 : 1));
  drawRoute(pen, R.light, strength('light'));
  if (!S.actual) return;
  if (R.cable) drawRoute(pen, R.cable, strength('glass'));
  if (R.dead) drawRoute(pen, R.dead, 0.3 * strength('air'));
  if (R.best !== R.cable) drawRoute(pen, R.best, strength('air'));
}

/** Mixed links lie at the bottom, then towers, then shortwave. */
const RADIO_ORDER = ['mixed', 'mw', 'hf'] as const;

function drawRadio(pen: Pen, R: RadioResult): void {
  for (const kind of RADIO_ORDER) {
    for (const route of R.moving) {
      const link = route.legs[0].E;
      if ((link.hy ? 'mixed' : link.m) === kind) drawRoute(pen, route, works(link, WEATHERS[S.weather]) ? 1 : 0.16);
    }
  }
}

/** A radio link that nobody is known to run. Towers in theory stand on the line of light, so their dashes fill its gaps. */
function drawWish(pen: Pen, route: Route, opacity: number): void {
  const medium = route.legs[0].m;
  pen.lineDashOffset = medium === 'mw' ? 5 : 0;
  drawInTheory(pen, route.P, MEDIA[medium].c, opacity);
  pen.lineDashOffset = 0;
  pen.globalAlpha = 1;
}

// ---------- a route, leg by leg

const legPoints = new WeakMap<Route, PathPoint[][]>();
/** The points of each leg. They are kept with the route, because the map draws it for every frame while the camera moves. */
function pointsByLeg(route: Route): PathPoint[][] {
  let points = legPoints.get(route);
  if (!points) {
    points = route.legs.map((_, i) => route.P.filter((p) => p.li === i));
    legPoints.set(route, points);
  }
  return points;
}

function drawRoute(pen: Pen, route: Route, opacity = 1): void {
  const pointsOf = pointsByLeg(route);
  route.legs.forEach((leg, i) => {
    const points = pointsOf[i];
    if (leg.m === 'light') drawInTheory(pen, points, MEDIA.light.c, opacity);
    else if (leg.m === 'hf') drawShortwave(pen, route, leg, points, opacity);
    else drawGroundLeg(pen, route, leg, points, opacity);
  });
  pen.globalAlpha = 1;
}

/** Strokes the path that trace() has made with this opacity and width. The path stays, so a glow and its line share one. */
function strokePath(pen: Pen, opacity: number, width: number): void {
  pen.globalAlpha = opacity;
  pen.lineWidth = width;
  pen.stroke();
}

/** A way that exists only in theory: thin, dashed and quieter than what is built. */
function drawInTheory(pen: Pen, points: PathPoint[], color: string, opacity: number): void {
  pen.strokeStyle = color;
  pen.setLineDash(IN_THEORY);
  trace(pen, points, 1);
  strokePath(pen, opacity * 0.8, 1.5);
  pen.setLineDash(NO_DASH);
}

/** Shortwave: its shadow on the ground, the hops with a glow, ripples where it bounces, and an antenna at each end. */
function drawShortwave(pen: Pen, route: Route, leg: Leg, points: PathPoint[], opacity: number): void {
  pen.strokeStyle = MEDIA.hf.c;
  trace(pen, points);
  strokePath(pen, opacity * 0.3, 1.2);
  trace(pen, points, 1);
  strokePath(pen, opacity * 0.22, 8);
  strokePath(pen, opacity, 2.2);
  for (let hop = 1; hop < leg.hops; hop++) {
    const p = positionAt(route, leg.t0 + (leg.ms * hop) / leg.hops);
    project(p.lon, p.lat, 0, sharedSpot);
    if (!sharedSpot.v) continue;
    pen.globalAlpha = opacity * 0.8;
    pen.lineWidth = 1.2;
    for (let radius = 4; radius <= 12; radius += 4) {
      pen.beginPath();
      pen.ellipse(sharedSpot.x, sharedSpot.y, radius, radius * 0.45, 0, 0, FULL_CIRCLE);
      pen.stroke();
      pen.globalAlpha *= 0.6;
    }
  }
  pen.globalAlpha = opacity;
  drawAntenna(pen, points[0]);
  drawAntenna(pen, points[points.length - 1]);
}
function drawAntenna(pen: Pen, p: PathPoint): void {
  project(p.lon, p.lat, 0, sharedSpot);
  if (sharedSpot.v) drawMast(pen, sharedSpot.x, sharedSpot.y - 7, 20);
}

/** Cable or towers. A link that is part radio, part cable has both colors: a thin line of towers inside a broad cable. */
function drawGroundLeg(pen: Pen, route: Route, leg: Leg, points: PathPoint[], opacity: number): void {
  const mixed = Boolean(leg.E.hy);
  pen.strokeStyle = MEDIA[leg.m].c;
  trace(pen, points);
  strokePath(pen, opacity * (mixed && S.mode === 'radio' ? 0.06 : 0.2), 9);
  strokePath(pen, opacity, mixed ? 4.4 : 2.4);
  if (mixed) {
    pen.strokeStyle = MEDIA.mw.c;
    strokePath(pen, opacity, 1.8);
  }
  if (leg.m === 'mw') drawTowers(pen, route, leg);
  else drawLandings(pen, leg);
}

/** Towers along a leg, as many as have room. Where the drawn path crosses water there are none. */
function drawTowers(pen: Pen, route: Route, leg: Leg): void {
  const pixelsPerKm = cam.k / EARTH_RADIUS;
  const hop = (leg.E.geo / leg.hops) * pixelsPerKm;
  if (leg.E.geo * pixelsPerKm <= (S.mode === 'radio' ? 60 : 30)) return;
  const step = Math.max(1, Math.ceil(17 / hop));
  const size = Math.max(9, Math.min(24, hop * step * 0.8));
  for (let i = 0; i <= leg.hops; i += step) {
    const p = positionAt(route, leg.t0 + (leg.ms * i) / leg.hops);
    const atEnd = i === 0 || i === leg.hops;
    if (!atEnd && relief.coasts && !relief.land(p.lon, p.lat)) continue;
    project(p.lon, p.lat, 0, sharedSpot);
    if (sharedSpot.v) drawTower(pen, sharedSpot.x, sharedSpot.y, size);
  }
}

/** Landing stations where the cable meets the coast. */
function drawLandings(pen: Pen, leg: Leg): void {
  if (!relief.coasts) return;
  leg.E.shore ??= shoreOf(leg.E);
  const { shore, pts } = leg.E;
  pen.fillStyle = DARK;
  pen.strokeStyle = MEDIA[leg.m].c;
  pen.lineWidth = 1.6;
  for (const i of shore) {
    project(pts[i][0], pts[i][1], 0, sharedSpot);
    if (!sharedSpot.v) continue;
    pen.beginPath();
    pen.rect(sharedSpot.x - 3.5, sharedSpot.y - 3.5, 7, 7);
    pen.fill();
    pen.stroke();
  }
}

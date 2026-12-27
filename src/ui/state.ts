import { sunAt } from '../model/sun.ts';
import { calm } from './dom.ts';

export const S = {
  a: 'nyc',
  b: 'lon',
  sc: 'clear',
  mode: 'trade',
  play: !calm,
  pace: 1,
  t: calm ? 1e9 : 0,
  hover: null,
  pick: false,
  sun: sunAt(Date.now()),
  sats: true,
  air: true,
  views: {},
  region: 'world',
  over: null,
  view: 1,
  freeze: 0,
  arr: 0,
  deep: false,
  det: false,
};
export const live = {
  booted: false,
  sec: document.getElementById(location.hash.slice(1)),
  R: {},
  dirty: true,
  fly: null,
  hold: 0,
  dpr: 1,
  RES: null,
  seen: true,
  aim: 0,
  airTab: 'mw',
};

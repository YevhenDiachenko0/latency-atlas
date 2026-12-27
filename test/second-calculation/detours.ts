// The usual detour of a cable, fitted again to all cables whose time is known.
import { IN_GLASS } from './earth.ts';
import { type Connection, knownCables, withDetour } from './network.ts';

/**
 * Cables whose time is known, but whose path no source confirms, from the notes of the research.
 * They say nothing about the detour, so the fit leaves them out.
 */
const NO_PATH = new Set(
  `osl-lon lon-dxb syd-tlv syd-bom was-tyo lax-hkg chi-sha chi-sin chi-syd chi-hkg chi-bom lon-tyo fra-tyo sto-tyo
   nyc-tlv akl-mex syd-mex mex-tyo mad-mex mad-doh waw-tlv mad-tlv dxb-jnb bog-lim chi-lax lax-mex tor-was ala-fra
   mrs-bkk mrs-sgn nbo-sin khi-sin fra-pek dal-tor cmh-tor mil-ruh ala-sto pek-szx fra-ruh`.split(/\s+/),
);
const pairOf = (cable: Connection): string => cable.id.split('-').slice(0, -1).join('-');
export const confirmedCables = knownCables.filter((cable) => !NO_PATH.has(pairOf(cable)));

/** Known time divided by calculated time. */
export const ratio = (cable: Connection, atSea: number, onLand: number): number =>
  (cable.ms * IN_GLASS) / (cable.drawn * withDetour(cable.sea, atSea, onLand));

/** The two detours in whole percent that bring the calculated times closest to the known ones. */
export function bestFit(): { sea: number; land: number } {
  let least = Number.POSITIVE_INFINITY;
  let best = { sea: 0, land: 0 };
  for (let sea = 5; sea <= 35; sea++) {
    for (let land = 25; land <= 85; land++) {
      let error = 0;
      for (const cable of confirmedCables) error += Math.abs(Math.log(ratio(cable, 1 + sea / 100, 1 + land / 100)));
      if (error >= least) continue;
      least = error;
      best = { sea, land };
    }
  }
  return best;
}

/** The limits that hold eight of ten known times: percent below and above the calculated ones. */
export function eightOfTen(atSea: number, onLand: number): { below: number; above: number } {
  const ratios = confirmedCables.map((cable) => ratio(cable, atSea, onLand)).sort((p, q) => p - q);
  const at = (share: number): number => ratios[Math.round(share * (ratios.length - 1))];
  return { below: (1 - at(0.1)) * 100, above: (at(0.9) - 1) * 100 };
}

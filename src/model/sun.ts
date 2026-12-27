// Where the sun stands above the Earth at a given moment.
import { RAD, wrapLongitude } from './geometry.ts';

/** Where the sun stands straight overhead at a moment, given in ms since 1970. Accurate to about a hundredth of a degree. */
export function sunAt(time: number): { lon: number; lat: number } {
  const days = time / 864e5 - 10957.5; // since noon on January 1, 2000
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const meanLongitude = 280.459 + 0.98564736 * days;
  const longitude = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const lat = Math.asin(Math.sin(tilt) * Math.sin(longitude)) / RAD;
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude)) / RAD;
  const siderealAngle = ((18.697374558 + 24.06570982441908 * days) % 24) * 15;
  return { lon: wrapLongitude(rightAscension - siderealAngle), lat };
}

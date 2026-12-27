// The routes that count for the visitor: with all links, or with one kind of link alone and cable where that kind is missing.
import { kindsBetween, route, weatherWithOnly } from '../model/routes.ts';
import type { LinkRoute, MediumChoice } from '../types.ts';
import { S } from './state.ts';

/** The choice that counts between two cities. If they don't have the chosen kind of link, all links count. */
export function mediumFor(a: string, b: string): MediumChoice {
  if (S.medium === 'all' || S.mode !== 'trade') return S.medium;
  return kindsBetween(a, b).includes(S.medium) ? S.medium : 'all';
}

/** The fastest route from a to b with the chosen links. */
export const chosenRoute = (a: string, b: string, weather = S.weather, medium = mediumFor(a, b)): LinkRoute =>
  route(a, b, weatherWithOnly(medium, weather));

// The drawer "View" with the controls that a visitor rarely needs.
import { $ } from '../dom.ts';
import { focusOn } from './event.ts';

export const drawerIsOpen = (): boolean => !$('xtra').hidden;

export function openDrawer(open: boolean): void {
  $('xtra').hidden = !open;
  $('opt').setAttribute('aria-expanded', String(open));
}
export function closeDrawer(): void {
  openDrawer(false);
  focusOn('#opt');
}

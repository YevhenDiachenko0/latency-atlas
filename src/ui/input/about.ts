// The lines about the site. On the map they wait behind the button About, so that nothing but the map fills the window.
import { keepBehind } from '../card.ts';
import { $ } from '../dom.ts';
import { closest, focusOn, onClick } from './event.ts';

const box = $('credit');

export const aboutIsOpen = (): boolean => box.classList.contains('open');

function show(open: boolean): void {
  box.classList.toggle('open', open);
  keepBehind(open);
}
function openAbout(): void {
  show(true);
  box.focus();
}
export function closeAbout(): void {
  show(false);
  focusOn('#about');
}

export function aboutInput(): void {
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'close';
  close.textContent = 'Close';
  close.addEventListener('click', closeAbout);
  box.append(close);
  box.tabIndex = -1;
  onClick('about', openAbout);
  // A tap beside it closes it.
  document.addEventListener('pointerdown', (event) => {
    if (!aboutIsOpen() || closest(event, '#credit')) return;
    event.preventDefault();
    closeAbout();
  });
}

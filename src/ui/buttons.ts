// Rows of buttons, such as the steps of the lesson or the tabs of a list.

/** Calls `choose` with the button that the visitor pressed in this group. */
export function onButton(group: HTMLElement, choose: (button: HTMLButtonElement) => void): void {
  group.onclick = (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (button) choose(button);
  };
}

/** All buttons of a group, in order. */
export const buttonsOf = (group: HTMLElement): HTMLButtonElement[] => [...group.querySelectorAll('button')];

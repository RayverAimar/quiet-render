const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]';

/** The elements Tab stops at inside `root`, in order; a radio group counts once. */
export function tabbables(root: ParentNode): HTMLElement[] {
  const shown = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(":disabled") &&
      element.closest("[inert]") === null &&
      element.checkVisibility({ visibilityProperty: true }),
  );
  return shown.filter((element) => !(isRadio(element) && !isRadioStop(element, shown)));
}

function isRadio(element: HTMLElement): element is HTMLInputElement {
  return element instanceof HTMLInputElement && element.type === "radio" && element.name !== "";
}

// Only the checked radio of a group is a Tab stop, or the first when none is checked.
function isRadioStop(radio: HTMLInputElement, shown: readonly HTMLElement[]): boolean {
  if (radio.checked) return true;
  const group = shown.filter((other) => isRadio(other) && other.name === radio.name);
  return group[0] === radio && !group.some((other) => (other as HTMLInputElement).checked);
}

/** Where Tab goes from stop `current` (-1: none) among `count` stops that wrap, or `undefined` to let it be. */
export function wrapTab(count: number, current: number, backwards: boolean): number | undefined {
  if (count === 0) return undefined;
  if (current === -1) return backwards ? count - 1 : 0;
  if (backwards && current === 0) return count - 1;
  if (!backwards && current === count - 1) return 0;
  return undefined;
}

/** Where an arrow, Home or End key moves from `current` in a row of `count` that wraps. */
export function rove(count: number, current: number, key: string): number | undefined {
  if (count === 0) return undefined;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const step = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  if (step === 0) return undefined;
  return (current + step + count) % count;
}

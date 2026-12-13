export function editingField(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export function keyboardFocusInUi(): boolean {
  return editingField() || Boolean(document.activeElement?.closest('[aria-modal="true"]'));
}

export function keyboardOwnedByUi(): boolean {
  // A choice can remove the focused button while its modal is still open.
  return keyboardFocusInUi() || Boolean(document.getElementById('root')?.hasAttribute('inert'));
}

/**
 * Phaser's manager queues DOM events even while the scene keyboard is disabled.
 * Until POST_STEP it can deliver the same objects again, including on Escape up
 * after focus has returned. Only a press captured in the field can act there.
 */
export class FieldKeyboard {
  private presses = new WeakMap<KeyboardEvent, 'fresh' | 'handled'>();

  capture = (event: KeyboardEvent) => {
    if (!keyboardOwnedByUi()) this.presses.set(event, 'fresh');
  };

  take(event: KeyboardEvent): boolean {
    if (this.presses.get(event) !== 'fresh') return false;
    this.presses.set(event, 'handled');
    return !keyboardOwnedByUi();
  }

  // Phaser sets isDown before dispatching the scene's keydown callback.
  held(key: { isDown: boolean; originalEvent: KeyboardEvent }): boolean {
    return key.isDown && this.presses.has(key.originalEvent);
  }

  reset(): void {
    this.presses = new WeakMap();
  }
}

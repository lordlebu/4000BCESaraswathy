// @vitest-environment jsdom
import { createRequire } from 'node:module';
import { afterEach, expect, it } from 'vitest';
import { FieldKeyboard } from '../src/game/fieldKeyboard';

// Exercise Phaser's installed queue and Key implementation without booting a canvas or renderer.
const phaser = createRequire(createRequire(import.meta.url).resolve('phaser/package.json'));
const Manager = phaser('./src/input/keyboard/KeyboardManager');
const Plugin = phaser('./src/input/keyboard/KeyboardPlugin');
const Key = phaser('./src/input/keyboard/keys/Key');

function frame() {
  const field = new FieldKeyboard();
  const commands: string[] = [];
  const manager = Object.create(Manager.prototype);
  const plugin = Object.assign(Object.create(Plugin.prototype), {
    manager, scene: { sys: { canInput: () => true } }, enabled: true, keys: []
  });
  const right = plugin.keys[39] = new Key(plugin, 39);
  plugin.emit = (name: string, event: KeyboardEvent) => {
    if (name !== 'keydown') return;
    if (field.take(event)) commands.push(event.code);
  };
  Object.assign(manager, {
    target: window, queue: [], manager: { events: { emit: () => plugin.update() } }
  });
  manager.startListeners();
  document.addEventListener('keydown', field.capture, true);
  function send(code: string, keyCode: number, type = 'keydown') {
    document.body.dispatchEvent(new KeyboardEvent(type, { code, keyCode, bubbles: true }));
  }
  return { plugin, commands, field, right, send, stop() {
    manager.stopListeners();
    document.removeEventListener('keydown', field.capture, true);
  } };
}

afterEach(() => document.body.replaceChildren());

it('keeps conversation keys out of the field when Escape restores focus before POST_STEP', () => {
  const { plugin, commands, send, stop } = frame();
  try {
    document.body.innerHTML = '<main id="root" inert></main><button aria-modal="true"></button>';
    document.querySelector('button')!.focus();
    plugin.enabled = false;
    send('ArrowRight', 39);
    send('ArrowRight', 39, 'keyup');
    send('Equal', 187);
    send('Equal', 187, 'keyup');
    expect(commands).toEqual([]);
    document.body.replaceChildren();
    plugin.resetKeys();
    plugin.enabled = true;
    send('Escape', 27, 'keyup');
    expect(commands).toEqual([]);
    send('Equal', 187);
    send('Equal', 187, 'keyup');
    expect(commands).toEqual(['Equal']);
  } finally { stop(); }
});

it('rejects a held direction from an inert field even after the focused choice disappears', () => {
  const { field, commands, send, right, stop } = frame();
  try {
    document.body.innerHTML = '<main id="root" inert></main>';
    send('ArrowRight', 39);
    document.body.replaceChildren();
    send('Escape', 27, 'keyup');
    expect(right.isDown).toBe(true);
    expect(field.held(right)).toBe(false);
    expect(commands).toEqual([]);
    send('ArrowRight', 39, 'keyup');
    send('ArrowRight', 39);
    expect(field.held(right)).toBe(true);
    expect(commands).toEqual(['ArrowRight']);
  } finally { stop(); }
});

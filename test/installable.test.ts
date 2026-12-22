import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');

interface Icon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}
const manifest = JSON.parse(read('public/manifest.webmanifest')) as {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  icons: Icon[];
};

/** Width and height out of a PNG's header, which is all a size check needs. */
function pngSize(file: string): string {
  const bytes = readFileSync(join(ROOT, file));
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

describe('the manifest', () => {
  it('says enough for a browser to offer the install', () => {
    expect(manifest.name).toBeTruthy();
    expect(manifest.short_name.length).toBeLessThanOrEqual(15);
    expect(manifest.display).toBe('fullscreen');
  });

  it('starts relative to itself, because the game is served from a path nobody chooses', () => {
    // An absolute `/` would open the root of github.io or of itch.io's file host, not the game.
    expect(manifest.start_url).toBe('.');
    expect(manifest.scope).toBe('.');
    for (const icon of manifest.icons) expect(icon.src.startsWith('/')).toBe(false);
  });

  it('names icons that exist, at the size it claims for them', () => {
    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    for (const icon of manifest.icons) {
      const file = join('public', icon.src);
      expect(existsSync(join(ROOT, file)), `${icon.src} is missing`).toBe(true);
      expect(pngSize(file), icon.src).toBe(icon.sizes);
    }
  });

  it('offers one icon a device may crop to its own shape', () => {
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  });
});

describe('the page and the worker', () => {
  it('links the manifest from the page', () => {
    expect(read('index.html')).toContain('rel="manifest"');
  });

  it('links icons for the tab that exist', () => {
    // A tab icon that 404s is a blank square and no error anywhere.
    const linked = [...read('index.html').matchAll(/rel="(?:icon|apple-touch-icon)"[^>]*href="\/([^"]+)"/g)];
    expect(linked.length).toBeGreaterThanOrEqual(3);
    for (const [, file] of linked) {
      expect(existsSync(join(ROOT, 'public', file!)), `${file} is missing`).toBe(true);
    }
  });

  it('ships a retirement script at the old URL without registering a new worker', () => {
    expect(read('public/sw.js')).toContain('registration.unregister()');
    expect(read('src/main.tsx')).not.toContain('serviceWorker.register');
  });
});

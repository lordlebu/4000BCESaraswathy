// The numbers in the prose, checked against the numbers in the data.
//
// **Every count in `README.md` was wrong, and nothing could have said so.** It claimed 257 creatures
// and 116 plants against 231 and 110; 424 entities against 720; fifteen kinds of ground against
// eighteen; 300 species against 341. Each was true when it was written and none of them was true
// any more, because a canon export moves the numbers and no human re-reads a README looking for
// arithmetic.
//
// It also told the reader to run `npm run build:data`, which has never existed as a script in this
// repository — a documented command that cannot be run is worse than an undocumented one, because
// it costs somebody the time to find out.
//
// So the prose is checked. Not the whole document — only the claims that are arithmetic about data
// this repo holds, which is exactly the class that goes stale without anyone noticing. A sentence
// about *why* something is the way it is cannot rot; a number can.
//
// The canon repo already does this to itself: `lint_story.py` refuses a commit whose README says a
// different entity count from `index.json`, and it caught that mistake twice in one session. This
// is the same guard on this side of the line.

import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import lock from '../data/canon/canon.lock.json';
import biomes from '../data/biomes.json';
import landmarks from '../data/landmarks.json';
import pkg from '../package.json';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
const claude = readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8');

const counts = lock.counts as Record<string, number>;
const bundleTotal = Object.values(counts).reduce((a, b) => a + b, 0);
const species = counts.fauna + counts.flora;

describe('the README counts what the data actually holds', () => {
  it('gets the creature and plant counts right', () => {
    expect(readme, `README should say ${counts.fauna} creatures`).toContain(
      `**${counts.fauna} creatures and ${counts.flora} plants**`
    );
    expect(readme, `README should say ${counts.fauna} fauna and ${counts.flora} flora`).toMatch(
      new RegExp(`${counts.fauna} fauna and ${counts.flora}\\s+flora`)
    );
  });

  it('gets the bundle total right', () => {
    expect(readme, `the bundle holds ${bundleTotal} entities`).toContain(`among ${bundleTotal} entities`);
    expect(claude, `CLAUDE.md should say ${bundleTotal} entities`).toContain(`${bundleTotal} entities`);
  });

  it('gets the species total right', () => {
    expect(readme, `fauna plus flora is ${species}`).toMatch(new RegExp(`${species} species across ${['zero','one','two','three','four','five','six','seven','eight','nine'][counts.regions!]}`));
  });

  it('gets the number of grounds right', () => {
    const words = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
      'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen',
      'Eighteen', 'Nineteen', 'Twenty'];
    const n = Object.keys(biomes).length;
    expect(readme, `data/biomes.json holds ${n} grounds`).toContain(`**${words[n]} kinds of ground**`);
  });

  it('gets the number of landmark kinds right', () => {
    const words = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
    const n = Array.isArray(landmarks) ? landmarks.length : Object.keys(landmarks).length;
    expect(readme, `data/landmarks.json holds ${n} kinds`).toContain(`**${words[n]} kinds of landmark**`);
  });
});

describe('the README only names commands that exist', () => {
  it('never tells the reader to run a script this repo does not have', () => {
    // `npm run build:data` sat in the README for long enough to be quoted back. Every `npm run x`
    // in the prose has to be a real entry in package.json.
    const scripts = new Set(Object.keys(pkg.scripts));
    const named = [...readme.matchAll(/`npm run ([a-z:-]+)`/g)].map((m) => m[1]);
    const missing = [...new Set(named)].filter((n) => !scripts.has(n));
    expect(missing, `README names scripts that do not exist: ${missing.join(', ')}`).toEqual([]);
  });
});

describe('CLAUDE.md says where the save version is', () => {
  it('names the SAVE_VERSION the code actually has', () => {
    // It said 16 for two bumps after the code reached 18 -- and every bump discards every journey
    // in existence, which is the one number here a reader most needs to be right.
    const claude = readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8');
    const save = readFileSync(join(ROOT, 'src', 'storageKeys.ts'), 'utf8');
    const actual = save.match(/export const JOURNEY_VERSION = (\d+);/)?.[1];
    expect(actual, 'could not read SAVE_VERSION out of src/storageKeys.ts').toBeDefined();
    expect(claude).toContain(`It is at ${actual} —`);
  });
});

describe('every woven event has its art request written', () => {
  it('names a prompt in docs/event-prompts.md for every kind in data/happenings.json', () => {
    // A new template should arrive with the picture it wants. Without this, the words land, the
    // card borrows a night scene for ever, and nobody is asked to paint anything.
    const prompts = readFileSync(join(ROOT, 'docs', 'event-prompts.md'), 'utf8');
    const kinds = Object.keys(
      (JSON.parse(readFileSync(join(ROOT, 'data', 'happenings.json'), 'utf8')) as { templates: object }).templates
    );
    const missing = kinds.filter((kind) => !prompts.includes(`\`woven-${kind}\``));
    expect(missing, 'kinds with no painting prompt').toEqual([]);
  });
});

describe('every document is readable text', () => {
  it('decodes every doc and data file as UTF-8, strictly', () => {
    // `docs/event-prompts.md` shipped with its prompts in cp1252 -- written through a Windows shell
    // redirect -- and every test that read it passed, because `readFileSync(..., 'utf8')` quietly
    // swaps a bad byte for U+FFFD. A strict decoder refuses instead, which is the only way to see it.
    const strict = new TextDecoder('utf-8', { fatal: true });
    const walk = (dir: string): string[] =>
      readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : /\.(md|json)$/.test(e.name) ? [join(dir, e.name)] : []
      );
    const bad: string[] = [];
    for (const file of [...walk('docs'), ...walk('data'), 'README.md', 'CLAUDE.md', 'AGENTS.md', 'src/README.md', 'src/PLAYTEST.md']) {
      try {
        strict.decode(readFileSync(join(ROOT, file)));
      } catch {
        bad.push(file);
      }
    }
    expect(bad, 'files that are not valid UTF-8').toEqual([]);
  });
});

it('keeps local paths in the documentation entry points reachable', () => {
  const missing: string[] = [];
  for (const file of ['README.md', 'AGENTS.md', 'CLAUDE.md', 'docs/README.md', 'docs/archive/README.md']) {
    const source = readFileSync(join(ROOT, file), 'utf8');
    for (const [, href] of source.matchAll(/\]\(([^\s)]+)\)/g)) {
      if (/^(?:[a-z]+:|#)/i.test(href)) continue;
      const path = decodeURIComponent(href.split(/[?#]/)[0]);
      if (!existsSync(join(ROOT, dirname(file), path))) missing.push(file + ' → ' + href);
    }
  }
  expect(missing).toEqual([]);
});

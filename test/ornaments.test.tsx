// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Proofs } from '../src/ui/ornamentProofs';
import { ornaments } from '../src/ui/Ornament';
import sheet from '../src/ui/ornaments.svg?raw';
import { readFileSync } from 'node:fs';
import entry from '../src/main.tsx?raw';
import app from '../src/ui/App.tsx?raw';

it('shows every external symbol at two scales, outside the focus and accessibility trees', () => {
  const { container } = render(<Proofs />);
  const xml = new DOMParser().parseFromString(sheet, 'image/svg+xml');
  const names = Object.values(ornaments).flat();
  expect(Array.from(xml.querySelectorAll('symbol'), el => el.id)).toEqual(names);
  for (const name of names) {
    const marks = container.querySelectorAll(`figure .ornament-${name}`);
    expect(marks).toHaveLength(2);
    for (const mark of marks) {
      expect(mark.getAttribute('aria-hidden')).toBe('true');
      expect(mark.getAttribute('focusable')).toBe('false');
      expect(mark.querySelector('use')?.getAttribute('href')).toMatch(
        new RegExp('ornaments\\.svg[^#]*#' + name + '$'),
      );
    }
  }
  expect(container.querySelectorAll('article.folio')).toHaveLength(4);
  expect(container.querySelectorAll('section button:disabled')).toHaveLength(7);
});

it('keeps review paint opt-in and preserves target sizes', () => {
  expect(entry + app).not.toMatch(/from ["'][^"']*ornament|import ["'][^"']*ornament/i);
  const css = readFileSync('src/ui/ornaments.css', 'utf8');
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').filter(s => s.trim());
  for (const rule of rules) expect(rule.trim()).toMatch(/^\.(folio|ornament)\b/);
  expect(css).toMatch(/\.ornament\s*\{[^}]*pointer-events: none/);
  expect(css).toMatch(/\.folio-stone\s*\{[^}]*min-width: 44px;[^}]*min-height: 44px/);
});

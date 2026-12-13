// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Proofs } from '../src/ui/ornamentProofs';
import { MenuSheet } from '../src/ui/MenuSheet';
import { ornaments } from '../src/ui/Ornament';
import sheet from '../src/ui/ornaments.svg?raw';
import { readFileSync } from 'node:fs';
import entry from '../src/main.tsx?raw';
import app from '../src/ui/App.tsx?raw';

afterEach(cleanup);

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

it('keeps ornament paint opt-in and preserves target sizes', () => {
  expect(entry + app).not.toMatch(/ornamentProofs/i);
  const css = readFileSync('src/ui/ornaments.css', 'utf8');
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').filter(s => s.trim());
  for (const rule of rules) expect(rule.trim()).toMatch(/^(?:\.(folio|ornament)\b|:is\(\.folio-stone, :where\(\.narrative-paper\) \.dialogue-on\))/);
  expect(css).toMatch(/\.ornament\s*\{[^}]*pointer-events: none/);
  expect(css).toMatch(/\.folio-stone[^{}]*\{[^}]*min-width: 44px;[^}]*min-height: 44px/);
});

it('applies the selected sheet to all scenes and resets papers independently of adjustments', () => {
  const { container, getByRole } = render(<Proofs />);
  const papers = () => Array.from(container.querySelectorAll('article'), el => el.dataset.paper);
  const initial = ['layered', 'fibre', 'ruled', 'diary'];
  expect(papers()).toEqual(initial);
  const workshop = container.querySelector<HTMLElement>('.proof-workbench')!.parentElement!;
  for (const [name, token, value, css] of [
    ['Page count', 'page-count', '5', '5'], ['Layer depth', 'page-depth', '4', '4px'],
    ['Border thickness', 'paper-border', '2', '2px'], ['Binding size', 'binding-size', '40', '40px'],
    ['Ornament scale', 'folio-scale', '1.2', '1.2'], ['Ink stroke', 'folio-stroke', '1', '1px'],
    ['Texture intensity', 'texture', '0', '0'],
  ]) {
    fireEvent.change(getByRole('slider', { name }), { target: { value } });
    expect(workshop.style.getPropertyValue('--' + token)).toBe(css);
  }
  fireEvent.change(getByRole('combobox', { name: 'Corner' }), { target: { value: 'steps' } });
  fireEvent.change(getByRole('combobox', { name: 'Binding' }), { target: { value: 'plain' } });
  expect(container.querySelectorAll('article .ornament-steps')).toHaveLength(4);
  expect(container.querySelectorAll('article .ornament-plain')).toHaveLength(3);
  const choose = (name: string) => fireEvent.click(getByRole('button', { name }));
  choose('Lightly ruled ledger');
  expect(papers()).toEqual(Array(4).fill('ruled'));
  choose('Reset papers');
  expect(papers()).toEqual(initial);
  expect(workshop.style.getPropertyValue('--page-count')).toBe('5');
  choose('Layered manuscript');
  choose('Reset all');
  expect(papers()).toEqual(initial);
  expect(workshop.style.getPropertyValue('--page-count')).toBe('4');
  expect(container.querySelectorAll('article .ornament-engraved')).toHaveLength(4);
  expect(container.querySelectorAll('article .ornament-etched')).toHaveLength(3);
});

it.each([
  ['Journey', 'elephant'],
  ['Soma fieldwork', 'rhino']
] as const)('renders one seal and a mineral rule in the %s ledger', (title, seal) => {
  const { getByRole } = render(<MenuSheet title={title} seal={seal} onClose={() => {}}>Notes</MenuSheet>);
  const heading = getByRole('heading', { name: title });
  expect(heading.querySelectorAll('.ornament-seal')).toHaveLength(1);
  expect(heading.querySelector('.ornament-' + seal)).toBeTruthy();
  expect(heading.querySelector('.ornament-studded')).toBeTruthy();
  for (const svg of heading.querySelectorAll('svg')) {
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
  }
});

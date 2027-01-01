import { expect, it } from 'vitest';
import { nextStep } from '../src/content/guide';
import type { Suggestion } from '../src/content/actionable';
const coach: Suggestion = { id: 'coach', reason: 'coach', line: 'Walk.' };
const automatic: Suggestion = { id: 'news', reason: 'news', line: 'Talk to Uma.' };
it('keeps the first morning, automatic guidance in priority order', () => {
  expect(nextStep({ coach, automatic })).toBe(coach);
  expect(nextStep({ coach: null, automatic })).toBe(automatic);
  expect(nextStep({ coach: null, automatic: null })).toBeNull();
});

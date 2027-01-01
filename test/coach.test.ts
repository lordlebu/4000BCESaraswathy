import { expect, it } from 'vitest';
import { coachLine } from '../src/content/coach';
it('leads from walking to conversation without a crafting tutorial', () => {
  const facts = { moved: false, knows: () => false, made: () => false, carried: () => 0 };
  expect(coachLine(facts)?.id).toBe('walk');
  expect(coachLine({ ...facts, moved: true })?.id).toBe('uma');
  expect(coachLine({ ...facts, moved: true, knows: () => true })).toBeNull();
});

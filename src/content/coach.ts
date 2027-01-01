export interface CoachFacts {
  /** Whether the traveller has stepped off the tile they started on. */
  moved: boolean;
  knows: (recipeId: string) => boolean;
  made: (recipeId: string) => boolean;
  carried: (id: string) => number;
}

export interface CoachStep {
  id: string;
  line: string;
  done: (f: CoachFacts) => boolean;
}

export const COACH: readonly CoachStep[] = [
  { id: 'walk', line: 'Walk with WASD or the arrow keys, or tap the ground.', done: (f) => f.moved },
  { id: 'uma', line: 'Talk to Uma at the kilns.', done: f => f.knows('lesson:reed_mat') }
];

/** What the first morning has to recommend now, or null once all of it is done. */
export function coachLine(facts: CoachFacts): CoachStep | null {
  return COACH.find((step) => !step.done(facts)) ?? null;
}

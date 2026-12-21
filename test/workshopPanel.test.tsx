// @vitest-environment jsdom
//
// The workshop, rendered.
//
// These moved from `satchelPanel.test.tsx` with the crafting they test. That file's header states
// the rule they exist for and it has not changed: **every bug this codebase has shipped in a panel
// had a rules-shaped cause and a rendering symptom**, and three mechanics shipped with the rule
// written, tested and never called. A panel that renders beautifully and calls nothing is the
// failure this guards.
//
// One test is new, and it is the reason the panel exists at all: a place that can work a material
// must say so, whether or not the traveller is carrying anything for it.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WorkshopPanel } from '../src/ui/WorkshopPanel';
import { openGround } from '../src/content/crafting';
import { add, emptySatchel } from '../src/content/satchel';
import { materials } from '../src/content/making';

afterEach(cleanup);

const base = {
  bench: openGround(),
  lastMade: [],
  // Everything known, so these ask about ingredients and ground rather than about teaching.
  knows: () => true,
  onMake: () => {},
  open: true,
  onClose: () => {}
};

/**
 * **A panel's markup is in `document.body`, not in the render container.**
 *
 * Every modal renders through `Modal`, which portals it out of `#root` so the application behind
 * it can be marked `inert` with one attribute. Testing Library's `baseElement` is `document.body`
 * and is the documented way to query a portal, so that is what these read.
 *
 * `container` is still right for the one assertion it is used for: a *closed* panel renders
 * nothing, and "nothing" is a question about the render container rather than about the page.
 */
describe('the workshop', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <WorkshopPanel station={null} {...base} satchel={emptySatchel()} open={false} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('makes a thing, and hands the recipe id back', () => {
    // The test that matters. Two flint is a knife, `crafting.ts` says so, and the panel must
    // actually offer it and actually call back.
    const onMake = vi.fn();
    const s = add(emptySatchel(), 'material_flint', 2);
    render(<WorkshopPanel station={null} {...base} satchel={s} onMake={onMake} />);

    expect(screen.getByText('Knapping a flint knife')).toBeTruthy();
    const make = screen.getAllByRole('button', { name: 'Make' })[0]!;
    fireEvent.click(make);
    expect(onMake).toHaveBeenCalledWith('recipe_flint_knife');
  });

  it('shows why something cannot be made, in the rules layer’s own words', () => {
    // One reed is not a rope. The panel must not merely grey the row out — the reason is the
    // useful part, and it comes from `blockedBy` rather than being written here.
    const s = add(emptySatchel(), 'material_reed_fibre', 1);
    render(<WorkshopPanel station={null} {...base} satchel={s} />);
    expect(screen.getByText('Twisting reed rope')).toBeTruthy();
    expect(screen.getByText(/needs 4 Reed fibre, has 1/)).toBeTruthy();
    // And the button for it is dead rather than absent, so the player can see it is a thing.
    const notYet = screen.getAllByRole('button', { name: 'Not yet' });
    expect(notYet.length).toBeGreaterThan(0);
    expect((notYet[0] as HTMLButtonElement).disabled).toBe(true);
  });

  it('respects where the traveller is standing', () => {
    // Firing needs a settlement. On open ground the panel must say so rather than offering it.
    let s = add(emptySatchel(), 'material_river_clay', 4);
    s = add(s, 'material_dung_cake', 4);
    const { rerender } = render(<WorkshopPanel station={null} {...base} satchel={s} />);
    expect(screen.getAllByText(/needs to be done at a settlement/).length).toBeGreaterThan(0);

    rerender(<WorkshopPanel station={null} {...base} satchel={s} bench={{ kind: 'settlement' }} />);
    expect(screen.queryAllByText(/needs to be done at a settlement/)).toHaveLength(0);
  });

  it('says what a place can make, carrying nothing at all', () => {
    // **The reason this panel exists.** Six of canon's seventeen processes can only be performed
    // somewhere, and that rule has been enforced since the making layer landed with no surface
    // ever mentioning it -- so a player could stand in the only kind of place in the world that
    // can smelt and never find out. Standing somewhere is itself a reason to show a recipe.
    const empty = emptySatchel();

    const { rerender } = render(<WorkshopPanel station={null} {...base} satchel={empty} />);
    expect(
      screen.getByText(/Out in the open/),
      'open ground should say plainly that it is hand work only'
    ).toBeTruthy();

    rerender(<WorkshopPanel station={null} {...base} satchel={empty} bench={{ kind: 'settlement' }} />);
    expect(screen.getByText(/can be made here that cannot be made in the open/)).toBeTruthy();
    // And the recipes themselves are listed, empty-handed, rather than waiting for materials.
    expect(screen.getAllByRole('button', { name: 'Not yet' }).length).toBeGreaterThan(0);
  });

  it('draws the assigned process art and lists the other processes by name', () => {
    // Four of seventeen processes have a drawn mark -- the Bronze-Age crafts Unicode never
    // encoded. The panel printed `PROCESS_MARK` directly for a while, which meant those four
    // could never appear however many files landed in `src/ui/marks/`.
    let s = add(emptySatchel(), 'material_reed_fibre', 12);
    s = add(s, 'material_grain', 12);
    const { baseElement } = render(<WorkshopPanel station={null} {...base} satchel={s} />);

    const verbs = [...baseElement.querySelectorAll('.recipe-verb')].map((n) => n.textContent ?? '');
    expect(verbs.length, 'no recipes listed, so this proves nothing').toBeGreaterThan(0);

    expect(baseElement.querySelectorAll('.thing-mark-drawn').length).toBeGreaterThan(0);
    expect(verbs.some((v) => /\p{Extended_Pictographic}/u.test(v))).toBe(false);
  });

  it('closes when asked', () => {
    const onClose = vi.fn();
    render(<WorkshopPanel station={null} {...base} satchel={emptySatchel()} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('a chain from the workshop', () => {
  it('offers a recipe whose parts can be made first, says so, and hands its id back', () => {
    // A fish weir needs reed rope. Carrying plenty of everything raw and the tools -- but no rope --
    // the weir is not
    // makeable directly, and before this the button sat greyed while `craft` could have run the
    // whole chain. It must be Ready now, with a line saying what it will make on the way.
    const onMake = vi.fn();
    let s = emptySatchel();
    for (const m of materials) s = add(s, m.id, 30);
    for (const tool of ['item_flint_knife', 'item_stone_adze', 'item_bow_drill', 'item_carry_basket']) s = add(s, tool, 1);
    const { baseElement } = render(<WorkshopPanel station={null} {...base} satchel={s} onMake={onMake} />);

    const first = Array.from(baseElement.querySelectorAll('.recipe-first'));
    expect(first.length, 'some recipe should be offered by making its parts first').toBeGreaterThan(0);
    const row = first[0]!.closest('li')!;
    const make = row.querySelector('button')!;
    expect(make.disabled).toBe(false);
    fireEvent.click(make);
    expect(onMake).toHaveBeenCalledTimes(1);
  });
});

describe('where the missing thing comes from', () => {
  it('puts a pointer under a reason, and lists who could teach what you do not know', () => {
    // Carrying reed fibre but nothing that can work: reed rope is within reach and blocked on a
    // tool. Knowing only what nobody has to teach, so the taught recipes are the directory.
    const s = add(emptySatchel(), 'material_reed_fibre', 4);
    const { baseElement } = render(
      <WorkshopPanel
        station={null}
        {...base}
        knows={(id) => !['recipe_husk_hawser', 'recipe_shell_bead'].includes(id)}
        fieldMapId="field_map_lothal"
        satchel={s}
        onPin={() => {}}
      />
    );
    const from = Array.from(baseElement.querySelectorAll('.recipe-from')).map((e) => e.textContent ?? '');
    // The tool to make next (`toolStep`): the antler pick, and the flint knife it needs first. It
    // named the stone adze whatever was carried before the crafting audit of 3 October 2026.
    expect(
      from.some((t) => /first needs something that can cut: a flint knife/.test(t)),
      `no tool pointer among: ${from.join(' | ')}`
    ).toBe(true);
    // And the reason row offers the step: nothing here is makeable yet, so it pins.
    expect(Array.from(baseElement.querySelectorAll('.recipe-step')).some((b) => /^Pin /.test(b.textContent ?? ''))).toBe(true);

    expect(screen.getByText(/Somebody could show you/)).toBeTruthy();
    expect(baseElement.textContent).toContain('Pell teaches this at the Gate Court, North Dwarka.');
  });
});

describe('not on this ground', () => {
  it('sets apart what the ground cannot supply, saying what is missing, and keeps it pinnable', () => {
    // A ground with reeds and nothing else: no dates anywhere, so the date block is set apart.
    const { baseElement } = render(
      <WorkshopPanel
        station={null}
        {...base}
        knows={() => true}
        fieldMapId="field_map_narmada"
        satchel={emptySatchel()}
        ground={new Set(['material_reed_fibre'])}
        onPin={() => {}}
      />
    );
    const section = baseElement.querySelector('.workshop-elsewhere');
    expect(section, 'no "Not on this ground" section').not.toBeNull();
    expect(section!.textContent).toMatch(/Not on this ground/);
    const row = section!.querySelector('[data-recipe="recipe_date_block"]');
    expect(row, 'the date block is not set apart').not.toBeNull();
    expect(row!.textContent).toMatch(/nothing here gives dates/);
    expect(row!.querySelector('.recipe-pin')).not.toBeNull();
  });

  it('sets nothing apart when the ground is not known', () => {
    const { baseElement } = render(
      <WorkshopPanel station={null} {...base} knows={() => true} fieldMapId="field_map_narmada" satchel={emptySatchel()} />
    );
    expect(baseElement.querySelector('.workshop-elsewhere')).toBeNull();
  });
});

it('starts with one-step preparation and leaves the catalogue folded',()=>{
  const act=vi.fn();
  render(<WorkshopPanel {...base} station={null} onPrepare={act} satchel={{material_delta_rice:1,material_flint:2}}/>);
  expect(screen.getByText('Recipes and craft knowledge').closest('details')!.open).toBe(false);
  fireEvent.click(screen.getByRole('button',{name:/Prepare food/}));
  expect(act).toHaveBeenCalledWith('Prepare food');
});

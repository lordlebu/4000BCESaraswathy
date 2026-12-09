import { useState } from 'react';
import type { Npc } from '../content/places';
import { MenuSheet } from './MenuSheet';
import { PersonPortrait } from './PersonPortrait';

export function PlacePeople({ people, onTalk }: { people: readonly Npc[]; onTalk: (id: string) => void }) {
  return <ul className="who-list">
    {people.map(person => <li key={person.id}>
      <button type="button" className="who" onClick={() => onTalk(person.id)}>
        <PersonPortrait person={person} size={44} />
        <span className="who-words">
          <span className="who-name">{person.name}</span>
          <span className="who-role">{person.role}</span>
        </span>
      </button>
    </li>)}
  </ul>;
}

export function PlaceTalk({ people, onTalk }: { people: readonly Npc[]; onTalk: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return <>
    <button type="button" className="offer" onClick={() => {
      if (people.length === 1) onTalk(people[0]!.id);
      else setOpen(true);
    }}>Talk</button>
    {open && <MenuSheet compact title="Who is here" onClose={close}>
      <PlacePeople people={people} onTalk={id => {
        close();
        onTalk(id);
      }} />
    </MenuSheet>}
  </>;
}

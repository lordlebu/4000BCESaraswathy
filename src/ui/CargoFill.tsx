import { missingEssentials } from '../content/expedition';
import type { Satchel } from '../content/satchel';

export function CargoFill({ definition, members, cargo, satchel, fill }: {
  definition: Parameters<typeof missingEssentials>[0]; members: number; cargo: Satchel; satchel: Satchel; fill: () => void;
}) {
  const items = missingEssentials(definition, members, cargo, satchel);
  if (!items.length) return null;
  return <>
    <p>From satchel · {items.map(({ label, amount, shortfall }) =>
      label + ' × ' + amount + (shortfall ? ' (' + shortfall + ' still needed)' : '')).join(' · ')}</p>
    <button type="button" className="folio-stone" disabled={!items.some(item => item.amount)}
      onClick={fill}>Load provisions</button>
  </>;
}

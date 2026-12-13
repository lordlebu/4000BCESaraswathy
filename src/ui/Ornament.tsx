import symbols from './ornaments.svg?url&no-inline';

export const ornaments = {
  seal: ['bull', 'elephant', 'rhino'],
  corner: ['steps', 'lozenge', 'cross', 'engraved'],
  binding: ['plain', 'etched'],
  divider: ['diamond', 'studded', 'double'],
} as const;

type Kind = typeof ornaments[keyof typeof ornaments][number];

export function Ornament({ kind }: { kind: Kind }) {
  const family = Object.entries(ornaments).find(([, names]) => names.some(name => name === kind))![0];
  return (
    <svg className={`ornament ornament-${family} ornament-${kind}`} aria-hidden="true" focusable="false">
      <use href={`${symbols}#${kind}`} width="100%" height="100%" />
    </svg>
  );
}

/** The spine belongs to the page, independent of the sticky diary heading. */
export function ManuscriptSpine() {
  return <span className="manuscript-spine" aria-hidden="true">
    <Ornament kind="etched" />
    <Ornament kind="etched" />
    <Ornament kind="etched" />
  </span>;
}

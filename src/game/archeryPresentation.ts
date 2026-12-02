import anchors from '../../assets/archery/anchors.json';
import { PHASE_SECONDS, type Archer } from '../world/archery';

type Point = readonly [number, number];
type WeaponPose = Pick<Archer, 'facing' | 'crouching'>;
interface WeaponAnchors { grip: Point; hand: Point }

export const ARROW_LENGTH = 22;
const DIRECTIONS = { down: 0, up: 1, right: 2, left: 3 };
export const poseColumn = ({ facing, crouching }: WeaponPose) => DIRECTIONS[facing] * 2 + Number(crouching);
const ART_ROWS: Readonly<Record<string, number>> = {
  varuna: 0, mithra: 1, 'archery:traveller-adult-m~dark~indigo~indigo': 2
};

const GENERIC: Readonly<Record<Archer['facing'], { standing: WeaponAnchors; crouching: WeaponAnchors }>> = {
  up: { standing: { grip: [-7, -27], hand: [4, -23] }, crouching: { grip: [-6, -19], hand: [4, -16] } },
  down: { standing: { grip: [6, -17], hand: [-5, -23] }, crouching: { grip: [6, -12], hand: [-5, -17] } },
  right: { standing: { grip: [10, -21], hand: [2, -22] }, crouching: { grip: [9, -15], hand: [2, -16] } },
  left: { standing: { grip: [-10, -21], hand: [-2, -22] }, crouching: { grip: [-9, -15], hand: [-2, -16] } }
};

export const poseRow = (art: string) => ART_ROWS[art];
export const isRaised = (phase: Archer['phase']) => phase === 'aim' || phase === 'draw' || phase === 'release';
export const drawProgress = ({ phase, age }: Pick<Archer, 'phase' | 'age'>) =>
  phase === 'draw' ? .15 + .85 * Math.min(1, age / PHASE_SECONDS.draw) : phase === 'aim' ? .15 : 0;

export function weaponAnchors(art: string, stance: WeaponPose, raised: boolean): WeaponAnchors {
  const row = poseRow(art);
  if (row !== undefined) {
    const frame = anchors.poses[Number(raised)]![row]![poseColumn(stance)]!;
    return { grip: [frame.grip[0]!, frame.grip[1]!], hand: [frame.hand[0]!, frame.hand[1]!] };
  }
  const frame = GENERIC[stance.facing][stance.crouching ? 'crouching' : 'standing'];
  if (raised) return frame;
  const grip = [frame.grip[0] * .7, frame.grip[1] + (stance.crouching ? 4 : 6)] as const;
  return { grip, hand: grip };
}

export function weaponGeometry(anchor: WeaponAnchors, aimX: number, aimY: number, progress: number) {
  let forwardX = anchor.grip[0] - anchor.hand[0];
  let forwardY = anchor.grip[1] - anchor.hand[1];
  // A low bow rests at the hand. Use the facing vector to turn that silhouette.
  if (!forwardX && !forwardY) {
    forwardX = aimX;
    forwardY = aimY;
  }
  const distance = Math.hypot(forwardX, forwardY) || 1;
  const ux = forwardX / distance;
  const uy = forwardY / distance;
  const [gx, gy] = anchor.grip;
  const stringX = gx - ux * 3 + (anchor.hand[0] - gx + ux * 3) * progress;
  const stringY = gy - uy * 3 + (anchor.hand[1] - gy + uy * 3) * progress;
  return {
    grip: anchor.grip, forward: [ux, uy] as const,
    string: [stringX, stringY] as const,
    tip: [stringX + ux * ARROW_LENGTH, stringY + uy * ARROW_LENGTH] as const,
    angle: Math.atan2(uy, ux)
  };
}

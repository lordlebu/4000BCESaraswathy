import anchors from '../../assets/archery/anchors.json';
import { recolourTable, type Look } from '../content/looks';
import { PHASE_SECONDS, releaseHeight, type Archer, type Impact } from '../world/archery';
import type { Position, TargetId } from '../world/archeryLayout';

type Point = readonly [number, number];
type WeaponPose = Pick<Archer, 'facing' | 'crouching'>;
interface WeaponAnchors { grip: Point; attachment?: Point; startPull: number; fullPull: number }

const DIRECTIONS = { down: 0, up: 1, right: 2, left: 3 };
const AIM_VECTORS: Record<Archer['facing'], Point> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ART_ROWS: Readonly<Record<string, number | undefined>> = { varuna: 0, mithra: 1, 'traveller-adult-m': 2 };
export const poseColumn = ({ facing, crouching }: WeaponPose) => DIRECTIONS[facing] * 2 + Number(crouching);
export const poseRow = (body: string) => ART_ROWS[body];
export const actionPalette = (look: Look) => recolourTable(look, anchors.adultSwatches);

const GENERIC: Record<Archer['facing'], readonly [Point, Point]> = {
  up: [[-7, -27], [-6, -19]], down: [[6, -17], [6, -12]],
  right: [[10, -21], [9, -15]], left: [[-10, -21], [-9, -15]]
};

export function actionPose({ phase, age, moving, prepared }: Pick<Archer, 'phase' | 'age' | 'moving' | 'prepared'>) {
  const raised = !moving && (prepared || phase === 'release' || phase === 'recover');
  const seconds = phase === 'release' ? PHASE_SECONDS.release : PHASE_SECONDS.recover;
  const draw = phase === 'draw' ? Math.min(1, age / PHASE_SECONDS.draw) : 0;
  const spring = phase === 'release' ? 1 - Math.min(1, age / seconds) : draw;
  const returnProgress = phase === 'recover' ? Math.min(1, age / seconds) : 0;
  return {
    raised: raised && phase !== 'nock' && returnProgress < .6,
    nocked: raised && prepared,
    handPull: phase === 'release' ? 1 : phase === 'recover' ? 1 - returnProgress : draw,
    stringPull: spring,
    returnProgress
  };
}

export function weaponAnchors(body: string, stance: WeaponPose, raised: boolean): WeaponAnchors {
  const row = poseRow(body);
  if (row !== undefined) {
    const frame: { grip: number[]; attachment?: number[]; startPull?: number; fullPull?: number }
      = anchors.poses[Number(raised)]![row]![poseColumn(stance)]!;
    const attachment = frame.attachment;
    return {
      grip: [frame.grip[0]!, frame.grip[1]!],
      ...(attachment && { attachment: [attachment[0]!, attachment[1]!] }),
      startPull: frame.startPull ?? 3,
      fullPull: frame.fullPull ?? 3
    };
  }
  const [x, y] = GENERIC[stance.facing][Number(stance.crouching)]!;
  return { grip: raised ? [x, y] : [x * .7, y + (stance.crouching ? 4 : 6)], startPull: 3, fullPull: 8 };
}

export function projectedAim(pose: WeaponPose & Position, target: Position): Point {
  const x = target.x - pose.x;
  const y = target.d - target.z - (pose.d - releaseHeight(pose));
  return x || y ? [x, y] : AIM_VECTORS[pose.facing];
}

export function arrowFrame(x: number, y: number) {
  const count = anchors.arrow.angles;
  return (Math.round(Math.atan2(y, x) * count / (2 * Math.PI)) + count) % count;
}

export function weaponGeometry(anchor: WeaponAnchors, aim: Point, handPull: number, stringPull = handPull) {
  const frame = arrowFrame(...aim);
  const angle = frame * 2 * Math.PI / anchors.arrow.angles;
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const [gx, gy] = anchor.grip;
  const offset = (along: number, across = 0): Point => [
    Math.round(gx + ux * along - uy * across),
    Math.round(gy + uy * along + ux * across)
  ];
  const pull = (progress: number) => anchor.startPull + (anchor.fullPull - anchor.startPull) * progress;
  const string = offset(-pull(stringPull));
  const hand = handPull === stringPull ? string : offset(-pull(handPull));
  return {
    grip: anchor.grip, attachment: anchor.attachment, hand, string, frame,
    endA: offset(-3, -8), endB: offset(-3, 8),
    tip: offset(anchors.arrow.length - pull(stringPull))
  };
}

export function drawingArmFor(facing: Archer['facing'], pose: ReturnType<typeof weaponGeometry>) {
  if (!pose.attachment || facing === 'up') return null;
  // From the front, the forearm reaches forward from the near shoulder. The side
  // silhouettes keep their wider pull across the body.
  const shoulder: Point = facing === 'down'
    ? [pose.grip[0] - Math.sign(pose.grip[0]) * 4, pose.grip[1] - 7]
    : pose.attachment;
  return { shoulder, hand: pose.hand };
}

export const IMPACT_DISPLAY = { perTarget: 6, looseCount: 12, looseSeconds: 6 };

export class PracticeImpactArt {
  private seen = new Set<number>();
  private readonly stuck = new Map<TargetId, Impact[]>();

  constructor(private readonly limits: typeof IMPACT_DISPLAY = IMPACT_DISPLAY) {}

  visible(impacts: readonly Impact[]): Impact[] {
    for (const impact of impacts) {
      if (!impact.targetId || this.seen.has(impact.id) || this.limits.perTarget <= 0) continue;
      const arrows = this.stuck.get(impact.targetId) ?? [];
      arrows.push(impact);
      if (arrows.length > this.limits.perTarget) arrows.shift();
      this.stuck.set(impact.targetId, arrows);
    }
    this.seen = new Set(impacts.map(impact => impact.id));
    const loose = this.limits.looseCount > 0 ? impacts
      .filter(impact => !impact.targetId && impact.age <= this.limits.looseSeconds)
      .slice(-this.limits.looseCount) : [];
    return [...Array.from(this.stuck.values()).flat(), ...loose];
  }

  clear() {
    this.stuck.clear();
    this.seen.clear();
  }
}

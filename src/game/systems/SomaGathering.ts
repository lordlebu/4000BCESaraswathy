import { ASCENT_MAP } from '../../content/meru';
import { fieldFoot, trailContact } from '../groundContact';
import Phaser from 'phaser';
import { rangePeople } from '../../content/archeryPeople';
import type { CampTime, CampTrip } from '../../content/expeditionCamp';
import { somaClearings } from '../../content/somaCamp';
import { lookKey } from '../../content/looks';
import { memberDuty, EXPEDITION_WALKERS, type ExpeditionParty } from '../../content/expeditionParty';
import type { SomaController, SomaFootCommand, SomaFootState, SomaFootView, SomaOrder } from '../../content/somaFoot';
import type { FieldMapWorld } from '../../world/fieldMap';
import { pointKey } from '../../world/pathfind';
import { clearSomaFoot, connectedFootArea, somaFootStep, validateSomaFoot } from '../../world/somaFoot';
import { ExpeditionCampRoutine } from '../../world/expeditionCampRoutine';
import { campPropTile, somaCampSite } from '../../world/somaCampLayout';
import { somaGatheringSpots } from '../../world/somaGathering';
import { railStationOn } from '../../world/railStation';
import { MERU_STATION_RESERVE } from '../../world/meruFoothills';
import type { Point, Tile } from '../../world/types';
import { trailView } from '../fieldView';
import { animFor, dyeSheet, facingFromStep, figureScale, forgetSheet, frameOf, walkingSize, walkTimeScale, type Facing } from '../player';
import { SomaCampView } from './SomaCampView';
import { depthFor, rowAtFoot, ROW_SLOT } from '../frames';
import { wadeFor } from '../wading';
import { rippleKey, TILE_SIZE } from '../tileTextures';

const PACE_MS = 330;
type Member = { ripple: Phaser.GameObjects.Image; id: string; art: string; sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse; at: Point; order: SomaOrder; facing: Facing };
type Host = {
  leader(): Point;
  moving(): boolean;
  seen(): ReadonlySet<string>;
  place(controller: SomaController, at: Point): void;
  report(view: SomaFootView): void;
  completeCamp(revision: number, time: CampTime): void;
};

export class SomaGathering {
  private members: Member[] = [];
  private busy = false;
  private recovery = false;
  private lastStep = 0;
  private signature = '';
  private campTrip?: CampTrip;
  private campView?: SomaCampView;
  private campBlocked: ReadonlySet<string> = new Set();
  private campRoutine?: ExpeditionCampRoutine;
  private completed?: number;
  private readonly camps = new Map<string, NonNullable<ReturnType<typeof somaCampSite>>>();
  private readonly dyed = new Set<string>();
  private lastLeader?: Point;
  private get ascent() { return this.built.fieldMap.id === ASCENT_MAP; }
  private controller: SomaController;
  private requestedController?: SomaController;
  private readonly home: Point;
  private readonly stationAccess: readonly Point[];
  private readonly roster: { id: string; art: string }[];

  constructor(private scene: Phaser.Scene, private built: FieldMapWorld, private blocked: ReadonlySet<string>,
    private poi: string, character: string, seed: string, private party: ExpeditionParty, private host: Host,
    private walking: boolean, private saved?: SomaFootState, needsRecovery = false) {
    this.recovery = needsRecovery;
    const trainees = party.recruits.length ? rangePeople(seed) : [];
    this.roster = [...EXPEDITION_WALKERS.map(id => ({ id, art: id })), ...party.recruits.flatMap(recruit => {
      const trainee = trainees.find(person => person.profile.key === recruit.id);
      if (!trainee) return [];
      const { actor, look } = trainee;
      const key = `soma:${lookKey(look)}`;
      const art = dyeSheet(scene, actor.art, look, frameOf(actor.art), key);
      if (art === key) this.dyed.add(key);
      return [{ id: recruit.id, art }];
    })];
    this.controller = character === 'mithra' ? 'mithra' : 'varuna';
    if (walking && !this.ascent) for (const id of somaClearings) {
      const site = somaCampSite(built, blocked, id);
      if (site) this.camps.set(id, site);
    }
    this.home = built.placed.find(place => place.poi.id === poi)?.at ?? host.leader();
    const station = walking ? railStationOn(built) : undefined;
    this.stationAccess = station ? [MERU_STATION_RESERVE.approach, station.at] : [];
    if (!walking) this.controller = character as SomaController;
  }

  start() {
    if (this.walking && this.saved) {
      this.recovery = !validateSomaFoot(this.built.world, this.blocked, this.home, this.saved, this.roster.map(row => row.id), this.stationAccess);
      if (!this.recovery) {
        const leader = this.host.leader();
        const restoreLeader = this.controller !== this.saved.controller ||
          leader.x !== this.saved.at.x || leader.y !== this.saved.at.y;
        this.controller = this.saved.controller;
        for (const row of this.saved.companions) this.add(this.roster.find(member => member.id === row.id)!, row.at, row.order);
        if (restoreLeader) this.host.place(this.controller, this.saved.at);
      }
    }
    if (!this.members.length) this.assemble();
    this.arrive();
    if (this.walking && !this.ascent) this.scene.events.on('update', this.tick);
  }

  private assemble() {
    const actors = this.roster.filter(member => member.id !== this.controller);
    const slots = somaGatheringSpots(this.built, this.poi, this.host.leader(), this.blocked, actors.length);
    actors.forEach((member, index) => { if (slots[index]) this.add(member, slots[index]!, 'follow'); });
  }

  private add({ id, art }: { id: string; art: string }, at: Point, order: SomaOrder) {
    const size = walkingSize(art, frameOf(art), this.walking ? trailView.figureScale : figureScale(TILE_SIZE));
    const sprite = this.scene.add.sprite(0, 0, art, 0).setOrigin(.5, size.foot).setDisplaySize(size.width, size.height)
      .setName(`soma-member:${id}`);
    sprite.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    sprite.setVertexRoundMode('full');
    const shadow = trailContact(this.scene);
    const ripple = this.scene.add.image(0, 0, rippleKey(this.scene)).setDisplaySize(TILE_SIZE * .62, TILE_SIZE * .19).setVisible(false);
    const member: Member = { ripple, id, art, at, order, sprite, shadow, facing: 'down' };
    this.members.push(member);
    this.place(member);
    this.animate(member);
  }

  private place(member: Member) {
    const { x, y } = member.at;
    member.shadow.setPosition((x + .5) * TILE_SIZE, fieldFoot(y, TILE_SIZE)).setDepth(depthFor(y, ROW_SLOT.underfoot));
    member.sprite.setPosition((x + .5) * TILE_SIZE, fieldFoot(y, TILE_SIZE)).setDepth(depthFor(y, ROW_SLOT.walker));
  }

  private animate(member: Member, walking = false, sitting = false) {
    const { key, flipX } = animFor(member.art, member.facing, walking ? 'walk' : sitting ? 'sit' : 'idle');
    member.sprite.setFlipX(flipX);
    member.sprite.anims.timeScale = walking ? walkTimeScale(PACE_MS) : 1;
    if (this.scene.anims.exists(key)) member.sprite.play(key, true);
  }

  shadows() { return this.members.map(m => m.shadow); }
  archers() { return this.members.map(m => m.sprite); }

  visibleWalkers() { return this.members.filter(m => m.sprite.visible).map(m => m.sprite); }

  private water({sprite, at, shadow, ripple}: Member) {
    const wade = wadeFor(this.built.world.tiles[at.y]?.[at.x]);
    const depth = wade.kind === 'cut' ? wade.depth : 0;
    if (depth) sprite.setCrop(0, 0, sprite.frame.width, Math.round(sprite.frame.height * (1 - depth)));
    else sprite.setCrop();
    shadow.setVisible(sprite.visible && wade.kind === 'dry');
    ripple.setVisible(sprite.visible && !!depth).setPosition(sprite.x, sprite.y - sprite.displayHeight * depth).setDepth(sprite.depth + 1);
  }

  arrive() {
    // Single file through the pinches. Backtracking swaps places with the
    // first walker instead of sealing the pass with a companion.
    if (this.ascent) {
      const leader = this.host.leader();
      let next = this.lastLeader;
      this.lastLeader = { ...leader };
      if (next && pointKey(next) !== pointKey(leader)) {
        const moves = [];
        for (const member of this.members) {
          moves.push({ member, next });
          if (pointKey(member.at) === pointKey(leader)) break;
          next = member.at;
        }
        this.walk(moves);
      }
    }
    for (const member of this.members) {
      member.sprite.setVisible(this.host.seen().has(pointKey(member.at)));
      this.water(member);
    }
    this.drawCamp();
    if (!this.busy) this.report();
  }

  campChanged(trip: CampTrip | undefined) {
    const id = trip?.camp?.siteId;
    const site = id ? this.camps.get(id) : undefined;
    if (this.campRoutine?.site.id !== id) {
      this.campView?.destroy();
      this.campView = site ? new SomaCampView(this.scene, site) : undefined;
      this.campRoutine = site ? new ExpeditionCampRoutine(site, true) : undefined;
      this.campBlocked = new Set(site?.props.filter(prop => prop.solid)
        .map(prop => pointKey(campPropTile(prop))));
    }
    this.campTrip = trip;
    this.arrive();
  }

  private drawCamp() {
    if (!this.campTrip || !this.campRoutine) return;
    const occupied = new Set([pointKey(this.host.leader()), ...this.members.map(member => pointKey(member.at))]);
    this.campView?.draw(this.campTrip, this.campRoutine, this.host.seen(), occupied);
  }

  passable(tile: Tile) {
    return this.ascent || !this.walking || (this.stationAccess.some(at => at.x === tile.x && at.y === tile.y) || clearSomaFoot(tile, this.blocked)) &&
      !this.campBlocked.has(pointKey(tile));
  }

  blocks(at: Point) {
    return !this.ascent && this.walking && (this.recovery || this.members.some(member => pointKey(member.at) === pointKey(at)));
  }

  command(command: SomaFootCommand) {
    if (!this.walking) return;
    if (command.type === 'recover') {
      if (!this.recovery) return;
      this.recovery = false;
      this.saved = undefined;
      this.arrive();
    } else if (!this.recovery && command.type === 'control') {
      if (!EXPEDITION_WALKERS.includes(command.actor)) return;
      if (this.busy || this.host.moving()) {
        this.requestedController = command.actor;
        return;
      }
      const next = this.members.find(member => member.id === command.actor);
      if (!next) return;
      const old = this.roster.find(member => member.id === this.controller)!;
      const at = this.host.leader();
      next.ripple.destroy();
      next.shadow.destroy();
      next.sprite.destroy();
      this.members = this.members.filter(member => member !== next);
      this.controller = command.actor;
      this.add(old, at, 'follow');
      this.host.place(this.controller, next.at);
      this.arrive();
    } else if (!this.recovery && command.type === 'order') {
      const recipient = command.recipient;
      for (const member of this.members) {
        if (recipient.type === 'all' || member.id === recipient.actorId) member.order = command.order;
      }
      if (!this.busy) this.report();
    }
  }

  private campTick() {
    const camp = this.campTrip;
    const routine = this.campRoutine;
    if (!camp?.camp || !routine || this.completed === camp.revision) return;
    const actor = (id: string, at: Point, order: SomaOrder) => ({
      id, x: at.x + .5, d: at.y + .5, order: order === 'follow' ? null : order === 'withdraw' ? 'hold' as const : order,
      duty: memberDuty(this.party, id) ?? 'scouting' as const
    });
    const actors = [actor(this.controller, this.host.leader(), 'follow'),
      ...this.members.map(member => actor(member.id, member.at, member.order))];
    const complete = routine.step(camp, actors, this.controller, PACE_MS / 1000);
    if (complete) {
      this.completed = camp.revision;
      this.host.completeCamp(camp.revision ?? 0, complete.time);
    }
  }

  private tick = (time: number) => {
    if (this.recovery || this.busy || time - this.lastStep < PACE_MS) return;
    this.lastStep = time;
    if (this.requestedController && !this.host.moving()) {
      const actor = this.requestedController;
      this.requestedController = undefined;
      this.command({ type: 'control', actor });
      return;
    }
    this.campTick();
    const at = this.host.leader();
    const occupied = new Set([pointKey(at), ...this.members.map(member => pointKey(member.at)), ...this.campBlocked]);
    const moves = this.members.flatMap(member => {
      const task = this.campRoutine?.assignments.get(member.id);
      const target = task ? { x: Math.floor(task.at.x), y: Math.floor(task.at.d) } : member.order === 'withdraw' ? this.home : at;
      const next = somaFootStep(this.built.world, this.blocked, occupied, member.at, target, member.order, Boolean(task));
      if (!next) {
        this.animate(member, false, Boolean(task?.sitting));
        return [];
      }
      occupied.add(pointKey(next));
      return [{ member, next }];
    });
    if (!moves.length) { this.drawCamp(); this.report(); return; }
    this.walk(moves);
  };

  private walk(moves: { member: Member; next: Point }[]) {
    this.busy = true;
    let remaining = moves.length;
    for (const { member, next } of moves) {
      if (this.ascent) this.scene.tweens.killTweensOf(member.sprite);
      member.facing = facingFromStep(next.x - member.at.x, next.y - member.at.y, member.facing);
      member.at = next;
      this.animate(member, true);
      this.scene.tweens.add({
        targets: member.sprite, x: (next.x + .5) * TILE_SIZE, y: fieldFoot(next.y, TILE_SIZE), duration: PACE_MS,
        onUpdate: () => {
          const row = rowAtFoot(member.sprite.y);
          member.sprite.setDepth(depthFor(row, ROW_SLOT.walker));
          member.shadow.setPosition(member.sprite.x, member.sprite.y).setDepth(depthFor(row, ROW_SLOT.underfoot));
        },
        onComplete: () => {
          this.animate(member);
          if (--remaining > 0) return;
          this.busy = false;
          this.arrive();
        }
      });
    }
  };

  private report() {
    if (this.ascent || !this.walking || this.host.moving()) return;
    const at = this.host.leader();
    const campSite = [...this.camps.values()].find(site => Math.abs(site.area.x - at.x - .5) +
      Math.abs(site.area.d - at.y - .5) <= 1);
    const nearby = connectedFootArea(this.built.world, this.blocked, at, 4);
    // Camp stations can sit four tiles from the clearing, with a two-step detour around props.
    // Routine camp movement stays together within that clearing, even when the leader stands aside.
    const togetherAtCamp = campSite && this.campTrip?.camp?.siteId === campSite.id && connectedFootArea(
      this.built.world, this.blocked, { x: Math.floor(campSite.area.x), y: Math.floor(campSite.area.d) }, 6);
    const separated = this.members.filter(member => {
      const area = member.order === 'follow' && togetherAtCamp ? togetherAtCamp : nearby;
      return !area.has(pointKey(member.at));
    }).map(member => member.id);
    const view: SomaFootView = {
      state: { controller: this.controller, at, companions: this.members.map(({ id, at, order }) => ({ id, at, order })) },
      separated, regrouped: !this.recovery && !separated.length && this.members.length === this.roster.length - 1,
      recovery: this.recovery || undefined,
      campSite: campSite?.id,
      campDuties: this.campRoutine && Object.fromEntries([...this.campRoutine.assignments]
        .map(([id, assignment]) => [id, assignment.doing]))
    };
    const signature = JSON.stringify(view);
    if (signature === this.signature) return;
    this.signature = signature;
    this.host.report(view);
  }

  destroy() {
    this.scene.events.off('update', this.tick);
    this.campView?.destroy();
    for (const { sprite, shadow, ripple } of this.members) {
      ripple.destroy();
      shadow.destroy();
      this.scene.tweens.killTweensOf(sprite);
      sprite.destroy();
    }
    this.members = [];
    for (const key of this.dyed) forgetSheet(this.scene, key);
    this.dyed.clear();
  }
}

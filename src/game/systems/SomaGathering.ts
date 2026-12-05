import type Phaser from 'phaser';
import { rangePeople } from '../../content/archeryPeople';
import { EXPEDITION_WALKERS, type ExpeditionParty } from '../../content/expeditionParty';
import type { FieldMapWorld } from '../../world/fieldMap';
import { pointKey } from '../../world/pathfind';
import { somaGatheringSpots } from '../../world/somaGathering';
import type { Point } from '../../world/types';
import { figureScale } from '../player';
import { depthFor, ROW_SLOT } from '../frames';
import { TILE_SIZE } from '../tileTextures';

export class SomaGathering {
  private members: { id: string; sprite: Phaser.GameObjects.Image; at?: Point }[] = [];

  constructor(private scene: Phaser.Scene, private built: FieldMapWorld, private blocked: ReadonlySet<string>,
    private poi: string, character: string, seed: string, party: ExpeditionParty, at: Point,
    seen: ReadonlySet<string>) {
    const trainees = party.recruits.length ? rangePeople(seed) : [];
    const roster = [...EXPEDITION_WALKERS.map(id => ({ id, art: id })), ...party.recruits.flatMap(recruit => {
      const trainee = trainees.find(person => person.profile.key === recruit.id);
      return trainee ? [{ id: recruit.id, art: trainee.actor.art }] : [];
    })];
    this.members = roster.filter(member => member.id !== character).map(({ id, art }) => ({
      id, sprite: this.scene.add.image(0, 0, art, 0).setOrigin(.5, 1).setScale(figureScale(TILE_SIZE))
        .setName(`soma-member:${id}`).setVisible(false)
    }));
    this.arrive(at, seen);
  }

  arrive(player: Point, seen: ReadonlySet<string>) {
    if (this.members.some(member => !member.at || pointKey(member.at) === pointKey(player))) {
      const positions = somaGatheringSpots(this.built, this.poi, player, this.blocked, this.members.length);
      this.members.forEach((member, index) => {
        member.at = positions[index];
        if (!member.at) return;
        const { x, y } = member.at;
        member.sprite.setPosition((x + .5) * TILE_SIZE, (y + 1) * TILE_SIZE - 2)
          .setDepth(depthFor(y, ROW_SLOT.walker));
      });
    }
    for (const { at, sprite } of this.members) sprite.setVisible(Boolean(at && seen.has(pointKey(at))));
  }

  destroy() {
    for (const { sprite } of this.members) sprite.destroy();
    this.members = [];
  }
}

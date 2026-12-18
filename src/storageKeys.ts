import { coastReview } from './coastReview';

export const JOURNEY_VERSION = 20;
const PREFIX = coastReview ? `salt-review-v${JOURNEY_VERSION}` : `south-of-tethys-v${JOURNEY_VERSION}`;
export const LAST_SEED_KEY = `${PREFIX}:last-seed`;

export type StorageScope = 'ordinary' | 'rail-review';

export function journeyStorageKey(seed: string, scope: StorageScope = 'ordinary'): string {
  return `${scope === 'ordinary' ? PREFIX : `${PREFIX}:rail-review`}:journey:${encodeURIComponent(seed)}`;
}

export function worldStorageKey(seed: string, fieldMapId: string, scope: StorageScope = 'ordinary'): string {
  return `${scope === 'ordinary' ? PREFIX : `${PREFIX}:rail-review`}:world:${encodeURIComponent(seed)}:${fieldMapId}`;
}

/** Erase only this game's retired storage footprint. Run before resolving the startup seed. */
export function eraseRetiredStorage(storage: Storage, version = JOURNEY_VERSION): boolean {
  if (coastReview) return false;
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
  let erased = false;
  for (const key of keys) {
    if (!key) continue;
    // v20 is live until both coastal profiles ship. Never erase another app's
    // preferences, a newer build's data, or an isolated preview.
    const old = /^south-of-tethys-v(\d+):(?:last-seed$|(?:rail-review:)?(?:world|journey):)/.exec(key);
    if (!key.startsWith('south-of-tethys:') && !(version > 20 && old && Number(old[1]) < version)) continue;
    storage.removeItem(key);
    erased = true;
  }
  return erased;
}

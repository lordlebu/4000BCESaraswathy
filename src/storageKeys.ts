import { coastReview } from './coastReview';

export const JOURNEY_VERSION = 22;
// Pages previews share localStorage with the live game. Keep even their writes separate.
export function isPagesPreview(url: URL, production: boolean) {
  return url.hostname === 'lordlebu.github.io' &&
    (!production || !/^\/4000BCESaraswathy\/(?:index\.html)?$/.test(url.pathname));
}
const preview = typeof window !== 'undefined' &&
  isPagesPreview(new URL(window.location.href), import.meta.env?.MODE === 'production');
const PREFIX = preview ? `sot-preview-v${JOURNEY_VERSION}` : coastReview ? `salt-review-v${JOURNEY_VERSION}` : `south-of-tethys-v${JOURNEY_VERSION}`;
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
  if (coastReview || preview) return false;
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
  let erased = false;
  for (const key of keys) {
    if (!key) continue;
    // Never erase another app's
    // preferences, a newer build's data, or an isolated preview.
    const old = /^south-of-tethys-v(\d+):(?:last-seed$|(?:rail-review:)?(?:world|journey):)/.exec(key);
    if (!key.startsWith('south-of-tethys:') && !(old && Number(old[1]) < version)) continue;
    storage.removeItem(key);
    erased = true;
  }
  return erased;
}

// Mark completion only after removing retired keys. A denied write is safe to retry:
// neither a concurrent tab nor a later build can erase a current journey.
export function resetOnce(storage: Storage): boolean {
  const marker = `${PREFIX}:reset`;
  if (preview || coastReview || storage.getItem(marker)) return false;
  const erased = eraseRetiredStorage(storage);
  storage.setItem(marker, '1');
  return erased;
}

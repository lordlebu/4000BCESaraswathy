import { artTakes } from '../src/ui/art';
import { bindingRefs, type ArtRef, type VisualBinding } from '../src/ui/visualBinding';

export interface VisualRequest {
  map?: string;
  subject: string;
  assignment: VisualBinding | undefined;
  required?: boolean;
  compatible?: (art: ArtRef) => boolean;
}

export interface ArtworkGap {
  subject: string;
  reason: string;
  approval: string;
  completion: ArtRef;
}

export const artworkBacklog: Readonly<Record<string, ArtworkGap>> = {
  'craft:process_twisting': {
    subject: 'craft:process_twisting',
    reason: 'Reed and hemp rope are twisted by hand. The spinning and weaving scenes show different processes.',
    approval: 'https://github.com/lordlebu/4000BCESaraswathy/pull/287',
    completion: { folder: 'scenes', key: 'stoop-twisting' }
  }
};

export function artworkErrors(
  requests: readonly VisualRequest[], backlog: Readonly<Record<string, ArtworkGap>> = artworkBacklog
): string[] {
  const errors: string[] = [];
  const pending = new Set<string>();
  for (const { subject, map, assignment, required, compatible } of requests) {
    const label = map ? `${map} / ${subject}` : subject;
    if (!assignment) {
      errors.push(`${label}: unresolved visual request`);
      continue;
    }
    if (assignment.state === 'pending') {
      const gap = backlog[assignment.backlog];
      pending.add(assignment.backlog);
      if (!gap || gap.subject !== subject || !gap.reason.trim() ||
          !/^https:\/\/github\.com\/lordlebu\/4000BCESaraswathy\/pull\/\d+(?:#(?:issuecomment|pullrequestreview)-\d+)?$/.test(gap.approval)) {
        errors.push(`${label}: unapproved artwork gap ${assignment.backlog}`);
      }
    } else if (assignment.state === 'text-only') {
      if (!assignment.reason.trim() || required) errors.push(`${label}: requires an illustration or an approved gap`);
    } else if (!['dedicated', 'shared'].includes(assignment.state)) {
      errors.push(`${label}: invalid visual state`);
    }
    const seen = new Set<string>();
    for (const art of bindingRefs(assignment)) {
      const id = `${art.folder}/${art.key}`;
      if (!artTakes(art.folder, art.key).length) errors.push(`${label}: unknown artwork ${id}`);
      if (seen.has(id)) errors.push(`${label}: duplicate artwork ${id}`);
      if (compatible && !compatible(art)) errors.push(`${label}: incompatible artwork ${id}`);
      seen.add(id);
    }
  }
  for (const [id, gap] of Object.entries(backlog)) {
    if (!pending.has(id) || artTakes(gap.completion.folder, gap.completion.key).length) {
      errors.push(`${id}: stale backlog entry`);
    }
  }
  return [...new Set(errors)];
}

export function artworkReport(requests: readonly VisualRequest[]) {
  return requests.map(({ map, subject, assignment }) => {
    const refs = bindingRefs(assignment);
    const primary = refs[0];
    return {
      map: map ?? 'global',
      subject,
      state: assignment?.state ?? 'unresolved',
      assignment: assignment?.state === 'pending' ? assignment.backlog
        : assignment?.state === 'text-only' ? assignment.reason
        : refs.map(({ folder, key }) => `${folder}/${key}`).join(' | ') || null,
      asset: primary && artTakes(primary.folder, primary.key).length ? primary : null
    };
  }).sort((a, b) => a.map.localeCompare(b.map) || a.subject.localeCompare(b.subject));
}

import { expect, type Locator } from '@playwright/test';

export const railHead = 'station_aravali_rail_head';
export const plateau = 'station_narmada_plateau';
export const foothills = 'station_meru_foothills';
const platformWidth = 288;
const platformHeight = 271;
const doorPixels: Record<string, { x: number; y: number }> = {
  [railHead]: { x: 204, y: 84 }, [plateau]: { x: 212, y: 84 }, [foothills]: { x: 252, y: 84 }
};

export async function walkToDoor(platform: Locator, id: string, touch = false) {
  const marker = platform.getByRole('button', { name: 'Coach door' });
  if (await marker.count()) {
    const box = await marker.boundingBox();
    expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(48);
    if (touch) await marker.tap(); else await marker.click();
    await expect(platform).toHaveAttribute('data-boarding', 'true', { timeout: 12_000 });
    return;
  }
  const door = doorPixels[id]!;
  const canvas = platform.locator('canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  const position = { x: bounds!.width * door.x / platformWidth, y: bounds!.height * door.y / platformHeight };
  if (touch) await canvas.tap({ position });
  else await canvas.click({ position });
  // Wait for the full routed walk. Recording a software-rendered walk can take over five seconds.
  await expect(platform).toHaveAttribute('data-boarding', 'true', { timeout: 12_000 });
}

export async function walkCoach(coach: Locator, targetX: number, targetY: number, touch = false) {
  const canvas = coach.locator('canvas');
  const marker = targetX === 30 || targetX === 3 ? 'Gangway' : targetX === 16 && targetY === 11 ? 'Coach door' : '';
  for (let step = 0; step < 8; step++) {
    await expect(coach).toHaveAttribute('data-settled', 'true', { timeout: 25_000 });
    const door = coach.getByRole('button', { name: marker, exact: true });
    if (marker && await door.isVisible()) {
      await door.click();
      await expect(coach).toHaveAttribute('data-at', `${targetX},${targetY}`, { timeout: 12_000 });
      return;
    }
    const bounds = await canvas.boundingBox();
    const left = Number(await coach.getAttribute('data-view-left'));
    expect(bounds).not.toBeNull();
    const zoom = Number(await coach.getAttribute('data-zoom'));
    const top = Number(await coach.getAttribute('data-view-top'));
    const farEdge = Math.floor((left + bounds!.width / zoom - 8) / 8);
    const nearEdge = Math.ceil((left + 8) / 8);
    const x = Math.max(nearEdge, Math.min(farEdge, targetX));
    // The boarding steps are a spur off the aisle, so approach along the aisle while cropped.
    const y = marker === 'Coach door' && x !== targetX ? 7 : targetY;
    const position = { x: (x * 8 + 4 - left) * zoom, y: (y * 8 + 4 - top) * zoom };
    if (touch) await canvas.tap({ position });
    else await canvas.click({ position });
    await expect(coach).toHaveAttribute('data-at', `${x},${y}`, { timeout: 12_000 });
    if (x === targetX) return;
  }
  throw new Error(`The coach camera did not bring ${targetX},${targetY} into reach.`);
}

import { test, expect } from '@playwright/test';

test('cart wheels and cargo in four directions', { tag: '@production-art' }, async ({ page }, info) => {
  await page.goto('e2e/cart-review.html');
  await expect(page.locator('canvas[data-pivot]')).toHaveCount(128, { timeout: 60000 });
  const samples = await page.evaluate(() => {
    const frames = Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas[data-pivot]'));
    return frames.map((frame, i) => {
      const [x, y] = frame.dataset.pivot!.split(',').map(Number);
      const context = frame.getContext('2d')!;
      const pixels = (u: number, v: number, w: number, h: number) =>
        Array.from(context.getImageData(x + (u - 40) * 3, y + (v - 40) * 3, w * 3, h * 3).data)
          .reduce((hash, byte) => Math.imul(hash ^ byte, 16777619), 2166136261);
      const direction = Math.floor(i / 8) % 4;
      const wheels = direction < 2 ? [pixels(20, 32, 4, 20), pixels(56, 32, 4, 20)]
        : [pixels(direction === 2 ? 26 : 33, 32, 21, 17)];
      return { wheels, bed: pixels(30, 12, 20, 17) };
    });
  });
  for (let group = 0; group < 4; group++) {
    const sheet = await page.evaluate(group => {
      const frames = document.querySelectorAll<HTMLCanvasElement>('canvas[data-pivot]');
      const sheet = document.createElement('canvas');
      sheet.width = 8 * 224;
      sheet.height = 4 * 248;
      const ctx = sheet.getContext('2d')!;
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#231c14';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      ctx.fillStyle = 'white';
      for (let i = 0; i < 32; i++) {
        const x = (i % 8) * 224, y = Math.floor(i / 8) * 248;
        ctx.drawImage(frames[group * 32 + i], x, y, 224, 224);
        ctx.fillText(['Halt', 'Hold', 'Move 1', 'Move 2', 'Move 3', 'Move 4', 'Stop', 'Hold'][i % 8], x + 8, y + 242);
      }
      return sheet.toDataURL().split(',')[1];
    }, group);
    const name = (group < 2 ? 'gorur-gari' : 'elephantbird') + (group % 2 ? '-loaded' : '-empty');
    await info.attach(name + '.png', { body: Buffer.from(sheet, 'base64'), contentType: 'image/png' });
  }
  for (let i = 0; i < samples.length; i += 8) {
    const row = samples.slice(i, i + 8);
    expect(row[0]).toEqual(row[1]);
    expect(row[5]).toEqual(row[6]);
    expect(row[6]).toEqual(row[7]);
    for (const wheel of row[0].wheels.keys()) {
      expect(new Set(row.slice(2, 6).map(f => f.wheels[wheel])).size).toBe(4);
    }
    if (i % 64 >= 32) for (let j = 0; j < 8; j++) {
      expect(row[j].wheels).toEqual(samples[i - 32 + j].wheels);
      expect(row[j].bed).not.toBe(samples[i - 32 + j].bed);
    }
  }
});

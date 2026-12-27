// Development only. Keep lab imports outside Vite's client entry graph.
const { parseArgs } = require('node:util');
const { chromium } = require('@playwright/test');

async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    device: { type: 'string', default: 'desktop' }, time: { type: 'string', default: 'daylight' },
    list: { type: 'boolean' }, check: { type: 'boolean' }
  } });
  const devices = { desktop: [1280, 800], tablet: [820, 1180], phone: [390, 844] };
  const hours = { dawn: 6, daylight: 12, sunset: 18, night: 22 };
  if (!Object.hasOwn(devices, values.device) || !Object.hasOwn(hours, values.time)) {
    throw Error('Choose desktop/tablet/phone and dawn/daylight/sunset/night');
  }
  const [width, height] = devices[values.device];
  const touch = values.device !== 'desktop';
  const { createServer } = await import('vite');
  const server = await createServer({ base: '/', server: { host: '127.0.0.1', port: 0, open: false } });
  let browser;
  try {
    await server.listen();
    const { scenarios, openScenario } = await server.ssrLoadModule('/e2e/lab.ts');
    if (values.list) return console.log(scenarios.join(' '));
    const [name] = positionals;
    if (positionals.length !== 1 || !(scenarios.includes(name) || name === 'all' && values.check)) {
      throw Error('Select a scenario with npm run lab -- --list, or use all --check');
    }
    browser = await chromium.launch({ headless: !!values.check });
    for (const scenario of name === 'all' ? scenarios : [name]) {
      const context = await browser.newContext({ baseURL: server.resolvedUrls.local[0],
        viewport: { width, height }, hasTouch: touch, isMobile: touch });
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(25_000);
        const errors = [];
        page.on('pageerror', error => { errors.push(error); console.error(error); });
        console.log(scenario, values.device, values.time);
        await openScenario(page, scenario, hours[values.time], touch);
        if (errors.length) throw errors[0];
        console.log('Ready');
        if (!values.check) await page.waitForEvent('close', { timeout: 0 });
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

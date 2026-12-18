/**
 * Renders the app icon, Android adaptive icon layers, splash image and favicon
 * from the logo paths in src/components/brand/Logo.tsx.
 *
 * Requires Playwright with Chromium (not a project dependency):
 *   npx playwright install chromium   # once, if not installed
 *   node scripts/generate-assets.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const logoSource = readFileSync(join(root, 'src/components/brand/Logo.tsx'), 'utf8');
const readPath = (name) => {
  const match = new RegExp(`${name}\\s*=\\s*'([^']+)'`).exec(logoSource);
  if (!match) throw new Error(`${name} not found in Logo.tsx`);
  return match[1];
};
const drop = readPath('LOGO_DROP_PATH');
const wave = readPath('LOGO_WAVE_PATH');

const PRIMARY = '#427B72';
const BACKGROUND = '#F7F6F1';

/** Logo inside a square canvas; `scale` is the logo size relative to the canvas. */
function svg({ size, scale, background, dropColor, waveColor, monochrome = false }) {
  const logo = size * scale;
  const offset = (size - logo) / 2;
  const waveStroke = `stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
  const body = monochrome
    ? `<defs><mask id="m"><rect width="64" height="64" fill="white"/><path d="${wave}" stroke="black" ${waveStroke}/></mask></defs>
       <path d="${drop}" fill="#000" mask="url(#m)"/>`
    : `<path d="${drop}" fill="${dropColor}"/><path d="${wave}" stroke="${waveColor}" ${waveStroke}/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    ${background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : ''}
    <g transform="translate(${offset} ${offset}) scale(${logo / 64})">${body}</g>
  </svg>`;
}

const targets = [
  // iOS/Android legacy icon: opaque, full bleed.
  { file: 'icon.png', size: 1024, scale: 0.62, background: PRIMARY, dropColor: BACKGROUND, waveColor: PRIMARY },
  // Android adaptive icon: the system crops to the central ~66%.
  { file: 'android-icon-foreground.png', size: 1024, scale: 0.46, dropColor: PRIMARY, waveColor: BACKGROUND },
  { file: 'android-icon-monochrome.png', size: 1024, scale: 0.46, monochrome: true },
  { file: 'splash-icon.png', size: 1024, scale: 0.9, dropColor: PRIMARY, waveColor: BACKGROUND },
  { file: 'favicon.png', size: 48, scale: 0.9, dropColor: PRIMARY, waveColor: BACKGROUND },
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const target of targets) {
    await page.setViewportSize({ width: target.size, height: target.size });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg(target)}</body></html>`,
    );
    await page.locator('svg').screenshot({
      path: join(root, 'assets', target.file),
      omitBackground: !target.background,
    });
    console.log(`assets/${target.file}`);
  }
} finally {
  await browser.close();
}

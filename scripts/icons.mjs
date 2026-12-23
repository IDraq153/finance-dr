// Genera los íconos de la app: node scripts/icons.mjs (necesita playwright-core y Chrome).
import { chromium } from 'playwright-core'

const svg = (s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#1b1224"/><circle cx="256" cy="256" r="168" fill="#ffd23f"/>
<text x="256" y="318" text-anchor="middle" font-family="Liberation Sans, Arial, sans-serif" font-weight="700" font-size="176" fill="#1b1224">S/</text></svg>`

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome' })
const page = await browser.newPage()
for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0">${svg(size)}</body>`)
  await page.screenshot({ path: `public/${file}` })
}
await browser.close()

import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'docs/screenshots')
const base = process.env.BASE_URL || 'http://127.0.0.1:5173'
await mkdir(out, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })

async function ready() {
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
}

await page.goto(base, { waitUntil: 'domcontentloaded' })
await ready()
await page.screenshot({ path: join(out, 'landing.png') })
console.log('landing.png')

// Sticky headers paint over tall element screenshots. Put the header back in flow for the gallery shots.
await page.addStyleTag({ content: 'header.sticky{position:relative!important;top:auto!important}' })

await page.locator('#studio').scrollIntoViewIfNeeded()
await page.waitForTimeout(500)
await page.locator('#studio').screenshot({ path: join(out, 'studio-empty.png') })
console.log('studio-empty.png')

await page.getByTestId('source-input').setInputFiles(join(root, 'fixtures/generated/wide-still.png'))
await page.waitForTimeout(900)
for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Zoom in' }).click()
const cropStage = page.getByTestId('crop-stage')
const cropBox = await cropStage.boundingBox()
if (cropBox) {
  await page.mouse.move(cropBox.x + cropBox.width / 2, cropBox.y + cropBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(cropBox.x + cropBox.width / 2 + 90, cropBox.y + cropBox.height / 2 - 30, { steps: 8 })
  await page.mouse.up()
}
await page.waitForTimeout(500)
await page.locator('#studio').screenshot({ path: join(out, 'studio-crop.png') })
console.log('studio-crop.png')

await page.getByTestId('source-input').setInputFiles(join(root, 'fixtures/generated/clip.mp4'))
await page.getByTestId('create-sticker').waitFor({ state: 'visible' })
await page.waitForTimeout(1200)

await page.getByTestId('create-sticker').click()
await page.getByTestId('result-panel').waitFor({ state: 'visible', timeout: 140_000 })
await page.waitForTimeout(700)
await page.locator('#studio').screenshot({ path: join(out, 'studio-result.png') })
console.log('studio-result.png')

await page.locator('#extension').scrollIntoViewIfNeeded()
await page.waitForTimeout(500)
await page.locator('#extension').screenshot({ path: join(out, 'extension.png') })
console.log('extension.png')

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
await mobile.goto(base, { waitUntil: 'domcontentloaded' })
await mobile.waitForLoadState('networkidle')
await mobile.evaluate(() => document.fonts.ready)
await mobile.waitForTimeout(500)
await mobile.screenshot({ path: join(out, 'mobile.png') })
console.log('mobile.png')

await browser.close()

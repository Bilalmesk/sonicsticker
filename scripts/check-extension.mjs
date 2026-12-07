import { mkdtemp, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'apps/extension/dist')
const out = join(root, 'docs/screenshots')
await mkdir(out, { recursive: true })

const profile = await mkdtemp(join(tmpdir(), 'sonicsticker-ext-'))
const context = await chromium.launchPersistentContext(profile, {
  headless: false,
  viewport: { width: 430, height: 1100 },
  deviceScaleFactor: 1,
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
})

const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
const pagePromise = context.waitForEvent('page')
await worker.evaluate(() => chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel.html') }))
const page = await pagePromise

const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

await page.waitForLoadState('domcontentloaded')
await page.getByText('Three moves. One sticker.').waitFor({ timeout: 20_000 })
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(800)
await page.screenshot({ path: join(out, 'panel.png') })
console.log('panel.png')

const title = await page.title()
const body = await page.locator('body').innerText()
await context.close()

if (errors.length) {
  console.error('Extension console errors:')
  for (const error of errors) console.error(` - ${error}`)
  process.exit(1)
}
console.log(`Panel rendered: ${title}`)
console.log(body.split('\n').slice(0, 10).join(' | '))

import { mkdtemp } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const extension = join(root, 'apps/extension/dist')
const webDist = join(root, 'apps/web/dist')
if (!existsSync(join(extension, 'manifest.json'))) throw new Error('Build the extension first.')
if (!existsSync(join(webDist, 'index.html'))) throw new Error('Build the website first.')

const server = await preview({
  configFile: join(root, 'apps/web/vite.config.ts'),
  root: join(root, 'apps/web'),
  preview: { host: '127.0.0.1', port: 4175, strictPort: true },
  logLevel: 'error',
})
const url = 'http://127.0.0.1:4175/'
const profile = await mkdtemp(join(tmpdir(), 'sonicsticker-migrate-'))

// 1. Use the site with no extension: the sticker lands in the website's local library.
const before = await chromium.launchPersistentContext(profile, { headless: false, viewport: { width: 1400, height: 1000 } })
const web = before.pages()[0] ?? (await before.newPage())
await web.goto(url, { waitUntil: 'domcontentloaded' })
await web.waitForLoadState('networkidle')
await web.getByTestId('source-input').setInputFiles(join(root, 'fixtures/generated/still.png'))
await web.locator('#studio').getByRole('button', { name: /Pop/ }).click()
await web.getByTestId('create-sticker').click()
await web.getByTestId('result-panel').waitFor({ timeout: 140_000 })
await web.waitForTimeout(1500)
await before.close()
console.log('created a sticker with no extension')

// 2. Reopen the same profile with the extension. The site should migrate its local library once.
const after = await chromium.launchPersistentContext(profile, {
  headless: false,
  viewport: { width: 1400, height: 1000 },
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
})
const site = after.pages()[0] ?? (await after.newPage())
await site.goto(url, { waitUntil: 'domcontentloaded' })
await site.waitForLoadState('networkidle')
await site.waitForTimeout(4000)
await site.getByTestId('library-tab').click()
await site.getByAltText('still', { exact: true }).waitFor({ timeout: 20_000 })
console.log('website shows the migrated sticker')

const worker = after.serviceWorkers()[0] ?? (await after.waitForEvent('serviceworker'))
const panelPromise = after.waitForEvent('page')
await worker.evaluate(() => chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel.html') }))
const panel = await panelPromise
await panel.getByText('Three moves. One sticker.').waitFor({ timeout: 20_000 })
await panel.getByTestId('library-tab').click()
await panel.getByAltText('still', { exact: true }).waitFor({ timeout: 20_000 })
console.log('extension shows the migrated sticker')

await after.close()
await new Promise((resolve) => server.httpServer.close(resolve))
console.log('Migration OK.')

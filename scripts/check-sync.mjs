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
  preview: { host: '127.0.0.1', port: 4174, strictPort: true },
  logLevel: 'error',
})

const profile = await mkdtemp(join(tmpdir(), 'sonicsticker-sync-'))
const context = await chromium.launchPersistentContext(profile, {
  headless: false,
  viewport: { width: 1440, height: 1100 },
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
})

const errors = []
const web = context.pages()[0] ?? (await context.newPage())
for (const page of [web]) {
  page.on('pageerror', (error) => errors.push(`web: ${error.message}`))
}

await web.goto('http://127.0.0.1:4174/', { waitUntil: 'domcontentloaded', timeout: 60_000 })
await web.waitForLoadState('networkidle')
await web.waitForTimeout(2500)
await web.getByTestId('source-input').setInputFiles(join(root, 'fixtures/generated/still.png'))
await web.locator('#studio').getByRole('button', { name: /Pop/ }).click()
await web.getByTestId('create-sticker').click()
await web.getByTestId('result-panel').waitFor({ timeout: 140_000 })
await web.waitForTimeout(2000)
console.log('website sticker created')

const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
const panelPromise = context.waitForEvent('page')
await worker.evaluate(() => chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel.html') }))
const panel = await panelPromise
panel.on('pageerror', (error) => errors.push(`panel: ${error.message}`))
await panel.getByText('Three moves. One sticker.').waitFor({ timeout: 20_000 })
await panel.getByTestId('library-tab').click()
await panel.getByRole('heading', { name: 'Your sticker library' }).waitFor()
await panel.getByAltText('still').waitFor({ timeout: 20_000 })
console.log('extension library sees the website sticker')

await panel.getByTestId('create-tab').click()
await panel.getByTestId('source-input').setInputFiles(join(root, 'fixtures/generated/wide-still.png'))
await panel.locator('[data-variant="panel"]').getByRole('button', { name: /Pop/ }).click()
await panel.getByTestId('create-sticker').click()
await panel.getByTestId('result-panel').waitFor({ timeout: 140_000 })
await panel.waitForTimeout(2000)
console.log('extension sticker created')
await panel.getByTestId('library-tab').click()
await panel.getByAltText('wide still', { exact: true }).waitFor({ timeout: 20_000 })
await panel.getByAltText('still', { exact: true }).waitFor({ timeout: 20_000 })
const panelCount = await panel.getByRole('article').count()
console.log('extension library sees both stickers')

await web.getByTestId('library-tab').click()
await web.getByRole('heading', { name: 'Your sticker library' }).waitFor()
await web.getByAltText('wide still', { exact: true }).waitFor({ timeout: 30_000 })
await web.getByAltText('still', { exact: true }).waitFor({ timeout: 30_000 })
console.log('website library sees both stickers')

const webCount = await web.locator('#studio').getByRole('article').count()
console.log({ panelCount, webCount })

await context.close()
await new Promise((resolve) => server.httpServer.close(resolve))

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
if (panelCount < 2 || webCount < 2) {
  console.error('Expected at least two shared stickers on both sides.')
  process.exit(1)
}
console.log('Shared library OK in both directions.')

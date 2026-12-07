import { mkdtemp } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'apps/extension/dist')
const webDist = join(root, 'apps/web/dist')

if (!existsSync(join(dist, 'manifest.json'))) {
  console.error('Build the extension first: npm run build:extension')
  process.exit(1)
}
if (!existsSync(join(webDist, 'index.html'))) {
  console.error('Build the website first: npm run build:web')
  process.exit(1)
}

const server = await preview({
  configFile: join(root, 'apps/web/vite.config.ts'),
  root: join(root, 'apps/web'),
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  logLevel: 'error',
})

const profile = await mkdtemp(join(tmpdir(), 'sonicsticker-bridge-'))
const context = await chromium.launchPersistentContext(profile, {
  headless: false,
  viewport: { width: 1440, height: 1000 },
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
})

const errors = []
const page = context.pages()[0] ?? (await context.newPage())
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' })
await page.waitForLoadState('networkidle')
await page.waitForTimeout(3000)

const runtime = await page.evaluate(() => Boolean(window.chrome?.runtime?.sendMessage))
const ping = runtime
  ? await page.evaluate(
      () =>
        new Promise((resolve) => {
          const id = 'hfphpgljahkhnfbplpaegpggnmdpphlg'
          window.chrome.runtime.sendMessage(id, { type: 'sonic:ping' }, (response) => {
            resolve({ response, error: window.chrome.runtime.lastError?.message ?? null })
          })
        }),
    )
  : null
const pill = await page.locator('button[title="Check the WhatsApp Web connection"]').first().innerText()

await context.close()
await new Promise((resolve) => server.httpServer.close(resolve))

console.log('chrome.runtime available:', runtime)
console.log('ping:', JSON.stringify(ping))
console.log('status pill:', pill.replaceAll('\n', ' '))

if (!runtime) {
  console.error('The website did not expose chrome.runtime. Is the extension loaded?')
  process.exit(1)
}
if (!ping?.response?.ok) {
  console.error('The extension rejected the website handshake.')
  process.exit(1)
}
if (!/no whatsapp tab/i.test(pill)) {
  console.error('The website did not pick up the extension status. Expected “No WhatsApp tab”.')
  process.exit(1)
}
if (errors.length) {
  console.error('Website console errors:')
  for (const error of errors) console.error(` - ${error}`)
  process.exit(1)
}

console.log('Bridge OK: website → extension → background.')

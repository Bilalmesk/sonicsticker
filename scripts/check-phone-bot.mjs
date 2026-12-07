import http from 'node:http'
import { existsSync } from 'node:fs'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const webDist = join(root, 'apps/web/dist')
if (!existsSync(join(webDist, 'index.html'))) throw new Error('Build the website first.')

const TOKEN = 'phone-bot-test-token'
const SITE_ORIGIN = 'http://127.0.0.1:4177'
let received = null
let healthCalls = 0

const mock = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', SITE_ORIGIN)
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Vary', 'Origin')
  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }
  if (req.method === 'GET' && req.url === '/health') {
    if (req.headers.authorization !== `Bearer ${TOKEN}`) {
      res.statusCode = 401
      res.end(JSON.stringify({ ok: false }))
      return
    }
    healthCalls += 1
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ ok: true, connected: true, me: 'you@s.whatsapp.net' }))
    return
  }
  if (req.method === 'POST' && req.url === '/api/send') {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      if (req.headers.authorization !== `Bearer ${TOKEN}`) {
        res.statusCode = 401
        res.end(JSON.stringify({ ok: false, code: 'unauthorized' }))
        return
      }
      const parsed = JSON.parse(body)
      received = parsed
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ ok: true, id: 'mock-message', chat: 'your WhatsApp' }))
    })
    return
  }
  res.statusCode = 404
  res.end('{}')
})
await new Promise((resolve) => mock.listen(8790, '127.0.0.1', resolve))

const server = await preview({
  configFile: join(root, 'apps/web/vite.config.ts'),
  root: join(root, 'apps/web'),
  preview: { host: '127.0.0.1', port: 4177, strictPort: true },
  logLevel: 'error',
})

const profile = await mkdtemp(join(tmpdir(), 'sonicsticker-phone-'))
const context = await chromium.launchPersistentContext(profile, {
  headless: false,
  viewport: { width: 1400, height: 1000 },
})
const page = context.pages()[0] ?? (await context.newPage())
await page.goto(SITE_ORIGIN, { waitUntil: 'domcontentloaded' })
await page.waitForLoadState('networkidle')
await page.getByTestId('source-input').setInputFiles(join(root, 'fixtures/generated/still.png'))
await page.locator('#studio').getByRole('button', { name: /Pop/ }).click()
await page.getByTestId('create-sticker').click()
await page.getByTestId('result-panel').waitFor({ timeout: 140_000 })
await page.getByTestId('send-sticker').click()
await page.getByPlaceholder('https://your-bot.example.com').fill('http://127.0.0.1:8790')
await page.getByPlaceholder('Printed when the bot starts').fill(TOKEN)
await page.getByTestId('phone-test').click()
await page.getByTestId('phone-send').waitFor({ timeout: 10_000 })
await page.getByTestId('phone-send').click()
await page.getByText('It’s in WhatsApp.').waitFor({ timeout: 30_000 })

console.log({
  bytes: { webp: received?.webp?.length ?? 0, audio: received?.audio?.length ?? 0 },
  seconds: received?.seconds,
  side: received?.side,
  healthCalls,
})

await context.close()
await new Promise((resolve) => server.httpServer.close(resolve))
await new Promise((resolve) => mock.close(resolve))

if (!received || received.webp.length < 1000 || received.audio.length < 100) {
  console.error('The mock bot did not receive a valid sticker pair.')
  process.exit(1)
}
if (healthCalls < 1) {
  console.error('The phone UI never tested the bot health endpoint.')
  process.exit(1)
}
console.log('Phone companion-bot UI OK.')

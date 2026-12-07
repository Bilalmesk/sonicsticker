import { build as esbuild } from 'esbuild'
import { copyFile, mkdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as viteBuild } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const extension = join(root, 'apps/extension')
const dist = join(extension, 'dist')

await rm(dist, { recursive: true, force: true })
await mkdir(dist, { recursive: true })

await viteBuild({
  configFile: join(extension, 'vite.config.ts'),
  root: extension,
})

await esbuild({
  entryPoints: {
    background: join(extension, 'src/background.ts'),
    content: join(extension, 'src/content.ts'),
    page: join(extension, 'src/page/main.ts'),
  },
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome116'],
  minify: true,
  legalComments: 'none',
  outdir: dist,
  entryNames: '[name]',
  logLevel: 'info',
})

await copyFile(join(extension, 'manifest.json'), join(dist, 'manifest.json'))

for (const file of ['sidepanel.html', 'manifest.json', 'background.js', 'content.js', 'page.js']) {
  const info = await stat(join(dist, file))
  console.log(`  ${file.padEnd(16)} ${(info.size / 1024).toFixed(1)} KB`)
}

console.log(`\nExtension built → ${dist}`)

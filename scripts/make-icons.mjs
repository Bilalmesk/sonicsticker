import { copyFile, mkdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('..', import.meta.url))
const iconSvg = await readFile(join(root, 'brand/icon.svg'))
const extIcons = join(root, 'apps/extension/public/icons')
const webPublic = join(root, 'apps/web/public')

async function ensure(file) {
  await mkdir(dirname(file), { recursive: true })
}

for (const size of [16, 32, 48, 128]) {
  const output = join(extIcons, `icon-${size}.png`)
  await ensure(output)
  await sharp(iconSvg).resize(size, size).png().toFile(output)
  console.log(`wrote ${output}`)
}

await mkdir(webPublic, { recursive: true })
for (const size of [192, 512]) {
  const output = join(webPublic, `icon-${size}.png`)
  await sharp(iconSvg).resize(size, size).png().toFile(output)
  console.log(`wrote ${output}`)
}

await copyFile(join(root, 'brand/icon.svg'), join(webPublic, 'favicon.svg'))
await sharp(join(root, 'brand/og.svg')).png().toFile(join(webPublic, 'og.png'))
console.log(`wrote ${join(webPublic, 'og.png')}`)

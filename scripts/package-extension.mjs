import { readFile, readdir, mkdir, stat, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import JSZip from 'jszip'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'apps/extension/dist')
const manifest = JSON.parse(await readFile(join(dist, 'manifest.json'), 'utf8'))
const outDir = join(root, 'dist-extension')
const outFile = join(outDir, `sonicsticker-${manifest.version}.zip`)

async function walk(dir) {
  const results = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) results.push(...(await walk(path)))
    else results.push(path)
  }
  return results
}

const files = await walk(dist)
if (!files.some((file) => file.endsWith('manifest.json'))) throw new Error('Build the extension first.')

const zip = new JSZip()
for (const file of files) {
  zip.file(relative(dist, file).replaceAll('\\', '/'), await readFile(file))
}
const data = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } })
await mkdir(outDir, { recursive: true })
await writeFile(outFile, data)
const info = await stat(outFile)
console.log(`Packaged ${files.length} files → ${outFile} (${(info.size / 1024).toFixed(1)} KB)`)

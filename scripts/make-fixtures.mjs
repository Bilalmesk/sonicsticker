import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'fixtures/generated')
mkdirSync(out, { recursive: true })

const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg'
const clip = join(out, 'clip.mp4')
const sound = join(out, 'sound.wav')
const still = join(out, 'still.png')

function run(args, label) {
  const result = spawnSync(ffmpeg, args, { stdio: 'inherit' })
  if (result.status !== 0) {
    console.error(`Could not create ${label}. Install FFmpeg or set FFMPEG_PATH.`)
    process.exit(result.status ?? 1)
  }
}

if (!existsSync(clip)) {
  run(
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=480x480:rate=24:duration=2.2',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=2.2',
      '-shortest',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      clip,
    ],
    'clip.mp4',
  )
}

if (!existsSync(sound)) {
  run(['-y', '-f', 'lavfi', '-i', 'sine=frequency=660:duration=1.2', '-c:a', 'pcm_s16le', sound], 'sound.wav')
}

if (!existsSync(still)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    <rect width="512" height="512" fill="#d9ff43"/>
    <circle cx="256" cy="230" r="118" fill="#ff6b45" stroke="#0b0d0c" stroke-width="12"/>
    <circle cx="212" cy="208" r="12" fill="#0b0d0c"/><circle cx="300" cy="208" r="12" fill="#0b0d0c"/>
    <path d="M206 268c30 34 70 34 100 0" fill="none" stroke="#0b0d0c" stroke-width="12" stroke-linecap="round"/>
    <path d="M100 420h312" stroke="#0b0d0c" stroke-width="14" stroke-linecap="round"/>
  </svg>`
  await sharp(Buffer.from(svg)).png().toFile(still)
}

console.log(`Fixtures ready in ${out}`)

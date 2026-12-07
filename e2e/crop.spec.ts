import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/generated/${name}`, import.meta.url))

test('crops and zooms a landscape clip before encoding', async ({ page }) => {
  await page.goto('/#studio')
  await page.getByTestId('source-input').setInputFiles(fixture('wide.mp4'))
  await expect(page.getByText('wide.mp4')).toBeVisible()

  const stage = page.getByTestId('crop-stage')
  await expect(stage).toBeVisible()
  await expect(page.getByText('360 px crop')).toBeVisible()

  // Zoom in to 2x with the + button, then drag the frame to the right edge.
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page.getByText('180 px crop')).toBeVisible()

  const box = await stage.boundingBox()
  if (!box) throw new Error('No crop stage')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()

  const create = page.getByTestId('create-sticker')
  await expect(create).toBeEnabled()
  await create.click()
  await expect(page.getByTestId('result-panel')).toBeVisible({ timeout: 140_000 })
  await expect(page.getByAltText('Your finished sound sticker')).toHaveAttribute('src', /^blob:/)
})

test('whole-image mode keeps the full landscape frame', async ({ page }) => {
  await page.goto('/#studio')
  await page.getByTestId('source-input').setInputFiles(fixture('wide-still.png'))
  await expect(page.getByText('wide-still.png')).toBeVisible()
  await page.locator('#studio').getByRole('tab', { name: 'Whole' }).click()
  await expect(page.getByText('whole image', { exact: false }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Zoom in' })).toHaveCount(0)

  await page.locator('#studio').getByRole('button', { name: /Pop/ }).click()
  const create = page.getByTestId('create-sticker')
  await expect(create).toBeEnabled()
  await create.click()
  await expect(page.getByTestId('result-panel')).toBeVisible({ timeout: 140_000 })
})

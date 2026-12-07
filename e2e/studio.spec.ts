import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/generated/${name}`, import.meta.url))

test('makes a sound sticker from a video and saves it to the library', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('noise')

  await page.getByTestId('source-input').setInputFiles(fixture('clip.mp4'))
  await expect(page.getByText('clip.mp4')).toBeVisible()

  const create = page.getByTestId('create-sticker')
  await expect(create).toBeEnabled()
  await create.click()

  await expect(page.getByTestId('result-panel')).toBeVisible({ timeout: 140_000 })
  await expect(page.getByAltText('Your finished sound sticker')).toHaveAttribute('src', /^blob:/)

  await page.getByTestId('send-sticker').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByText(/the extension is the bridge/i)).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Close' }).first().click()

  await page.getByTestId('library-tab').click()
  await expect(page.getByRole('heading', { name: 'Your sticker library' })).toBeVisible()
  await expect(page.getByAltText('clip')).toBeVisible({ timeout: 15_000 })

  expect(errors, errors.join('\n')).toEqual([])
})

test('makes a sticker from a still image and a built-in sound', async ({ page }) => {
  await page.goto('/#studio')
  await page.getByTestId('source-input').setInputFiles(fixture('still.png'))
  await expect(page.getByText('still.png')).toBeVisible()

  await page.locator('#studio').getByRole('button', { name: /Show all 12 sounds/i }).click()
  await page.locator('#studio').getByRole('button', { name: /Tada/ }).click()
  const create = page.getByTestId('create-sticker')
  await expect(create).toBeEnabled()
  await create.click()

  await expect(page.getByTestId('result-panel')).toBeVisible({ timeout: 140_000 })
  await expect(page.getByAltText('Your finished sound sticker')).toHaveAttribute('src', /^blob:/)
})

test('theme toggle switches the document theme', async ({ page }) => {
  await page.goto('/')
  const before = await page.evaluate(() => document.documentElement.dataset.theme)
  await page.getByRole('button', { name: /theme/i }).first().click()
  const after = await page.evaluate(() => document.documentElement.dataset.theme)
  expect(after).not.toBe(before)
})

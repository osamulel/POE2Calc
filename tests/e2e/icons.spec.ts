import { expect, test } from '@playwright/test'

test('mantém o nome e omite arte incorreta ao trocar a base sem imagens', async ({ page }) => {
  await page.route(
    (url) => url.pathname.startsWith('/items/'),
    (route) => route.abort(),
  )
  await page.route('**/api/market/prices', (r) =>
    r.fulfill({ json: { source: 'POE2 Scout', updatedAt: null, prices: {}, quotes: {}, warnings: [] } }),
  )
  await page.goto('/')
  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: /^Categoria/ }).click()
  await dialog.getByRole('searchbox').fill('Cetros')
  await dialog.getByRole('button', { name: /Cetros/ }).click()
  for (const name of ['Rattling Sceptre', 'Stoic Sceptre', 'Rattling Sceptre']) {
    await page.getByRole('button', { name: /^Base ·/ }).click()
    await dialog.getByRole('searchbox').fill(name)
    await dialog
      .getByRole('button', { name: new RegExp(name) })
      .first()
      .press('Enter')
    await expect(page.locator('.preview .art')).toHaveAccessibleName(name + ' · imagem indisponível')
    await expect(page.locator('.preview .art img')).toHaveCount(0)
  }
})

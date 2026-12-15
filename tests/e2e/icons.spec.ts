import { expect, test } from '@playwright/test'

test('autoriza imagens pessoais, mantém a identidade e trata falha de rede ao trocar o cetro', async ({
  page,
}) => {
  const requests: string[] = []
  await page.route('https://cdn.poe2db.tw/**', (route) => {
    const path = new URL(route.request().url()).pathname
    requests.push(path)
    // Synthetic test image, served only within this isolated browser context.
    return path.endsWith('/Sceptre01.webp')
      ? route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="64"><rect width="32" height="64" fill="gold"/></svg>',
        })
      : route.abort()
  })
  await page.route('https://web.poecdn.com/**', (route) => route.abort())
  await page.route('**/api/market/prices', (r) =>
    r.fulfill({ json: { source: 'POE2 Scout', updatedAt: null, prices: {}, quotes: {}, warnings: [] } }),
  )
  await page.goto('/')
  const dialog = page.getByRole('dialog')
  const settings = page.getByRole('button', { name: 'Dados e cobertura', exact: true })
  const optIn = dialog.getByRole('checkbox', {
    name: 'Mostrar também imagens do PoE2DB para uso pessoal',
  })
  await settings.click()
  await expect(optIn).not.toBeChecked()
  expect(requests).toEqual([])
  await optIn.check()
  await page.keyboard.press('Escape')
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
    const image = page.locator('.preview .art img')
    if (name === 'Stoic Sceptre') {
      await expect(page.locator('.preview .art')).toHaveAccessibleName(name + ' · imagem indisponível')
      await expect(image).toHaveCount(0)
      expect(requests.some((path) => path.endsWith('/Sceptre02.webp'))).toBe(true)
    } else {
      await expect(image).toHaveAttribute('src', /\/Sceptre01\.webp$/)
      await expect(image).toHaveAttribute('alt', name)
      await expect(image).toHaveCSS('object-fit', 'contain')
      await expect(image).toHaveJSProperty('naturalWidth', 32)
    }
  }
  await settings.click()
  await optIn.uncheck()
  await page.keyboard.press('Escape')
  await expect(page.locator('.preview .art img')).toHaveCount(0)
})

if (process.env.ICON_SCREENSHOTS)
  for (const width of [1280, 390]) {
    test('confere as onze imagens remotas em ' + width + 'px', async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
      await page.goto('/')
      await page.getByRole('button', { name: 'Configurar imagens dos itens' }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('checkbox', { name: /Mostrar também imagens/ }).check()
      await dialog.getByText('Conferir imagens e cobertura').click()
      const gallery = dialog.locator('[data-icon-sample]')
      await gallery.scrollIntoViewIfNeeded()
      await expect(gallery.locator('img')).toHaveCount(11)
      await expect
        .poll(() =>
          gallery
            .locator('img')
            .evaluateAll(
              (images) =>
                images.filter(
                  (img) =>
                    img instanceof HTMLImageElement &&
                    img.complete &&
                    img.naturalWidth > 0 &&
                    img.naturalHeight > 0,
                ).length,
            ),
        )
        .toBe(11)
      expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width)
      await page.screenshot({ path: 'docs/ux/icons-' + width + '.png' })
    })
  }

test('confere a arte de inventário apenas para a gema selecionada e com permissão', async ({ page }) => {
  const calls: string[] = []
  const live = !!process.env.ICON_SCREENSHOTS
  const imageUrl = 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/LeapSlamSkillGem.webp'
  await page.route('**/api/items/gem-art', async (route) => {
    calls.push(route.request().postDataJSON().id)
    if (live) return route.continue()
    return route.fulfill({ json: { url: imageUrl } })
  })
  if (!live)
    await page.route('https://cdn.poe2db.tw/**', (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="10" fill="blue"/></svg>',
      }),
    )
  await page.goto('/')
  const dialog = page.getByRole('dialog')
  const settings = page.getByRole('button', { name: 'Configurar imagens dos itens' })
  const optIn = dialog.getByRole('checkbox', { name: /Mostrar também imagens/ })
  await page.getByRole('button', { name: /^Categoria/ }).click()
  await dialog.getByRole('searchbox').fill('Gemas de habilidade')
  await dialog.getByRole('button', { name: /^Gemas de habilidade/ }).click()
  await page.getByRole('button', { name: /^Base ·/ }).click()
  await dialog.getByRole('searchbox').fill('Leap Slam')
  await dialog
    .getByRole('button', { name: /^Leap Slam/ })
    .first()
    .click()
  await expect(page.locator('.preview h2')).toHaveText('Leap Slam')
  expect(calls).toEqual([])
  await settings.click()
  await optIn.check()
  await page.keyboard.press('Escape')
  const image = page.locator('.preview .art img')
  await expect(image).toHaveAttribute('src', imageUrl)
  await expect
    .poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBeGreaterThan(0)
  if (live) await page.locator('.preview').screenshot({ path: 'docs/ux/gem-art.png' })
  await page.getByRole('button', { name: /^Base ·/ }).click()
  await expect(dialog.getByRole('searchbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await settings.click()
  await optIn.uncheck()
  await page.keyboard.press('Escape')
  await expect(image).toHaveCount(0)
  expect(calls).toEqual(['Metadata/Items/Gems/SkillGemLeapSlam'])
})

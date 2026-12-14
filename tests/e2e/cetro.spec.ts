import { test, expect, type Page } from '@playwright/test'

// O mercado é desativado para distinguir a estimativa de sucesso do preço de teste.
async function sceptre(page: Page, fixed = false) {
  await page.route('**/api/market/prices', (route) =>
    route.fulfill({
      json: { source: 'POE2 Scout', updatedAt: null, prices: {}, quotes: {}, warnings: [] },
    }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: /^Categoria/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('searchbox').fill('Cetros')
  await dialog.getByRole('button', { name: /Cetros/ }).click()
  if (fixed) {
    await page.getByRole('button', { name: /^Base ·/ }).click()
    await dialog.getByRole('searchbox').fill('Rattling Sceptre')
    await dialog.getByRole('button', { name: /Rattling Sceptre/ }).click()
  }
  for (const [name, value] of [
    ['to Level of all Minion Skills', '3'],
    ['increased Spirit', '40'],
  ]) {
    await page.getByRole('button', { name: 'Adicionar propriedade' }).click()
    await dialog.getByRole('searchbox').fill(name)
    await dialog
      .getByRole('button', { name: new RegExp(name, 'i') })
      .filter({ hasText: /Natural/, hasNotText: /Mana/ })
      .first()
      .click()
    await dialog.getByRole('spinbutton', { name: 'Mínimo' }).fill(value)
    await dialog.getByRole('button', { name: 'Adicionar ao item' }).click()
  }
  await page.getByLabel('Orçamento de referência').fill('200')
}
async function plan(page: Page) {
  await page.getByRole('button', { name: 'Calcular estratégia' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Prévia da estratégia' })).toBeVisible()
  await expect(page.getByText('Nenhuma estratégia calculada')).toHaveCount(0)
  await expect(page.getByText(/sobrevivência na dupla corrupção/)).toHaveCount(0)
}
async function fits(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
}
test('resolve o alvo da captura, compara níveis, precifica, reinicia e completa o tutorial', async ({
  page,
}) => {
  await sceptre(page)
  await plan(page)
  await expect(page.locator('.attempt')).toContainText('2,9%')
  await expect(page.locator('.attempt')).toContainText('iLvl 59')
  await page.getByText('Comparar iLvl com Perfect Regal Orb').click()
  await expect(page.locator('.level-choices')).toContainText('2,76%')
  await fits(page)
  await page.getByLabel(/^Preço de .*Sceptre.*Minion Skills/).fill('2')
  await page.getByLabel('Preço de Perfect Regal Orb', { exact: true }).fill('1')
  await page.getByRole('button', { name: 'Recalcular', exact: true }).click()
  await expect(page.getByText('Custo médio até o acerto').locator('..')).toContainText('103,5 ex')
  await page.getByRole('button', { name: /Lista de compras/ }).click()
  await page.getByRole('button', { name: 'Filtros do Trade' }).first().click()
  await expect(page.getByRole('dialog')).toContainText('Item Level ≤ 59')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Iniciar tutorial' }).click()
  const purchase = page.getByRole('button', { name: /Sceptre.*disponível/ })
  await purchase.click()
  await page.getByRole('button', { name: /Outro resultado.*Reserve/ }).click()
  await purchase.click()
  await page.getByRole('button', { name: /increased Spirit/ }).click()
  await expect(page.getByRole('heading', { name: 'Alvo atingido' })).toBeVisible()
  await expect(page.getByText(/Gasto registrado de 6 ex/)).toBeVisible()
})
test('em tela estreita, recupera o cetro ilvl 55 após Regal por um ramo específico', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await sceptre(page, true)
  await page.getByText(/Rolagens naturais ·/).click()
  await page.getByLabel('iLvl da base a comprar').fill('55')
  await page.getByRole('checkbox', { name: /Avaliar recuperação/ }).check()
  await plan(page)
  await expect(page.locator('.attempt')).toContainText('12,46%')
  await fits(page)
  for (const [pattern, value] of [
    [/^Preço de .*Sceptre.*Minion/, '3'],
    [/^Preço de Perfect Regal Orb$/, '1'],
    [/^Preço de Perfect Exalted Orb$/, '1'],
    [/^Preço de Omen of Sinistral Exaltation$/, '1'],
  ] as const)
    await page.getByLabel(pattern).fill(value)
  await page.getByRole('button', { name: 'Recalcular', exact: true }).click()
  await expect(page.getByText('Custo médio até o acerto').locator('..')).toContainText('47,7198 ex')
  await expect(page.locator('.strategy[aria-pressed=true]')).toContainText('98,76% com 200 ex')
  await page.getByRole('button', { name: 'Iniciar tutorial' }).click()
  await page.getByRole('button', { name: /Sceptre.*disponível/ }).click()
  await page.getByLabel('Filtrar resultado observado').fill('increased Spirit')
  await expect(page.getByRole('button', { name: /increased Spirit.*Concluir/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /maximum Mana.*Continuar/ })).toBeVisible()
  await page.getByLabel('Filtrar resultado observado').fill('Sufixo')
  await page
    .getByRole('button', { name: /Sufixo ·/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: /Sinistral Exaltation/ })).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: /increased Spirit/ }).click()
  await expect(page.getByText(/Gasto registrado de 6 ex/)).toBeVisible()
})

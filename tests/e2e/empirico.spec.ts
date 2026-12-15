import { test, expect } from '@playwright/test'
import { listingFixture } from '../market/listing-fixture.js'

test('aplica a mediana de três anúncios e mantém uma única oferta do Well após retomar', async ({
  page,
}) => {
  // Dados de mercado sintéticos. A validação de anúncios e o Well passam pela API real.
  const prices = {
    'essence-of-command': 2.25,
    'greater-exalted-orb': 6.2726,
    'omen-of-sinistral-exaltation': 20,
    'omen-of-sinistral-necromancy': 1,
    'preserved-jawbone': 1,
  }
  await page.route('**/api/market/prices', (route) =>
    route.fulfill({
      json: { source: 'POE2 Scout', updatedAt: null, prices, quotes: {}, warnings: [] },
    }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: /^Categoria/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('searchbox').fill('Cetros')
  await dialog.getByRole('button', { name: /Cetros/ }).click()
  await page.getByRole('button', { name: /^Base ·/ }).click()
  await dialog.getByRole('searchbox').fill('Rattling Sceptre')
  await dialog.getByRole('button', { name: /Rattling Sceptre/ }).click()
  const button = (name: string | RegExp) => page.getByRole('button', { name })
  for (const [fragment, name, min] of [
    ['min lev', /to Level of all Minion Skills/i, '3'],
    ['spir inc', /increased Spirit/i, '40'],
    ['dam pres all', /deal #% increased Damage/i, '75'],
  ] as const) {
    await button('Adicionar propriedade').click()
    await dialog.getByRole('searchbox').fill(fragment)
    await dialog.locator('.choices button').filter({ hasText: name, hasNotText: /Mana/ }).first().click()
    await dialog.getByRole('spinbutton', { name: 'Mínimo' }).fill(min)
    await button('Adicionar ao item').click()
  }
  await page.getByText(/Rolagens naturais ·/).click()
  await page.getByLabel('iLvl da base a comprar').fill('60')
  await button('Maior chance de acerto').click()
  await page.getByLabel('Orçamento máximo').fill('40')
  await button('Calcular estratégia').click()
  await page.getByText('Cotar base', { exact: true }).first().click()
  await page.getByText('Importar anúncios', { exact: true }).first().click()
  for (const [i, listing] of listingFixture().listings.entries()) {
    const tooltip = listing.text.replace('Item Level: 55', 'Item Level: 60')
    await page
      .getByLabel('Texto do anúncio ' + (i + 1))
      .first()
      .fill(tooltip)
    await page
      .getByLabel('Preço em ex ' + (i + 1))
      .first()
      .fill(String(listing.amount))
  }
  const evaluate = button('Avaliar anúncios').first()
  await expect(evaluate).toBeDisabled()
  await page
    .getByRole('checkbox', { name: /Confirmo a liga/ })
    .first()
    .check()
  await evaluate.click()
  const apply = button('Aplicar estimativa e recalcular').first()
  await expect(apply).toBeVisible()
  await expect(page.getByText(/\b10 ex\b/).first()).toBeVisible()
  const recalculated = page.waitForResponse((r) => r.url().includes('/planning/recalculate'))
  await apply.click()
  expect((await recalculated).status()).toBe(202)
  await expect(page.getByText(/Anúncios importados/).first()).toBeVisible()
  await page.locator('.strategy').filter({ hasText: 'Preserved Jawbone' }).click()
  await expect(page.getByText(/Gasto adicional/).first()).toContainText('18,75 ex')
  await button('Iniciar tutorial').click()
  await expect(page.getByLabel('Gasto efetivo')).toHaveValue('10')
  await button(/Confirmar posse/).click()
  await expect(page.getByLabel('Gasto efetivo')).toHaveValue('6.75')
  await button(/Rare .*75-89/).click()
  await expect(page.getByLabel('Gasto efetivo')).toHaveValue('2')
  await button(/Ir ao Well of Souls/).click()
  await expect(page.getByText('Saldo disponível').locator('..')).toContainText('21,25 ex')
  for (const [i, id, tier] of [
    [1, 'LocalIncreasedSpiritPercent.natural.29684b3e9579', 'LocalIncreasedSpiritPercent4'],
    [2, 'LocalIncreasedSpiritAndMana.natural.9a8bd58476da', 'LocalIncreasedSpiritAndMana6'],
    [3, 'IncreasedMana.natural.7a16a09aeb18', 'IncreasedMana9'],
  ] as const) {
    await page.getByRole('combobox', { name: 'Opção ' + i, exact: true }).selectOption(id)
    await page.getByRole('combobox', { name: 'Tier da opção ' + i }).selectOption(tier)
  }
  await page.getByLabel('Valor da opção 1').fill('40')
  await page.getByLabel('Opção 2 · valor 1').fill('32')
  await page.getByLabel('Opção 2 · valor 2').fill('40')
  await page.getByLabel('Valor da opção 3').fill('110')
  await page.getByLabel('Custo de confirmação em ex').fill('1')
  const register = page.getByRole('checkbox', { name: /Registrar esta primeira oferta/ })
  await expect(register).not.toBeChecked()
  await register.check()
  const sample = page.getByText(/\b1 oferta comparável/).first()
  await button('Conferir as três opções').click()
  await expect(button(/Confirmar opção 1 · completa o alvo/)).toBeVisible()
  await expect(button(/completa o alvo/)).toHaveCount(1)
  await expect(sample).toBeVisible()
  await page.reload()
  await button('Histórico').click()
  await button(/Rattling Sceptre.*Pausada/)
    .first()
    .click()
  await expect(page.getByText('Já gasto').locator('..')).toContainText('18,75 ex')
  await expect(sample).toBeVisible()
  await page.getByText('Amostra e arquivos do Well').click()
  const link = page.getByRole('link', { name: /Baixar amostra local/ })
  const href = await link.getAttribute('href')
  const [record] = JSON.parse(decodeURIComponent(href!.split(',')[1]))
  expect(record.item.rawText).toBeUndefined()
  const rows = Array.from({ length: 30 }, (_, i) => {
    const entry = structuredClone(record)
    entry.id = 'synthetic-' + i
    if (i >= 12) entry.item.wellOptions[0].value = 39
    return entry
  })
  await page
    .getByLabel('Avaliar arquivo JSON')
    .setInputFiles({
      name: 'synthetic.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(rows)),
    })
  await expect(page.getByText(/30 ofertas comparáveis/)).toContainText('40%')
  await expect(page.getByText(/Intervalo de Wilson/).first()).toContainText('24,59% a 57,68%')
  await button('Voltar à amostra local').click()
  await expect(sample).toBeVisible()
  await button(/Confirmar opção 1/).click()
  await expect(page.getByRole('heading', { name: 'Alvo atingido' })).toBeVisible()
  await expect(page.getByText(/Gasto registrado de 19,75 ex/)).toBeVisible()
  await expect(page.getByText('Saldo disponível').locator('..')).toContainText('20,25 ex')
})

import { test, expect, type Page } from '@playwright/test'

// Todos os preços preenchidos nestes testes são entradas manuais controladas.
// Apenas a ausência da fonte externa é simulada. API, catálogo, fila e solver são reais.
async function offline(page: Page) {
  await page.route('**/api/market/prices', async (route) =>
    route.fulfill({
      json: {
        source: 'POE2 Scout',
        updatedAt: null,
        prices: {},
        quotes: {},
        warnings: ['Mercado indisponível para o teste.'],
      },
    }),
  )
}
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
async function fits(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
}
async function home(page: Page) {
  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  await expect(button(page, 'Calcular estratégia')).toBeEnabled()
  await fits(page)
}
async function importedGem(page: Page) {
  await button(page, 'Importar item').click()
  await page
    .getByLabel('Texto do item')
    .fill('Item Class: Skill Gems\nRarity: Gem\nIce Nova\n--------\nLevel: 1\nSockets: 2')
  await button(page, 'Ler item').click()
  await expect(page.getByLabel('Nível da gema')).toHaveValue('1')
  await button(page, 'Usar este item').click()
  await expect(page.getByText(/Item importado/)).toBeVisible()
  await button(page, 'Adicionar propriedade').click()
  await button(page, /^Encaixes de suporte/).click()
  await page.getByRole('spinbutton', { name: 'Mínimo' }).fill('3')
  await page.getByRole('spinbutton', { name: 'Máximo' }).fill('3')
  await button(page, 'Adicionar ao item').click()
}
async function calculate(page: Page) {
  const posted = page.waitForResponse((r) => r.url().endsWith('/api/planning/optimize'))
  await button(page, 'Calcular estratégia').click()
  expect((await posted).status()).toBe(202)
  await expect(
    page.getByRole('heading', { name: /estratégia|viabilidade|atingido/i, level: 1 }),
  ).toBeVisible()
  await fits(page)
}
async function price(page: Page, name: string | RegExp, cost: string) {
  await page.getByRole('spinbutton', { name, exact: typeof name === 'string' }).fill(cost)
}

test('configura um afixo e seu tier, calcula, compra e retoma as botas após recarregar', async ({
  page,
}) => {
  await offline(page)
  await home(page)
  await button(page, 'Remover Velocidade de movimento').click()
  await button(page, 'Adicionar propriedade').click()
  await page.getByRole('searchbox').fill('movement')
  await button(page, /^Velocidade de movimento/)
    .first()
    .click()
  await page.getByRole('spinbutton', { name: 'Mínimo' }).fill('30')
  await page.getByRole('combobox', { name: 'Tier', exact: true }).selectOption('2')
  await button(page, 'Adicionar ao item').click()
  await expect(button(page, 'Editar Velocidade de movimento')).toContainText('T2')
  await calculate(page)
  await expect(page.getByText('Completar cotações')).toBeVisible()
  await price(page, /^Preço de Ornate Greaves .*Movement Speed/i, '3')
  await price(page, "Preço de Artificer's Orb", '2')
  // Sem preços, as duas essências satisfazem o mínimo com o mesmo número de etapas.
  const essence = page.getByRole('spinbutton', { name: /^Preço de (Lesser )?Essence of the Body$/ })
  await expect(essence).toHaveCount(1)
  const material = (await essence.getAttribute('aria-label'))!.replace('Preço de ', '')
  await essence.fill('1')
  await button(page, 'Recalcular').click()
  await expect(page.getByText('Custos e probabilidade')).toBeVisible()
  await expect(page.getByText('Custo médio até o acerto').locator('..')).toContainText('6 ex')
  await button(page, /Lista de compras/).click()
  const checks = page.getByRole('checkbox')
  await expect(checks).toHaveCount(3)
  await checks.first().check()
  await expect(page.getByText(/1 de 3 conferidos/)).toBeVisible()
  await button(page, 'Iniciar tutorial').click()
  await button(page, /^Ornate Greaves .+ Confirmar posse/).click()
  await expect(page.getByLabel('Gasto efetivo')).toHaveValue('2')
  await page.reload()
  await button(page, 'Histórico').click()
  await button(page, /Ornate Greaves.*Em andamento/).click()
  await expect(page.getByLabel('Gasto efetivo')).toHaveValue('2')
  await button(page, /encaixe.+Augment.*100%/i).click()
  await button(
    page,
    material.startsWith('Lesser') ? /^Rare .*30-39.*100%/ : /^Rare .*80-99.*100%/,
  ).click()
  await expect(page.getByRole('heading', { name: 'Alvo atingido' })).toBeVisible()
  await expect(page.getByText(/Gasto registrado de 6 ex/)).toBeVisible()
  await button(page, 'Ver gastos').click()
  await expect(page.getByRole('dialog')).toContainText(material)
})

test('orçamento limitado, perda, recompra e êxito no segundo ciclo de corrupção estimada', async ({
  page,
}) => {
  await offline(page)
  await home(page)
  await button(page, /^Categoria/).click()
  await page.getByRole('searchbox').fill('Gemas de habilidade')
  await button(page, /^Gemas de habilidade/).click()
  await button(page, /^Base ·/).click()
  await page.getByRole('searchbox').fill('Fireball')
  await button(page, /^Fireball/)
    .first()
    .click()
  await button(page, 'Adicionar propriedade').click()
  await button(page, /^Dupla corrupção/).click()
  await button(page, 'Adicionar ao item').click()
  await button(page, /^Maior chance de acerto/).click()
  await page.getByLabel('Orçamento máximo').fill('10')
  await calculate(page)
  await button(page, 'Preços e inventário').click()
  await price(page, 'Preço de Fireball', '1')
  await price(page, 'Preço de Vaal Orb', '1')
  await price(page, 'Preço de Crystallised Corruption', '2')
  await button(page, 'Salvar preços').click()
  await expect(page.getByText('Chance com 10 ex').locator('..')).toContainText('75%')
  await expect(page.getByText('Gasto médio até a parada').locator('..')).toContainText('6 ex')
  await expect(page.getByText(/ESTIMATIVA comunitária/).first()).toBeVisible()
  await button(page, 'Iniciar tutorial').click()
  for (const success of [false, true]) {
    await button(page, /^Fireball após aquisição · Confirmar posse/).click()
    await button(page, /^Corrupted,/).click()
    await button(page, success ? /^Twice Corrupted/ : /^Item destruído/).click()
    if (!success) await expect(page.getByText('Saldo disponível').locator('..')).toContainText('6 ex')
  }
  await expect(page.getByText(/Gasto registrado de 8 ex/)).toBeVisible()
  await expect(page.getByText('Saldo disponível').locator('..')).toContainText('2 ex')
})

test('registra um recurso próprio, corrige o item e recalcula no celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await offline(page)
  await home(page)
  await importedGem(page)
  await calculate(page)
  await button(page, 'Já tenho materiais').click()
  await price(page, "Estoque de Lesser Jeweller's Orb", '1')
  await button(page, 'Salvar inventário').click()
  await expect(page.getByText('Custo médio até o acerto').locator('..')).toContainText('0 ex')
  await fits(page)
  await button(page, /Lista de compras/).click()
  await expect(page.getByText(/Em estoque 1/)).toBeVisible()
  await fits(page)
  await button(page, 'Iniciar tutorial').click()
  await button(page, 'Outro resultado ou item diferente').click()
  await page.getByLabel('Gasto ainda não registrado (ex)').fill('2')
  await page.getByLabel('Saldo restante (ex)').fill('98')
  await page.getByRole('spinbutton', { name: 'Encaixes', exact: true }).fill('3')
  const recalc = page.waitForResponse((r) => r.url().endsWith('/planning/recalculate'))
  await button(page, 'Usar este item').click()
  expect((await recalc).status()).toBe(202)
  await expect(page.getByRole('heading', { level: 1, name: 'Alvo atingido' })).toBeVisible()
  await expect(page.getByText('Gasto adicional de 0 ex.', { exact: false })).toBeVisible()
  await fits(page)
})

test('sinaliza entrada desconhecida, intervalo impossível e orçamento inválido', async ({ page }) => {
  await home(page)
  await button(page, 'Importar item').click()
  await page.getByLabel('Texto do item').fill('base inexistente xxxxx')
  await button(page, 'Ler item').click()
  await expect(page.getByRole('dialog')).toContainText('Base não reconhecida')
  await page.keyboard.press('Escape')
  await button(page, 'Editar Vida máxima').click()
  await page.getByRole('spinbutton', { name: 'Máximo' }).fill('12')
  await expect(button(page, 'Salvar propriedade')).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.getByLabel('Orçamento de referência').fill('-1')
  await button(page, 'Calcular estratégia').click()
  await expect(page.getByRole('alert').filter({ hasText: 'orçamento válido' })).toBeVisible()
})

test('catálogo e histórico de configurações no celular estreito', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await home(page)
  await button(page, 'Catálogo').click()
  await page.getByRole('combobox').selectOption('Amulet')
  await page.getByRole('searchbox').fill('Crimson Amulet')
  await button(page, /^Crimson Amulet/)
    .first()
    .click()
  await fits(page)
  await button(page, 'Salvar configuração').click()
  await expect(page.getByText(/Salvo no histórico/)).toBeVisible()
  await page.reload()
  await button(page, 'Histórico').click()
  await button(page, /Crimson Amulet.*Configuração/).click()
  await expect(button(page, /^Base · Crimson Amulet/)).toBeVisible()
  await fits(page)
})

test('a escolha de uma passiva monta as compras e a queda do preço de um insumo troca o tutorial', async ({
  page,
}) => {
  await offline(page)
  await home(page)
  await button(page, 'Importar item').click()
  await page
    .getByLabel('Texto do item')
    .fill('Item Class: Amulets\nRarity: Normal\nJade Amulet\n--------\nItem Level: 80')
  await button(page, 'Ler item').click()
  await button(page, 'Usar este item').click()
  await button(page, 'Adicionar propriedade').click()
  await button(page, /^Passiva alocada/).click()
  await page.getByLabel('Valor da propriedade').selectOption('A Debt to Darkness')
  await button(page, 'Adicionar ao item').click()
  await calculate(page)
  await button(page, 'Preços e inventário').click()
  await price(page, 'Preço de Diluted Liquid Greed', '1')
  await price(page, 'Preço de Diluted Liquid Guilt', '1')
  await price(page, 'Preço de Concentrated Liquid Suffering', '4')
  await price(page, 'Preço de Concentrated Liquid Fear', '2')
  await button(page, 'Salvar preços').click()
  await expect(page.getByText('Custo médio até o acerto').locator('..')).toContainText('6 ex')
  await expect(page.getByText('Comparar estratégias')).toBeVisible()
  await expect(page.getByText(/Na bancada, use Concentrated Liquid Fear/)).toHaveCount(0)
  await button(page, /Lista de compras/).click()
  await expect(page.getByRole('checkbox', { name: /Concentrated Liquid Suffering/ })).toBeVisible()
  await button(page, 'Voltar à estratégia').click()
  await button(page, 'Preços e inventário').click()
  await price(page, 'Preço de Concentrated Liquid Fear', '1')
  await button(page, 'Salvar preços').click()
  await expect(page.getByText('Custo médio até o acerto').locator('..')).toContainText('5 ex')
  await expect(page.getByText(/Na bancada, use Concentrated Liquid Fear/)).toBeVisible()
  await button(page, /Lista de compras/).click()
  await expect(
    page.getByRole('checkbox', { name: /Concentrated Liquid Fear.*Para iniciar · 3/ }),
  ).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Concentrated Liquid Suffering/ })).toHaveCount(0)
  await button(page, 'Iniciar tutorial').click()
  await expect(
    page.getByText(/Diluted Liquid Greed → Diluted Liquid Guilt → Concentrated Liquid Suffering/),
  ).toBeVisible()
  await button(page, /^Passiva A Debt to Darkness alocada/).click()
  await expect(page.getByText(/Gasto registrado de 5 ex/)).toBeVisible()
})

test('confere o custo do NPC e consome o ouro do inventário no Reshape Gems', async ({ page }) => {
  await offline(page)
  await home(page)
  await button(page, 'Importar item').click()
  await page
    .getByLabel('Texto do item')
    .fill('Item Class: Skill Gems\nRarity: Gem\nIce Nova\n--------\nLevel: 1\nSockets: 2')
  await button(page, 'Ler item').click()
  await price(page, /Reshape Gems · custo em ouro/, '70')
  await button(page, 'Usar este item').click()
  await button(page, 'Adicionar propriedade').click()
  await button(page, /^Converter na gema bruta/).click()
  await button(page, 'Adicionar ao item').click()
  await button(page, 'Inventário').click()
  await price(page, /^Estoque de Gold/, '70')
  await button(page, 'Salvar inventário').click()
  await calculate(page)
  await expect(page.getByText('Custo médio até o acerto').locator('..')).toContainText('0 ex')
  await button(page, /Lista de compras/).click()
  await expect(page.getByText(/Em estoque 70/)).toBeVisible()
  await button(page, 'Iniciar tutorial').click()
  await button(page, /Uncut Skill Gem .* recebida/).click()
  await expect(page.getByRole('heading', { name: 'Gema bruta', exact: true })).toBeVisible()
  await expect(page.getByText(/Gasto registrado de 0 ex/)).toBeVisible()
})

test('a extração de um componente requer confirmação da destruição da peça', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await offline(page)
  await home(page)
  await button(page, 'Importar item').click()
  await page
    .getByLabel('Texto do item')
    .fill('Item Class: Helmets\nRarity: Normal\nRusted Greathelm\n--------\nSockets: 1\nItem Level: 80')
  await button(page, 'Ler item').click()
  await page.getByLabel('Augments, separados por vírgula').fill('Lesser Iron Rune')
  await page.getByRole('checkbox', { name: /Conferi que nenhum/ }).check()
  await button(page, 'Usar este item').click()
  await button(page, 'Adicionar propriedade').click()
  await button(page, /^Extrair Augment/).click()
  await page.getByLabel('Valor da propriedade').selectOption('Lesser Iron Rune')
  await button(page, 'Adicionar ao item').click()
  await calculate(page)
  await price(page, 'Preço de Orb of Extraction', '3')
  await button(page, 'Recalcular').click()
  await expect(page.getByText('Custo médio até o acerto').locator('..')).toContainText('3 ex')
  await button(page, 'Iniciar tutorial').click()
  const action = button(page, /^Peça destruída · componentes recuperados/)
  await expect(action).toBeDisabled()
  await page.getByRole('checkbox', { name: /Conferi a destruição/ }).check()
  await action.click()
  await expect(page.getByText(/Componentes recuperados · Lesser Iron Rune/)).toBeVisible()
  await fits(page)
})

test('confere o nome de um único observado e a passiva na oferta e no Trade', async ({ page }) => {
  await offline(page)
  await home(page)
  await button(page, /^Categoria/).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('searchbox').fill('Amuletos')
  await dialog
    .getByRole('button', { name: /^Amuletos\b/ })
    .first()
    .click()
  await button(page, 'Ofertas de base').click()
  await button(page, /Adicionar oferta da categoria/).click()
  await page
    .getByLabel('Texto do item')
    .fill('Item Class: Amulets\nRarity: Unique\nAstramentis\nStellar Amulet\n--------\nItem Level: 83')
  await button(page, 'Ler item').click()
  await expect(page.getByLabel('Nome do único')).toHaveValue('Astramentis')
  await page.getByLabel('Passiva', { exact: true }).fill('Insulated Treads')
  await page.getByLabel('Preço da oferta em ex').fill('7')
  await button(page, 'Adicionar oferta').click()
  await expect(dialog).toContainText('Astramentis')
  await button(page, 'Concluir').click()
  for (const [term, key, value] of [
    ['Astramentis', /^Nome do item observado/, 'Astramentis'],
    ['Raridade', /^Raridade/, 'unique'],
  ] as const) {
    await button(page, 'Adicionar propriedade').click()
    await dialog.getByRole('searchbox').fill(term)
    await button(page, key).click()
    await dialog.getByRole('combobox', { name: 'Valor da propriedade' }).selectOption(value)
    await button(page, 'Adicionar ao item').click()
  }
  await calculate(page)
  await expect(page.getByText('Custo médio até o acerto').locator('..')).toContainText('7 ex')
  await button(page, /Lista de compras/).click()
  await button(page, 'Filtros do Trade').first().click()
  await expect(dialog).toContainText('Astramentis')
  await expect(dialog).toContainText('Insulated Treads')
  await page.keyboard.press('Escape')
  await button(page, 'Iniciar tutorial').click()
  await button(page, /Astramentis.*Confirmar posse/).click()
  await expect(page.getByText(/Gasto registrado de 7 ex/)).toBeVisible()
})

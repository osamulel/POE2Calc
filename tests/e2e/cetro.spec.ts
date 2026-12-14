import { test, expect, type Page } from '@playwright/test'

// O mercado é desativado para distinguir a estimativa de sucesso do preço de teste.
async function sceptre(page: Page, fixed = false, prices: Record<string, number> = {}) {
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
  const purchase = page.getByRole('button', { name: /Sceptre.*Confirmar posse/ })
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
  await page.getByRole('button', { name: /Sceptre.*Confirmar posse/ }).click()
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

test('cota a base, aplica a essência e retoma as ofertas do Well sem duplicar o gasto', async ({
  page,
}) => {
  // Snapshot sintético. O solver, a validação da oferta e a confirmação usam a API real.
  await sceptre(page, true, {
    'essence-of-command': 2.25,
    'greater-exalted-orb': 6.2726,
    'omen-of-sinistral-exaltation': 20,
    'omen-of-sinistral-necromancy': 1,
    'preserved-jawbone': 1,
  })
  const dialog = page.getByRole('dialog')
  const button = (name: RegExp | string) => page.getByRole('button', { name })
  await button('Adicionar propriedade').click()
  await dialog.getByRole('searchbox').fill('dam pres all')
  await dialog
    .locator('.choices button')
    .filter({ hasText: /deal #% increased Damage/i })
    .first()
    .click()
  await dialog.getByRole('spinbutton', { name: 'Mínimo' }).fill('75')
  await button('Adicionar ao item').click()
  await page.getByText(/Rolagens naturais ·/).click()
  await page.getByLabel('iLvl da base a comprar').fill('60')
  await button('Maior chance de acerto').click()
  await page.getByLabel('Orçamento máximo').fill('40')
  await plan(page)
  await expect(page.getByText(/Compra pendente/).first()).toBeVisible()
  await expect(page.getByText(/^Gasto adicional/).first()).toContainText('Em aberto')
  await page.getByText('Cotar base', { exact: true }).first().click()
  await page.getByLabel('Preço da base em ex').first().fill('10')
  const tooltip =
    'Item Class: Sceptres\nRarity: Magic\nRattling Sceptre\n--------\nItem Level: 60\n--------\n+3 to Level of all Minion Skills'
  const input = page.getByLabel('Texto da oferta (opcional)').first()
  await input.fill(tooltip.replace('60', '59'))
  await button('Salvar e recalcular').first().click()
  await expect(page.getByText(/oferta exige iLvl 60/i)).toBeVisible()
  await input.fill(tooltip)
  const recalculated = page.waitForResponse((r) => r.url().includes('/planning/recalculate'))
  await button('Salvar e recalcular').first().click()
  expect((await recalculated).status()).toBe(202)
  await page.locator('.strategy').filter({ hasText: 'Preserved Jawbone' }).click()
  await expect(page.getByText(/Alternativa guiada com chance desconhecida/)).toBeVisible()
  await expect(page.getByText(/Gasto adicional/).first()).toContainText('18,75 ex')
  if (process.env.CRAFT_SCREENSHOTS)
    await page.screenshot({ path: 'docs/ux/well-cetro.png', fullPage: true })
  await button('Iniciar tutorial').click()
  await expect(page.getByLabel('Gasto efetivo')).toHaveValue('10')
  await button(/Confirmar posse/).click()
  await expect(page.getByLabel('Gasto efetivo')).toHaveValue('6.75')
  await button(/Rare .*75-89/).click()
  await expect(page.getByLabel('Gasto efetivo')).toHaveValue('2')
  await button(/Ir ao Well of Souls/).click()
  await expect(page.getByText('Saldo disponível').locator('..')).toContainText('21,25 ex')
  await page.setViewportSize({ width: 390, height: 844 })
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
  await button('Conferir as três opções').click()
  await expect(button(/Confirmar opção 1 · completa o alvo/)).toBeVisible()
  await expect(button(/completa o alvo/)).toHaveCount(1)
  if (process.env.CRAFT_SCREENSHOTS)
    await page.screenshot({ path: 'docs/ux/well-escolhas.png', fullPage: true })
  await fits(page)
  await page.reload()
  await button('Histórico').click()
  await button(/Rattling Sceptre.*Pausada/)
    .first()
    .click()
  await expect(page.getByText('Já gasto').locator('..')).toContainText('18,75 ex')
  await button(/Confirmar opção 1/).click()
  await expect(page.getByRole('heading', { name: 'Alvo atingido' })).toBeVisible()
  await expect(page.getByText(/Gasto registrado de 19,75 ex/)).toBeVisible()
  await expect(page.getByText('Saldo disponível').locator('..')).toContainText('20,25 ex')
  await expect(page.locator('.current')).toContainText('40% increased Spirit')
  await expect(page.locator('.current')).toContainText('Explícito · Prefixo · Desecration')
  await fits(page)
})

test('migra uma sessão com cotação ambígua e mantém meta pendente ao revelar 39% de Spirit', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Calcular estratégia' })).toBeVisible()
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const db = indexedDB.open('exile-forge-v1')
        db.onupgradeneeded = () => db.result.createObjectStore('plans')
        db.onerror = () => reject(db.error)
        db.onsuccess = () => {
          const baseId = 'Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre1'
          const classId = 'Sceptre'
          const pure = 'LocalIncreasedSpiritPercent.natural.29684b3e9579'
          const item = {
            baseId,
            classId,
            rarity: 'rare',
            ilvl: 60,
            affixes: [
              {
                id: 'IncreaseSocketedGemLevel.natural.068310b5da7e',
                tierId: 'GlobalMinionSpellSkillGemLevelWeaponPrefix3',
                value: 3,
              },
              { id: 'AllDamage.natural.80efc54cfc7a', tierId: 'NearbyAlliesAllDamage6', tier: 3 },
            ],
            desecration: 'offered',
            wellFee: 1,
            wellOptions: [
              { id: pure, tierId: 'LocalIncreasedSpiritPercent4', value: 39 },
              {
                id: 'LocalIncreasedSpiritAndMana.natural.9a8bd58476da',
                tierId: 'LocalIncreasedSpiritAndMana6',
                values: [32, 40],
              },
              { id: 'IncreasedMana.natural.7a16a09aeb18', tierId: 'IncreasedMana9', value: 110 },
            ],
          }
          const form = {
            classId,
            baseId,
            item,
            goals: [{ id: pure, min: 40, mode: 'required' }],
            budget: 40,
            objective: 'chance',
          }
          const old = 'offer-0-rattling-sceptre'
          const tx = db.result.transaction('plans', 'readwrite')
          tx.objectStore('plans').put(
            {
              id: 'legacy',
              title: 'Cetro legado',
              index: 0,
              checked: [],
              form,
              remaining: 20,
              date: Date.now(),
              manual: { [old]: 10, 'regal-orb': 3 },
              owned: { [old]: 1, 'regal-orb': 2 },
              logs: [
                { name: 'Aplicação anterior', time: Date.now(), observed: 'Linha oculta', cost: 20 },
              ],
            },
            'legacy',
          )
          tx.oncomplete = () => {
            db.result.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
  )
  const button = (name: string | RegExp) => page.getByRole('button', { name })
  await page.reload()
  await button('Histórico').click()
  await button(/^Cetro legado/).click()
  await expect(page.getByText(/Reconfirme a peça/)).toBeVisible()
  await expect(page.getByLabel('Orçamento máximo')).toHaveValue('20')
  const request = page.waitForRequest((r) => r.url().endsWith('/api/planning/recalculate'))
  await button('Calcular estratégia').click()
  const body = (await request).postDataJSON()
  expect(body.owned).toEqual({ 'regal-orb': 2 })
  expect(body.prices).not.toHaveProperty('offer-0-rattling-sceptre')
  expect(body.item.affixes[0].origin).toBeUndefined()
  await button('Continuar no Well of Souls').click()
  await expect(page.getByText(/Nenhuma opção atende/)).toBeVisible()
  await expect(button(/completa o alvo/)).toHaveCount(0)
  await button(/Confirmar opção 1/).click()
  await expect(page.locator('.current')).toContainText('39% increased Spirit')
  await expect(page.getByText('Saldo disponível').locator('..')).toContainText('19 ex')
  await expect(page.getByText('Já gasto').locator('..')).toContainText('21 ex')
  await expect(page.getByText(/Algumas metas continuam pendentes/)).toBeVisible()
  await page.reload()
  await button('Histórico').click()
  await button(/Rattling Sceptre.*Pausada/)
    .first()
    .click()
  await expect(button(/Confirmar opção/)).toHaveCount(0)
  await expect(page.locator('.current')).toContainText('39% increased Spirit')
  await expect(page.getByText('Já gasto').locator('..')).toContainText('21 ex')
  await button('Replanejar').first().click()
  await expect(page.getByLabel('Saldo restante (ex)')).toHaveValue('19')
})

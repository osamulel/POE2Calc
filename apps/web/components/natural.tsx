import { searchRows, targetFields } from '@/lib/modifiers'
import { useState } from 'react'
import type { Step } from '@core/recipe-generator'
import type { Form, Target, Recipe } from '@/lib/types'
import { ex, fmt, percent } from '@/lib/data'
import { Notice } from './common'

export function WeightControls({
  form,
  targets,
  set,
}: {
  form: Form
  targets: Target[]
  set: (form: Form) => void
}) {
  const [search, filter] = useState('')
  const [all, showAll] = useState(false)
  if (
    !form.goals.some(
      (g) => g.mode === 'required' && targets.find((t) => t.id === g.id)?.mod?.source === 'natural',
    )
  )
    return null
  const options = targets.flatMap((target) =>
    target.mod?.source === 'natural' ? target.mod.tiers.map((t) => ({ ...t, target })) : [],
  )
  const known = options.filter((t) => t.estimatedWeight != null)
  const overrides = form.weightOverrides ?? {}
  const n = Object.keys(overrides).length
  const enabled = form.naturalRolls !== false
  return (
    <details className="weights-config">
      <summary>
        Rolagens naturais · {enabled ? (n ? 'cenário manual' : 'estimativas ativas') : 'desativadas'}
      </summary>
      <div className="flow">
        <label className="check">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => set({ ...form, naturalRolls: e.target.checked })}
          />
          Incluir chances estimadas de adicionar um afixo
        </label>
        <p className="muted">
          O cálculo usa os pesos da comunidade para cada base. Só comparamos chances quando todos os
          tiers elegíveis têm peso. Se faltar algum, a alternativa guiada pausa para conferir o item.
        </p>
        <label className="inline-field">
          <span>
            iLvl da base a comprar<small>Em branco, o motor escolhe entre os níveis analisados.</small>
          </span>
          <input
            type="number"
            min={1}
            max={100}
            step={1}
            aria-label="iLvl da base a comprar"
            placeholder="Automático"
            value={form.baseLevel ?? ''}
            onChange={(e) =>
              set({ ...form, baseLevel: e.target.value === '' ? undefined : +e.target.value })
            }
          />
        </label>
        <label className="inline-field">
          <span>
            Limite de estados<small>De 2 a 440. Um limite baixo pode omitir estratégias.</small>
          </span>
          <input
            type="number"
            min={2}
            max={440}
            step={1}
            placeholder="440"
            value={form.maxStates ?? ''}
            onChange={(e) =>
              set({ ...form, maxStates: e.target.value === '' ? undefined : +e.target.value })
            }
          />
        </label>
        {enabled &&
          form.baseId &&
          targets.some((t) => t.id === 'rarity' && t.cap?.options?.includes('rare')) && (
            <label className="check">
              <input
                type="checkbox"
                checked={!!form.recoverRegal}
                onChange={(e) => set({ ...form, recoverRegal: e.target.checked })}
              />
              <span>
                Avaliar recuperação após Regal Orb
                <small>
                  Quando falta um afixo, comparar uma nova tentativa na peça rara com a compra de outra
                  base.
                </small>
              </span>
            </label>
          )}
        {enabled &&
          (form.baseId ? (
            <details>
              <summary>
                Pesos por tier · {known.length} de {options.length} com estimativa
              </summary>
              <div className="flow">
                <p>
                  Para testar uma hipótese, informe pesos relativos na mesma escala da fonte. O cenário
                  vale apenas para esta base e fica separado dos dados da comunidade.
                </p>
                <input
                  type="search"
                  aria-label="Procurar peso por afixo"
                  placeholder="Filtrar por afixo ou ID"
                  value={search}
                  onChange={(e) => filter(e.target.value)}
                />
                <div className="row wrap-row">
                  <label className="check">
                    <input type="checkbox" checked={all} onChange={(e) => showAll(e.target.checked)} />
                    Mostrar também os pesos disponíveis
                  </label>
                  {n > 0 && (
                    <button
                      type="button"
                      className="textbtn"
                      onClick={() => set({ ...form, weightOverrides: undefined })}
                    >
                      Limpar {n} ajustes
                    </button>
                  )}
                </div>
                {!all && known.length === options.length && !n && (
                  <p>Todos os tiers naturais desta base têm estimativa.</p>
                )}
                <div className="weight-list">
                  {searchRows(
                    options.filter((t) => all || t.estimatedWeight == null || overrides[t.id] != null),
                    search,
                    (t) => [t.id, t.text, ...targetFields(t.target)],
                  ).map((t) => (
                    <label key={t.id} className="inline-field">
                      <span>
                        {t.text ?? t.id}
                        <small>
                          {t.tier ? 'T' + t.tier + ' · ' : ''}iLvl {t.level} ·{' '}
                          {t.estimatedWeight == null
                            ? 'sem peso'
                            : 'estimativa ' + fmt(t.estimatedWeight)}
                        </small>
                      </span>
                      <input
                        type="number"
                        step="any"
                        min={0.000001}
                        max={1e9}
                        placeholder="Peso"
                        value={overrides[t.id] ?? ''}
                        onChange={(e) => {
                          const next = { ...overrides }
                          if (e.target.value === '') delete next[t.id]
                          else next[t.id] = +e.target.value
                          set({
                            ...form,
                            weightOverrides: Object.keys(next).length ? next : undefined,
                          })
                        }}
                      />
                    </label>
                  ))}
                </div>
              </div>
            </details>
          ) : (
            <p className="muted">
              Escolha uma base específica para avaliar a recuperação após Regal Orb ou ajustar pesos por
              tier.
            </p>
          ))}
      </div>
    </details>
  )
}

export function Attempt({ recipe }: { recipe: Recipe }) {
  if (recipe.firstAttempt == null) return null
  const manual = recipe.steps.some((s) => s.roll?.status === 'MANUAL')
  const start = recipe.steps[0]?.outcomes[0]?.after
  const initial = recipe.steps[0]?.actionId.startsWith('buy-') ? start : (recipe.initial ?? start)
  const levels = recipe.steps[0]?.levels ?? []
  const currency = recipe.steps.find((s) => s.roll)?.name
  const candidates = levels.filter((p) => p.name === currency)
  return (
    <div className="attempt">
      <div className="row wrap-row">
        <b>{manual ? 'Cenário manual' : 'Estimativa'} · primeira tentativa</b>
        <strong className="ml-auto">{percent(recipe.firstAttempt)}</strong>
      </div>
      <p>
        Chance de concluir o alvo com a primeira peça{initial?.ilvl ? ' no iLvl ' + initial.ilvl : ''},
        antes de precisar de outra base. A compra pressupõe disponibilidade nas condições indicadas.
      </p>
      {recipe.expectedAttempts != null && (
        <p>
          Tentativas em média{' '}
          {recipe.priced && recipe.objective === 'chance'
            ? 'até concluir ou parar pelo saldo'
            : 'até concluir'}{' '}
          · {fmt(recipe.expectedAttempts, 2)}. Chance de reiniciar após a primeira peça de{' '}
          {percent(recipe.restartChance ?? 0)}.
          {recipe.destructionChance
            ? ' Risco de destruição da primeira peça de ' + percent(recipe.destructionChance) + '.'
            : ' Separar uma peça preserva o item e não gera crédito de revenda.'}
        </p>
      )}
      {manual && <Notice>Esta projeção usa pesos que você informou.</Notice>}
      {candidates.length > 1 && (
        <details className="level-choices">
          <summary>Comparar iLvl com {currency}</summary>
          <p>
            Chance de concluir com uma aplicação, na mesma base e com os mesmos afixos. A comparação
            considera o nível mínimo, os melhores níveis por moeda e o último ponto de mudança
            disponível.
          </p>
          {candidates.map((row) => (
            <div className="tier" key={row.ilvl}>
              <span>
                iLvl {row.ilvl}
                {row.ilvl === initial?.ilvl ? ' · escolhido' : ''}
              </span>
              <small>{row.eligible} tiers</small>
              <b>{percent(row.chance)}</b>
            </div>
          ))}
          <p>O preço pode mudar com o nível. Confirme o iLvl exato no Trade antes de comprar.</p>
        </details>
      )}
    </div>
  )
}

export function RollDetails({ step }: { step: Step }) {
  const roll = step.roll
  if (!roll) return null
  return (
    <details className="roll-breakdown">
      <summary>Como foi calculada a chance de {percent(roll.acceptedWeight / roll.totalWeight)}</summary>
      <div className="flow">
        <p>
          O motor compara {roll.eligible} tiers elegíveis para este item.{' '}
          {roll.side
            ? 'O Omen restringe a escolha a ' + (roll.side === 'prefix' ? 'prefixos.' : 'sufixos.')
            : 'Os lados com vagas entram no mesmo sorteio.'}{' '}
          Os valores dentro de cada tier têm a mesma chance no modelo.
        </p>
        <div>
          {roll.accepted.map((t, i) => (
            <div className="tier" key={i}>
              <span>
                {t.modifier}
                {t.tier ? ' · T' + t.tier : ''}
                {t.min != null ? ' · ' + t.min + (t.max !== t.min ? '–' + t.max : '') : ''}
              </span>
              <b className="ml-auto">
                {fmt(t.weight)}
                {t.fraction < 1 ? ' × ' + percent(t.fraction) : ''}
              </b>
            </div>
          ))}
        </div>
        <p>
          Peso favorável de {fmt(roll.acceptedWeight)} em {fmt(roll.totalWeight)}. A chance vale para
          adicionar uma das linhas acima nesta etapa.
        </p>
        {!!roll.competitors?.length && (
          <details>
            <summary>Todos os tiers concorrentes ({roll.competitors.length})</summary>
            {roll.threshold > 0 && (
              <p>
                Nível mínimo de modificador {roll.threshold}. Se a família não atingir esse nível,
                permanece o melhor tier permitido pelo iLvl da peça.
              </p>
            )}
            <p>O peso é multiplicado pela fração dos valores que atendem à meta.</p>
            {roll.competitors.map((t) => (
              <div className="tier" key={t.tierId}>
                <span>
                  {t.modifier}
                  <small>
                    {t.tierId} · iLvl mínimo {t.level}
                  </small>
                </span>
                <span>
                  Peso {fmt(t.weight)} · {percent(t.fraction)} aceitos
                </span>
              </div>
            ))}
          </details>
        )}
        {step.rollOptions && step.rollOptions.length > 1 && (
          <div>
            <b>Alternativas para o mesmo item</b>
            {step.rollOptions.map((o, i) => (
              <div key={i} className="tier">
                <span>
                  {o.name}
                  {o.selected ? ' · escolhida' : ''}
                </span>
                <small>{ex(o.cost)}</small>
                <b>{percent(o.chance)}</b>
              </div>
            ))}
          </div>
        )}
        <small>
          {roll.pool ? 'PoE2DB · ' + roll.pool + ' · consulta em ' + roll.collectedAt : ''}
          {roll.overrides ? ' · ' + roll.overrides + ' pesos manuais' : ''}
        </small>
      </div>
    </details>
  )
}

import { searchTargets, targetLabel, origins } from '@/lib/modifiers'
import { useState } from 'react'
import {
  ChevronDown,
  Check,
  X,
  Plus,
  Coins,
  Target as Aim,
  SlidersHorizontal,
  Pencil,
  ClipboardPaste,
  Bookmark,
  Anvil,
  ArrowRight,
  Boxes,
  ArrowLeft,
  RefreshCw,
  Layers,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from './ui/button'
import { WeightControls } from './natural'
import { Pick, Art, CategoryIcon, Heading, Preview, GoalIcon, SearchBox, Empty, Notice } from './common'
import { className, describe, modeLabels, valueLabels, type useCatalog } from '@/lib/data'
import type { Form, Sheet, Target, Goal } from '@/lib/types'

export function updateGoals(form: Form, goals: Goal[]): Form {
  const groups: Record<string, number> = {}
  for (const g of goals)
    if (g.group && g.mode === 'required') groups[g.group] = (groups[g.group] ?? 0) + 1
  return {
    ...form,
    goals: goals.map((g) =>
      g.mode === 'required' && g.group && groups[g.group] ? g : { ...g, group: undefined },
    ),
    groups: Object.fromEntries(
      Object.entries(groups).map(([k, n]) => [k, Math.min(form.groups?.[k] ?? 1, n)]),
    ),
  }
}
export function Configure({
  form,
  set,
  catalog,
  show,
  edit,
  run,
  save,
  busy,
}: {
  form: Form
  set: (value: Form) => void
  catalog: ReturnType<typeof useCatalog>
  show: (s: Sheet) => void
  edit: (i: number) => void
  run: () => void
  save: () => void
  busy: boolean
}) {
  const { base, classes, targets, error, loading } = catalog
  const t = useTranslations('create')
  const change = (i: number, g?: Goal) =>
    set(
      updateGoals(
        form,
        form.goals.flatMap((v, j) => (j !== i ? [v] : g ? [g] : [])),
      ),
    )
  return (
    <>
      <div className="hero">
        <div>
          <h1>{t('heading')}</h1>
          <p>{t('subtitle')}</p>
        </div>
        <Button onClick={() => show('import')} variant="outline" className="import">
          <ClipboardPaste />
          {t('import')}
        </Button>
      </div>
      {error && (
        <Notice danger>
          Não foi possível consultar o catálogo.{' '}
          <button onClick={() => location.reload()}>Tentar novamente</button>
        </Notice>
      )}
      <div className="layout">
        <div className="panel setup">
          <section>
            <Heading
              n={1}
              action={
                form.item ? (
                  <button className="textbtn" onClick={() => show('import')}>
                    <Pencil />
                    Editar item
                  </button>
                ) : (
                  <button className="textbtn" onClick={() => show('starts')}>
                    <Layers />
                    {form.starts?.length ? form.starts.length + ' oferta(s)' : 'Ofertas de base'}
                  </button>
                )
              }
            >
              {t('base')}
            </Heading>
            <div className="fields">
              <Pick
                title="Categoria"
                icon={<CategoryIcon id={form.classId} />}
                value={className(form.classId, classes)}
                onClick={() => show('class')}
              />
              <Pick
                title="Base"
                icon={<Art id={form.baseId ?? ''} name={base?.name} small />}
                value={!form.baseId ? 'Comparar bases' : (base?.name ?? 'Carregando…')}
                onClick={() => show('base')}
              />
            </div>
            {form.item && (
              <div className="info-line">
                Item importado · {valueLabels[form.item.rarity]}{' '}
                {form.item.ilvl ? '· iLvl ' + form.item.ilvl : ''}
                <button className="textbtn" onClick={() => set({ ...form, item: undefined })}>
                  Retirar item
                </button>
              </div>
            )}
          </section>
          <section>
            <Heading
              n={2}
              action={
                <button className="textbtn" onClick={() => show('groups')}>
                  <SlidersHorizontal />
                  Agrupar
                </button>
              }
            >
              {t('goals')}
            </Heading>
            {form.goals.map((g, i) => {
              const target = targets.find((t) => t.id === g.id)
              return (
                <div className="goal" key={g.id + i}>
                  <button
                    className="goal-main"
                    onClick={() => edit(i)}
                    aria-label={'Editar ' + (target?.name ?? 'propriedade')}
                  >
                    <GoalIcon target={target} />
                    <span className="goal-name">
                      {target?.name ?? (loading ? 'Carregando…' : 'Fora do catálogo')}
                      {g.group && (
                        <small>
                          Grupo {g.group} · mínimo {form.groups?.[g.group]}
                        </small>
                      )}
                    </span>
                    <span className="bound">
                      {describe(g, target)}
                      <Pencil />
                    </span>
                  </button>
                  <label className={'priority ' + g.mode}>
                    <select
                      value={g.mode}
                      aria-label={'Prioridade de ' + target?.name}
                      onChange={(e) => change(i, { ...g, mode: e.target.value as Goal['mode'] })}
                    >
                      {Object.entries(modeLabels).map(([v, label]) => (
                        <option key={v} value={v}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <Button
                    variant="icon"
                    aria-label={'Remover ' + target?.name}
                    onClick={() => change(i)}
                  >
                    <X />
                  </Button>
                </div>
              )
            })}
            {!loading && !targets.length ? (
              <Notice>
                O catálogo reconhece esta classe, mas ainda não há objetivos validados para esta base.
                Confira a cobertura ou escolha outra categoria.
              </Notice>
            ) : (
              <button
                className="add"
                disabled={loading || form.goals.length >= 24}
                onClick={() => edit(-1)}
              >
                <Plus />
                Adicionar propriedade
              </button>
            )}
            {form.goals.some((g) => g.id === 'quality') && !form.classId.includes('Gem') && (
              <label className="field extra">
                Ganho de qualidade por uso neste nível, se conhecido
                <input
                  placeholder="Informe o ganho observado em pontos percentuais"
                  type="number"
                  min={1}
                  max={20}
                  value={form.qualityPerUse ?? ''}
                  onChange={(e) =>
                    set({ ...form, qualityPerUse: e.target.value ? +e.target.value : undefined })
                  }
                />
              </label>
            )}
            <WeightControls form={form} set={set} targets={targets} />
          </section>
          <section>
            <Heading n={3}>{t('mode')}</Heading>
            <div className="fields objectives">
              {(['cost', 'chance'] as const).map((v) => (
                <button
                  key={v}
                  className={'objective ' + (v === form.objective ? 'chosen' : '')}
                  onClick={() => set({ ...form, objective: v })}
                  aria-pressed={form.objective === v}
                >
                  {v === 'cost' ? <Coins /> : <Aim />}
                  <span>
                    {v === 'cost' ? 'Menor custo médio' : 'Maior chance de acerto'}
                    <small>{v === 'cost' ? 'Até concluir o item' : 'Dentro do orçamento'}</small>
                  </span>
                  <i />
                </button>
              ))}
            </div>
            <div className="budget">
              <label htmlFor="budget">
                {form.objective === 'cost' ? 'Orçamento de referência' : 'Orçamento máximo'}
              </label>
              <div>
                <input
                  id="budget"
                  type="number"
                  min={0}
                  max={1e9}
                  step="any"
                  value={Number.isNaN(form.budget) ? '' : form.budget}
                  onChange={(e) => set({ ...form, budget: e.target.valueAsNumber })}
                />
                <span>
                  <Coins />
                  Exalted Orbs
                </span>
              </div>
            </div>
          </section>
        </div>
        <aside>
          <Preview {...{ base, form, targets, loading }} />
          <button className="textbtn my-2" onClick={() => show('version')}>
            Configurar imagens dos itens
          </button>
          <Button
            className="cta"
            onClick={run}
            disabled={busy || loading || !form.goals.length || !!error}
          >
            <Anvil />
            {t('plan')}
            <ArrowRight />
          </Button>
          <div className="split-actions">
            <Button variant="ghost" onClick={save}>
              <Bookmark />
              {t('save')}
            </Button>
            <Button variant="ghost" onClick={() => show('inventory')}>
              <Boxes />
              Inventário
            </Button>
          </div>
        </aside>
      </div>
    </>
  )
}
const optionalNumber = (text: string) => (text === '' ? undefined : Number(text))
export function GoalDialog({
  targets,
  current,
  confirm,
}: {
  targets: Target[]
  current?: Goal
  confirm: (goal: Goal) => void
}) {
  const [q, search] = useState(''),
    [filter, filterBy] = useState('')
  const [goal, set] = useState<Goal | undefined>(current)
  const target = targets.find((t) => t.id === goal?.id)
  const { mod, cap } = target ?? {}
  if (goal && target) {
    const compound = mod?.tiers.every((t) => t.min === null || t.max === null)
    const invalid =
      (cap && !cap.options && goal.min == null && goal.max == null) ||
      (goal.min != null && goal.max != null && goal.min > goal.max) ||
      (!!cap?.options && !goal.value) ||
      [goal.min, goal.max].some(
        (n) =>
          n != null &&
          cap &&
          ((cap.min != null && n < cap.min) || (cap.max != null && n > cap.max) || !Number.isInteger(n)),
      )
    return (
      <div className="flow">
        <button
          className="textbtn"
          onClick={() => {
            set(undefined)
            search('')
          }}
        >
          <ArrowLeft />
          Trocar propriedade
        </button>
        <div className="identified">
          <GoalIcon target={target} />
          <div>
            {target.name}
            <small>{mod ? mod.name + ' · ' + targetLabel(target) : 'Propriedade da classe'}</small>
          </div>
        </div>
        <div className="tabs">
          {(Object.keys(modeLabels) as Goal['mode'][]).map((m) => (
            <button key={m} aria-pressed={goal.mode === m} onClick={() => set({ ...goal, mode: m })}>
              {modeLabels[m]}
            </button>
          ))}
        </div>
        {mod && (
          <>
            <p className="muted">
              Uma única linha explícita deve cumprir a meta. Implícitos, encantamentos e encaixes não se
              somam a ela.
            </p>
            <div className="fields">
              <label className="field">
                Origem exigida
                <select
                  value={goal.origin ?? ''}
                  onChange={(e) =>
                    set({ ...goal, origin: (e.target.value || undefined) as Goal['origin'] })
                  }
                >
                  <option value="">Qualquer origem</option>
                  {Object.entries(origins).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Fratura
                <select
                  value={String(goal.fractured ?? '')}
                  onChange={(e) =>
                    set({
                      ...goal,
                      fractured: e.target.value === '' ? undefined : e.target.value === 'true',
                    })
                  }
                >
                  <option value="">Indiferente</option>
                  <option value="true">Fraturado</option>
                  <option value="false">Sem fratura</option>
                </select>
              </label>
            </div>
          </>
        )}
        {['physicalMinimum', 'physicalMaximum'].includes(goal.id) && (
          <p className="muted">
            A meta compara o dano físico total da arma, incluindo a base e os modificadores locais, sem
            exigir uma linha específica.
          </p>
        )}
        {cap?.options ? (
          <label className="field">
            Valor
            <select
              aria-label="Valor da propriedade"
              value={goal.value ?? ''}
              onChange={(e) => set({ ...goal, value: e.target.value })}
            >
              <option disabled value="">
                Selecione
              </option>
              {cap.options.map((v, i) => (
                <option key={i} value={v}>
                  {valueLabels[v] ?? v}
                </option>
              ))}
            </select>
          </label>
        ) : compound ? (
          <Notice>
            Este afixo tem vários valores. Escolha o tier desejado ou deixe qualquer tier. Para exigir um
            único valor, selecione a linha simples correspondente.
          </Notice>
        ) : (
          <>
            <div className="fields">
              {(['min', 'max'] as const).map((k) => (
                <label className="field" key={k}>
                  {k === 'min' ? 'Mínimo' : 'Máximo'}
                  <input
                    type="number"
                    placeholder={cap?.[k] != null ? String(cap[k]) : 'Qualquer'}
                    min={cap?.min}
                    max={cap?.max}
                    value={goal[k] ?? ''}
                    onChange={(e) => set({ ...goal, [k]: optionalNumber(e.target.value) })}
                  />
                </label>
              ))}
            </div>
            <p className="muted">
              Para um valor exato, use o mesmo número nos dois campos.
              {cap?.max != null && ' Intervalo de ' + cap.min + ' a ' + cap.max + '.'}
            </p>
          </>
        )}
        {mod && (
          <>
            <div className="fields">
              <label className="field">
                Tier
                <select
                  value={goal.tier ?? ''}
                  onChange={(e) =>
                    set({
                      ...goal,
                      tier: optionalNumber(e.target.value),
                      exactTier: e.target.value ? goal.exactTier : undefined,
                    })
                  }
                >
                  <option value="">Qualquer tier</option>
                  {[...new Set(mod.tiers.map((t) => t.tier))].map(
                    (n) =>
                      n != null && (
                        <option key={n} value={n}>
                          T{n}
                        </option>
                      ),
                  )}
                </select>
              </label>
              <label className="field">
                Regra
                <select
                  disabled={goal.tier == null}
                  value={goal.exactTier ? 'exact' : 'better'}
                  onChange={(e) => set({ ...goal, exactTier: e.target.value === 'exact' })}
                >
                  <option value="better">Tier ou melhor</option>
                  <option value="exact">Tier exato</option>
                </select>
              </label>
            </div>
            <details>
              <summary>Ver tiers, requisitos e tags</summary>
              <p className="muted">
                Grupo {mod.group} · {mod.tags.join(', ')}
              </p>
              {mod.tiers.map((t) => (
                <div key={t.id} className="tier">
                  <b>{t.tier ? 'T' + t.tier : '—'}</b>
                  <span>{t.text ?? mod.name}</span>
                  <small>
                    iLvl {t.level}
                    {t.estimatedWeight != null ? ' · peso est. ' + t.estimatedWeight : ''}
                  </small>
                </div>
              ))}
            </details>
            {mod.source === 'natural' && (
              <p className="muted">
                {mod.tiers.every((t) => t.estimatedWeight === undefined)
                  ? 'Os pesos estimados variam por base. Selecione uma base para consultar os tiers.'
                  : mod.tiers.some((t) => t.estimatedWeight == null)
                    ? 'Faltam pesos para este afixo. O planejador também pode procurar uma base que já tenha a linha desejada.'
                    : 'Os pesos são estimativas da comunidade. A chance depende dos outros afixos que podem sair.'}
              </p>
            )}
          </>
        )}
        {invalid && <Notice danger>Revise os valores dentro do intervalo permitido.</Notice>}
        <Button disabled={!!invalid} onClick={() => confirm(goal)}>
          <Check />
          {current ? 'Salvar propriedade' : 'Adicionar ao item'}
        </Button>
      </div>
    )
  }
  const list = searchTargets(
    targets
      .filter((t) => !filter || filter === (t.mod?.side ?? 'cap'))
      .sort((a, b) => Number(!!a.mod?.name.includes(' · ')) - Number(!!b.mod?.name.includes(' · '))),
    q,
  )
  return (
    <div className="flow">
      <SearchBox value={q} onChange={search} placeholder="Buscar nome, grupo ou tag" />
      <div className="tabs">
        {[
          ['', 'Todas'],
          ['cap', 'Propriedades'],
          ['prefix', 'Prefixos'],
          ['suffix', 'Sufixos'],
        ].map(([k, l]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => filterBy(k!)}>
            {l}
          </button>
        ))}
      </div>
      <div className="choices">
        {list.map((t) => (
          <button
            key={t.id}
            className="option"
            onClick={() =>
              set({
                id: t.id,
                mode: current?.mode ?? 'required',
                value: t.cap?.options?.[0],
                min: t.cap?.options ? undefined : t.cap?.max,
              })
            }
          >
            <GoalIcon target={t} />
            <span>
              {t.name}
              <small>
                {t.mod
                  ? [targetLabel(t), t.mod.name !== t.name ? t.mod.name : t.mod.tags.join(', ')].join(
                      ' · ',
                    )
                  : t.cap?.options
                    ? t.cap.options.length + ' opções'
                    : t.cap?.max == null
                      ? 'A partir de ' + t.cap?.min
                      : 'De ' + t.cap?.min + ' a ' + t.cap?.max}
              </small>
            </span>
            <Plus className="ml-auto" />
          </button>
        ))}
        {!list.length && <Empty>Nenhuma propriedade compatível encontrada.</Empty>}
      </div>
    </div>
  )
}
export function Groups({
  form,
  targets,
  confirm,
}: {
  form: Form
  targets: Target[]
  confirm: (v: Form) => void
}) {
  const [value, set] = useState(form)
  const goals = value.goals
  return (
    <div className="flow">
      <p>
        As condições obrigatórias independentes precisam ser atendidas juntas. Crie grupos para aceitar
        alternativas ou exigir um mínimo entre elas.
      </p>
      {goals.map(
        (g, i) =>
          g.mode === 'required' && (
            <label key={i} className="inline-field">
              <span>{targets.find((t) => t.id === g.id)?.name}</span>
              <select
                value={g.group ?? ''}
                onChange={(e) =>
                  set(
                    updateGoals(
                      value,
                      goals.map((v, j) => (j === i ? { ...v, group: e.target.value || undefined } : v)),
                    ),
                  )
                }
              >
                <option value="">Independente</option>
                {['A', 'B', 'C', 'D'].map((k) => (
                  <option key={k} value={k}>
                    Grupo {k}
                  </option>
                ))}
              </select>
            </label>
          ),
      )}
      {Object.entries(value.groups ?? {}).map(([k, min]) => {
        const n = goals.filter((g) => g.group === k).length
        return (
          <label key={k} className="inline-field">
            Grupo {k} · mínimo entre {n}
            <select
              value={min}
              onChange={(e) => set({ ...value, groups: { ...value.groups, [k]: +e.target.value } })}
            >
              {Array.from({ length: n }, (_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>
        )
      })}
      <Button onClick={() => confirm(value)}>
        <RefreshCw />
        Aplicar condições
      </Button>
    </div>
  )
}

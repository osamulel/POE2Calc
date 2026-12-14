import { searchTargets, targetLabel, lineLabel, origins } from '@/lib/modifiers'
import type { Affix } from '@core/domain'
import { useState } from 'react'
import { Check, ClipboardPaste, ExternalLink, Plus, RefreshCw, X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useQuery } from '@tanstack/react-query'
import { Button } from './ui/button'
import { Art, Notice, SearchBox, Empty } from './common'
import { api, ex, fold, time, valueLabels, slug, useCatalog, className } from '@/lib/data'
import type { Form, Item, Parsed, MarketSnapshot, Inputs, PriceItem, Base, Target } from '@/lib/types'

export function ModifierSelect({
  label,
  rows,
  value,
  change,
  well = false,
}: {
  label: string
  rows: Target[]
  value: string
  change: (id: string) => void
  well?: boolean
}) {
  const [query, setQuery] = useState('')
  const options = searchTargets(rows, query)
  const current = rows.find((t) => t.id === value)
  return (
    <div className="flow">
      <input
        type="search"
        aria-label={'Filtrar · ' + label}
        placeholder="Buscar por fragmentos"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <label className="field">
        {label}
        <select value={value} onChange={(e) => change(e.target.value)}>
          <option value="">{options.length ? 'Selecione o modificador' : 'Nenhum resultado'}</option>
          {current && !options.includes(current) && (
            <option value={value}>Atual · {current.name}</option>
          )}
          {options.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ·{' '}
              {well ? lineLabel({ id: t.id, origin: 'desecration' }, t.mod?.side) : targetLabel(t)}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

export function ObservedLine({
  index,
  line,
  rows,
  change,
}: {
  index: number
  line: Affix
  rows: Target[]
  change: (a: Affix) => void
}) {
  const mod = rows.find((t) => t.id === line.id)?.mod
  const tier = mod?.tiers.find((t) => t.id === line.tierId)
  const count = tier?.min == null ? (tier?.stats?.length ?? 0) : 0
  return (
    <fieldset className="flow">
      <ModifierSelect
        label={'Opção ' + index}
        rows={rows}
        well
        value={line.id}
        change={(id) => change({ id })}
      />
      {mod && (
        <label className="field">
          Tier da opção {index}
          <select
            required
            value={line.tierId ?? ''}
            onChange={(e) => change({ id: line.id, tierId: e.target.value })}
          >
            <option value="">Selecione o tier observado</option>
            {mod.tiers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.tier == null ? t.id : 'T' + t.tier} · {t.text ?? mod.name} · nível {t.level}
              </option>
            ))}
          </select>
        </label>
      )}
      {tier && tier.min != null && (
        <label className="field">
          Valor da opção {index} ({tier.min}–{tier.max})
          <input
            type="number"
            required
            step="any"
            min={tier.min}
            max={tier.max ?? undefined}
            value={line.value ?? ''}
            onChange={(e) =>
              change({ ...line, value: e.target.value === '' ? undefined : +e.target.value })
            }
          />
        </label>
      )}
      {count > 0 &&
        tier?.stats?.map((stat, i) => (
          <label key={i} className="field">
            Opção {index} · valor {i + 1} ({stat.min}–{stat.max})
            <input
              type="number"
              step="any"
              required
              min={stat.min}
              max={stat.max}
              value={Number.isFinite(line.values?.[i]) ? line.values![i] : ''}
              onChange={(e) => {
                const values = [...(line.values ?? [])]
                values[i] = e.target.valueAsNumber
                change({ ...line, values })
              }}
            />
          </label>
        ))}
    </fieldset>
  )
}

type EditorProps = {
  form: Form
  base?: Base
  initial?: Item | null
  offer?: boolean
  confirm: (i: Item, price?: number) => void
}
export function ImportEditor({ form, base, initial, offer, confirm }: EditorProps) {
  const { register, handleSubmit } = useForm<{ text: string }>()
  const [item, set] = useState<Item | undefined>(initial ?? undefined)
  const [parsed, report] = useState<Parsed>()
  const [problem, error] = useState('')
  const [price, charge] = useState('')
  const [busy, wait] = useState(false)
  const [selected, select] = useState('')
  const [reviewed, review] = useState(false)
  const cat = useCatalog(item?.classId ?? form.classId, item?.baseId ?? base?.id)
  const has = (id: string) => cat.targets.some((t) => t.id === id)
  const parse = handleSubmit(async ({ text }) => {
    error('')
    wait(true)
    review(false)
    try {
      const data = await api<Parsed>('items/parse', { text })
      report(data)
      set(data.item ?? undefined)
    } catch (e) {
      error((e as Error).message)
    } finally {
      wait(false)
    }
  })
  const submit = async () => {
    if (!item) return
    wait(true)
    error('')
    try {
      const cleaned = {
        ...item,
        name: item.name?.trim() || undefined,
        implicits: item.implicits?.map((v) => v.trim()).filter(Boolean),
        enchantments: item.enchantments?.map((v) => v.trim()).filter(Boolean),
        unresolved: item.unresolved?.map((v) => v.trim()).filter(Boolean),
        socketed: item.socketed?.map((s) => s.trim()).filter(Boolean),
      }
      const { errors } = await api<{ errors: string[] }>('items/validate', { item: cleaned })
      if (errors.length) error(errors.join(' '))
      else if (offer && (price === '' || +price < 0)) error('Informe um preço válido para esta oferta.')
      else if (offer && item.classId !== form.classId)
        error('A oferta deve ser da mesma categoria do alvo.')
      else confirm(cleaned, offer ? +price : undefined)
    } catch (e) {
      error((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const update = (patch: Partial<Item>) => {
    if (item) set({ ...item, ...patch })
  }
  const number = (
    field: 'ilvl' | 'quality' | 'sockets' | 'gemLevel' | 'grantedSkillLevel',
    label: string,
  ) => (
    <label className="field">
      {label}
      <input
        type="number"
        min={0}
        placeholder="Desconhecido"
        value={item?.[field] ?? ''}
        onChange={(e) => update({ [field]: e.target.value === '' ? undefined : +e.target.value })}
      />
    </label>
  )
  const mods = cat.targets.filter((t) => t.mod)
  const emptyWell = {
    wellOptions: undefined,
    wellFee: undefined,
    desecrationMinLevel: undefined,
    desecrationSide: undefined,
    desecration: undefined,
    unknownAffixes: item?.desecration === 'hidden' ? undefined : item?.unknownAffixes,
  }
  const choosing = item?.desecration === 'offered'
  const incomplete =
    choosing &&
    (!item?.wellOptions ||
      item.wellOptions.some((a) => {
        const tier = mods.find((t) => t.id === a.id)?.mod?.tiers.find((t) => t.id === a.tierId)
        return (
          !tier ||
          (tier.min != null
            ? a.value == null
            : tier.stats?.some((_, i) => !Number.isFinite(a.values?.[i])))
        )
      }) ||
      item.wellFee == null ||
      item.wellFee < 0)
  return (
    <div className="flow">
      <p>
        Passe o cursor sobre o item no jogo, pressione Ctrl+C e cole o texto aqui. Use os nomes em inglês
        para uma leitura mais precisa.
      </p>
      <form className="flow" onSubmit={parse}>
        <textarea
          {...register('text', { required: true })}
          rows={item ? 3 : 6}
          maxLength={65536}
          aria-label="Texto do item"
          placeholder={'Item Class: Boots\nRarity: Normal\nOrnate Greaves\n--------\nItem Level: 75'}
        />
        <div className="row">
          <Button disabled={busy} type="submit" variant="outline">
            <ClipboardPaste />
            Ler item
          </Button>
          {!item && base && (
            <button
              className="textbtn"
              type="button"
              onClick={() =>
                set({ baseId: base.id, classId: base.classId, affixes: [], rarity: 'normal' })
              }
            >
              Preencher manualmente
            </button>
          )}
        </div>
      </form>
      {parsed?.warnings.map((w) => (
        <Notice key={w}>{w}</Notice>
      ))}
      {!item && parsed?.unresolved.length ? (
        <div className="muted">
          Linhas para revisão
          {parsed.unresolved.map((x, i) => (
            <div key={i}>{x}</div>
          ))}
        </div>
      ) : null}
      {item && (
        <>
          <Art
            small
            id={item.rarity === 'unique' ? '' : item.baseId}
            name={item.name || cat.bases.find((b) => b.id === item.baseId)?.name}
          />
          <div className="fields">
            <label className="field">
              Base
              <select
                value={item.baseId}
                onChange={(e) =>
                  update({
                    ...emptyWell,
                    baseId: e.target.value,
                    affixes: [],
                    name: undefined,
                    implicits: undefined,
                  })
                }
              >
                {cat.bases.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                    {b.level ? ' · ' + b.level : ''}
                  </option>
                ))}
              </select>
            </label>
            {!item.classId.includes('Gem') && (
              <label className="field">
                Raridade
                <select
                  value={item.rarity}
                  onChange={(e) =>
                    update({
                      ...emptyWell,
                      identification: undefined,
                      name: undefined,
                      rarity: e.target.value as Item['rarity'],
                    })
                  }
                >
                  {['normal', 'magic', 'rare', 'unique'].map((v) => (
                    <option key={v} value={v}>
                      {valueLabels[v]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {item.rarity === 'unique' && (
              <label className="field">
                Nome do único
                <input
                  value={item.name ?? ''}
                  maxLength={250}
                  onChange={(e) => update({ name: e.target.value })}
                />
                <small>
                  Confira o nome e a base no jogo. Só serão consideradas as propriedades que você
                  informou.
                </small>
              </label>
            )}
            {item.classId.includes('Gem')
              ? number('gemLevel', 'Nível da gema')
              : number('ilvl', 'Item Level')}
            {has('identified') && item.rarity !== 'normal' && (
              <label className="field">
                Identificação
                <select
                  value={item.identification ?? ''}
                  onChange={(e) =>
                    update({ identification: (e.target.value as Item['identification']) || undefined })
                  }
                >
                  <option value="">Conferir no jogo</option>
                  <option value="identified">Identificado</option>
                  <option value="unidentified">Não identificado</option>
                  {item.identification === 'inspect' && (
                    <option value="inspect">Aguardando leitura</option>
                  )}
                </select>
              </label>
            )}
            {has('reshaped') && !offer && (
              <label className="field">
                Reshape Gems · custo em ouro na prévia do NPC
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={item.reshapeGold ?? ''}
                  placeholder="Se for converter esta gema"
                  onChange={(e) => update({ reshapeGold: e.target.value ? +e.target.value : undefined })}
                />
              </label>
            )}
            {has('quality') && number('quality', 'Qualidade (%)')}
            {has('qualityType') && (
              <label className="field">
                Tipo de Catalyst
                <select
                  value={item.qualityType ?? ''}
                  onChange={(e) => update({ qualityType: e.target.value || undefined })}
                >
                  <option value="">Sem tipo confirmado</option>
                  {cat.targets
                    .find((t) => t.id === 'qualityType')
                    ?.cap?.options?.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                </select>
              </label>
            )}
            {has('sockets') && number('sockets', 'Encaixes')}
            {has('grantedSkillLevel') && number('grantedSkillLevel', 'Nível da habilidade concedida')}
            {has('encounter') && (
              <label className="field">
                Encontro
                <select
                  value={item.encounter ?? ''}
                  onChange={(e) => update({ encounter: e.target.value || undefined })}
                >
                  <option value="">Sem encontro</option>
                  {cat.targets
                    .find((t) => t.id === 'encounter')
                    ?.cap?.options?.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                </select>
              </label>
            )}
            {has('allocation') && (
              <label className="field">
                Passiva
                <input
                  value={item.allocation ?? ''}
                  onChange={(e) => update({ allocation: e.target.value || undefined })}
                />
              </label>
            )}
            {has('socketed') && (
              <label className="field">
                Augments, separados por vírgula
                <input
                  value={item.socketed?.join(',') ?? ''}
                  onChange={(e) =>
                    update({
                      unboundConfirmed: false,
                      socketed: e.target.value ? e.target.value.split(',') : [],
                    })
                  }
                />
              </label>
            )}
          </div>
          <div className="row wrap-row">
            {(['corrupted', 'mirrored', 'twiceCorrupted', 'sanctified'] as const).map((k, i) => (
              <label className="check" key={k}>
                <input
                  type="checkbox"
                  checked={!!item[k]}
                  onChange={(e) =>
                    update({
                      [k]: e.target.checked,
                      ...(k === 'twiceCorrupted' && e.target.checked
                        ? { corrupted: true }
                        : k === 'corrupted' && !e.target.checked
                          ? { twiceCorrupted: false }
                          : {}),
                    })
                  }
                />
                {['Corrompido', 'Espelhado', 'Dupla corrupção', 'Santificado'][i]}
              </label>
            ))}
          </div>
          {has('recovered') && !!item.socketed?.length && (
            <label className="check">
              <input
                type="checkbox"
                checked={!!item.unboundConfirmed}
                onChange={(e) => update({ unboundConfirmed: e.target.checked })}
              />
              Conferi que nenhum Augment está marcado Socket-Bound.
            </label>
          )}
          {item.rarity === 'rare' && (has('desecration') || has('fractured')) && (
            <>
              <label className="field">
                Estado de Desecration
                <select
                  value={item.desecration ?? ''}
                  onChange={(e) => {
                    const v = e.target.value as Item['desecration']
                    update({
                      ...emptyWell,
                      desecration: v || undefined,
                      unknownAffixes: v === 'hidden' ? 1 : emptyWell.unknownAffixes,
                      wellOptions: v === 'offered' ? [{ id: '' }, { id: '' }, { id: '' }] : undefined,
                    })
                  }}
                >
                  <option value="">Ainda não verificado</option>
                  <option value="none">Sem Desecrated, marca do Lord ou Omen ativo</option>
                  {has('desecration') && <option value="hidden">Uma linha oculta</option>}
                  {has('desecration') && !offer && (
                    <option value="offered">Três opções visíveis no Well of Souls</option>
                  )}
                  <option value="revealed">Linha já revelada</option>
                </select>
              </label>
              {choosing && (
                <>
                  <Notice>
                    Insira apenas as opções que já estão na tela, na ordem exibida. A escolha ocupa a
                    vaga da linha oculta. Adicione os outros afixos do item separadamente.
                  </Notice>
                  {item.wellOptions?.map((line, i) => (
                    <ObservedLine
                      key={i}
                      index={i + 1}
                      line={line}
                      rows={mods.filter((t) => t.mod?.source === 'natural' && t.mod.side !== 'other')}
                      change={(a) =>
                        update({ wellOptions: item.wellOptions?.map((old, j) => (i === j ? a : old)) })
                      }
                    />
                  ))}
                  <label className="field">
                    Custo adicional para confirmar (ex)
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="Informe 0 se for gratuito"
                      value={item.wellFee ?? ''}
                      onChange={(e) =>
                        update({ wellFee: e.target.value === '' ? undefined : +e.target.value })
                      }
                    />
                  </label>
                </>
              )}
            </>
          )}
          {item.displayedProperties?.length ? (
            <p className="muted">Propriedades exibidas · {item.displayedProperties.join(' · ')}</p>
          ) : null}
          <details
            open={!!item.unresolved?.length || !!item.enchantments?.length || !!item.implicits?.length}
          >
            <summary>Implícitos, encantamentos e linhas em revisão</summary>
            <p className="muted">
              Use uma linha por efeito. Para corrigir uma linha desconhecida, copie-a para a categoria
              correspondente ou inclua o afixo abaixo. Remova-a da revisão e confira a contagem de afixos
              desconhecidos.
            </p>
            {(['enchantments', 'implicits', 'unresolved'] as const).map((key) => (
              <label key={key} className="field">
                {key === 'enchantments'
                  ? 'Encantamentos'
                  : key === 'implicits'
                    ? 'Implícitos'
                    : 'Origem desconhecida · revise e classifique as linhas abaixo'}
                <textarea
                  value={item[key]?.join('\n') ?? ''}
                  onChange={(e) => update({ [key]: e.target.value.split('\n') })}
                />
              </label>
            ))}
          </details>

          {item.unknownAffixes && (!item.desecration || item.desecration === 'none') ? (
            <label className="inline-field">
              <span>
                Afixos ainda desconhecidos
                <small>Reduza a contagem só depois de identificar as linhas e incluí-las abaixo.</small>
              </span>
              <input
                type="number"
                min={0}
                step={1}
                max={24}
                value={item.unknownAffixes}
                onChange={(e) => update({ unknownAffixes: +e.target.value })}
              />
            </label>
          ) : item.unknownAffixes ? (
            <Notice>
              Há {item.unknownAffixes} afixo(s) desconhecido(s). Confira o estado de Desecration e cole a
              peça novamente.
            </Notice>
          ) : null}
          {item.affixes.map((a, i) => {
            const target = mods.find((t) => t.id === a.id)
            const modify = (v: Partial<typeof a>) =>
              update({
                affixes: item.affixes.map((m, j) => (i === j ? { ...m, rolls: undefined, ...v } : m)),
              })
            return (
              <div key={i} className="affix">
                <div className="row">
                  <span>
                    {target?.name ?? a.id}
                    <small>{lineLabel(a, target?.mod?.side)}</small>
                    {a.rawText && <small>{a.rawText}</small>}
                  </span>
                  <Button
                    className="ml-auto"
                    variant="icon"
                    aria-label="Remover afixo"
                    onClick={() => update({ affixes: item.affixes.filter((_, j) => i !== j) })}
                  >
                    <X />
                  </Button>
                </div>
                <label className="field">
                  Origem do afixo
                  <select
                    value={a.origin ?? 'unknown'}
                    onChange={(e) => modify({ origin: e.target.value as typeof a.origin })}
                  >
                    {Object.entries(origins).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="fields three">
                  {a.values?.length ? (
                    a.values.map((value, index) => (
                      <label className="field" key={index}>
                        Valor {index + 1}
                        <input
                          type="number"
                          step="any"
                          value={value}
                          onChange={(e) =>
                            modify({
                              values: a.values?.map((v, j) => (j === index ? +e.target.value : v)),
                            })
                          }
                        />
                      </label>
                    ))
                  ) : (
                    <label className="field">
                      Valor
                      <input
                        type="number"
                        value={a.value ?? ''}
                        onChange={(e) =>
                          modify({
                            value: e.target.value ? +e.target.value : undefined,
                            values: undefined,
                          })
                        }
                      />
                    </label>
                  )}{' '}
                  <label className="field">
                    Tier
                    <select
                      value={a.tierId ?? ''}
                      onChange={(e) => {
                        const tt = target?.mod?.tiers.find((v) => v.id === e.target.value)
                        modify({ tierId: tt?.id, tier: tt?.tier ?? undefined })
                      }}
                    >
                      <option value="">Inferir</option>
                      {target?.mod?.tiers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.tier ? 'T' + m.tier : m.id} · {m.text}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!!a.fractured}
                      onChange={(e) => modify({ fractured: e.target.checked })}
                    />
                    Fraturado
                  </label>
                </div>
              </div>
            )
          })}
          {!!mods.length && item.rarity !== 'normal' && item.rarity !== 'unique' && (
            <div className="row">
              <ModifierSelect label="Adicionar afixo" rows={mods} value={selected} change={select} />
              <Button
                disabled={!mods.some((t) => t.id === selected)}
                variant="outline"
                onClick={() => {
                  update({ affixes: [...item.affixes, { id: selected }] })
                  select('')
                }}
              >
                <Plus />
                Incluir
              </Button>
            </div>
          )}
          {offer && (
            <label className="field">
              Preço da oferta em ex
              <input
                type="number"
                min={0}
                step="any"
                value={price}
                onChange={(e) => charge(e.target.value)}
              />
            </label>
          )}
          {parsed && !!(parsed.warnings.length || parsed.unresolved.length) && (
            <label className="check">
              <input type="checkbox" checked={reviewed} onChange={(e) => review(e.target.checked)} />
              Revisei as linhas e corrigi os valores do item.
            </label>
          )}
          <Button
            onClick={submit}
            disabled={
              busy ||
              incomplete ||
              !!(parsed && (parsed.warnings.length || parsed.unresolved.length) && !reviewed)
            }
          >
            <Check />
            {offer ? 'Adicionar oferta' : 'Usar este item'}
          </Button>
        </>
      )}
      {problem && <Notice danger>{problem}</Notice>}
    </div>
  )
}

export function Prices({
  market,
  prefs,
  extra,
  save,
  refresh,
  loading,
  inventory = false,
}: {
  market?: MarketSnapshot
  prefs: Inputs
  extra: PriceItem[]
  save: (p: Inputs) => void
  refresh: () => void
  loading: boolean
  inventory?: boolean
}) {
  const [q, search] = useState('')
  const [values, set] = useState(prefs)
  const [limit, more] = useState(50)
  const [only, filter] = useState(false)
  const quotes = market?.quotes ?? {}
  const list = new Map<string, string>()
  for (const r of extra) list.set(r.id, r.name)
  for (const k of [...Object.keys(values.prices), ...Object.keys(values.owned), ...Object.keys(quotes)])
    if (!list.has(k)) list.set(k, quotes[k]?.name ?? k)
  list.delete('well-confirmation')
  list.set('gold', 'Gold · Ouro para serviços')
  const visible = [...list].filter(
    ([k, name]) =>
      fold(name + ' ' + k).includes(fold(q)) &&
      (!only || values.prices[k] != null || values.owned[k] || extra.some((r) => r.id === k)),
  )
  function edit(k: string, field: keyof Inputs, v: string) {
    const copy = { ...values[field] }
    if (v === '') delete copy[k]
    else copy[k] = +v
    set({ ...values, [field]: copy })
  }
  const statuses: Record<string, string> = {
    unit: 'Unidade',
    estimated: 'Estimativa',
    unknown: 'Sem cotação',
    low_liquidity: 'Baixa liquidez',
    stale: 'Vencido',
    conflicting: 'Fontes divergentes',
  }
  return (
    <form
      className="flow"
      onSubmit={(e) => {
        e.preventDefault()
        save(values)
      }}
    >
      <div className="row">
        <p>
          {loading
            ? 'Consultando a liga…'
            : market?.updatedAt
              ? 'POE2 Scout · ' + time(market.updatedAt) + ' BRT'
              : 'Preços manuais'}
        </p>
        <Button variant="icon" aria-label="Atualizar cotações" type="button" onClick={refresh}>
          <RefreshCw />
        </Button>
      </div>
      {market?.warnings.map((w) => (
        <Notice key={w}>{w}</Notice>
      ))}
      <p className="muted">
        {inventory
          ? 'Informe quantas unidades você já tem. O cálculo desconta as unidades disponíveis.'
          : 'Substitua qualquer estimativa em ex. Deixe em branco para usar a cotação disponível. Zero significa custo informado de 0 ex.'}
      </p>
      <SearchBox value={q} onChange={search} placeholder="Buscar material ou base" />
      <label className="check">
        <input type="checkbox" checked={only} onChange={(e) => filter(e.target.checked)} />
        Somente itens do plano ou editados
      </label>
      <div className="price-list">
        <div className="price-row header">
          <span>Recurso</span>
          <span>Preço em ex</span>
          <span>Estoque</span>
        </div>
        {visible.slice(0, limit).map(([k, name]) => {
          const quote = quotes[k]
          return (
            <div key={k} className="price-row">
              <div>
                <Art small id={k} name={name} />
                <strong>{name}</strong>
                <small>
                  {quote
                    ? (statuses[quote.status] ?? '—') + ' · ' + ex(quote.ex)
                    : k === 'gold'
                      ? 'Somente estoque'
                      : 'Cotação manual'}
                </small>
              </div>
              <input
                type="number"
                min={0}
                max={1e9}
                step="any"
                disabled={k === 'exalted-orb' || k === 'gold'}
                aria-label={'Preço de ' + name}
                placeholder={quote?.ex != null ? String(+quote.ex.toFixed(5)) : '—'}
                value={values.prices[k] ?? ''}
                onChange={(e) => edit(k, 'prices', e.target.value)}
              />
              <input
                type="number"
                min={0}
                max={1e7}
                step={1}
                aria-label={'Estoque de ' + name}
                placeholder="0"
                value={values.owned[k] ?? ''}
                onChange={(e) => edit(k, 'owned', e.target.value)}
              />
            </div>
          )
        })}
        {!visible.length && <Empty>Sem resultados para a busca.</Empty>}
        {visible.length > limit && (
          <button type="button" className="textbtn" onClick={() => more(limit + 50)}>
            Carregar mais
          </button>
        )}
      </div>
      <Button type="submit">
        <Check />
        Salvar {inventory ? 'inventário' : 'preços'}
      </Button>
    </form>
  )
}

export function Offers({ form, set, close }: { form: Form; set: (v: Form) => void; close: () => void }) {
  const cat = useCatalog(form.classId, form.baseId)
  const [adding, add] = useState(false)
  if (adding)
    return (
      <ImportEditor
        form={form}
        base={cat.base}
        offer
        confirm={(item, price) => {
          set({
            ...form,
            baseId: form.baseId === item.baseId ? form.baseId : undefined,
            weightOverrides: form.baseId === item.baseId ? form.weightOverrides : undefined,
            recoverRegal: form.baseId === item.baseId ? form.recoverRegal : undefined,
            starts: [...(form.starts ?? []), { item, price: price! }],
          })
          add(false)
        }}
      />
    )
  return (
    <div className="flow">
      <p>
        Compare o custo de ofertas de bases prontas ou parcialmente modificadas com os demais pontos de
        partida.
      </p>
      {form.starts?.map((s, i) => (
        <div key={i} className="row">
          {s.item.rarity === 'unique' && s.item.name && s.item.name + ' · '}
          {cat.bases.find((b) => b.id === s.item.baseId)?.name} · {valueLabels[s.item.rarity]} ·{' '}
          {ex(s.price)}
          <Button
            className="ml-auto"
            variant="icon"
            aria-label="Remover oferta"
            onClick={() => set({ ...form, starts: form.starts?.filter((_, j) => j !== i) })}
          >
            <X />
          </Button>
        </div>
      ))}
      <Button variant="outline" onClick={() => add(true)}>
        <Plus />
        Adicionar oferta da categoria {className(form.classId)}
      </Button>
      <Button onClick={close}>Concluir</Button>
    </div>
  )
}

export function Trade({
  form,
  base,
  targets,
  item,
}: {
  form: Form
  base?: Base
  targets: Target[]
  item?: Item | null
}) {
  const input = {
    base: base?.name,
    uniqueName: item?.rarity === 'unique' ? item.name : undefined,
    allocation: item?.allocation,
    itemClass: form.classId,
    ilvl: item?.ilvl,
    maxIlvl: item?.ilvl,
    freePrefixes:
      item?.rarity === 'magic' &&
      !item.unknownAffixes &&
      !item.affixes.some((a) => targets.find((t) => t.id === a.id)?.mod?.side !== 'suffix')
        ? 1
        : undefined,
    freeSuffixes:
      item?.rarity === 'magic' &&
      !item.unknownAffixes &&
      !item.affixes.some((a) => targets.find((t) => t.id === a.id)?.mod?.side !== 'prefix')
        ? 1
        : undefined,
    rarity: item?.rarity,
    quality: item?.quality,
    sockets: item?.sockets,
    gemLevel: item?.gemLevel,
    mirrored: item?.mirrored ?? false,
    corrupted: item?.corrupted ?? false,
    modifiers: item?.affixes.map((a) => {
      const t = targets.find((v) => v.id === a.id)
      const tier = t?.mod?.tiers.find((v) => v.id === a.tierId)
      return {
        name: t?.mod?.name ?? a.id,
        min: a.value ?? tier?.min ?? undefined,
        max: a.value ?? tier?.max ?? undefined,
        fractured: !!a.fractured,
      }
    }),
  }
  const { data, error } = useQuery({
    queryKey: ['trade', input],
    queryFn: () =>
      api<{ filters: string[]; url: string | null; warnings: string[] }>('market/base-search', input),
  })
  return (
    <div className="flow">
      {error ? (
        <Notice danger>{error.message}</Notice>
      ) : !data ? (
        <p>Preparando filtros…</p>
      ) : (
        <>
          {data.filters.map((s, i) => (
            <div key={i}>{s}</div>
          ))}
          <Notice>{data.warnings.join(' ')}</Notice>
          {data.url && (
            <Button asChild>
              <a href={data.url} target="_blank" rel="noreferrer">
                <ExternalLink />
                Abrir Trade da liga
              </a>
            </Button>
          )}
        </>
      )}
    </div>
  )
}
export const baseInput = (b?: Base): PriceItem[] => (b ? [{ id: slug(b.name), name: b.name }] : [])

import { useEffect, useRef, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import {
  Check,
  Play,
  Bookmark,
  ShoppingBag,
  ShieldCheck,
  Coins,
  RotateCcw,
  ExternalLink,
  ArrowRight,
  ClipboardPaste,
  RefreshCw,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Trash2,
} from 'lucide-react'
import { advance, attemptCost, type Step, type Branch, type Row } from '@core/recipe-generator'
import { Button } from './ui/button'
import { WellStats } from './well-stats'
import { GoalState, Well } from './well'
import { BaseQuote, QuoteSummary } from './base-quote'
import { lineLabel, searchRows } from '@/lib/modifiers'
import { Attempt, RollDetails } from './natural'
import { Back, Heading, Notice, Empty, Art, SearchBox } from './common'
import { className, ex, percent, time, fmt, valueLabels, describe } from '@/lib/data'
import type { Session, Sheet, View, Target, Recipe, Item, RunInputs, Base, Coverage } from '@/lib/types'
import { usePlans } from '@/lib/store'

export const decisions = {
  success: 'Concluir',
  recover: 'Recuperar',
  restart: 'Recomeçar',
  continue: 'Continuar',
  stop: 'Parar',
}
const statusText = {
  observation: 'Observação necessária',
  evaluated: 'Avaliada',
  rule: 'Restrição',
  'missing-data': 'Dados pendentes',
  'missing-price': 'Sem preço',
  limit: 'Busca limitada',
  access: 'Acesso pendente',
}
const total = (s: Session) =>
  s.logs.some((l) => l.cost === null) ? null : s.logs.reduce((n, l) => n + (l.cost ?? 0), 0)
const titleFor = (r: Recipe) =>
  r.steps.length
    ? (r.steps.find((s) => s.actionId.startsWith('buy-'))?.resources[0]?.name ?? r.steps[0]!.name)
    : 'Alvo já atingido'
type ResultProps = {
  s: Session
  targets: Target[]
  go: (v: View) => void
  update: (s: Session) => void
  show: (k: Sheet) => void
  run: (prefs?: RunInputs) => void
  save: () => void
  begin: () => void
  record: (step: Step, b: Branch, cost: number) => void
}
function Instruction({
  step,
  buttons,
  quote,
}: {
  step: Step
  buttons?: React.ReactNode
  quote?: React.ReactNode
}) {
  const buying = step.actionId.startsWith('buy-')
  const source = step.source.split(/\s+•\s+/)
  return (
    <div className="instruction">
      <div className="row">
        <span className="index">{step.id}</span>
        <h3 tabIndex={-1} data-current-step={buttons ? step.id : undefined}>
          {step.name}
        </h3>
        <span className="ml-auto price">{ex(step.cost)}</span>
      </div>
      {step.requirements.length > 0 && (
        <div className="requires">
          {step.requirements.map((r, i) => (
            <p key={i}>{r}</p>
          ))}
        </div>
      )}
      <div className="row wrap-row">
        {step.resources.map((r) => (
          <span key={r.id} className="ingredient">
            <Art id={buying ? artId(step.outcomes[0]?.after) : r.id} name={r.name} small />
            {r.quantity} × {r.name}
          </span>
        ))}
      </div>
      <ol>
        {step.instructions.map((v, i) => (
          <li key={i}>{v}</li>
        ))}
      </ol>
      {quote}
      <RollDetails step={step} />
      {step.warnings.map((w, i) => (
        <Notice key={i}>{w}</Notice>
      ))}
      {buttons ??
        step.outcomes.map((o) => (
          <div className="branch" key={o.id}>
            <span>
              {buying
                ? step.resources[0]?.owned
                  ? 'Em estoque'
                  : 'Compra pendente'
                : o.after?.desecration === 'hidden'
                  ? 'Confirmar linha oculta'
                  : step.pause
                    ? 'Chance desconhecida'
                    : percent(o.p)}{' '}
              · {buying ? step.resources[0]?.name : o.label}
              {o.additional ? ' · +' + ex(o.additional) : ''}
            </span>
            <span>
              {decisions[o.decision]}
              {o.nextStepId ? ' → ' + o.nextStepId : ''}
            </span>
          </div>
        ))}
      {source.map((link, i) =>
        /^https?:\/\/\S+$/.test(link) ? (
          <a className="textbtn source" target="_blank" rel="noreferrer" key={i} href={link}>
            Fonte {source.length > 1 ? i + 1 : ''}
            <ExternalLink />
          </a>
        ) : (
          <small key={i}>{link}</small>
        ),
      )}
    </div>
  )
}
function artId(item?: Item | null) {
  return item && item.rarity !== 'unique' ? item.baseId : ''
}

function AttemptSummary({ r }: { r: Recipe }) {
  const cost = r.attempt ?? attemptCost(r.steps)
  const amount = (v: number | null) => (v == null ? 'Em aberto' : ex(v))
  return (
    <details open className="flow">
      <summary>
        {r.guided === 'roll'
          ? 'Até conferir a nova linha'
          : r.guided
            ? 'Até a revelação no Well'
            : 'Uma execução até a primeira decisão ou resultado aleatório'}
      </summary>
      <div className="row">
        Aquisição após estoque <strong className="ml-auto">{amount(cost.acquisition)}</strong>
      </div>
      <div className="row">
        Materiais após estoque <strong className="ml-auto">{amount(cost.materials)}</strong>
      </div>
      <div className="row">
        Subtotal conhecido <strong className="ml-auto">{ex(cost.known)}</strong>
      </div>
      <div className="row">
        Total antes do estoque <strong className="ml-auto">{amount(cost.gross)}</strong>
      </div>
      <div className="row">
        Gasto adicional <strong className="ml-auto">{amount(cost.additional)}</strong>
      </div>
      {cost.known > r.budget && (
        <Notice danger>O subtotal conhecido supera o saldo de {ex(r.budget)}.</Notice>
      )}
    </details>
  )
}
function canBegin(r: Recipe) {
  if (r.objective === 'cost') return true
  return r.priced && (!r.guided || r.knownMinimum <= r.budget)
}
function Metrics({ r, s }: { r: Recipe; s: Session }) {
  if (r.guided === 'roll')
    return (
      <Notice>
        Chance desconhecida. Faltam pesos para comparar o sorteio. Após aplicar a moeda, reimporte o item
        para reavaliar as metas e o saldo.
      </Notice>
    )
  if (r.guided)
    return (
      <Notice>
        Alternativa guiada com chance desconhecida no modelo do jogo. O Omen direciona o lado. Confira as
        três opções e o custo no Well. A amostra pessoal estima apenas a primeira oferta.
      </Notice>
    )
  const m = r.metrics
  if (!m && r.objective === 'chance' && r.knownMinimum > r.budget)
    return (
      <Notice danger>
        Só os insumos iniciais com cotação custam {ex(r.knownMinimum)}. Reveja o orçamento ou informe o
        estoque disponível.
      </Notice>
    )
  if (!m)
    return (
      <Notice>
        Prévia sem comparação econômica. Informe os preços pendentes ou as unidades que já tem.
      </Notice>
    )
  const end = Math.max(m.effectiveBudget, m.curve.at(-1)?.budget ?? 0)
  const data = [...m.curve]
  if (data.length && data.at(-1)!.budget < end)
    data.push({ budget: end, probability: data.at(-1)!.probability })
  return (
    <div className="flow">
      {r.steps.some(
        (x) => !x.roll && x.outcomes.length > 1 && x.outcomes.some((o) => o.after?.twiceCorrupted),
      ) && (
        <Notice>
          Estimativa comunitária. A chance de sobrevivência na dupla corrupção não prevê os efeitos do
          item resultante.
        </Notice>
      )}
      <div className="metrics">
        <div>
          <small>
            {r.objective === 'chance' ? 'Gasto médio até a parada' : 'Custo médio até o acerto'}
          </small>
          <strong>{ex(m.expectedCost)}</strong>
        </div>
        <div>
          <small>Chance com {ex(m.effectiveBudget)}</small>
          <strong>{percent(m.probability)}</strong>
        </div>
        <div>
          <small>Valor econômico médio</small>
          <strong>{ex(r.economicCost)}</strong>
        </div>
      </div>
      <p className="muted">
        {r.objective === 'cost'
          ? 'O custo médio inclui as tentativas até o sucesso. O orçamento só serve para medir a chance.'
          : 'O gasto médio inclui as execuções que terminam sem sucesso. O saldo limita os próximos passos.'}{' '}
        O valor econômico inclui o estoque consumido.
      </p>
      {data.length > 1 && (
        <div>
          <h3>Chance por orçamento</h3>
          <div className="chart">
            <ResponsiveContainer width="100%" height={190} minWidth={1}>
              <LineChart data={data} margin={{ top: 14, right: 25, bottom: 0, left: -6 }}>
                <CartesianGrid vertical={false} stroke="#29333b" />
                <XAxis
                  type="number"
                  domain={[0, 'dataMax']}
                  dataKey="budget"
                  tickFormatter={(v) => fmt(+v, 2) + ' ex'}
                  stroke="#8d989f"
                  fontSize={11}
                />
                <YAxis
                  domain={[0, 1]}
                  tickFormatter={(v) => percent(+v)}
                  stroke="#8d989f"
                  fontSize={11}
                />
                <Tooltip
                  labelFormatter={(v) => ex(Number(v))}
                  formatter={(v) => [percent(Number(v)), 'Chance']}
                  contentStyle={{ background: '#11171d', borderColor: '#5b4932' }}
                />
                <Line
                  type="stepAfter"
                  dataKey="probability"
                  dot={false}
                  stroke="#dfb774"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      <details>
        <summary>Distribuição dos gastos</summary>
        <div className="row wrap-row">
          {Object.entries(m.percentiles).map(([k, v]) => (
            <span className="ingredient" key={k}>
              {k.toUpperCase()} · {v === null ? 'fora do cálculo' : ex(v)}
            </span>
          ))}
        </div>
        <p>Desvio padrão · {m.stdDev === null ? 'não calculado' : ex(m.stdDev)}</p>
        {r.conditionalCost != null && r.conditionalCost > 0 && (
          <p>Taxas condicionais médias · {ex(r.conditionalCost)}</p>
        )}
        <p className="muted">
          {m.optimal
            ? 'Ótimo para o objetivo dentro do grafo avaliado.'
            : 'Alternativa no espaço avaliado.'}{' '}
          As contas usam os preços da sessão {s.marketTime ? 'de ' + time(s.marketTime) + ' BRT' : ''} e
          os ajustes manuais.
        </p>
      </details>
    </div>
  )
}
function Missing({
  recipe,
  s,
  run,
  show,
}: Pick<ResultProps, 's' | 'run' | 'show'> & { recipe?: Recipe }) {
  const [vals, input] = useState<Record<string, string>>({})
  const prefs = { prices: s.manual, owned: s.owned }
  const relevant = recipe?.shopping.filter((r) => r.additional === null) ?? []
  if (!relevant.length || s.step !== undefined || s.completed) return null
  if (recipe?.objective === 'chance' && recipe.knownMinimum > recipe.budget)
    return (
      <Button variant="outline" onClick={() => show('inventory')}>
        Revisar preços e estoque
      </Button>
    )
  return (
    <form
      className="flow missing"
      onSubmit={(e) => {
        e.preventDefault()
        const prices = { ...prefs.prices }
        for (const r of relevant) if (vals[r.id]) prices[r.id] = Number(vals[r.id])
        run({ prices, owned: prefs.owned })
      }}
    >
      {relevant.map((row) => (
        <label key={row.id} className="inline-field">
          <span>
            {row.name}
            <small>Preço por unidade em ex</small>
          </span>
          <input
            type="number"
            required
            min={0}
            max={1e9}
            step="any"
            aria-label={'Preço de ' + row.name}
            placeholder="ex"
            value={vals[row.id] ?? ''}
            onChange={(e) => input({ ...vals, [row.id]: e.target.value })}
          />
        </label>
      ))}
      <div className="row wrap-row">
        <Button type="submit">
          <RefreshCw />
          Recalcular
        </Button>
        <Button type="button" variant="outline" onClick={() => show('inventory')}>
          Já tenho materiais
        </Button>
        {s.form.classId && (
          <button type="button" className="textbtn" onClick={() => show('trade')}>
            Filtros do Trade <ExternalLink />
          </button>
        )}
      </div>
    </form>
  )
}
function shoppingUse(row: Row, steps: Step[]) {
  const ids = row.stepIds
  const range =
    ids.length > 2 && ids.every((id, i) => Number(id) === Number(ids[0]) + i)
      ? ids[0] + '–' + ids.at(-1)
      : ids.join(', ')
  const recovery =
    row.conditional &&
    steps.some(
      (step) =>
        step.roll?.recovery &&
        ids.every((id) =>
          step.outcomes.some((o) => o.after && o.decision === 'continue' && o.nextStepId === id),
        ),
    )
  if (recovery) return 'Recuperação · ' + (ids.length > 1 ? 'Uma das etapas ' : 'Etapa ') + range
  const use = row.conditional ? 'Uso condicional' : 'Para iniciar · ' + row.initial
  return use + (ids.length > 1 ? ' · Etapas ' : ' · Etapa ') + range
}
function resourceArt(r: Recipe, row: Row) {
  const step = r.steps.find(
    (s) => s.actionId.startsWith('buy-') && s.resources.some((v) => v.id === row.id),
  )
  return step ? artId(step.outcomes[0]?.after) : row.id
}
function Shopping({ s, update, go, begin, show, run }: ResultProps) {
  const r = s.plan!.recipes[s.index]!
  return (
    <>
      <Back label="Voltar à estratégia" onClick={() => go('result')} />
      <div className="hero">
        <div>
          <h1 tabIndex={-1}>Lista de compras</h1>
          <p>
            {s.title} · {s.checked.length} de {r.shopping.length} conferidos
          </p>
        </div>
        <Button variant="outline" onClick={() => show('trade')}>
          Filtros do Trade
          <ExternalLink />
        </Button>
      </div>
      <div className="panel padded flow">
        {r.shopping.map((row) => (
          <div className="purchase" key={row.id}>
            <label className="check">
              <input
                type="checkbox"
                checked={s.checked.includes(row.id)}
                onChange={(e) =>
                  update({
                    ...s,
                    checked: e.target.checked
                      ? [...s.checked, row.id]
                      : s.checked.filter((id) => id !== row.id),
                  })
                }
              />
              <Art id={resourceArt(r, row)} small name={row.name} />
              <span>
                {row.name}
                <small>
                  {shoppingUse(row, r.steps)} · Em estoque {row.owned}
                </small>
                {row.extra > 1e-9 && <small>Compra condicional média · {fmt(row.extra, 3)} un.</small>}
              </span>
            </label>
            <div>
              <span>Consumo médio {fmt(row.expected, 3)}</span>
              <small>{row.id === 'gold' ? 'Ouro do inventário' : ex(row.price) + ' por unidade'}</small>
            </div>
            <strong>{ex(row.additional)}</strong>
          </div>
        ))}
        <div className="row">
          {r.guided ? 'Gasto até a pausa' : 'Gasto adicional médio'}
          <strong className="ml-auto">
            {ex(r.guided ? r.attempt?.additional : r.metrics?.expectedCost)}
          </strong>
        </div>
        <p className="muted">
          A lista serve para conferir as compras. Registre o gasto na etapa em que usar cada material. O
          estoque só é descontado uma vez.
        </p>
        <Missing recipe={r} {...{ s, run, show }} />
        <div className="row wrap-row">
          <Button onClick={begin} disabled={!canBegin(r)}>
            <Play />
            Iniciar tutorial
          </Button>
          <button className="textbtn" onClick={() => show('market')}>
            Ajustar preços e estoque
          </button>
        </div>
      </div>
    </>
  )
}
export function Current({
  item,
  bases,
  targets,
}: {
  item?: Item | null
  bases: Base[]
  targets: Target[]
}) {
  if (!item) return <p>Sem item em mãos</p>
  if (item.reshaped)
    return (
      <div className="current">
        <h3>Gema bruta</h3>
        <p>{item.reshaped}</p>
      </div>
    )
  if (item.recovered)
    return (
      <div className="current">
        <h3>Peça destruída</h3>
        <p>Componentes recuperados · {item.recovered.join(', ')}</p>
      </div>
    )
  return (
    <div className="current">
      <div className="row">
        <Art selected id={artId(item)} name={bases.find((b) => b.id === item.baseId)?.name} small />
        <b>{bases.find((b) => b.id === item.baseId)?.name ?? item.name ?? className(item.classId)}</b>
      </div>
      <p>
        {[
          item.classId.includes('Gem') ? 'Gema' : valueLabels[item.rarity],
          item.ilvl && 'iLvl ' + item.ilvl,
          item.sockets != null && item.sockets + (item.sockets === 1 ? ' encaixe' : ' encaixes'),
          item.quality != null && item.quality + '% de qualidade',
          item.qualityType && 'Catalyst ' + item.qualityType,
          item.desecration && valueLabels[item.desecration],
          !!item.unknownAffixes &&
            item.desecration !== 'hidden' &&
            item.unknownAffixes + ' afixo(s) a identificar',
          item.identification === 'inspect'
            ? 'Identificado · conferir afixos'
            : item.identification === 'unidentified' && 'Não identificado',
          item.sanctified && 'Santificado',
          item.fractured && 'Fraturado',
          item.gemLevel && 'Nível ' + item.gemLevel,
          item.allocation,
          item.twiceCorrupted ? 'Dupla corrupção' : item.corrupted && 'Corrompido',
          item.mirrored && 'Espelhado',
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {item.implicits?.map((v, i) => (
        <p key={'implicit' + i}>Implícito · {v}</p>
      ))}
      {item.enchantments?.map((v, i) => (
        <p key={'enchant' + i}>Encantamento · {v}</p>
      ))}
      {item.socketed?.map((v, i) => (
        <p key={'socket' + i}>Encaixe · {v}</p>
      ))}
      {item.unresolved?.map((v, i) => (
        <p key={'unknown' + i}>Não identificado · {v}</p>
      ))}
      {item.affixes.map((v, i) => {
        const t = targets.find((t) => t.id === v.id)
        return (
          <p key={i}>
            <small>{lineLabel(v, t?.mod?.side)}</small>
            {!!v.values?.length && <small>Valores observados · {v.values.join(' / ')}</small>}
            {v.value != null
              ? (t?.mod?.name ?? v.id).replace('#', String(v.value))
              : v.rolls
                ? (t?.name ?? v.id) +
                  ' · ' +
                  v.rolls
                    .map((r) => {
                      const tier = t?.mod?.tiers.find((x) => x.id === r.tierId)
                      return r.min == null
                        ? (tier?.text ?? r.tierId)
                        : r.min === r.max
                          ? String(r.min)
                          : r.min + '–' + r.max
                    })
                    .join(' ou ')
                : (t?.mod?.tiers.find((x) => x.id === v.tierId)?.text ?? t?.name ?? v.id)}
          </p>
        )
      })}
    </div>
  )
}
function nextAction(recipe: Recipe, step: Step, outcome: Branch, remaining: number, cost: string) {
  // A referência da receita descreve a primeira visita. Uma volta pode ter menos saldo.
  if (recipe.objective === 'chance') {
    if (cost === '' || +cost < 0) return 'Informe o gasto'
    if (+cost + outcome.additional > remaining + 1e-10) return 'Saldo insuficiente'
    if (step.cost !== +cost && !outcome.complete) return 'Recalcular com o novo gasto'
    try {
      return decisionText(advance(recipe, step.id, outcome.id, remaining))
    } catch {
      return 'Confira o saldo e replaneje'
    }
  }
  return decisionText(outcome)
}
function decisionText({ decision, nextStepId }: Pick<Branch, 'decision' | 'nextStepId'>) {
  return decisions[decision] + (nextStepId ? ' → etapa ' + nextStepId : '')
}
function Observe({
  step,
  recipe,
  remaining,
  record,
  show,
}: {
  step: Step
  recipe: Recipe
  remaining: number
  record: ResultProps['record']
  show: ResultProps['show']
}) {
  const [cost, set] = useState(step.cost?.toString() ?? '')
  const [confirmed, confirm] = useState(false)
  const [filter, search] = useState('')
  const outcomes = searchRows(step.outcomes, filter, (o) => [o.label])
  const multiple = step.outcomes.length > 1
  return (
    <Instruction
      step={step}
      buttons={
        <div className="flow">
          <label className="inline-field">
            Gasto efetivo da ação em ex
            <input
              type="number"
              min={0}
              step="any"
              aria-label="Gasto efetivo"
              value={cost}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          {step.actionId === 'orb-of-extraction' && (
            <label className="check">
              <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
              Conferi a destruição da peça e o retorno de todos os componentes.
            </label>
          )}
          {step.outcomes.length > 6 && (
            <div>
              <label className="field">
                Filtrar resultado observado
                <input
                  type="search"
                  value={filter}
                  onChange={(e) => search(e.target.value)}
                  placeholder="Digite uma parte do novo afixo"
                />
              </label>
              <small role="status">
                {outcomes.length
                  ? outcomes.length + ' de ' + step.outcomes.length + ' resultados'
                  : 'Nenhum resultado encontrado. Limpe o filtro ou informe outro resultado.'}
              </small>
            </div>
          )}
          {outcomes.map((o) => (
            <Button
              key={o.id}
              variant={multiple ? 'outline' : 'default'}
              className={multiple ? 'observed-result' : undefined}
              disabled={
                cost === '' || +cost < 0 || (step.actionId === 'orb-of-extraction' && !confirmed)
              }
              onClick={() => record(step, o, +cost)}
            >
              {multiple ? <ChevronRight /> : <Check />}
              <span>
                {o.label} ·{' '}
                {step.actionId.startsWith('buy-')
                  ? 'Confirmar posse'
                  : o.after?.desecration === 'hidden'
                    ? 'Ir ao Well of Souls'
                    : step.pause
                      ? 'Confirmar aplicação'
                      : percent(o.p)}
                {o.additional ? ' + ' + ex(o.additional) : ''}
                {multiple && <small>{nextAction(recipe, step, o, remaining, cost)}</small>}
              </span>
            </Button>
          ))}
          <button className="textbtn" onClick={() => show('replan')}>
            <ClipboardPaste />
            Outro resultado ou item diferente
          </button>
        </div>
      }
    />
  )
}
function Assistant({ s, go, show, record, targets, update }: ResultProps) {
  const r = s.plan!.recipes[s.index]
  const step = r?.steps.find((t) => t.id === s.step)
  const state = useRef<HTMLHeadingElement>(null)
  return (
    <>
      <Back label="Ver estratégia" onClick={() => go('result')} />
      <div className="hero">
        <div>
          <h1 tabIndex={-1}>
            {s.completed ? 'Alvo atingido' : step ? 'Assistente de craft' : 'Execução pausada'}
          </h1>
          <p>{s.title} · Sessão salva neste navegador</p>
        </div>
        <div className="row wrap-row">
          <Button variant="outline" onClick={() => show('log')}>
            Ver gastos
          </Button>
          {step && (
            <Button className="item-shortcut" variant="outline" onClick={() => state.current?.focus()}>
              Item e saldo
            </Button>
          )}
        </div>
      </div>
      <div className="layout">
        <div className="panel padded flow">
          {s.completed ? (
            <>
              <ShieldCheck className="success" />
              <h2>Todos os requisitos foram atendidos.</h2>
              <p>Gasto registrado de {ex(total(s))}. Nenhuma compra adicional é necessária.</p>
              <Button onClick={() => go('planner')}>Voltar ao planejador</Button>
            </>
          ) : s.current?.desecration === 'hidden' || s.current?.desecration === 'offered' ? (
            <Well {...{ s, targets, update }} />
          ) : step && r ? (
            <Observe
              key={s.logs.length + step.id}
              recipe={r}
              remaining={s.remaining}
              {...{ step, record, show }}
            />
          ) : (
            <>
              <Notice>
                {r?.guided === 'roll'
                  ? 'Importe a peça com a nova linha para conferir as metas. O gasto já foi registrado.'
                  : s.current?.desecration === 'revealed'
                    ? 'A escolha foi registrada. Algumas metas continuam pendentes. Replaneje com a peça revelada e o saldo atual.'
                    : 'O plano terminou sem outra ação disponível neste estado. Confira o saldo e o item antes de continuar.'}
              </Notice>
              <Button onClick={() => show('replan')}>Replanejar</Button>
            </>
          )}
        </div>
        <aside className="panel padded flow">
          <h2 ref={state} tabIndex={-1}>
            Estado atual
          </h2>
          <Current item={s.current} bases={s.plan!.bases} targets={targets} />
          {s.logs.length > 0 && <p>Última ação · {s.logs.at(-1)?.observed}</p>}
          <GoalState s={s} targets={targets} matches={s.matches} />
          <div className="row">
            Já gasto <b className="ml-auto">{ex(total(s))}</b>
          </div>
          <div className="row">
            {s.form.objective === 'chance' ? 'Saldo disponível' : 'Referência restante'}
            <b className="ml-auto">{ex(s.remaining)}</b>
          </div>
          {!s.completed && (
            <Button variant="outline" onClick={() => show('replan')}>
              <RotateCcw />
              Replanejar
            </Button>
          )}
          {step && (
            <Button
              className="item-shortcut"
              variant="outline"
              onClick={() => document.querySelector<HTMLElement>('[data-current-step]')?.focus()}
            >
              Voltar à etapa {step.id}
            </Button>
          )}
        </aside>
      </div>
    </>
  )
}
export function Results(props: ResultProps) {
  const { s, show, save, begin, update, go, run, targets } = props
  const p = s.plan!
  const r = p.recipes[s.index]
  const wellPending =
    !r &&
    !p.errors.length &&
    (s.current?.desecration === 'hidden' || s.current?.desecration === 'offered')
  const disabledRolls =
    !r &&
    s.form.naturalRolls === false &&
    s.form.goals.some(
      (g) => g.mode === 'required' && targets.find((t) => t.id === g.id)?.mod?.source === 'natural',
    )
  const selectedItem = r?.steps[0]?.outcomes[0]?.after ?? r?.initial
  const selectedBase = p.bases.find((b) => b.id === selectedItem?.baseId)
  const estimates = { ...p.baseQuotes, ...s.estimates }
  function quote(step: Step) {
    if (
      s.step !== undefined ||
      !step.actionId.startsWith('buy-') ||
      step.actionId.startsWith('buy-offer-')
    )
      return null
    return (
      <BaseQuote
        key={r?.id + ':' + step.id}
        step={step}
        applied={estimates[step.resources[0]!.id]}
        onEstimate={(id, next) => {
          const prices = { ...s.manual }
          delete prices[id]
          run({ prices, owned: s.owned, estimates: { [id]: next } })
        }}
        onQuote={(id, price, count) => {
          const prices = { ...s.manual }
          if (price === undefined) delete prices[id]
          else prices[id] = price
          run({ prices, owned: { ...s.owned, [id]: count ? Math.max(count, s.owned[id] ?? 0) : 0 } })
        }}
      />
    )
  }
  const incomplete = p.audit.filter((a) => a.status === 'missing-data' || a.status === 'limit')
  return (
    <>
      <Back label="Editar objetivo" onClick={() => go('planner')} />
      <div className="hero">
        <div>
          <h1 tabIndex={-1}>
            {!r
              ? 'Análise de viabilidade'
              : !r.steps.length
                ? 'Alvo atingido'
                : r.priced
                  ? 'Estratégia de craft'
                  : 'Prévia da estratégia'}
          </h1>
          <p>
            {s.title} · {s.form.objective === 'cost' ? 'Menor custo médio' : 'Maior chance de acerto'} ·{' '}
            {ex(s.form.budget)}
          </p>
        </div>
        <Button variant="outline" onClick={save}>
          <Bookmark />
          Salvar plano
        </Button>
      </div>
      <div className="layout">
        <div className="flow">
          {!!p.errors.length && <Notice danger>{p.errors.join(' ')}</Notice>}
          {wellPending && (
            <div className="panel padded flow">
              <h2>Decisão pendente no Well of Souls</h2>
              <p>A linha já ocupa uma vaga. Confira as opções antes de prosseguir.</p>
              <Button
                onClick={() => {
                  update({ ...s, step: null })
                  go('assistant')
                }}
              >
                Continuar no Well of Souls
              </Button>
            </div>
          )}
          {!r && !wellPending && (
            <div className="panel padded flow">
              <h2>Nenhuma estratégia calculada</h2>
              {p.warnings.map((w, i) => (
                <Notice key={i}>
                  {w.startsWith('Nenhuma política com sucesso quase certo')
                    ? 'Nenhuma das estratégias avaliadas permite estimar um custo médio até o acerto.'
                    : w}
                </Notice>
              ))}
              {disabledRolls ? (
                <p>
                  Em <b>Alterar item</b>, abra <b>Rolagens naturais</b> e ative as estimativas para
                  incluir tentativas de adicionar afixos. Você também pode importar uma base com os
                  afixos desejados.
                </p>
              ) : (
                <p>
                  Revise os requisitos ou tente uma base preparada. Confira os preços e o saldo
                  disponível.
                </p>
              )}
              <div className="row wrap-row">
                <Button variant={disabledRolls ? 'default' : 'outline'} onClick={() => go('planner')}>
                  Alterar item
                </Button>
                <Button variant={disabledRolls ? 'outline' : 'default'} onClick={() => show('market')}>
                  Ver preços
                </Button>
                {s.logs.length > 0 && (
                  <Button variant="outline" onClick={() => show('replan')}>
                    Replanejar com o saldo
                  </Button>
                )}
              </div>
            </div>
          )}
          {r && !r.steps.length && (
            <div className="panel padded flow">
              <ShieldCheck className="success" />
              <h2>O item já atende ao objetivo.</h2>
              <p>Gasto adicional de 0 ex. Você pode encerrar o craft sem novas compras.</p>
            </div>
          )}
          {r && !!r.steps.length && (
            <>
              {p.recipes.length > 1 && (
                <div className="panel padded flow">
                  <h2>Comparar estratégias</h2>
                  {p.recipes.map((v, i) => (
                    <button
                      key={v.id}
                      aria-pressed={s.index === i}
                      onClick={() => update({ ...s, index: i, checked: [], step: undefined })}
                      disabled={s.step !== undefined || !!s.completed}
                      className={'option strategy ' + (s.index === i ? 'selected' : '')}
                    >
                      <span>
                        {v.guided === 'roll'
                          ? 'Rolagem natural · Chance desconhecida'
                          : v.guided
                            ? 'Well of Souls · Revelação guiada'
                            : titleFor(v)}
                        <small>
                          {[
                            ...new Set(
                              v.steps.filter((s) => !s.actionId.startsWith('buy-')).map((s) => s.name),
                            ),
                          ]
                            .slice(0, 4)
                            .join(' · ')}
                        </small>
                        <small>
                          {v.shopping.length} insumos ·{' '}
                          {v.guided
                            ? 'pausa para observação'
                            : v.steps.some((s) => s.roll?.recovery)
                              ? 'com recuperação'
                              : v.steps.some((s) => s.outcomes.length > 1)
                                ? 'com risco de reinício'
                                : 'sem bifurcações'}
                        </small>
                      </span>
                      <b className="ml-auto">
                        {v.guided
                          ? ex(v.attempt?.additional) +
                            (v.guided === 'roll' ? ' até conferir' : ' até revelar')
                          : ex(v.metrics?.expectedCost)}
                        {v.metrics && (
                          <small>
                            {percent(v.metrics.probability)} com {ex(v.metrics.effectiveBudget)}
                          </small>
                        )}
                        {!v.metrics && v.firstAttempt != null && (
                          <small>{percent(v.firstAttempt)} na 1ª peça</small>
                        )}
                      </b>
                    </button>
                  ))}
                </div>
              )}
              {r.optionalTotal > 0 && (
                <p>
                  Condições desejáveis garantidas nos resultados de sucesso · {r.optionalHits} de{' '}
                  {r.optionalTotal}
                </p>
              )}
              <div className="panel padded flow">
                <h2>
                  {r.guided === 'roll'
                    ? 'Rolagem natural'
                    : r.guided
                      ? 'Well of Souls'
                      : r.priced
                        ? 'Custos e probabilidade'
                        : 'Completar cotações'}
                </h2>
                <AttemptSummary r={r} />
                {r.shopping.map(
                  ({ id }) => estimates[id] && <QuoteSummary key={id} quote={estimates[id]} />,
                )}
                <Attempt recipe={r} />
                <Metrics r={r} s={s} />
                {r.guided === 'well' && <WellStats s={s} />}
                <Missing recipe={r} {...{ s, run, show }} />
              </div>
            </>
          )}
        </div>
        <aside className="flow">
          <div className="panel padded flow">
            <div className="row">
              <Art small selected id={artId(selectedItem)} name={selectedBase?.name} />
              <h2>{selectedBase?.name ?? s.title}</h2>
            </div>
            {s.form.goals.map((g, i) => {
              const t = targets.find((v) => v.id === g.id)
              return (
                <div key={i} className="row">
                  {t?.name}
                  <b className="ml-auto">{describe(g, t)}</b>
                </div>
              )
            })}
            {p.minimumLevel != null && (
              <p>
                iLvl mínimo {p.minimumLevel} · recomendado{' '}
                {selectedItem?.ilvl ?? p.recommendedLevel ?? '—'}
              </p>
            )}
            {!!s.logs.length && (
              <div className="row">
                <span>Gasto registrado · {ex(total(s))}</span>
                <button className="textbtn ml-auto" onClick={() => show('log')}>
                  Ver gastos
                </button>
              </div>
            )}
            {r && r.steps.length > 0 && (
              <>
                <Button variant="outline" onClick={() => go('shopping')}>
                  <ShoppingBag />
                  Lista de compras · {r.shopping.length}
                </Button>
                <Button onClick={begin} disabled={!canBegin(r)}>
                  <Play />
                  {s.completed
                    ? 'Ver conclusão'
                    : s.step !== undefined
                      ? 'Retomar sessão'
                      : 'Iniciar tutorial'}
                </Button>
                {s.step === undefined ? (
                  <button className="textbtn" onClick={() => show('market')}>
                    <Coins />
                    Preços e inventário
                  </button>
                ) : (
                  !s.completed && (
                    <button className="textbtn" onClick={() => show('replan')}>
                      <RotateCcw />
                      Replanejar
                    </button>
                  )
                )}
              </>
            )}
          </div>
          {r && r.steps.length > 0 && (
            <>
              <Notice>
                {r.guided === 'roll'
                  ? 'Chance desconhecida. Confira a peça após a aplicação.'
                  : r.guided
                    ? 'Chance desconhecida. A decisão depende das ofertas reais.'
                    : r.priced
                      ? 'Comparação limitada às ações validadas com preço ou estoque.'
                      : 'Faltam preços para comparar custos e orçamento.'}{' '}
                {p.warnings
                  .filter((w) => /peso|estima|limita/i.test(w))
                  .slice(0, 3)
                  .join(' ')}
              </Notice>
              <small>
                Preços{' '}
                {s.marketTime ? 'do POE2 Scout · ' + time(s.marketTime) + ' BRT' : 'informados no plano'}{' '}
                · {Object.keys(s.manual).length} ajustes manuais
              </small>
            </>
          )}
        </aside>
        <div className="flow">
          {r && r.steps.length > 0 && (
            <div className="panel padded flow">
              <Heading>Passo a passo</Heading>
              {r.steps.length > 5 && (
                <p className="muted">
                  Siga o número indicado pelo resultado. Cada ramo leva a uma etapa diferente.
                </p>
              )}
              {r.steps.map((step, i) =>
                r.steps.length > 5 && i > 1 ? (
                  <details key={step.id} className="branch-step">
                    <summary>
                      Etapa {step.id} · {step.name} · {ex(step.cost)}
                    </summary>
                    <Instruction step={step} quote={quote(step)} />
                  </details>
                ) : (
                  <Instruction key={step.id} step={step} quote={quote(step)} />
                ),
              )}
            </div>
          )}
          <details className="panel padded audit">
            <summary>Dados e limites da busca · {p.states} estados</summary>
            <p>
              Patch {p.patch} · {p.league} · {p.statesEvaluated} avaliações do solver.
            </p>
            <p>
              {incomplete.length} restrições de dados ou de busca. {p.missingPrices.length} preços
              ausentes entre as alternativas. Apenas as opções calculáveis entram na classificação.
            </p>
            {p.warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
            {p.audit.map((a, i) => (
              <div key={i}>
                <strong>
                  {a.family} · {statusText[a.status]}
                </strong>
                <p>
                  {a.action} {a.reason}
                </p>
              </div>
            ))}
          </details>
        </div>
      </div>
    </>
  )
}
export function Route(props: ResultProps & { view: View; busy: boolean }) {
  const { view, s, busy } = props
  const screen = [view, s.plan?.recipes[0]?.id ?? s.id, !!s.completed, s.step === null].join('/')
  const lastFocus = useRef('')
  useEffect(() => {
    // Aguarde o fechamento do diálogo sem roubar o foco ao cancelar um recálculo.
    if (busy || screen === lastFocus.current) return
    const frame = requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
      lastFocus.current = screen
    })
    return () => cancelAnimationFrame(frame)
  }, [screen, busy])
  return props.view === 'assistant' ? (
    <Assistant {...props} />
  ) : props.view === 'shopping' ? (
    <Shopping {...props} />
  ) : (
    <Results {...props} />
  )
}
export function HistoryView({ open, go }: { open: (s: Session) => void; go: (v: View) => void }) {
  const { list, remove } = usePlans()
  const [q, set] = useState('')
  const [confirm, ask] = useState('')
  const visible = list.filter((s) => s.title.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <div className="hero">
        <div>
          <h1>Histórico</h1>
          <p>Configurações, estratégias e sessões salvas neste navegador.</p>
        </div>
        <Button onClick={() => go('planner')}>
          Planejar item <ArrowRight />
        </Button>
      </div>
      <div className="panel padded flow">
        <SearchBox value={q} onChange={set} placeholder="Buscar item salvo" />
        {visible.map((s) => (
          <div key={s.id} className="row">
            <button className="option flex-1" onClick={() => open(s)}>
              <Art id={s.current ? artId(s.current) : (s.form.baseId ?? '')} small name={s.title} />
              <span>
                {s.title}
                <small>
                  {s.completed
                    ? 'Concluído'
                    : s.step !== undefined
                      ? s.step === null
                        ? 'Pausada'
                        : 'Em andamento'
                      : s.plan
                        ? 'Estratégia'
                        : 'Configuração'}{' '}
                  · {time(s.date)}{' '}
                  {s.form.goals.some((g) => g.id === 'twiceCorrupted') ? '· Estimativa ' : ''}
                  {s.logs.length ? '· ' + ex(total(s)) + ' gastos' : ''}
                </small>
              </span>
              <ChevronRight className="ml-auto" />
            </button>
            {confirm === s.id ? (
              <>
                <button className="textbtn" onClick={() => ask('')}>
                  Cancelar
                </button>
                <button className="textbtn red" onClick={() => remove(s.id)}>
                  Excluir
                </button>
              </>
            ) : (
              <Button variant="icon" aria-label={'Excluir ' + s.title} onClick={() => ask(s.id)}>
                <Trash2 />
              </Button>
            )}
          </div>
        ))}
        {!visible.length && (
          <Empty>
            {q
              ? 'Nenhum item com esse nome.'
              : 'Nenhum item salvo. Use “Salvar configuração” ou inicie um tutorial.'}
          </Empty>
        )}
      </div>
    </>
  )
}
export function CoverageInfo({ coverage: cSafe }: { coverage?: Coverage }) {
  const c = cSafe
  return c ? (
    <div className="flow">
      <div className="row">
        <CheckCircle2 />
        {c.patch} · {c.league}
      </div>
      <p>
        {c.classes} classes · {c.bases} bases e recursos · {c.modifiers} grupos por conjunto de
        modificadores.
      </p>
      <p>
        {c.actions} variantes inventariadas em {c.families} famílias. {c.unknownActions} aguardam
        verificação e {c.excludedActions} estão indisponíveis.
      </p>
      {c.evidence && (
        <p>
          Há testes de ponta a ponta verificados para {c.evidence.verified} de {c.actions} variantes
          inventariadas, em {c.evidence.verifiedPairs} pares de ação e classe. Cada par cobre ao menos um
          cenário do catálogo.
        </p>
      )}
      <Notice>
        A cobertura é parcial. Dos {c.tiers} registros de tier, {c.unknownWeights} não têm peso oficial
        confirmado.{' '}
        {c.weightEstimates && (
          <>
            Há estimativas da comunidade para {c.weightEstimates.tiers} tiers, em{' '}
            {c.weightEstimates.bases} bases com cobertura parcial ou completa.{' '}
          </>
        )}
        Sorteios com pesos faltantes ficam fora do cálculo.
      </Notice>
      <small>
        Build de dados {c.build} · {time(c.updatedAt)} BRT
      </small>
      <a
        className="textbtn"
        href="https://pathofexile2.com/community/patch-notes"
        target="_blank"
        rel="noreferrer"
      >
        <BookOpen />
        Notas oficiais da GGG <ExternalLink />
      </a>
    </div>
  ) : (
    <Empty>Dados de cobertura indisponíveis.</Empty>
  )
}

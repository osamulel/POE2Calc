'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Check, ChevronRight, RefreshCw, X } from 'lucide-react'
import { marketMaxAge } from '@core/domain'
import { advance, type Step, type Branch } from '@core/recipe-generator'
import { Button } from '@/components/ui/button'
import { Header, Modal, Empty, Art, SearchBox, Notice } from '@/components/common'
import { Configure, GoalDialog, Groups, updateGoals } from '@/components/configure'
import { SelectItem } from '@/components/common'
import { ImportEditor, Prices, Offers, Trade, baseInput } from '@/components/inputs'
import { CoverageInfo, HistoryView, Route, Current } from '@/components/results'
import {
  api,
  className,
  ex,
  fold,
  initial,
  observedTargets,
  time,
  useCatalog,
  useMarket,
} from '@/lib/data'
import { PersonalArtSettings } from '@/components/item-art'
import { sessionEstimates } from '@/lib/estimates'
import { usePlans } from '@/lib/store'
import type { Form, Job, PlanResult, Session, Sheet, View, RunInputs, Base, Item } from '@/lib/types'

function Browse({ bases, select }: { bases: Base[]; select: (b: Base) => void }) {
  const [q, search] = useState(''),
    [view, list] = useState(40)
  const visible = bases.filter((b) =>
    fold([b.name, ...b.implicits, ...b.tags].join(' ')).includes(fold(q)),
  )
  return (
    <div className="flow">
      <SearchBox value={q} onChange={search} placeholder="Buscar base, tag ou implícito" />
      <div className="catalog-grid">
        {visible.slice(0, view).map((b) => (
          <button key={b.id} className="option" onClick={() => select(b)}>
            <Art id={b.id} name={b.name} small />
            <span>
              {b.name}
              <small>
                {b.level ? 'Nível ' + b.level + ' · ' : ''}
                {b.implicits.join(' · ') || className(b.classId)}
              </small>
            </span>
            <ChevronRight className="ml-auto" />
          </button>
        ))}
      </div>
      {!visible.length && <Empty>Nenhuma base para a busca.</Empty>}
      {view < visible.length && (
        <Button variant="outline" onClick={() => list(view + 40)}>
          Mostrar mais
        </Button>
      )}
    </div>
  )
}
function Workspace() {
  const [form, setForm] = useState<Form>(initial)
  const [view, display] = useState<View>('planner')
  const [sheet, show] = useState<Sheet>()
  const [index, editing] = useState(-1)
  const [session, active] = useState<Session>()
  const [busy, progress] = useState<Job>()
  const [problem, report] = useState('')
  const [catalogClass, browse] = useState('Boots')
  const task = useRef<AbortController | null>(null)
  const { prefs, notify, notice, refresh, save, update } = usePlans()
  const market = useMarket()
  useEffect(() => {
    if (problem)
      document.querySelector<HTMLElement>('main [role=alert]')?.scrollIntoView({ block: 'center' })
  }, [problem])
  const cat = useCatalog(
    view === 'catalog' ? catalogClass : form.classId,
    view === 'catalog' ? undefined : form.baseId,
  )
  const { base, classes, coverage } = cat
  const targets = useMemo(() => observedTargets(form, cat.targets), [form, cat.targets])
  const close = () => show(undefined)
  const go = (v: View) => {
    close()
    display(v)
    report('')
    window.scrollTo({ top: 0 })
  }
  const current = session?.plan?.recipes[session?.index]
  const currentBase =
    session?.plan?.bases.find((b) => b.id === current?.steps[0]?.outcomes[0]?.after?.baseId) ?? base
  const sessionView = view === 'result' || view === 'shopping' || view === 'assistant'
  const sessionInputs = session && sessionView ? { prices: session.manual, owned: session.owned } : prefs
  const title = () =>
    form.baseId
      ? (base?.name ?? className(form.classId, classes))
      : className(form.classId, classes) + ' · Comparar bases'
  const fresh = (): Session => ({
    id: crypto.randomUUID(),
    date: Date.now(),
    title: title(),
    form,
    index: 0,
    checked: [],
    logs: [],
    remaining: form.budget,
    manual: prefs.prices,
    owned: prefs.owned,
    current: form.item,
  })
  useEffect(() => {
    void refresh()
    return () => task.current?.abort()
  }, [refresh])
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => notify(''), 4100)
      return () => clearTimeout(id)
    }
  }, [notice, notify])
  function change(f: Form) {
    setForm(f)
    if (session?.plan || f.classId !== form.classId || f.baseId !== form.baseId) active(undefined)
    report('')
  }
  function select(classId: string, baseId?: string) {
    const same = classId === form.classId
    change({
      ...form,
      baseId,
      classId,
      goals: same ? form.goals : [],
      groups: same ? form.groups : undefined,
      qualityPerUse: undefined,
      baseLevel: same ? form.baseLevel : undefined,
      recoverRegal: same && baseId ? form.recoverRegal : undefined,
      weightOverrides: same && form.baseId === baseId ? form.weightOverrides : undefined,
      starts: same ? form.starts : undefined,
      item: undefined,
    })
    go('planner')
  }
  async function persist(s: Session, silent = false) {
    const next = { ...s, date: Date.now() }
    active(next)
    if ((await save(next)) && !silent) notify('Salvo no histórico deste navegador.')
  }
  function cancel() {
    task.current?.abort()
    if (busy?.id) void api('planning/jobs/' + busy.id, undefined, 'DELETE').catch(() => {})
    task.current = null
    progress(undefined)
  }
  async function run(p: RunInputs = prefs, f: Form = form, resume?: Session) {
    if (task.current) return
    function warn(message: string) {
      report(message)
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('main [role=alert]')?.scrollIntoView({ block: 'center' }),
      )
    }
    if (
      f.maxStates != null &&
      (!Number.isInteger(f.maxStates) || f.maxStates < 2 || f.maxStates > 440)
    ) {
      warn('Informe um limite de busca entre 2 e 440 estados.')
      return
    }
    if (!Number.isFinite(f.budget) || f.budget < 0 || f.budget > 1e9) {
      warn('Informe um orçamento válido em Exalted Orbs.')
      return
    }
    if (!f.goals.some((g) => g.mode !== 'optional')) {
      warn('Inclua ao menos uma condição obrigatória ou proibida.')
      return
    }
    report('')
    close()
    const controller = new AbortController()
    task.current = controller
    const signal = controller.signal
    progress({ id: '', status: 'queued', progress: 0, cached: false })
    try {
      if ((!resume && p !== prefs) || (resume && !resume.logs.length && !resume.step))
        await update({ prices: p.prices, owned: p.owned })
      const snapshot = market.isStale || !market.data ? (await market.refetch()).data : market.data
      const stale = snapshot?.updatedAt && Date.now() - Date.parse(snapshot.updatedAt) > marketMaxAge
      const imported = sessionEstimates(p.prices, { ...resume?.estimates, ...p.estimates })
      const body = {
        ...f,
        owned: p.owned,
        prices: {
          ...(stale ? { 'exalted-orb': 1 } : snapshot?.prices),
          ...imported.prices,
          ...p.prices,
        },
      }
      let job = await api<Job>(
        'planning/' + (resume ? 'recalculate' : 'optimize'),
        body,
        undefined,
        signal,
      )
      progress(job)
      if (job.status === 'running' || job.status === 'queued') {
        const jobId = job.id
        const url = 'planning/jobs/' + jobId
        job = await new Promise<Job>((resolve, reject) => {
          const events = new EventSource('/api/' + url + '/progress')
          let timer: ReturnType<typeof setTimeout>
          const stop = () => {
            events.close()
            clearTimeout(timer)
          }
          signal.addEventListener(
            'abort',
            () => {
              stop()
              reject(new Error('Cancelado'))
            },
            { once: true },
          )
          function observe(j: Job) {
            progress(j)
            if (j.status !== 'queued' && j.status !== 'running') {
              stop()
              resolve(j)
              return true
            }
            return false
          }
          const check = async () => {
            try {
              if (!observe(await api<Job>(url, undefined, 'GET', signal))) timer = setTimeout(check, 500)
            } catch (e) {
              stop()
              reject(e)
            }
          }
          timer = setTimeout(() => {
            events.close()
            void check()
          }, 2500)
          events.onmessage = (e) => observe(JSON.parse(e.data))
          events.onerror = () => {
            stop()
            if (!signal.aborted) void check()
          }
        })
      }
      if (job.status !== 'completed')
        throw new Error(job.error ?? 'Não foi possível concluir o cálculo.')
      const plan = await api<PlanResult>('planning/results/' + job.id, undefined, 'GET', signal)
      const next: Session = {
        ...fresh(),
        id: resume?.id ?? crypto.randomUUID(),
        title: plan.bases.find((b) => b.id === f.baseId)?.name ?? title(),
        form: f,
        owned: p.owned,
        manual: p.prices,
        estimates: imported.estimates,
        plan,
        marketTime: stale ? null : snapshot?.updatedAt,
        completed: plan.recipes[0]?.steps.length === 0,
        remaining: f.budget,
        current: f.item ?? null,
        logs: resume?.logs ?? [],
        origin: resume?.origin,
      }
      setForm(f)
      active(next)
      go('result')
      if (resume) await persist(next, true)
    } catch (e) {
      if (!signal.aborted) report((e as Error).message)
    } finally {
      if (task.current === controller) {
        task.current = null
        progress(undefined)
      }
    }
  }
  function begin() {
    if (!session || !current) return
    if (session.step === undefined && !session.completed) {
      void persist(
        {
          ...session,
          step: current.steps[0]?.id ?? null,
          current: current.initial,
          remaining:
            current.objective === 'chance'
              ? (current.metrics?.effectiveBudget ?? session.remaining)
              : session.remaining,
          completed: current.steps.length === 0,
        },
        true,
      )
    }
    go('assistant')
  }
  function record(step: Step, outcome: Branch, cost: number) {
    if (!session || !current || !Number.isFinite(cost) || cost < 0) return
    const fee = cost + outcome.additional
    if (current.objective === 'chance' && fee > session.remaining + 1e-10) {
      report('O gasto supera o saldo. Atualize o orçamento antes de prosseguir.')
      return
    }
    try {
      const res = advance(current, step.id, outcome.id, session.remaining)
      const owned = { ...session.owned }
      for (const row of step.resources)
        if (owned[row.id]) owned[row.id] = Math.max(0, owned[row.id]! - row.owned)
      const changed = step.cost !== cost
      const next = {
        ...session,
        owned,
        remaining: changed ? Math.max(0, session.remaining - fee) : res.remaining,
        step: res.nextStepId,
        current: res.item,
        matches: outcome.matches,
        logs: [
          ...session.logs,
          { name: step.name, observed: outcome.label, cost: fee, time: Date.now(), item: res.item },
        ],
        completed: res.decision === 'success',
      }
      report('')
      void persist(next, true)
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0 })
        document.querySelector<HTMLElement>('[data-current-step]')?.focus({ preventScroll: true })
      })
      if (changed && !next.completed && current.objective === 'chance' && !current.guided)
        void run(
          { prices: session.manual, owned },
          {
            ...form,
            item: res.item ?? undefined,
            baseId: res.item?.baseId ?? form.baseId,
            budget: next.remaining,
          },
          next,
        )
    } catch (e) {
      report((e as Error).message)
    }
  }
  function restore(s: Session) {
    // Ofertas antigas vinculavam estoque ao índice na lista, que pode ter mudado.
    if (
      [
        ...Object.keys(s.owned),
        ...Object.keys(s.manual),
        ...(s.plan?.recipes.flatMap((r) => r.shopping.map((v) => v.id)) ?? []),
      ].some((id) => /^offer-\d+-/.test(id))
    ) {
      const keep = (rows: Record<string, number>) =>
        Object.fromEntries(Object.entries(rows).filter(([id]) => !/^offer-\d+-/.test(id)))
      const owned = keep(s.owned),
        manual = keep(s.manual)
      const item = s.current === undefined ? s.form.item : (s.current ?? undefined)
      const form = {
        ...s.form,
        item,
        baseId: item?.baseId ?? s.form.baseId,
        starts: undefined,
        budget: s.remaining,
      }
      setForm(form)
      active({
        ...s,
        form,
        owned,
        manual,
        plan: undefined,
        step: undefined,
        index: 0,
        checked: [],
        current: item,
      })
      void update({ prices: manual, owned })
      go('planner')
      report(
        'Oferta de uma versão anterior. Reconfirme a peça, seu preço e o estoque antes de recalcular.',
      )
      return
    }
    setForm(s.form)
    active(s)
    if (!s.plan) void update({ prices: s.manual, owned: s.owned })
    if (s.plan && coverage?.patch && s.plan.patch !== coverage.patch) {
      go('planner')
      notify('Plano de outra versão. Verifique os alvos e recalcule.')
      return
    }
    go(s.plan ? (s.step !== undefined || s.completed ? 'assistant' : 'result') : 'planner')
  }
  function recalculate(v: RunInputs) {
    if (session && sessionView && session.step === undefined && !session.completed)
      void run(v, form, session)
    else void run(v)
  }
  const labels: Record<Sheet, string> = {
    goals: index === -1 ? 'Adicionar propriedade' : 'Editar propriedade',
    class: 'Selecionar categoria',
    base: 'Selecionar base',
    import: 'Importar item',
    market: 'Preços de mercado',
    groups: 'Agrupar condições',
    inventory: 'Meu inventário',
    starts: 'Ofertas de base',
    version: 'Versão e cobertura',
    trade: 'Busca no Trade',
    save: 'Salvar plano',
    log: 'Registro da sessão',
    replan: 'Atualizar e replanejar',
  }
  return (
    <>
      <Header
        view={view}
        go={go}
        coverage={coverage}
        market={() => show('market')}
        version={() => show('version')}
      />
      <main className={'wrap ' + view}>
        {problem && (
          <Notice danger>
            {problem}
            <button className="textbtn" onClick={() => report('')}>
              Fechar
            </button>
          </Notice>
        )}
        {view === 'planner' && (
          <Configure
            form={form}
            set={change}
            catalog={{ ...cat, targets }}
            show={show}
            edit={(i) => {
              editing(i)
              show('goals')
            }}
            run={() =>
              void run(
                prefs,
                form,
                session && !session.plan && session.logs.length ? session : undefined,
              )
            }
            save={() => void persist(fresh())}
            busy={!!busy}
          />
        )}
        {view === 'history' && <HistoryView open={restore} go={go} />}
        {view === 'catalog' && (
          <>
            <div className="hero">
              <div>
                <h1>Catálogo de itens</h1>
                <p>
                  {coverage?.classes} categorias · {coverage?.bases} bases e recursos do patch
                </p>
              </div>
              <Button variant="outline" onClick={() => show('version')}>
                Ver cobertura
              </Button>
            </div>
            <div className="panel padded flow">
              <label className="inline-field">
                Categoria
                <select value={catalogClass} onChange={(e) => browse(e.target.value)}>
                  {classes.map((c) => (
                    <option value={c.id} key={c.id}>
                      {className(c.id, classes)}
                    </option>
                  ))}
                </select>
              </label>
              <Browse key={catalogClass} bases={cat.bases} select={(b) => select(b.classId, b.id)} />
            </div>
          </>
        )}
        {session?.plan && sessionView && (
          <Route
            busy={!!busy}
            view={view}
            s={session}
            go={go}
            update={(s) => void persist(s, true)}
            show={show}
            targets={targets}
            run={(p) => recalculate(p ?? sessionInputs)}
            save={() => void persist(session)}
            begin={begin}
            record={record}
          />
        )}
      </main>
      <footer className="wrap">
        <span>Exile Forge · Path of Exile 2</span>
        <span lang="en">
          This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
        </span>
        <button onClick={() => show('version')}>Dados e cobertura</button>
      </footer>
      {notice && (
        <div className="toast" role="status">
          <Check />
          {notice}
          <button onClick={() => notify('')} aria-label="Dispensar">
            <X />
          </button>
        </div>
      )}
      {busy && (
        <Modal title="Calculando estratégias" close={cancel}>
          <div className="flow">
            <p>
              {!busy.id
                ? 'Conferindo preços e inventário…'
                : busy.status === 'queued'
                  ? 'Aguardando processamento…'
                  : 'Avaliando estados e comparando alternativas…'}
            </p>
            <progress max={100} value={busy.progress} aria-label="Progresso" />
            <Button variant="outline" onClick={cancel}>
              Cancelar cálculo
            </Button>
          </div>
        </Modal>
      )}
      {sheet && (
        <Modal
          title={labels[sheet]}
          close={close}
          wide={['market', 'inventory', 'import', 'replan'].includes(sheet)}
        >
          {(sheet === 'class' || sheet === 'base') && (
            <SelectItem
              classes={classes}
              bases={cat.bases}
              form={form}
              category={sheet === 'class'}
              choose={(id) => (sheet === 'class' ? select(id) : select(form.classId, id || undefined))}
            />
          )}
          {sheet === 'goals' && (
            <GoalDialog
              targets={targets}
              current={form.goals[index]}
              confirm={(g) => {
                const goals = [...form.goals]
                if (index < 0) goals.push(g)
                else goals[index] = g
                change(updateGoals(form, goals))
                close()
              }}
            />
          )}
          {sheet === 'groups' && (
            <Groups
              form={form}
              targets={targets}
              confirm={(v) => {
                change(v)
                close()
              }}
            />
          )}
          {sheet === 'import' && (
            <ImportEditor
              form={form}
              base={base}
              initial={form.item}
              confirm={(item) => {
                const same = form.classId === item.classId
                change({
                  ...form,
                  baseId: item.baseId,
                  classId: item.classId,
                  weightOverrides: form.baseId === item.baseId ? form.weightOverrides : undefined,
                  baseLevel: undefined,
                  recoverRegal: same ? form.recoverRegal : undefined,
                  item,
                  goals: same ? form.goals : [],
                  groups: same ? form.groups : undefined,
                  starts: undefined,
                })
                close()
              }}
            />
          )}
          {sheet === 'starts' && <Offers form={form} set={change} close={close} />}
          {sheet === 'version' && (
            <>
              <PersonalArtSettings />
              <CoverageInfo coverage={coverage} />
            </>
          )}
          {sheet === 'trade' && (
            <Trade
              form={form}
              base={currentBase}
              targets={targets}
              item={current?.steps.find((s) => s.actionId.startsWith('buy-'))?.outcomes[0]?.after}
            />
          )}
          {(sheet === 'market' || sheet === 'inventory') && (
            <Prices
              inventory={sheet === 'inventory'}
              prefs={sessionInputs}
              extra={[
                ...(sessionView && current ? current.shopping : []),
                ...(sessionView ? (session?.plan?.priceInputs ?? []) : []),
                ...baseInput(base),
              ]}
              market={market.data}
              refresh={() => void market.refetch()}
              loading={market.isFetching}
              save={(v) => {
                if (sessionView && session && session.step === undefined && !session.completed)
                  recalculate(v)
                else {
                  void update(v)
                  close()
                  notify('Preços e estoque salvos para os próximos cálculos.')
                }
              }}
            />
          )}
          {sheet === 'log' && session && (
            <div className="flow">
              {session.logs.map((entry, i) => (
                <div className="row" key={i}>
                  <span>
                    {entry.name}
                    <small>
                      {time(entry.time)} · {entry.observed}
                    </small>
                  </span>
                  {entry.item && (
                    <details>
                      <summary>Item após a etapa</summary>
                      <Current
                        item={entry.item}
                        bases={session.plan?.bases ?? cat.bases}
                        targets={targets}
                      />
                    </details>
                  )}
                  <b className="ml-auto">{ex(entry.cost)}</b>
                </div>
              ))}
              {!session.logs.length && <Empty>Nenhum gasto registrado.</Empty>}
            </div>
          )}
          {sheet === 'replan' && session && (
            <Replan
              s={session}
              base={currentBase}
              confirm={(next, item) =>
                void run(
                  { prices: session.manual, owned: next.owned },
                  { ...form, baseId: item?.baseId ?? form.baseId, item, budget: next.remaining },
                  next,
                )
              }
            />
          )}
        </Modal>
      )}
    </>
  )
}

function Replan({
  s,
  base,
  confirm,
}: {
  s: Session
  base?: Base
  confirm: (s: Session, i?: Item) => void
}) {
  const [spent, cost] = useState('0'),
    [budget, balance] = useState(String(s.remaining))
  const [stock, set] = useState(s.owned)
  function submit(item?: Item) {
    if (!budget || +budget < 0 || +budget > 1e9 || !spent || +spent < 0) return
    confirm(
      {
        ...s,
        remaining: +budget,
        owned: stock,
        logs: [
          ...s.logs,
          {
            name: 'Replanejamento',
            cost: +spent,
            observed: item ? 'Item atualizado' : 'Reinício sem item',
            time: Date.now(),
          },
        ],
      },
      item,
    )
  }
  return (
    <div className="flow">
      <p>
        Atualize o item e o saldo depois do último gasto. Os gastos anteriores continuam no histórico.
      </p>
      {(!budget || +budget < 0 || +budget > 1e9 || !spent || +spent < 0) && (
        <Notice danger>
          Confira o gasto e o saldo. Informe valores a partir de zero, com saldo de até 1 bilhão de ex.
        </Notice>
      )}
      <div className="fields">
        <label className="field">
          Gasto ainda não registrado (ex)
          <input type="number" min={0} step="any" value={spent} onChange={(e) => cost(e.target.value)} />
        </label>
        <label className="field">
          Saldo restante (ex)
          <input
            type="number"
            min={0}
            step="any"
            value={budget}
            onChange={(e) => balance(e.target.value)}
          />
        </label>
      </div>
      <details>
        <summary>Materiais restantes</summary>
        {s.plan?.recipes[s.index]?.shopping.map((row) => (
          <label key={row.id} className="inline-field">
            {row.name}
            <input
              type="number"
              min={0}
              value={stock[row.id] ?? 0}
              onChange={(e) => set({ ...stock, [row.id]: +e.target.value })}
            />
          </label>
        ))}
      </details>
      <Button variant="outline" onClick={() => submit()}>
        <RefreshCw />
        Reiniciar sem o item
      </Button>
      <ImportEditor form={s.form} base={base} initial={s.current} confirm={submit} />
    </div>
  )
}

export default function Home() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false } },
      }),
  )
  return (
    <QueryClientProvider client={client}>
      <Workspace />
    </QueryClientProvider>
  )
}

import { useState } from 'react'
import { WellStats } from './well-stats'
import { reveal, recordSample } from '@/lib/well-history'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Affix } from '@core/domain'
import { api, describe, ex } from '@/lib/data'
import type { Item, Modifier, Session, Target } from '@/lib/types'
import { ObservedLine } from './inputs'
import { Notice } from './common'
import { Button } from './ui/button'

type Evaluation = { label: string; complete: boolean; matches: (boolean | null)[] }
type Preview = { item: Item; options: Evaluation[] }
type Confirmation = Evaluation & { item: Item; remaining: number; cost: number }

export function GoalState({
  s,
  targets,
  matches,
}: {
  s: Session
  targets: Target[]
  matches?: (boolean | null)[]
}) {
  if (!matches) return null
  return (
    <ul className="flow">
      {s.form.goals.map((g, i) => {
        const t = targets.find((t) => t.id === g.id)
        const satisfied = g.mode === 'forbidden' ? matches[i] === false : matches[i] === true
        return (
          <li key={i}>
            <strong>{matches[i] == null ? 'A conferir' : satisfied ? 'Atendida' : 'Pendente'} · </strong>
            {t?.name ?? g.id} {describe(g, t)}
            {g.group && ' · grupo ' + g.group}
            {g.mode === 'optional' && ' · desejável'}
            {g.mode === 'forbidden' && ' · proibida'}
          </li>
        )
      })}
    </ul>
  )
}

export function Well({
  s,
  targets,
  update,
}: {
  s: Session
  targets: Target[]
  update: (s: Session) => void
}) {
  const [record, setRecord] = useState(false)
  const client = useQueryClient()
  const scope = reveal(s)
  const current = s.current!
  const offered = current.desecration === 'offered'
  const request = {
    ...s.form,
    baseId: current.baseId,
    item: current,
    budget: s.remaining,
    prices: s.manual,
    owned: s.owned,
  }
  const [options, setOptions] = useState<Affix[]>([{ id: '' }, { id: '' }, { id: '' }])
  const [fee, setFee] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, report] = useState('')
  const { data, error } = useQuery({
    queryKey: ['well', s.id, s.date, current],
    queryFn: ({ signal }) =>
      api<{ candidates?: Modifier[]; options?: Evaluation[] }>(
        'crafting/well',
        { request },
        undefined,
        signal,
      ),
    retry: false,
  })
  const rows = (data?.candidates ?? []).map((mod) => ({ id: mod.id, name: mod.name, mod }))
  async function observe(choice?: number) {
    if (busy) return
    setBusy(true)
    report('')
    try {
      if (choice == null) {
        const preview = await api<Preview>('crafting/well', { request, options, fee: Number(fee) })
        if (record && scope) {
          try {
            await recordSample(s, preview.item)
            await client.invalidateQueries({ queryKey: ['well-history', scope.key] })
          } catch {
            report('As opções foram validadas, mas o navegador não conseguiu guardar a amostra.')
          }
        }
        update({ ...s, current: preview.item, step: null })
      } else {
        const result = await api<Confirmation>('crafting/well', { request, choice })
        update({
          ...s,
          current: result.item,
          step: null,
          completed: result.complete,
          remaining: result.remaining,
          matches: result.matches,
          logs: [
            ...s.logs,
            {
              name: 'Well of Souls · opção ' + (choice + 1),
              time: Date.now(),
              cost: result.cost,
              observed: result.label,
              item: result.item,
            },
          ],
        })
      }
    } catch (e) {
      report((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="flow">
      <h2>Well of Souls</h2>
      <p>
        Uma vaga{' '}
        {current.desecrationSide === 'prefix'
          ? 'de prefixo'
          : current.desecrationSide === 'suffix'
            ? 'de sufixo'
            : ''}{' '}
        já está ocupada. A escolha revela essa mesma linha.
      </p>
      {(error || problem) && <Notice danger>{error?.message || problem}</Notice>}
      {!data && !error && <p role="status">Conferindo a peça…</p>}
      {data && !offered && (
        <form
          className="flow"
          onSubmit={(e) => {
            e.preventDefault()
            void observe()
          }}
        >
          <p>
            Registre as três opções reais antes de escolher. Se faltar uma linha no catálogo, pause e
            reimporte a peça após a decisão.
          </p>
          {options.map((a, i) => (
            <ObservedLine
              key={i}
              index={i + 1}
              line={a}
              rows={rows}
              change={(v) => setOptions(options.map((old, j) => (i === j ? v : old)))}
            />
          ))}
          <label className="field">
            Custo de confirmação em ex
            <input
              type="number"
              required
              step="any"
              min="0"
              max="1000000000"
              placeholder="Informe inclusive se for zero"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
            />
          </label>
          {scope && (
            <label className="check">
              <input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} />
              Registrar esta primeira oferta sem renovação na amostra local, mesmo se nenhuma opção
              atender à meta.
            </label>
          )}
          <Button type="submit" disabled={busy || options.some((a) => !a.tierId)}>
            Conferir as três opções
          </Button>
        </form>
      )}
      {data?.options && (
        <>
          <p>Custo ao confirmar · {ex(current.wellFee)}. Confira o efeito sobre cada meta.</p>
          {!data.options.some((o) => o.complete) && (
            <Notice>
              Nenhuma opção atende a todas as metas. Confirme a linha que escolheu no jogo para
              replanejar com o saldo restante.
            </Notice>
          )}
          {data.options.map((o, i) => (
            <div key={i} className="panel padded flow">
              <h3>
                {i + 1} · {o.label}
              </h3>
              <GoalState s={s} targets={targets} matches={o.matches} />
              <Button
                disabled={busy}
                variant={o.complete ? 'default' : 'outline'}
                onClick={() => void observe(i)}
              >
                Confirmar opção {i + 1}
                {o.complete ? ' · completa o alvo' : ''}
              </Button>
            </div>
          ))}
        </>
      )}
      <WellStats s={s} />
    </section>
  )
}

import { useState } from 'react'
import type { Step } from '@core/recipe-generator'
import { quoteMismatch } from '@core/market/acquisition'
import { baseSearch } from '@core/market/search'
import { api } from '@/lib/data'
import type { Parsed } from '@/lib/types'
import { Art } from './common'
import { Button } from './ui/button'

type Props = {
  step: Step
  onQuote: (id: string, price: number | undefined, owned: number) => void
}

export function BaseQuote({ step, onQuote }: Props) {
  const resource = step.resources[0]
  const item = step.outcomes[0]?.after
  const [price, setPrice] = useState(String(resource?.price ?? ''))
  const [owned, setOwned] = useState(!!resource?.owned)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  if (!resource || !item || !step.actionId.startsWith('buy-') || step.actionId.startsWith('buy-offer-'))
    return null
  const { league, url } = baseSearch({})
  async function save() {
    const amount = price.trim() ? Number(price.trim().replace(',', '.')) : undefined
    if (amount == null && !owned) return setProblem('Informe o preço ou confirme a posse.')
    if (amount != null && (!Number.isFinite(amount) || amount <= 0 || amount > 1e9))
      return setProblem('Informe um preço positivo de até 1 bilhão de ex.')
    setBusy(true)
    setProblem('')
    try {
      if (text.trim()) {
        const parsed = await api<Parsed>('items/parse', { text })
        const problem = quoteMismatch(item!, parsed)
        if (problem) return setProblem(problem)
        const { errors } = await api<{ errors: string[] }>('items/validate', { item: parsed.item })
        if (errors.length) return setProblem(errors.join(' '))
      }
      onQuote(resource.id, amount, owned ? Math.max(resource.owned, 1) : 0)
    } catch (error) {
      setProblem((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <details className="my-3">
      <summary className="cursor-pointer font-semibold">Cotar base</summary>
      <fieldset disabled={busy} className="grid gap-3 py-3">
        <div className="flex items-center gap-2">
          <Art id={item.baseId} name={resource.name} small />
          <strong>{resource.name}</strong>
        </div>
        {url && (
          <Button asChild variant="outline">
            <a href={url} target="_blank" rel="noopener noreferrer">
              Abrir Trade · {league}
            </a>
          </Button>
        )}
        <p>
          Cotação manual em ex. Aplique os filtros na liga de comércio normal e compare ofertas
          equivalentes.
        </p>
        <ul className="list-disc pl-5">
          {[
            ...new Set([
              ...step.requirements,
              'Exatamente ' + item.affixes.length + ' afixo(s) explícito(s), sem linhas extras.',
            ]),
          ].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <label className="field">
          Texto da oferta (opcional)
          <textarea
            rows={4}
            value={text}
            placeholder="Cole o item copiado no jogo para validar ao salvar."
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <label className="field">
          Preço da base em ex
          <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label>
          <input type="checkbox" checked={owned} onChange={(e) => setOwned(e.target.checked)} /> Já
          possuo esta base
        </label>
        <p>O estoque reduz o desembolso. Sem preço, a recompra fica em aberto.</p>
        {problem && <p role="alert">{problem}</p>}
        <Button type="button" onClick={save}>
          Salvar e recalcular
        </Button>
      </fieldset>
    </details>
  )
}

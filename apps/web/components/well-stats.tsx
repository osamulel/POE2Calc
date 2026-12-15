import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { WellEstimate, WellObservation } from '@core/crafting-engine/well-estimate'
import type { Session } from '@/lib/types'
import { api, percent } from '@/lib/data'
import { cleanItem, eraseSamples, readSamples, reveal } from '@/lib/well-history'
import { Button } from './ui/button'

export function WellStats({ s }: { s: Session }) {
  const scope = reveal(s)
  if (!scope) return null
  return <Samples key={scope.key} s={s} scope={scope} />
}
function Samples({ s, scope }: { s: Session; scope: NonNullable<ReturnType<typeof reveal>> }) {
  const [imported, setImported] = useState<WellObservation[]>()
  const [problem, report] = useState('')
  const { hidden, actionId, key } = scope
  const {
    data: observations,
    refetch,
    error: storageError,
  } = useQuery({
    queryKey: ['well-history', key],
    queryFn: () => readSamples(key),
    retry: false,
  })
  const records = imported ?? observations
  const { goals, groups, objective, budget } = s.form
  const request = {
    classId: hidden.classId,
    baseId: hidden.baseId,
    item: cleanItem(hidden),
    goals,
    groups,
    objective,
    budget,
  }
  const {
    data: stats,
    error,
    isLoading,
  } = useQuery({
    queryKey: ['well-stats', key, request, records],
    enabled: !!records?.length,
    queryFn: ({ signal }) =>
      api<WellEstimate>(
        'crafting/well/estimate',
        { request, actionId, observations: records },
        undefined,
        signal,
      ),
    retry: false,
    gcTime: 0,
  })
  async function open(file: File) {
    report('')
    try {
      if (file.size > 250000) throw new Error()
      const data: WellObservation[] = JSON.parse(await file.text())
      if (!Array.isArray(data) || data.length < 1 || data.length > 120) throw new Error()
      setImported(
        data.map(({ id, patch, actionId, firstReveal, item }) => ({
          id,
          patch,
          actionId,
          firstReveal,
          item: cleanItem(item),
        })),
      )
    } catch {
      report('Use um arquivo JSON com 1 a 120 ofertas e até 250 kB.')
    }
  }
  async function clear() {
    try {
      await eraseSamples(key)
      await refetch()
    } catch {
      report('Não foi possível apagar a amostra neste navegador.')
    }
  }
  return (
    <section className="flow">
      <h3>Chance observada na primeira revelação</h3>
      {isLoading && <p role="status">Comparando ofertas…</p>}
      {storageError && <p role="alert">Histórico local indisponível neste navegador.</p>}
      {error && <p role="alert">{error.message}</p>}
      {stats && (
        <p aria-live="polite">
          <strong>
            {stats.probability == null ? 'Amostra insuficiente' : percent(stats.probability)}
          </strong>
          {' · '}
          {stats.attempts} {stats.attempts === 1 ? 'oferta comparável' : 'ofertas comparáveis'}
          {' · '}
          {stats.hits} {stats.hits === 1 ? 'acerto' : 'acertos'}
          {stats.excluded > 0 && ' · ' + stats.excluded + ' fora da amostra'}
          {stats.lower != null && stats.upper != null && (
            <small>
              Intervalo de Wilson de 95% · {percent(stats.lower)} a {percent(stats.upper)}
            </small>
          )}
        </p>
      )}
      {stats?.probability == null && (
        <p>A estimativa aparece a partir de 30 primeiras ofertas comparáveis.</p>
      )}
      <small>
        {imported ? 'Arquivo temporário' : 'Registros deste navegador'} · Um acerto significa que ao
        menos uma das três opções completa a meta antes da taxa. A estimativa depende das ofertas
        registradas e reconhecidas. Fica fora do ranking.
      </small>
      <details>
        <summary>Amostra e arquivos do Well</summary>
        <div className="flow">
          <p>
            Registre também as ofertas em que nenhuma opção completa a meta. Comparamos o mesmo patch,
            base, iLvl, afixos, lado, material e Omen. Renovações ficam de fora. Selecionar só bons
            resultados ou omitir linhas desconhecidas pode enviesar a frequência. O intervalo supõe
            tentativas independentes.
          </p>
          <p>
            O navegador guarda até 120 trios recentes por patch, base, nível e ação, separados do
            histórico dos planos. O servidor avalia as linhas para a meta atual sem guardar a amostra.
          </p>
          {observations && observations.length > 0 && (
            <>
              <a
                className="textbtn"
                download="well-of-souls.json"
                href={
                  'data:application/json;charset=utf-8,' +
                  encodeURIComponent(JSON.stringify(observations))
                }
              >
                Baixar amostra local ({observations.length})
              </a>
              <Button variant="outline" type="button" onClick={() => void clear()}>
                Apagar amostra local desta base, nível e ação
              </Button>
            </>
          )}
          <label className="field">
            Avaliar arquivo JSON de primeiras ofertas
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void open(file)
                e.target.value = ''
              }}
            />
          </label>
          <small>
            Envie apenas suas observações sem dados pessoais. O arquivo é avaliado separadamente e não
            altera o histórico local.
          </small>
          {problem && <p role="alert">{problem}</p>}
          {imported && (
            <Button type="button" variant="outline" onClick={() => setImported(undefined)}>
              Voltar à amostra local
            </Button>
          )}
        </div>
      </details>
    </section>
  )
}

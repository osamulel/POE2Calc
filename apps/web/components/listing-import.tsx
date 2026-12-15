import { useState } from 'react'
import { localTime, marketScope, prepareListings } from '@/lib/listing-import'
import { Button } from './ui/button'

const empty = () => ({ text: '', price: '' })

export function ListingImport({
  busy,
  submit,
  onEdit,
}: {
  busy: boolean
  submit: (data: unknown) => void
  onEdit: () => void
}) {
  const [entries, setEntries] = useState(() => Array.from({ length: 3 }, empty))
  const [time, setTime] = useState('')
  const [json, setJson] = useState('')
  const [feed, setFeed] = useState(false)
  const [confirmed, confirm] = useState(false)
  const [error, report] = useState('')
  function evaluate() {
    let data
    try {
      data = prepareListings(feed ? json : { entries, time })
    } catch (e) {
      report((e as Error).message)
      return
    }
    report('')
    submit(data)
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !time) setTime(localTime(new Date()))
      }}
    >
      <summary className="cursor-pointer font-semibold">Importar anúncios</summary>
      <fieldset
        disabled={busy}
        className="grid min-w-0 gap-3 py-3"
        onChange={() => {
          report('')
          onEdit()
        }}
      >
        <p className="muted">
          Use ofertas autorizadas dos últimos 30 minutos. Cole apenas o texto do item, sem nomes de
          conta, mensagens ou contatos. O cálculo recebe identificadores locais.
        </p>
        <label className="check">
          <input
            type="checkbox"
            checked={feed}
            onChange={(e) => {
              setFeed(e.target.checked)
              confirm(false)
            }}
          />
          Colar JSON
        </label>
        {feed ? (
          <label className="field">
            Feed JSON
            <textarea
              rows={5}
              maxLength={1000000}
              value={json}
              onChange={(e) => {
                setJson(e.target.value)
                confirm(false)
              }}
            />
            <small>
              Inclua league, realm, mode, observedAt com fuso e listings ou stashes. O horário vem do
              arquivo.
            </small>
          </label>
        ) : (
          <>
            <p>
              Uma oferta por vendedor. Se houver várias, use a mais barata que atende às condições da
              base.
            </p>
            {entries.map((row, i) => (
              <div key={i} className="grid min-w-0 gap-2">
                <div className="flex items-center justify-between gap-2">
                  <strong>Vendedor {i + 1}</strong>
                  <input
                    className="w-28"
                    inputMode="decimal"
                    placeholder="Preço em ex"
                    aria-label={'Preço em ex ' + (i + 1)}
                    value={row.price}
                    onChange={(e) => setEntries(entries.with(i, { ...row, price: e.target.value }))}
                  />
                  {entries.length > 3 && (
                    <button
                      type="button"
                      className="textbtn"
                      aria-label={'Remover anúncio ' + (i + 1)}
                      onClick={() => setEntries(entries.filter((_, j) => j !== i))}
                    >
                      Remover
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  className="min-w-0"
                  maxLength={8192}
                  placeholder="Cole o texto completo do item"
                  aria-label={'Texto do anúncio ' + (i + 1)}
                  value={row.text}
                  onChange={(e) => setEntries(entries.with(i, { ...row, text: e.target.value }))}
                />
              </div>
            ))}
            {entries.length < 100 && (
              <button
                type="button"
                className="textbtn"
                onClick={() => setEntries([...entries, empty()])}
              >
                Adicionar vendedor
              </button>
            )}
            <label className="field">
              Data e hora da consulta
              <input
                type="datetime-local"
                value={time}
                onChange={(e) => {
                  setTime(e.target.value)
                  confirm(false)
                }}
              />
            </label>
          </>
        )}
        <label className="check">
          <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
          Confirmo a liga {marketScope.league} (PoE 2, Trade Softcore), o horário da consulta e pelo
          menos três vendedores distintos.
        </label>
        {error && <p role="alert">{error}</p>}
        <Button type="button" disabled={!confirmed || busy} onClick={evaluate}>
          Avaliar anúncios
        </Button>
      </fieldset>
    </details>
  )
}

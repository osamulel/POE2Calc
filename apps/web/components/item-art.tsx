'use client'

import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/data'
import { Box } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import icons from '@/lib/icons.json'

const index = new Map<string, number>(Object.entries(icons.keys))
const preference = 'poe2-personal-art'
const blocked = process.env.NEXT_PUBLIC_ITEM_ART === 'off'
type Choice = 'off' | 'official' | 'personal'
let sessionChoice: Choice | undefined

function readChoice(): Choice {
  if (blocked) return 'off'
  if (sessionChoice) return sessionChoice
  try {
    const choice = localStorage.getItem(preference)
    return choice === 'off' || choice === 'personal' ? choice : 'official'
  } catch {
    return 'official'
  }
}

function subscribe(update: () => void) {
  window.addEventListener(preference, update)
  window.addEventListener('storage', update)
  return () => {
    window.removeEventListener(preference, update)
    window.removeEventListener('storage', update)
  }
}

function useChoice() {
  return useSyncExternalStore(subscribe, readChoice, (): Choice => 'off')
}

function setChoice(choice: Choice) {
  try {
    localStorage.setItem(preference, choice)
    sessionChoice = undefined
  } catch {
    sessionChoice = choice
  }
  window.dispatchEvent(new Event(preference))
}

export function PersonalArtSettings() {
  const choice = useChoice()
  const [preview, setPreview] = useState(false)
  if (blocked) return <p>Imagens externas desativadas nesta instalação.</p>
  return (
    <fieldset className="flow">
      <legend>Imagens dos itens</legend>
      <label className="check">
        <input
          type="checkbox"
          checked={choice !== 'off'}
          onChange={(event) => setChoice(event.target.checked ? 'official' : 'off')}
        />
        Exibir imagens da Grinding Gear Games
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={choice === 'personal'}
          onChange={(event) => setChoice(event.target.checked ? 'personal' : 'official')}
        />
        Mostrar também imagens do PoE2DB para uso pessoal
      </label>
      <p className="muted">
        Para uso pessoal e não comercial. O navegador busca as imagens diretamente em web.poecdn.com e,
        se você escolher, em cdn.poe2db.tw. Esses serviços recebem seu IP e o endereço da imagem. As
        artes pertencem à Grinding Gear Games. Para gemas sem imagem confirmada, o servidor consulta a
        página da gema selecionada no PoE2DB. A preferência vale neste navegador.
      </p>
      <details onToggle={(event) => setPreview(event.currentTarget.open)}>
        <summary>Conferir imagens e cobertura</summary>
        {preview && (
          <div className="flow mt-3">
            <p>
              {icons.counts.official} itens da GGG e {icons.counts.optional} do PoE2DB têm imagem
              identificada. Restam {icons.counts.missing + icons.counts.ambiguous} sem URL fixa. As
              imagens de gemas podem ser verificadas ao selecionar a base. A caixa indica imagem ausente,
              bloqueada ou desativada.
            </p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-4" data-icon-sample="">
              {Object.entries(icons.sample).map(([id, name]) => (
                <div key={id} className="flex items-center gap-2 text-sm">
                  <Art id={id} name={name} small />
                  {name}
                </div>
              ))}
            </div>
          </div>
        )}
      </details>
    </fieldset>
  )
}

function iconFile(id: string, files = index) {
  if (id.startsWith('Metadata/')) return files.get(id)
  const key = id.replace(/-ilvl-\d+$/, '')
  if (key.startsWith('magic-')) {
    const body = key.replace(/^magic-(?:q\d+-)?/, '')
    for (let i = body.indexOf('-'); i !== -1; i = body.indexOf('-', i + 1)) {
      const file = files.get('magic:' + body.slice(0, i))
      if (file !== undefined) return file
    }
    return undefined
  }
  const offer = /^offer-(.+)-[a-f0-9]{64}$/.exec(key)
  if (offer) return files.get(offer[1]!)
  return files.get(key) ?? files.get(key.replace(/^(?:socketed|corrupted|granted-skill|q\d+)-/, ''))
}

type ArtProps = { id: string; small?: boolean; name?: string; selected?: boolean }
export function Art(props: ArtProps) {
  const choice = useChoice()
  const position = iconFile(props.id)
  const file = position === undefined ? undefined : icons.urls[position]
  if (choice === 'personal' && !file && /^Metadata\/Items\/Gems?\//.test(props.id)) {
    return <GemArt {...props} />
  }
  const source =
    file && /^[a-f0-9]{64}\.(png|webp)$/.test(file)
      ? '/items/' + file
      : (choice !== 'off' && file?.startsWith('https://web.poecdn.com/')) ||
          (choice === 'personal' && file?.startsWith('https://cdn.poe2db.tw/image/'))
        ? file
        : undefined
  return <ItemImage {...props} source={source} />
}

// Selecting a single gem can resolve its inventory art. Lists only reuse a
// previously verified URL, even when hundreds of gems appear in the catalog.
function GemArt(props: ArtProps) {
  const { id, small, selected } = props
  const { data } = useQuery({
    queryKey: ['gem-art', id],
    enabled: !small || !!selected,
    queryFn: ({ signal }) => api<{ url: string | null }>('items/gem-art', { id }, undefined, signal),
    retry: false,
    staleTime: (query) => (query.state.data?.url ? Infinity : 30000),
  })
  const source = data?.url?.startsWith('https://cdn.poe2db.tw/image/Art/2DItems/Gems/')
    ? data.url
    : undefined
  return <ItemImage {...props} source={source} />
}

function ItemImage({ small, name, source }: { small?: boolean; name?: string; source?: string }) {
  const [failed, setFailed] = useState<string>()
  const size = small ? 'thumb' : 'art'
  if (!source || failed === source) {
    return (
      <span
        className={size + ' placeholder-art'}
        role={name ? 'img' : undefined}
        aria-label={name ? name + ' · imagem indisponível' : undefined}
        aria-hidden={!name}
      >
        <Box aria-hidden />
      </span>
    )
  }
  return (
    <span className={size}>
      <Image
        key={source}
        src={source}
        referrerPolicy="no-referrer"
        alt={name ?? ''}
        fill
        unoptimized
        style={{ objectFit: 'contain' }}
        onError={() => setFailed(source)}
      />
    </span>
  )
}

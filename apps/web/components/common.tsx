import * as Dialog from '@radix-ui/react-dialog'
import { useRef, useState, type ReactNode } from 'react'
import {
  BookOpen,
  ChevronDown,
  Flame,
  Heart,
  Wind,
  CircleDot,
  Shield,
  Search,
  Sparkles,
  X,
  PackageOpen,
  Check,
  AlertTriangle,
  Gem,
  Snowflake,
  Zap,
  Footprints,
  Info,
  Anvil,
  History,
  Coins,
  ArrowLeft,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { className, describe, fold, modeLabels } from '@/lib/data'
import type { Base, Form, ItemClass, Target, View, Coverage } from '@/lib/types'
import { Button } from './ui/button'

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const trigger = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content
          onOpenAutoFocus={() => {
            trigger.current = document.activeElement as HTMLElement
          }}
          onCloseAutoFocus={(e) => {
            if (trigger.current?.isConnected) {
              e.preventDefault()
              trigger.current.focus()
            }
          }}
          aria-describedby={undefined}
          className={'modal ' + (wide ? 'wide' : '')}
        >
          <div className="modal-head">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="icon" aria-label="Fechar">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <div className="modal-body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Heading({
  n,
  children,
  action,
}: {
  n?: number
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="heading">
      {n !== undefined && (
        <span className="number">
          <b>{n}</b>
        </span>
      )}
      <h2>{children}</h2>
      {action && <div className="ml-auto">{action}</div>}
    </div>
  )
}
export function SearchBox({
  value,
  onChange,
  placeholder = 'Pesquisar…',
}: {
  value: string
  onChange: (s: string) => void
  placeholder?: string
}) {
  return (
    <label className="search">
      <Search />
      <input
        placeholder={placeholder}
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <PackageOpen />
      <div>{children}</div>
    </div>
  )
}
export function Notice({ children, danger = false }: { children: ReactNode; danger?: boolean }) {
  return (
    <div className={'notice ' + (danger ? 'danger' : '')} role={danger ? 'alert' : 'status'}>
      {danger ? <AlertTriangle /> : <Info />}
      <div>{children}</div>
    </div>
  )
}
export function Art({ id, small = false }: { id: string; small?: boolean }) {
  const atlas: Record<string, number> = {
    Amulet: 0,
    'Active Skill Gem': 1,
    'Meta Skill Gem': 1,
    'Support Skill Gem': 1,
    Ring: 2,
    Helmet: 3,
    'Body Armour': 4,
    Gloves: 5,
    Sceptre: 6,
    Staff: 6,
    Wand: 6,
    LifeFlask: 7,
    ManaFlask: 7,
    UtilityFlask: 7,
    Belt: 8,
  }
  const p = atlas[id]
  return (
    <span
      className={
        (small ? 'thumb' : 'art') +
        (id === 'Boots' ? ' boots' : p != null ? ' sprite' : ' placeholder-art')
      }
      aria-hidden="true"
    >
      {id === 'Boots' ? (
        <span />
      ) : p != null ? (
        <span style={{ backgroundPosition: (p % 3) * 50 + '% ' + Math.floor(p / 3) * 50 + '%' }} />
      ) : (
        <Gem />
      )}
    </span>
  )
}
export function GoalIcon({ target }: { target?: Target }) {
  const key = target?.mod?.group ?? target?.id
  const Icon =
    key === 'MovementVelocity'
      ? Wind
      : key === 'IncreasedLife'
        ? Heart
        : key === 'FireResistance'
          ? Flame
          : key === 'ColdResistance'
            ? Snowflake
            : key === 'LightningResistance'
              ? Zap
              : key === 'sockets'
                ? CircleDot
                : target?.mod?.side === 'prefix'
                  ? Shield
                  : Sparkles
  return (
    <span className={'goal-icon ' + (key ?? '').replace(/[^a-zA-Z]/g, '')}>
      <Icon />
    </span>
  )
}
export function Header({
  view,
  go,
  coverage,
  market,
  version,
}: {
  view: View
  go: (v: View) => void
  coverage?: Coverage
  market: () => void
  version: () => void
}) {
  const t = useTranslations('nav')
  return (
    <header>
      <div className="wrap bar">
        <button className="brand" onClick={() => go('planner')}>
          <svg aria-hidden="true" viewBox="0 0 64 64" fill="none">
            <path stroke="#d2a560" strokeWidth="2" d="M9 22 32 2l23 20M9 40l23 22 23-22" />
            <path
              fill="#f1ce8a"
              d="m32 8 2.7 9 7 2-7 2L32 27l-2.5-6-7.5-2 7.5-2zM2 25h19l3 4h35l-4 7h-9c-5 0-8 4-7 7H21l5-6c2-4-2-6-6-6H16z"
            />
            <path fill="#9c733a" d="M25 51h14l-7 6z" />
          </svg>
          <span>
            Exile <em>Forge</em>
          </span>
        </button>
        <nav aria-label="Principal">
          {(['planner', 'catalog', 'history'] as const).map((v, i) => {
            const Icon = [Anvil, BookOpen, History][i]!
            return (
              <button
                key={v}
                aria-current={
                  view === v || (v === 'planner' && !['catalog', 'history'].includes(view))
                    ? 'page'
                    : undefined
                }
                onClick={() => go(v)}
              >
                <Icon />
                {t(v)}
              </button>
            )
          })}
        </nav>
        <div className="meta">
          <button onClick={version} className="league" title="Ver versão e cobertura">
            <i />
            <span>
              {coverage?.league ?? 'Path of Exile 2'}
              <small>{coverage?.patch ? 'Patch ' + coverage.patch : 'Consultando versão…'}</small>
            </span>
          </button>
          <Button variant="outline" onClick={market}>
            <Coins />
            {t('market')}
          </Button>
        </div>
      </div>
    </header>
  )
}
export function Back({
  onClick,
  label = 'Voltar ao planejador',
}: {
  onClick: () => void
  label?: string
}) {
  return (
    <button className="back" onClick={onClick}>
      <ArrowLeft />
      {label}
    </button>
  )
}
export function Pick({
  title,
  icon,
  value,
  onClick,
}: {
  title: string
  icon: ReactNode
  value: string
  onClick: () => void
}) {
  return (
    <div className="field">
      <span>{title}</span>
      <button aria-label={title + ' · ' + value} onClick={onClick} className="pick">
        {icon}
        <span>{value}</span>
        <ChevronDown className="ml-auto" />
      </button>
    </div>
  )
}
export function CategoryIcon({ id }: { id: string }) {
  return id === 'Boots' ? <Footprints /> : id.includes('Gem') ? <Gem /> : <Shield />
}
export function SelectItem({
  classes,
  bases,
  form,
  category,
  choose,
}: {
  classes: ItemClass[]
  bases: Base[]
  form: Form
  category: boolean
  choose: (id: string) => void
}) {
  const [q, setQ] = useState('')
  const [str, setStr] = useState(''),
    [dex, setDex] = useState(''),
    [int, setInt] = useState('')
  const options = category
    ? classes
    : [
        { name: 'Comparar bases', id: '', classId: form.classId, tags: [], level: null, implicits: [] },
        ...bases,
      ]
  const filtered = options.filter((row) => {
    if (!category && !row.id) return !q && !str && !dex && !int
    const b = row as Base
    if (
      !category &&
      ((str && (b.requirements?.strength ?? 0) > +str) ||
        (dex && (b.requirements?.dexterity ?? 0) > +dex) ||
        (int && (b.requirements?.intelligence ?? 0) > +int))
    )
      return false
    return fold(
      [row.name, category ? className(row.id) : '', ...(b.implicits ?? []), ...(b.tags ?? [])].join(' '),
    ).includes(fold(q))
  })
  return (
    <div className="flow">
      <SearchBox
        value={q}
        onChange={setQ}
        placeholder={
          category ? 'Buscar categoria em português ou inglês' : 'Buscar por base, implícito ou tag'
        }
      />
      {!category && (
        <details>
          <summary>Limitar requisitos de atributos</summary>
          <div className="fields three">
            {[str, dex, int].map((v, i) => (
              <label key={i} className="field">
                {['Força', 'Destreza', 'Inteligência'][i]} até
                <input
                  type="number"
                  min={0}
                  value={v}
                  onChange={(e) => [setStr, setDex, setInt][i]!(e.target.value)}
                />
              </label>
            ))}
          </div>
        </details>
      )}
      <div className="choices">
        {filtered.map((row) => {
          const active = row.id === (category ? form.classId : (form.baseId ?? ''))
          const b = row as Base
          const desc = category
            ? row.name
            : !b.id
              ? 'O motor avalia alternativas da classe nos limites da busca.'
              : [b.level ? 'Nível de obtenção ' + b.level : '', ...b.implicits]
                  .filter(Boolean)
                  .join(' · ')
          return (
            <button
              key={row.id}
              onClick={() => choose(row.id)}
              className={'option ' + (active ? 'selected' : '')}
            >
              <Art id={category ? row.id : form.classId} small />
              <span>
                {category ? className(row.id) : row.name}
                <small>{desc}</small>
              </span>
              {active && <Check className="ml-auto" />}
            </button>
          )
        })}
        {!filtered.length && <Empty>Nenhuma opção para esses filtros.</Empty>}
      </div>
    </div>
  )
}
export function Preview({
  base,
  form,
  targets,
  loading,
}: {
  base?: Base
  form: Form
  targets: Target[]
  loading: boolean
}) {
  const t = useTranslations('create')
  const attrs = base?.requirements
  const selected = !!form.baseId
  return (
    <div className="preview">
      <i className="corner tl" />
      <i className="corner tr" />
      <i className="corner bl" />
      <i className="corner br" />
      <div className="ornament">
        <span />
        {t('preview')}
        <span />
      </div>
      <Art id={form.classId} />
      <h2>{!selected ? 'Base a definir' : (base?.name ?? 'Carregando…')}</h2>
      <div className="subline">
        {className(form.classId)}
        {selected && !!attrs?.level && (
          <>
            {' '}
            <b>·</b> Nível {attrs.level}
          </>
        )}
        {selected && !!attrs?.strength && (
          <>
            {' '}
            <b>·</b> {attrs.strength} For
          </>
        )}
        {selected && !!attrs?.dexterity && (
          <>
            {' '}
            <b>·</b> {attrs.dexterity} Des
          </>
        )}
        {selected && !!attrs?.intelligence && (
          <>
            {' '}
            <b>·</b> {attrs.intelligence} Int
          </>
        )}
      </div>
      <div className="rule">
        <span />
      </div>
      {selected && !!base?.implicits.length && (
        <div className="implicit">{base.implicits.slice(0, 4).join(' · ')}</div>
      )}
      <div className="stats">
        {loading ? (
          <p>Consultando propriedades…</p>
        ) : form.goals.length ? (
          form.goals.map((g, i) => {
            const target = targets.find((t) => t.id === g.id)
            return (
              <div key={i} className={g.mode}>
                <span>
                  {g.mode !== 'required' && modeLabels[g.mode] + ' · '}
                  {target?.name ?? 'Propriedade fora do catálogo'}
                </span>
                <strong>{describe(g, target)}</strong>
              </div>
            )
          })
        ) : (
          <p>Adicione propriedades para compor o item.</p>
        )}
      </div>
    </div>
  )
}

import { readFileSync } from 'node:fs'
import { getCatalog, catalogVersion } from './index.js'

type GemPage = { page: string; art: string }
type GemIndex = { patch: string; build: string; gemPages: Record<string, GemPage> }
type Result = { url: string | null }

const catalog = getCatalog()
const pageIndex: GemIndex = JSON.parse(
  readFileSync(new URL('../../data/normalized/gem-pages.json', import.meta.url), 'utf8'),
)
const gemIds = new Set(
  catalog.bases
    .filter(
      (base) =>
        ['Active Skill Gem', 'Meta Skill Gem', 'Support Skill Gem'].includes(base.classId) &&
        /^Metadata\/Items\/Gems?\/[A-Za-z0-9_]+$/.test(base.id),
    )
    .map((base) => base.id),
)
const limit = 2 * 1024 * 1024

// Bound decoded bytes as well as the optional wire length, including chunked responses.
async function readPage(response: Response) {
  if (!response.body || Number(response.headers.get('content-length')) > limit) return null
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let html = ''
  let bytes = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return html + decoder.decode()
    bytes += value.byteLength
    if (bytes > limit) {
      await reader.cancel()
      return null
    }
    html += decoder.decode(value, { stream: true })
  }
}

function confirmedImage(html: string, id: string, art: string) {
  if (!html.includes('>' + id + '<')) return null
  const tags = html.match(/<meta\s+property="og:image"\s+content="[^"]+"\s*\/?>/g)
  if (tags?.length !== 1) return null
  const url =
    /content="(https:\/\/cdn\.poe2db\.tw\/image\/(Art\/2DItems\/Gems\/[A-Za-z0-9_/-]+)\.webp)"/.exec(
      tags[0],
    )
  return url && url[2] + '.dds' === art ? url[1] : null
}

export function createGemArtClient({
  fetcher = fetch,
  now = Date.now,
  index = pageIndex,
}: { fetcher?: typeof fetch; now?: () => number; index?: GemIndex } = {}) {
  const compatible = index.patch === catalogVersion.patch && index.build === catalogVersion.build
  const cache = new Map<string, string>()
  const inFlight = new Map<string, Promise<Result>>()
  const retryAt = new Map<string, number>()
  let nextRequest = 0

  async function lookup(id: string, { page, art }: GemPage): Promise<Result> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 6000)
    try {
      const target = 'https://poe2db.tw/us/' + page
      const response = await fetcher(target, {
        redirect: 'error',
        signal: controller.signal,
        headers: {
          'User-Agent': 'ExileForgeDataAudit/1.0 (non-commercial icon metadata)',
          Accept: 'text/html',
        },
      })
      if ([403, 429, 503].includes(response.status)) {
        const wait = response.headers.get('retry-after')
        const until = !wait ? 0 : /^\d+$/.test(wait) ? now() + Number(wait) * 1000 : Date.parse(wait)
        nextRequest = Math.max(nextRequest, now() + 60000, until || 0)
      }
      if (
        response.status !== 200 ||
        response.redirected ||
        (response.url && response.url !== target) ||
        !/^text\/html(?:;|$)/i.test(response.headers.get('content-type') ?? '')
      )
        return { url: null }
      const html = await readPage(response)
      const url = html && confirmedImage(html, id, art)
      if (url) cache.set(id, url)
      return { url: url || null }
    } catch {
      return { url: null }
    } finally {
      clearTimeout(timer)
      controller.abort()
      if (!cache.has(id)) retryAt.set(id, now() + 60000)
    }
  }

  return function getGemArt(id: string): Promise<Result> {
    const unavailable = { url: null }
    if (!compatible || !gemIds.has(id) || !Object.hasOwn(index.gemPages, id))
      return Promise.resolve(unavailable)
    const row = index.gemPages[id]
    if (
      !row ||
      !/^[A-Za-z0-9_-]{1,160}$/.test(row.page) ||
      !/^Art\/2DItems\/Gems\/[A-Za-z0-9_/-]+\.dds$/.test(row.art)
    )
      return Promise.resolve(unavailable)
    const url = cache.get(id)
    if (url) return Promise.resolve({ url })
    const active = inFlight.get(id)
    if (active) return active
    const time = now()
    if (time < Math.max(nextRequest, retryAt.get(id) ?? 0)) return Promise.resolve(unavailable)
    nextRequest = time + 1000
    const task = lookup(id, row).finally(() => inFlight.delete(id))
    inFlight.set(id, task)
    return task
  }
}

export const gemArt = createGemArtClient()

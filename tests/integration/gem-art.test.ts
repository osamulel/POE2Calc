import { describe, expect, it, vi } from 'vitest'
import { createGemArtClient } from '../../packages/game-data/gem-art.js'
import index from '../../data/normalized/gem-pages.json' with { type: 'json' }

const leap = 'Metadata/Items/Gems/SkillGemLeapSlam'
const fire = 'Metadata/Items/Gem/SkillGemFireball'
const image = 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/LeapSlamSkillGem.webp'
const html = (id = leap, url = image) =>
  `<meta property="og:image" content="${url}" /><div class="value">${id}</div>`
const page = (body = html()) =>
  new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })

describe('arte individual de gema', () => {
  it('aceita os 770 IDs e caminhos fixados com respostas locais sintéticas', async () => {
    let time = 0
    let expected = ''
    let body = ''
    const fetcher = vi.fn(async (url: Parameters<typeof fetch>[0]) =>
      url === expected ? page(body) : new Response(null, { status: 404 }),
    )
    const client = createGemArtClient({ fetcher, now: () => time })
    for (const [id, row] of Object.entries(index.gemPages)) {
      expected = 'https://poe2db.tw/us/' + row.page
      const url = 'https://cdn.poe2db.tw/image/' + row.art.replace(/\.dds$/, '.webp')
      body = html(id, url)
      expect(await client(id), id).toEqual({ url })
      time += 1000
    }
    expect(fetcher).toHaveBeenCalledTimes(770)
  })
  it('recusa outros IDs, classes, versões e caminhos inseguros sem rede', async () => {
    const fetcher = vi.fn(async () => page())
    const client = createGemArtClient({ fetcher })
    for (const id of [
      '',
      '__proto__',
      leap + ' ',
      leap.toLowerCase(),
      'Metadata/Items/Gems/SkillGemIceNova',
      'Metadata/Items/Currency/CurrencyWeaponQuality',
    ])
      expect(await client(id)).toEqual({ url: null })
    for (const invalid of [
      { ...index, patch: 'outra' },
      { ...index, build: 'outra' },
      ...['../x', 'A/B', 'A?x=1', 'A%2fB', 'https://outro.example/'].map((path) => ({
        ...index,
        gemPages: { [leap]: { ...index.gemPages[leap], page: path } },
      })),
    ]) {
      expect(await createGemArtClient({ fetcher, index: invalid })(leap)).toEqual({ url: null })
    }
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('compartilha a chamada, limita o ritmo sem fila e guarda apenas acertos confirmados', async () => {
    let time = 0
    const fetcher = vi.fn(async () => page())
    const client = createGemArtClient({ fetcher, now: () => time })
    const first = client(leap)
    expect(client(leap)).toBe(first)
    expect(await client(fire)).toEqual({ url: null })
    expect(await first).toEqual({ url: image })
    expect(await client(leap)).toEqual({ url: image })
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher).toHaveBeenCalledWith(
      'https://poe2db.tw/us/Leap_Slam',
      expect.objectContaining({ redirect: 'error' }),
    )
    time = 1000
    expect(await client(fire)).toEqual({ url: null })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('rejeita páginas divergentes, respostas ambíguas, redirecionamentos e conteúdos inválidos', async () => {
    for (const response of [
      page(html(fire)),
      page(html(leap + 'Extra')),
      page(html(leap, image.replace('LeapSlam', 'Other'))),
      page(html(leap, image.replace('tw/', 'tw.example/'))),
      page(html() + html()),
      new Response(null, { status: 302, headers: { location: 'https://other.example/' } }),
      new Response(html()),
      page(html() + 'x'.repeat(2 * 1024 * 1024)),
      new Response(html(), { headers: { 'content-type': 'text/html', 'content-length': '3000000' } }),
    ]) {
      expect(await createGemArtClient({ fetcher: async () => response })(leap)).toEqual({ url: null })
    }
  })
  it('respeita Retry-After também para outra gema', async () => {
    let time = 0
    const fetcher = vi.fn(
      async () => new Response(null, { status: 429, headers: { 'Retry-After': '120' } }),
    )
    const client = createGemArtClient({ fetcher, now: () => time })
    await client(leap)
    time = 119999
    await client(fire)
    expect(fetcher).toHaveBeenCalledTimes(1)
    time++
    await client(leap)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('aborta por tempo e aplica recuo antes de permitir nova tentativa', async () => {
    vi.useFakeTimers()
    try {
      const fetcher = vi.fn(
        (_url: Parameters<typeof fetch>[0], options?: RequestInit) =>
          new Promise<Response>((_, reject) =>
            options?.signal?.addEventListener('abort', () => reject(new Error('abort'))),
          ),
      )
      const client = createGemArtClient({ fetcher })
      const pending = client(leap)
      await vi.advanceTimersByTimeAsync(6000)
      expect(await pending).toEqual({ url: null })
      expect(await client(leap)).toEqual({ url: null })
      expect(fetcher).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(60000)
      fetcher.mockResolvedValueOnce(page())
      expect(await client(leap)).toEqual({ url: image })
    } finally {
      vi.useRealTimers()
    }
  })
})

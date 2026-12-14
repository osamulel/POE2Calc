'use client'

import Image from 'next/image'
import { Box } from 'lucide-react'
import { useState } from 'react'
import icons from '@/lib/icons.json'

const index = new Map<string, string>(Object.entries(icons))

function iconFile(id: string, files = index) {
  if (id.startsWith('Metadata/')) return files.get(id)
  const key = id.replace(/-ilvl-\d+$/, '')
  if (key.startsWith('magic-')) {
    const body = key.replace(/^magic-(?:q\d+-)?/, '')
    for (let i = body.indexOf('-'); i !== -1; i = body.indexOf('-', i + 1)) {
      const file = files.get('magic:' + body.slice(0, i))
      if (file) return file
    }
    return undefined
  }
  const offer = /^offer-(.+)-[a-f0-9]{64}$/.exec(key)
  if (offer) return files.get(offer[1]!)
  return files.get(key) ?? files.get(key.replace(/^(?:socketed|corrupted|granted-skill|q\d+)-/, ''))
}

export function Art({ id, small = false, name }: { id: string; small?: boolean; name?: string }) {
  const file = iconFile(id)
  const [failed, setFailed] = useState<string>()
  const size = small ? 'thumb' : 'art'
  if (!file || failed === file) {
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
        key={file}
        src={'/items/' + file}
        alt={name ?? ''}
        fill
        unoptimized
        style={{ objectFit: 'contain' }}
        onError={() => setFailed(file)}
      />
    </span>
  )
}

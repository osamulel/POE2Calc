import type { Metadata } from 'next'
import { I18n } from './i18n'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/cinzel/latin-600.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/source-serif-4/latin-500.css'
import '@fontsource/source-serif-4/latin-600.css'
import './style.css'
export const metadata: Metadata = {
  title: 'Exile Forge · Planejador de craft para PoE 2',
  description:
    'Planeje o craft, compare custos em Exalted Orbs e acompanhe o passo a passo de itens em Path of Exile 2.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <I18n>{children}</I18n>
      </body>
    </html>
  )
}

'use client'
import { NextIntlClientProvider } from 'next-intl'
import messages from '@/messages/pt-BR.json'
export function I18n({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="America/Sao_Paulo">
      {children}
    </NextIntlClientProvider>
  )
}

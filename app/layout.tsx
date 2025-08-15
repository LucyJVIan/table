import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Таблица сотрудников - AG Grid',
  description: 'Система управления сотрудниками с использованием AG Grid Community',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  )
}

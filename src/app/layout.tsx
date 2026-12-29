import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SCRIPT_INICIAL } from '@/lib/aparencia';
import './globals.css';

export const metadata: Metadata = { title: 'Agendamentos de Saúde', description: 'Organizador de exames e consultas.', robots: { index: false, follow: false }, appleWebApp: { capable: true, title: 'Agendamentos', statusBarStyle: 'default' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0b2350' };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="pt-BR" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: SCRIPT_INICIAL }} /></head><body>{children}</body></html>;
}

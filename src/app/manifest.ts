import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'Agendamentos de Saúde', short_name: 'Agendamentos', lang: 'pt-BR', start_url: `${base}/`, scope: `${base}/`, display: 'standalone', background_color: '#ffffff', theme_color: '#0b2350', icons: [{ src: `${base}/icone-512.png`, sizes: '512x512', type: 'image/png' }] };
}

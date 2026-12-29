import type { NextConfig } from 'next';

// No GitHub Pages o app fica em /nome-do-repositorio: defina NEXT_PUBLIC_BASE_PATH na publicacao.
const config: NextConfig = {
  output: 'export',
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  images: { unoptimized: true },
  turbopack: { root: import.meta.dirname },
};
export default config;

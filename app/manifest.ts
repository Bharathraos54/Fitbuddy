import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FitBuddy',
    short_name: 'FitBuddy',
    description: 'A gym plan that tells you what to do, and why.',
    id: '/',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5f5f0',
    theme_color: '#f5f5f0',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}

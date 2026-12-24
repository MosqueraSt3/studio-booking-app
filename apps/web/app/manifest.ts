import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Natalia Vásquez Studio',
    short_name: 'NV Studio',
    lang: 'es',
    start_url: '/agenda',
    display: 'standalone',
    background_color: '#EDE2CC',
    theme_color: '#513F32',
    icons: [
      { src: '/brand/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/app-icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

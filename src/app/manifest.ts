import type { MetadataRoute } from 'next';

/** Lets a golfer add OpenStats to their home screen and open it like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'OpenStats',
    short_name: 'OpenStats',
    description:
      'Open-source shot-by-shot strokes gained tracking for any golf course. Bring your own scorecard.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#101a2e',
    theme_color: '#101a2e',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

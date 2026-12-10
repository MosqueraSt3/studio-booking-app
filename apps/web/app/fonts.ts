import { Sacramento, Urbanist } from 'next/font/google';

// Mismas fuentes que la landing (NVSLandingPage). Ambas son Google Fonts (licencia OFL):
// uso comercial permitido. next/font las descarga en el build y las sirve desde el propio dominio.

export const urbanist = Urbanist({
  subsets: ['latin'],
  variable: '--font-urbanist',
  display: 'swap',
});

export const sacramento = Sacramento({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-sacramento',
  display: 'swap',
});

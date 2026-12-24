import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';
import { urbanist, sacramento } from './fonts';

export const metadata: Metadata = {
  title: 'Natalia Vásquez Studio',
  description: 'Agenda y administración de Natalia Vásquez Studio',
  appleWebApp: { capable: true, title: 'NV Studio' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: 'white', viewportFit: 'cover' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Render on each request: the CSP nonce (middleware.ts) cannot be baked into a static page
  await connection();

  return (
    <html lang="es" className={`${urbanist.variable} ${sacramento.variable}`}>
      <body className="bg-gray-50 text-gray-900 antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

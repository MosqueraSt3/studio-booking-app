import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';
import { urbanist, sacramento } from './fonts';

export const metadata: Metadata = {
  title: 'Natalia Vasquez Studio — Admin',
  description: 'Admin dashboard for Natalia Vasquez Studio',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${urbanist.variable} ${sacramento.variable}`}>
      <body className="bg-gray-50 text-gray-900 antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

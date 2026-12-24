import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen bg-brand-cream text-brand-brown flex flex-col items-center justify-center text-center px-6">
      <h1 className="text-2xl font-bold">Esta página no existe</h1>
      <p className="mt-2">El enlace puede estar incompleto o haber cambiado.</p>
      <Link href="/agenda" className="mt-6 bg-brand-brown text-brand-white rounded-lg px-5 py-2.5 text-sm font-medium">
        Ir a la agenda
      </Link>
    </main>
  );
}

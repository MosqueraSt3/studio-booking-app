'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="min-h-screen bg-brand-cream text-brand-brown flex flex-col items-center justify-center text-center px-6">
      <h1 className="text-2xl font-bold">Algo falló en esta pantalla</h1>
      <p className="mt-2">Tus datos guardados están a salvo. Intenta abrirla de nuevo.</p>
      <button
        onClick={reset}
        className="mt-6 bg-brand-brown text-brand-white rounded-lg px-5 py-2.5 text-sm font-medium"
      >
        Intentar de nuevo
      </button>
    </main>
  );
}

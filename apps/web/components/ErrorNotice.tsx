'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/** Shows any failure that a screen did not handle itself, so nothing fails in silence. */
export const ErrorNotice = () => {
  const pathname = usePathname();
  const [message, setMessage] = useState('');

  useEffect(() => setMessage(''), [pathname]);

  useEffect(() => {
    const show = (event: PromiseRejectionEvent) => {
      if (event.reason instanceof Error) setMessage(event.reason.message);
    };
    window.addEventListener('unhandledrejection', show);
    return () => window.removeEventListener('unhandledrejection', show);
  }, []);

  if (!message) return null;

  return (
    <div
      role="alert"
      className="fixed bottom-20 md:bottom-4 inset-x-4 z-[60] mx-auto max-w-lg bg-brand-brown text-brand-white rounded-xl shadow-lg px-4 py-3 flex items-center gap-4 text-sm"
    >
      <p className="flex-1">{message}</p>
      <button onClick={() => setMessage('')} className="font-medium underline shrink-0">
        Cerrar
      </button>
    </div>
  );
};

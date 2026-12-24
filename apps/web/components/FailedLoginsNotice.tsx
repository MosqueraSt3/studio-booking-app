'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { auditApi } from '@/lib/api';

/** Two people mistyping do not reach it in a day; someone guessing passwords does. */
const WARN_FROM = 10;

export const FailedLoginsNotice = () => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    auditApi.failedLogins().then((res) => setCount(res.count));
  }, []);

  if (count < WARN_FROM) return null;

  return (
    <p role="alert" className="mb-5 bg-brand-brown text-brand-white rounded-xl px-4 py-3 text-sm">
      Hubo {count} intentos fallidos de entrar a la app en las últimas 24 horas. Si no fueron ustedes, cambien sus
      contraseñas.{' '}
      <Link href="/audit" className="font-medium underline">
        Ver el registro
      </Link>
    </p>
  );
};

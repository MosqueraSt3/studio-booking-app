export const LoadFailed = ({ what, onRetry }: { what: string; onRetry: () => void }) => (
  <div role="alert" className="bg-brand-cream text-brand-brown rounded-xl px-5 py-6 text-center">
    <p className="font-medium">No se pudieron cargar {what}</p>
    <p className="text-sm mt-1">Puede haber información que no estás viendo. Revisa tu internet e intenta de nuevo.</p>
    <button
      onClick={onRetry}
      className="mt-4 bg-brand-brown text-brand-white rounded-lg px-4 py-2 text-sm font-medium hover:brightness-90"
    >
      Intentar de nuevo
    </button>
  </div>
);

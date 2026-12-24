import Image from 'next/image';
import Link from 'next/link';

interface Tab {
  href: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
}

/** Phone only: the brand at the top, and the daily screens within reach of the thumb. */
export const MobileHeader = () => (
  <header className="md:hidden shrink-0 bg-brand-white border-b border-brand-brown/15 pt-[env(safe-area-inset-top)]">
    <div className="h-12 flex items-center justify-center">
      <Image src="/brand/logo-monogram-brown.png" alt="Natalia Vásquez Studio" width={31} height={28} />
    </div>
  </header>
);

export const MobileTabs = ({
  tabs,
  menuIcon,
  menuOpen,
  onMenu,
}: {
  tabs: Tab[];
  menuIcon: React.ReactNode;
  menuOpen: boolean;
  onMenu: () => void;
}) => {
  const itemClass = (active: boolean) =>
    `flex-1 min-w-0 flex flex-col items-center justify-center gap-1 text-[11px] ${
      active ? 'text-brand-brown font-semibold' : 'text-brand-black/60'
    }`;

  return (
    <nav
      aria-label="Accesos rápidos"
      className="md:hidden shrink-0 bg-brand-white border-t border-brand-brown/15 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="h-14 flex">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            prefetch
            aria-current={tab.active ? 'page' : undefined}
            className={itemClass(tab.active)}
          >
            {tab.icon}
            {tab.label}
          </Link>
        ))}
        <button onClick={onMenu} aria-expanded={menuOpen} className={itemClass(false)}>
          {menuIcon}
          Menú
        </button>
      </div>
    </nav>
  );
};

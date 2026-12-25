import { Menu as MenuIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { t } from '@/strings';
import { IconButton } from '@/ui/button';
import { ConfirmProvider } from '@/ui/confirm';
import { Sheet } from '@/ui/dialog';
import { Navigation } from './navigation';

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new address closes the menu
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <ConfirmProvider>
      <a
        href="#main"
        className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-accent px-4 py-2 text-on-accent focus:translate-y-0"
      >
        {t.nav.skip}
      </a>
      <div className="lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)]">
        <div className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-bg px-2 lg:hidden">
          <IconButton label={t.nav.open} onClick={() => setMenuOpen(true)}>
            <MenuIcon />
          </IconButton>
          <span className="font-semibold">{t.appName}</span>
        </div>
        <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={t.nav.label}>
          <Navigation />
        </Sheet>
        <div className="sticky top-0 hidden h-dvh overflow-y-auto border-r lg:block">
          <Navigation />
        </div>
        <main id="main" tabIndex={-1} className="min-h-dvh min-w-0 bg-surface outline-none">
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </ConfirmProvider>
  );
}

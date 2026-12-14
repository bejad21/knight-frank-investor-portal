'use client';

import { Fragment, type ReactNode } from 'react';
import { DialogHost } from '@/features/dialogs/DialogHost';
import { CommandPalette } from '@/features/palette/CommandPalette';
import { Glossary } from '@/features/plus/Glossary';
import { Header, type NavKey } from './Header';
import { usePortal } from './portal';

export function Footer() {
  const { design } = usePortal();
  return (
    <footer className="foot">
      <div className="wrap">
        <img src={`/assets/knight-frank-logo-white.svg`} alt="Knight Frank" width={105} height={43} />
        <p>
          Design mockup by a job candidate, not an official Knight Frank product. Every property, figure and advisor is
          fictional sample data. Photographs are representative. Exchange rates and buying costs are illustrative.
        </p>
      </div>
    </footer>
  );
}

/** The frame around every signed-in page: skip link, header and footer. */
export function Shell({ nav, fixed, children }: { nav: NavKey; fixed?: boolean; children: ReactNode }) {
  const { catalog } = usePortal();
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          const main = document.getElementById('main');
          if (main) { main.tabIndex = -1; main.focus(); }
        }}
      >
        Skip to content
      </a>
      <Header nav={nav} />
      <Fragment key={fixed ? 0 : catalog}>{children}</Fragment>
      <Footer />
      <Glossary />
      <DialogHost />
      <CommandPalette />
    </>
  );
}

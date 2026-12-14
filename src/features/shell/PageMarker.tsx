'use client';

import { usePathname } from 'next/navigation';
import { useLayoutEffect } from 'react';

/**
 * Sets body[data-page] to the current section. The stylesheets key page-specific rules on it, so it must be
 * in place before the first paint of each page.
 */
export function PageMarker() {
  const pathname = usePathname();
  useLayoutEffect(() => {
    const section = pathname.split('/')[2] || 'login';
    document.body.dataset.page = section;
  }, [pathname]);
  return null;
}

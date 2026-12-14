import type { ReactNode } from 'react';
import { Catalog } from '@/features/catalog/Catalog';
import { getCatalog } from '@/server/catalog';
import { isStaff } from '@/server/session';
import { AccountSync } from './AccountSync';
import { AssistantDrawer } from '@/features/assistant/AssistantDrawer';
import { DesignDock } from './DesignDock';
import { SnackHost } from '@/features/staff/Snack';
import { PageMarker } from './PageMarker';
import { Polish } from './Polish';
import { DESIGNS, type DesignKey } from './designs';
import { PortalProvider } from './portal';

/**
 * The root layout of one design. Each design is its own root layout, so moving between designs is a full
 * page load that brings in that design's stylesheet (imported by its layout) and nothing from the others.
 */
export async function DesignRoot({ design, children }: { design: DesignKey; children: ReactNode }) {
  const catalog = await getCatalog();
  const staff = await isStaff();
  return (
    // Browser extensions, such as translators, add attributes to these two elements before React takes over.
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="robots" content="noindex, nofollow" />
        <link rel="icon" href="data:," />
      </head>
      <body suppressHydrationWarning>
        <Catalog data={catalog}>
        <PortalProvider design={DESIGNS[design]} staff={staff}>
          <PageMarker />
          <div id="app">{children}</div>
          <DesignDock />
          <SnackHost />
          <AssistantDrawer />
          <Polish />
          <AccountSync />
        </PortalProvider>
        </Catalog>
      </body>
    </html>
  );
}

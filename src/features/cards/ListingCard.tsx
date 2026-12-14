'use client';

/** The card for whichever design is being viewed. */
import { usePortal } from '@/features/shell/portal';
import type { Property } from '@/lib/types';
import { ClearCard } from './ClearCard';
import { LedgerCard } from './LedgerCard';
import { LensRow } from './LensRow';
import { PlateCard } from './PlateCard';

const CARDS = { a: PlateCard, b: ClearCard, c: LedgerCard };

/** `row` asks design A for its list row (photograph beside the figures), as in the split view; the other designs keep their own card. */
export function ListingCard({ p, row }: { p: Property; row?: boolean }) {
  const { design } = usePortal();
  if (row && design.key === 'a') return <LensRow p={p} />;
  const Card = CARDS[design.key];
  return <Card p={p} />;
}

'use client';

/** The card for whichever design is being viewed. */
import { usePortal } from '@/features/shell/portal';
import type { Property } from '@/lib/types';
import { ClearCard } from './ClearCard';
import { LedgerCard } from './LedgerCard';
import { PlateCard } from './PlateCard';

const CARDS = { a: PlateCard, b: ClearCard, c: LedgerCard };

export function ListingCard({ p }: { p: Property }) {
  const { design } = usePortal();
  const Card = CARDS[design.key];
  return <Card p={p} />;
}

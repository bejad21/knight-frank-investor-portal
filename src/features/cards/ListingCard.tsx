'use client';

import { usePortal } from '@/features/shell/portal';
import type { Property } from '@/lib/types';
import { ClearCard } from './ClearCard';
import { LedgerCard } from './LedgerCard';
import { LensRow } from './LensRow';

const CARDS = { a: LensRow, b: ClearCard, c: LedgerCard };

export function ListingCard({ p }: { p: Property }) {
  const { design } = usePortal();
  const Card = CARDS[design.key];
  return <Card p={p} />;
}

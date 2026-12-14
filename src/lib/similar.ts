import { ALL } from './domain';
import type { Property } from './types';

/** Up to three other investments of the same sector, nearest region first, so a viewer who likes one sees more of its kind. */
export const similar = (p: Property, n = 3): Property[] =>
  ALL.filter((q) => q.slug !== p.slug && q.asset_class === p.asset_class && q.region === p.region)
    .concat(ALL.filter((q) => q.slug !== p.slug && q.asset_class === p.asset_class && q.region !== p.region))
    .slice(0, n);


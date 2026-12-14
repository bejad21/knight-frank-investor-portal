export type DesignKey = 'a' | 'b' | 'c';

export interface Design {
  key: DesignKey;
  /** The route prefix of this design's pages. */
  root: string;
}

// Kept out of the client-only portal module so server components can read it directly.
export const DESIGNS: Record<DesignKey, Design> = {
  a: { key: 'a', root: '/a' },
  b: { key: 'b', root: '/b' },
  c: { key: 'c', root: '/c' },
};

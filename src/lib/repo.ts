import { ADVISORS, ALL, bySlug } from './domain';
import type { Advisor, Property } from './types';

/**
 * Where the pages get their data. The sample implementation reads the bundled JSON; the Supabase
 * implementation will return the same shapes from the database, so the pages do not change.
 */
export interface Repository {
  properties(): Promise<Property[]>;
  property(slug: string): Promise<Property | undefined>;
  advisors(): Promise<Advisor[]>;
}

export const sampleRepo: Repository = {
  properties: async () => ALL,
  property: async (slug) => bySlug(slug),
  advisors: async () => ADVISORS,
};

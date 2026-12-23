import { notFound } from 'next/navigation';
import { HomeA } from '@/features/discover/HomeA';
import { bySlug, loadCatalog } from '@/lib/domain';
import { getCatalog } from '@/server/catalog';
import { StaffOnly } from '@/features/staff/StaffOnly';
import { Login } from '@/features/login/Login';
import { TeamPage } from '@/features/profile/TeamPage';
import { AccountPage } from '@/features/account/AccountPage';
import { PortfolioPage } from '@/features/portfolio/PortfolioPage';
import { ShortlistPage } from '@/features/shortlist/ShortlistPage';
import { StaffForm } from '@/features/staff/StaffForm';
import { StaffList } from '@/features/staff/StaffList';
import { AssetRoute } from '@/features/asset/AssetRoute';
import { SearchPageA } from '@/features/search/SearchPageA';
import { Shell } from '@/features/shell/Shell';
import type { NavKey } from '@/features/shell/Header';
import type { DesignKey } from '@/features/shell/designs';
import type { ReactNode } from 'react';

export interface Resolved {
  title: string;
  nav: NavKey | null;
  body: ReactNode;
  /** True when the page keeps its own copy of the staff records, so a change to them must not redraw it from scratch. */
  staff?: boolean;
}

/** Maps the part of the address after the design prefix to a page, the same for all three designs. Null for an unknown address. */
export function resolve(design: DesignKey, segments: string[] = []): Resolved | null {
  const [first] = segments;
  if (!first) return { title: 'Sign in', nav: null, body: <Login /> };
  if (first === 'home') return { title: 'Discover', nav: 'home', body: <HomeA /> };
  if (first === 'search') return { title: 'Investments', nav: 'search', body: <SearchPageA /> };
  if (first === 'shortlist') return { title: 'Shortlist', nav: 'shortlist', body: <ShortlistPage /> };
  if (first === 'team') return { title: 'Your team', nav: '', body: <TeamPage /> };
  if (first === 'account') return { title: 'Your account', nav: '', body: <AccountPage /> };
  if (first === 'profile') return { title: 'Your account', nav: '', body: <AccountPage initialTab="profile" /> };
  if (first === 'portfolio') return { title: 'Portfolio', nav: 'portfolio', body: <PortfolioPage /> };
  if (first === 'compare') return { title: 'Shortlist', nav: 'shortlist', body: <ShortlistPage initialTab="compare" /> };
  if (first === 'asset' && segments[1]) {
    // A listing the staff desk added is only known to this browser, so an unknown address is left to the client.
    return { title: bySlug(segments[1])?.name ?? 'Investment', nav: 'search', body: <AssetRoute slug={segments[1]} /> };
  }
  if (first === 'admin') {
    if (segments[1] === 'new') return { title: 'Staff desk', nav: '', staff: true, body: <StaffForm slug={null} /> };
    if (segments[1] === 'edit' && segments[2]) return { title: 'Staff desk', nav: '', staff: true, body: <StaffForm slug={segments[2]} /> };
    if (!segments[1]) return { title: 'Staff desk', nav: '', staff: true, body: <StaffList /> };
  }
  return null;
}

export async function titleOf(design: DesignKey, segments?: string[]): Promise<string> {
  // An investment's title is its name, which has to be loaded first.
  const catalog = segments?.[0] === 'asset' ? await getCatalog() : null;
  if (catalog) loadCatalog(catalog);
  return `${resolve(design, segments)?.title ?? 'Not found'} | Investment portal mockup`;
}

export async function DesignPage({ design, segments }: { design: DesignKey; segments?: string[] }) {
  const page = resolve(design, segments);
  if (!page) notFound();
  if (segments?.[0] === 'asset' && segments[1]) {
    const catalog = await getCatalog();
    if (catalog && !catalog.properties.some((p) => p.slug === decodeURIComponent(segments[1]))) notFound();
  }
  const body = page.staff ? <StaffOnly root={`/${design}`}>{page.body}</StaffOnly> : page.body;
  return page.nav === null ? <>{body}</> : <Shell nav={page.nav} fixed={page.staff}>{body}</Shell>;
}

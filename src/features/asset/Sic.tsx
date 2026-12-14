import place from '@/data/place.json';

const ICONS = place.icons as unknown as Record<string, string>;

/** A Phosphor "light" icon from the set the static designs use, on a 256 unit grid. */
export function Sic({ k, className = '' }: { k: string; className?: string }) {
  return <svg className={`ic ${className}`.trim()} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[k] ?? '' }} />;
}

'use client';

/** The Discover search bar and the line under it that opens the assistant. */
import { Typeahead } from '@/features/search/Typeahead';
import { useKeywordSearch } from '@/features/search/useKeywordSearch';
import { Spark } from '@/features/shell/icons';

export function HeroSearch() {
  const goKeyword = useKeywordSearch(false);
  return (
    <>
      <Typeahead onSubmitText={goKeyword} />
      <AskLine />
    </>
  );
}

export function AskLine() {
  return (
    <p className="eg">
      <span className="or">
        <button type="button" className="aiask" onClick={() => window.dispatchEvent(new CustomEvent('kf:ai'))}>
          <Spark />
          <span>Need complex mandate filtering? <b>Ask AI Copilot</b></span>
        </button>
      </span>
    </p>
  );
}

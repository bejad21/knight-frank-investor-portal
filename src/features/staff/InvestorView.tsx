'use client';

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

export function InvestorView({ stage, wide, children }: { stage: RefObject<HTMLDivElement | null>; wide: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ k: number; h?: number }>({ k: 1 });

  useEffect(() => {
    const b = box.current, s = stage.current;
    if (!b || !s) return;
    const measure = () => {
      const k = Math.min(1, b.clientWidth / s.offsetWidth);
      setFit({ k, h: Math.ceil(s.offsetHeight * k) });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(b);
    watch.observe(s);
    return () => watch.disconnect();
  }, [stage]);

  return (
    <div className={`pv${wide ? ' wide' : ''}`} inert ref={box} style={{ height: fit.h }}>
      <div className="pvstage" ref={stage} style={{ scale: `${fit.k}` }}>{children}</div>
    </div>
  );
}

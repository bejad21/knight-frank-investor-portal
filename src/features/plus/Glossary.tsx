'use client';

import { computePosition, flip, offset, shift } from '@floating-ui/dom';
import { useEffect } from 'react';

/** Plain-English meanings shown beside figures. The key is the label text, lower-cased. */
const TERMS: Record<string, string> = {
  'levered irr': 'The yearly return on your own money once the loan is counted. Borrowing lifts it when the property earns more than the loan costs.',
  'unlevered irr': 'The yearly return if you bought with cash and no loan. It shows how good the property is on its own.',
  'equity multiple': 'Total cash back divided by the equity you put in. 2.0× means you get twice your money back over the hold.',
  'cash yield, year 1': 'Income left after paying loan interest in the first year, as a share of the equity you put in.',
  'equity needed': 'The part of the price and buying costs that the loan does not cover. This is the cash you provide.',
  'interest cover': 'Net income divided by the yearly interest bill. Lenders usually ask for at least 1.25× (1.4× for hotels).',
  'debt yield': 'Net income as a share of the loan. A quick test of how safe the loan is for the lender, whatever the interest rate.',
  'average income term': 'The average time left on the leases, weighted by how much income each one pays. Longer means more certain income.',
  'income yield': 'Yearly net income as a share of the price or value.',
  'largest three': 'The share of total value held in your three biggest holdings. Lower means more spread.',
  'largest holding': 'The share of total value held in your single biggest holding.',
  'equal-sized holdings': 'How many holdings you would have if all were the same size. Closer to your real count means better spread.',
  'yield, as quoted': 'Net income divided by the asking price, as the seller states it.',
  'yield, after buying costs': 'Net income divided by the price plus the usual buying costs (tax, fees) for that country.',
  'net income': 'Rent and other income after the costs of running the property, before tax and loan interest.',
};

const INFO = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="kf-i"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';

/**
 * Adds a help button to every definition label that has an entry above, and shows its meaning in a tooltip.
 * Pages render labels in many places, so this watches the document once instead of each page asking for it.
 */
export function Glossary() {
  useEffect(() => {
    let tip: HTMLDivElement | null = null;
    let current: HTMLElement | null = null;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    const show = (btn: HTMLElement) => {
      clearTimeout(hideTimer);
      if (!tip) {
        tip = document.createElement('div');
        tip.className = 'kf-term';
        tip.id = 'kf-term';
        tip.setAttribute('role', 'tooltip');
        document.body.append(tip);
      }
      tip.textContent = btn.dataset.def ?? '';
      tip.hidden = false;
      current = btn;
      btn.setAttribute('aria-describedby', 'kf-term');
      const t = tip;
      computePosition(btn, t, { strategy: 'fixed', placement: 'top', middleware: [offset(8), flip(), shift({ padding: 8 })] }).then(({ x, y }) => {
        Object.assign(t.style, { left: x + 'px', top: y + 'px' });
        t.classList.add('on');
      });
    };
    const hide = () => {
      hideTimer = setTimeout(() => {
        if (tip) { tip.classList.remove('on'); tip.hidden = true; }
        current?.removeAttribute('aria-describedby');
        current = null;
      }, 60);
    };

    const decorate = () => {
      document.querySelectorAll<HTMLElement>('main dt, #app dt').forEach((dt) => {
        if (dt.dataset.kfT) return;
        const label = dt.textContent?.trim() ?? '';
        const def = TERMS[label.toLowerCase()];
        if (!def) return;
        dt.dataset.kfT = '1';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'kf-help';
        b.setAttribute('aria-label', `What is ${label}?`);
        b.dataset.def = def;
        b.innerHTML = INFO;
        dt.append(b);
        ['mouseenter', 'focus'].forEach((e) => b.addEventListener(e, () => show(b)));
        ['mouseleave', 'blur'].forEach((e) => b.addEventListener(e, hide));
        b.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (current === b && tip && !tip.hidden) hide(); else show(b);
        });
      });
    };

    decorate();
    // Pages swap their content without a reload, so labels that arrive later are picked up as they appear.
    const mo = new MutationObserver(() => decorate());
    mo.observe(document.body, { childList: true, subtree: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && tip && !tip.hidden) hide(); };
    const scroll = () => { if (tip && !tip.hidden) hide(); };
    addEventListener('keydown', key, true);
    addEventListener('scroll', scroll, { passive: true });
    return () => {
      mo.disconnect();
      removeEventListener('keydown', key, true);
      removeEventListener('scroll', scroll);
      clearTimeout(hideTimer);
      tip?.remove();
    };
  }, []);
  return null;
}
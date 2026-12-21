'use client';

/**
 * The Ask AI drawer. It lives beside the page, not inside it, so a conversation carries on while the investor moves
 * around. The engine that answers is large and is only fetched once the drawer is first opened.
 */
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { SaveButton } from '@/features/cards/buttons';
import { Chev, Spark } from '@/features/shell/icons';
import { Photo } from '@/features/shell/Photo';
import { usePortal } from '@/features/shell/portal';
import { ALL } from '@/lib/domain';
import { place } from '@/lib/format';
import { priceYield } from '@/lib/money';
import { HOLDINGS } from '@/lib/portfolio';
import { filtersToQuery } from '@/lib/search';
import type { Filters, Property } from '@/lib/types';
import { assistantEnv, type Answer, type Engine, type Turn } from './env';
import { answerBlocks, itemHtml } from './format';

type Msg = { hello: true } | { pending: true } | { you: string } | Answer;

const EXAMPLES = [
  'Show me all logistics assets in Europe yielding above 6.5%',
  'Which of my holdings has the weakest return?',
  'What should I worry about in my portfolio?',
  'Compare the three highest-yielding offices in the UK',
  'What did I look at recently?',
  'Add the first two to my shortlist',
];

/** Names the answer formatter keeps whole, longest first. Worked out when asked for, once the listings have loaded. */
const known = () => [...new Set([...ALL.map((p) => p.name), ...HOLDINGS.map((h) => h.name)])].sort((a, b) => b.length - a.length);

const Arrow = () => <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11M9 3.5 13.5 8 9 12.5" /></svg>;

const isAnswer = (m: Msg): m is Answer => 'text' in m;

export function AssistantDrawer() {
  const { design, profile, settings, setSaved } = usePortal();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [ideas, setIdeas] = useState(false);
  const [convo, setConvo] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const engine = useRef<Promise<Engine>>(null);
  const busy = useRef(false);
  // Questions are asked from event handlers that outlive a render, so they read the latest of these.
  const log = useRef<Msg[]>([]);
  const nav = useRef(router);
  nav.current = router;

  const show = useCallback((next: Msg[]) => {
    log.current = next;
    setConvo(next);
  }, []);

  const openDrawer = useCallback(() => {
    if (!log.current.length) show([{ hello: true }]);
    setOpen(true);
  }, [show]);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) document.querySelector<HTMLElement>('.askai')?.focus();
  }, []);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      if (matchMedia('(min-width: 100rem)').matches) el.show();
      else el.showModal();
      input.current?.focus();
    } else if (!open && el.open) el.close();
    document.body.classList.toggle('ai-open', open);
  }, [open]);

  // Each page draws its own header, so the button that opens the drawer is told again after a move.
  useEffect(() => {
    document.querySelector('.askai')?.setAttribute('aria-expanded', String(open));
  }, [open, pathname]);

  useEffect(() => () => document.body.classList.remove('ai-open'), []);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [convo, open]);

  useEffect(() => {
    const toggle = () => (dialog.current?.open ? close() : openDrawer());
    const escape = (e: KeyboardEvent) => {
      // Escape belongs to whatever sits on top first.
      if (e.key === 'Escape' && dialog.current?.open && !document.querySelector('#lb[open], #dlg[open], .dd [aria-expanded="true"]')) close();
    };
    window.addEventListener('kf:ai', toggle);
    document.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('kf:ai', toggle);
      document.removeEventListener('keydown', escape);
    };
  }, [close, openDrawer]);

  const loadEngine = useCallback(() => {
    engine.current ??= import('./engine.generated').then(({ createEngine }) => createEngine(assistantEnv(
      () => (window.location.pathname.slice(design.root.length) || '/home') + window.location.search,
      (to) => nav.current.push(design.root + to),
    )));
    return engine.current;
  }, [design.root]);

  const undo = useCallback((k: number, list: Msg[] = log.current): Msg[] => {
    const m = list[k];
    if (!m || !isAnswer(m) || !m.receipt) return list;
    setSaved(m.receipt.before);
    return list.map((x, i) => (i === k ? { ...m, receipt: { ...m.receipt!, undone: true } } : x));
  }, [setSaved]);

  const ask = useCallback(async (question: string) => {
    const q = question.trim();
    if (!q || busy.current) return;
    setIdeas(false);
    openDrawer();
    if (/^\s*undo\b/i.test(q)) {
      const k = log.current.map((m, i) => (isAnswer(m) && m.receipt && !m.receipt.undone ? i : -1)).filter((i) => i >= 0).pop();
      const list: Msg[] = [...log.current, { you: q }];
      show(k === undefined
        ? [...list, { text: 'There is nothing to undo.', via: 'guard', tools: [] }]
        : [...undo(k, list), { text: 'Undone. Your shortlist is back as it was.', via: 'tools', tools: ['shortlist'] }]);
      return;
    }
    const history: Turn[] = log.current
      .filter((m): m is { you: string } | Answer => 'you' in m || (isAnswer(m) && !!m.text))
      .slice(-6)
      .map((m) => ('you' in m ? { role: 'user', text: m.you } : { role: 'assistant', text: m.text }));
    const wait: Msg = { pending: true };
    busy.current = true;
    show([...log.current, { you: q }, wait]);
    let answer: Answer;
    try {
      const ready = await loadEngine();
      ready.refresh();
      answer = await ready.agent.ask(q, history);
    } catch (e) {
      console.error(e);
      // A failed download must not be remembered, so the next question tries again.
      engine.current = null;
      answer = { text: 'Something went wrong on my side. Please try again.', via: 'guard', tools: [] };
    }
    busy.current = false;
    show(log.current.map((m) => (m === wait ? answer : m)));
  }, [loadEngine, openDrawer, show, undo]);

  // The buttons under an answer act on that answer's own list, so an older answer still means what it showed.
  const act = useCallback(async (kind: 'add' | 'compare', m: Answer) => {
    if (busy.current || !m.list?.length) return;
    const slugs = m.list.map((p) => p.slug);
    const wait: Msg = { pending: true };
    busy.current = true;
    show([...log.current, { you: kind === 'add' ? 'Add these to my shortlist' : 'Compare these' }, wait]);
    let answer: Answer;
    try {
      const ready = await loadEngine();
      ready.refresh();
      answer = ready.agent.act(kind, slugs) ?? { text: 'I could not do that. Please try again.', via: 'guard', tools: [] };
    } catch (e) {
      console.error(e);
      engine.current = null;
      answer = { text: 'Something went wrong on my side. Please try again.', via: 'guard', tools: [] };
    }
    busy.current = false;
    show(log.current.map((x) => (x === wait ? answer : x)));
  }, [loadEngine, show]);

  // Fetched as soon as the drawer opens, so the first question does not wait for it.
  const [labels, setLabels] = useState<Record<string, string>>({});
  useEffect(() => {
    if (open) loadEngine().then((e) => setLabels(e.agent.LABEL), () => { engine.current = null; });
  }, [open, loadEngine]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(text);
    setText('');
  };

  // A link that goes somewhere closes the drawer; buttons such as Add to shortlist keep it open.
  const clicked = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('a[href^="/"]')) close(false);
  };

  const href = (hash: string) => design.root + hash.replace(/^#/, '');
  const mapHref = (f: Record<string, unknown>) =>
    `${design.root}/search${filtersToQuery({ ...f, view: window.matchMedia('(max-width: 64rem)').matches ? 'map' : 'split' } as unknown as Filters)}`;

  const hits = (list: Property[]) => (
    <ul className="hits">
      {list.slice(0, 8).map((p) => (
        <li key={p.slug}>
          <Link href={`${design.root}/asset/${p.slug}`}><Photo id={p.photos[0]} /></Link>
          <Link href={`${design.root}/asset/${p.slug}`}><b>{p.name}</b><small>{place(p)}. {priceYield(p, settings)}</small></Link>
          <SaveButton p={p} />
        </li>
      ))}
    </ul>
  );

  const answer = (m: Answer, k: number) => (
    <div className="kf" key={k}>
      {answerBlocks(m.text, known(), m.raw).map(({ tag: Tag, className, html }, i) => <Tag key={i} className={className} dangerouslySetInnerHTML={{ __html: html }} />)}
      {m.rows && (
        <>
          <p className="cmpl">Side by side</p>
          <ul className="al">{m.rows.map((r) => <li key={r} dangerouslySetInnerHTML={{ __html: itemHtml(r) + '<span class="sr">; </span>' }} />)}</ul>
        </>
      )}
      {!!m.chips?.length && <p className="chips">{m.chips.map((c) => <span className="chip" key={c}>{c}</span>)}</p>}
      {!!(m.assumed?.length || m.skipped?.length || m.leftOut?.length) && (
        <dl>
          {!!m.assumed?.length && <div><dt>Assumed</dt><dd>{m.assumed.join('. ')}</dd></div>}
          {!!m.leftOut?.length && <div><dt>Left out</dt><dd>{m.leftOut.join('. ')}</dd></div>}
          {!!m.skipped?.length && <div><dt>Could not apply</dt><dd>Not held: {m.skipped.join(', ')}</dd></div>}
        </dl>
      )}
      {!!m.list?.length && hits(m.list)}
      {m.receipt && (
        <p className={`receipt ${m.receipt.undone ? 'undone' : ''}`}>
          <svg className="dia" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0l6 6-6 6-6-6z" /></svg>
          <span>{m.receipt.undone ? 'Undone' : m.receipt.what}</span>
          {!m.receipt.undone && <button className="link" onClick={() => show(undo(k))}>Undo</button>}
        </p>
      )}
      {m.cite && <p className="cite">{m.cite}</p>}
      {m.note && <p className="cite">{m.note}</p>}
      {m.via && m.via !== 'guard' && !!m.tools?.length && (
        <p className={`via ${m.via}`}><span>{m.via === 'ai' ? 'AI answer' : 'From your records'}</span>{m.tools.map((t, i) => <i key={i}>{labels[t] || t}</i>)}</p>
      )}
      <div className="acts">
        {m.go && <Link className="btn" href={href(m.go)}>{m.goLabel || 'Open the comparison'}</Link>}
        {!!m.list && m.list.length > 1 && !m.receipt && (
          <button className="btn ghost" onClick={() => void act('add', m)}>Add {m.list.length > 5 ? 'all ' + m.list.length : 'these'} to shortlist</button>
        )}
        {!!m.list && m.list.length > 1 && !m.go && !m.receipt && (
          <button className="btn ghost" onClick={() => void act('compare', m)}>Compare</button>
        )}
        {m.f && <Link className="btn ghost" href={mapHref(m.f)}>Show on the map</Link>}
        {m.alts?.map(([label, q]) => <button className="btn ghost" key={label} onClick={() => void ask(q)}>{label}</button>)}
        {m.ask && (
          <button className={`btn${m.via === 'down' ? '' : ' ghost'}`} onClick={() => window.dispatchEvent(new CustomEvent('kf:dialog', { detail: { name: 'enquire', slug: m.askSlug } }))}>
            Contact your advisor
          </button>
        )}
      </div>
    </div>
  );

  const fresh = convo.length === 1 && 'hello' in convo[0];

  return (
    <dialog id="ai" ref={dialog} className={`drawer${fresh ? ' fresh' : ''}`} aria-labelledby="aih" onClick={clicked} onCancel={(e) => { e.preventDefault(); close(); }}>
      <header>
        <span className="aimark"><Spark /></span>
        <div><h2 id="aih">AI Copilot</h2><p>Screen, shortlist and compare in your own words. Sample data only.</p></div>
        <button className="aix" aria-label="Close the assistant" onClick={() => close()}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 4.5l11 11M15.5 4.5l-11 11" /></svg>
        </button>
      </header>
      <div className="convo" aria-live="polite" ref={box}>
        {convo.map((m, k) => {
          if ('hello' in m) {
            return (
              <div className="hello" key={k}>
                <h3>Hello {profile.contact.split(' ')[0]}, how can I help you today?</h3>
                <p>Ask me to find, compare or shortlist investments, or ask about your own portfolio, your recent searches or a listing. I only use figures held in the records.</p>
                <p className="tryh">Press one to try it</p>
                <ul className="prompts">{EXAMPLES.map((e) => <li key={e}><button type="button" onClick={() => void ask(e)}><span>{e}</span><Arrow /></button></li>)}</ul>
              </div>
            );
          }
          if ('pending' in m) return <div className="kf typing" role="status" key={k}><span className="sr">Looking that up</span><i /><i /><i /></div>;
          if ('you' in m) return <p className="you" key={k}><span className="sr">You: </span>{m.you}</p>;
          return answer(m, k);
        })}
      </div>
      <form onSubmit={submit}>
        <div className="ideas-wrap">
          <button type="button" className="ideas" aria-expanded={ideas} aria-controls="aieg" onClick={() => setIdeas(!ideas)}>
            <Spark /><span>Ideas to try</span><Chev className="chv" />
          </button>
          <ul id="aieg" className="ideas-list" hidden={!ideas}>
            {EXAMPLES.map((e) => <li key={e}><button type="button" onClick={() => void ask(e)}><span>{e}</span><Arrow /></button></li>)}
          </ul>
        </div>
        <div className="ask small">
          <label className="sr" htmlFor="aiq">Ask about investments</label>
          <input id="aiq" ref={input} autoComplete="off" placeholder={open ? `Ask across all ${ALL.length} investments` : 'Ask about investments'} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn">Ask<Arrow /></button>
        </div>
        <p className="note">It can shortlist and compare, with Undo. It never sends messages or requests for you.</p>
      </form>
    </dialog>
  );
}

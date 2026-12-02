import { useEffect, useRef, useState } from "react";

export type NotchItem = { name: string; kind: string; run: () => void };

const icon = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const PROMPT = "Tell your event what you need";

/** Is the person typing somewhere, so single letter shortcuts should stay out of the way. */
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

/**
 * A notch rising from the bottom edge of the event home. It is the talk bar and the search in one:
 * open it, type, and either ask your event (Enter) or jump to a section, person or action from the list.
 */
/** Fired by anything else on the page (the tab row's talk button) to open the bar. */
export const OPEN_TALK_EVENT = "mangooo:talk";

export function NotchToolbar({ items, suggestions, phaseLabel, onAsk, onPrev, onNext, onCopy, tucked = false }: {
  items: NotchItem[];
  suggestions: string[];
  phaseLabel: string;
  onAsk: (q: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onCopy: () => void;
  /** In tab mode the bar stays out of sight until it is opened. */
  tucked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const q = query.trim();
  const lower = q.toLowerCase();
  const matches = items.filter((i) => i.name.toLowerCase().includes(lower) || i.kind.toLowerCase().includes(lower));
  const ask = (text: string): NotchItem => ({ name: text, kind: "Ask your event", run: () => onAsk(text) });
  // A short query that starts a section or page name ("sett", "people") jumps there first; anything else asks your event first.
  const direct = q.length >= 3 ? matches.filter((i) => i.name.toLowerCase().startsWith(lower)) : [];
  const shown: NotchItem[] = q ? [...direct, ask(q), ...matches.filter((i) => !direct.includes(i))] : [...suggestions.slice(0, 3).map((t) => ({ ...ask(t), kind: "Suggestion" })), ...matches];

  const start = () => { setQuery(""); setActive(0); setOpen(true); };
  const pick = (i: NotchItem | undefined) => { if (!i) return; setOpen(false); setQuery(""); i.run(); };

  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  useEffect(() => {
    const openIt = () => start();
    window.addEventListener(OPEN_TALK_EVENT, openIt);
    return () => window.removeEventListener(OPEN_TALK_EVENT, openIt);
  }, []);

  // "/" opens the bar and "C" copies the link from anywhere on the page, unless the person is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === "/") { e.preventDefault(); start(); }
      else if (e.key.toLowerCase() === "c" && !open) onCopy();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCopy]);

  // A click anywhere else closes it.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!frame.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const keys = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((v) => (shown.length ? (v + step + shown.length) % shown.length : 0));
    }
    if (e.key === "Enter") { e.preventDefault(); pick(shown[active]); }
  };

  return (
    <div ref={frame} className="notch-frame" onKeyDown={keys}>
      {open && (
        <div id="notch-results" className="notch-results" role="listbox" aria-label="Ask or jump to">
          {shown.map((item, index) => (
            <button
              key={`${item.kind}-${item.name}`}
              id={`notch-opt-${index}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={index === active}
              onPointerMove={() => setActive(index)}
              onClick={() => pick(item)}
            >
              <b>{item.name}</b> <span>{item.kind}</span>
            </button>
          ))}
          {shown.length === 0 && <p>Type to ask your event, or to search the page.</p>}
        </div>
      )}
      {(open || !tucked) && <div className="notch" role="toolbar" aria-label="Talk to your event" data-open={open || undefined}>
        {open ? (
          <label className="notch-field">
            <svg {...icon}><path d="M8 2.5 9.3 6.7 13.5 8 9.3 9.3 8 13.5 6.7 9.3 2.5 8 6.7 6.7Z" /></svg>
            <input
              ref={input}
              type="text"
              placeholder={`${PROMPT}, or search`}
              aria-label={PROMPT}
              aria-controls="notch-results"
              aria-activedescendant={shown[active] ? `notch-opt-${active}` : undefined}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            />
            <button type="button" aria-label="Close" onClick={() => setOpen(false)}><kbd>esc</kbd></button>
          </label>
        ) : (
          <div className="notch-row">
            <button type="button" aria-label="Open the event menu" onClick={start}>
              <svg {...icon}><path d="M3 4.5h10M3 8h7M3 11.5h4" /></svg>
            </button>
            <button type="button" className="group" onClick={start}>
              <span className="glow-text">{PROMPT}</span> <kbd>/</kbd>
            </button>
            <i />
            <button type="button" aria-label="Previous phase" onClick={onPrev}>
              <svg {...icon}><path d="M9.5 3.5 5 8l4.5 4.5" /></svg>
            </button>
            <span className="notch-label" aria-live="polite">{phaseLabel}</span>
            <button type="button" aria-label="Next phase" onClick={onNext}>
              <svg {...icon}><path d="M6.5 3.5 11 8l-4.5 4.5" /></svg>
            </button>
            <i />
            <button type="button" onClick={onCopy}>Copy link <kbd>C</kbd></button>
          </div>
        )}
      </div>}
    </div>
  );
}

import { diffWords } from './verdict';

type Child = Node | string | null | false;

/** Builds an element. Text always goes in as text, so an edited report can't inject markup. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string | boolean | ((e: Event) => void)> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') el.addEventListener(name, value);
    else if (value === true) el.setAttribute(name, '');
    else if (value !== false) el.setAttribute(name, value);
  }
  el.append(...children.filter((c): c is Node | string => c !== null && c !== false));
  return el;
}

/** Marks the words of `next` that aren't in `previous`, in order. Display only. */
export function markNewWords(previous: string, next: string): (Node | string)[] {
  return diffWords(previous, next)
    .filter((w) => w.kind !== 'gone')
    .flatMap((w, i) => [i ? ' ' : '', w.kind === 'new' ? h('mark', {}, w.word) : w.word]);
}

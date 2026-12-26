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
  const a = previous.split(/\s+/);
  const b = next.split(/\s+/);
  const common: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i]![j] = a[i] === b[j] ? common[i + 1]![j + 1]! + 1 : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
    }
  }
  const out: (Node | string)[] = [];
  for (let i = 0, j = 0; j < b.length; ) {
    if (i < a.length && a[i] === b[j]) {
      out.push(b[j]!);
      i++, j++;
    } else if (i < a.length && common[i + 1]![j]! >= common[i]![j + 1]!) {
      i++;
      continue;
    } else {
      out.push(h('mark', {}, b[j]!));
      j++;
    }
    if (j < b.length) out.push(' ');
  }
  return out;
}

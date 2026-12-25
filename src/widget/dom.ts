export function node<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: (Node | string)[]) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children);
  return el;
}
export function button(text: string, action: () => void, className = '') {
  const el = node('button', className, text);
  el.type = 'button';
  el.addEventListener('click', action);
  return el;
}
export function httpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    const url = new URL(value, document.baseURI);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}
export function link(href: string, label: string, className = '') {
  const el = node('a', className, label);
  el.href = href;
  el.target = '_blank';
  el.rel = 'noopener noreferrer';
  return el;
}
export function image(src: unknown, alt: unknown) {
  const url = httpUrl(src);
  if (!url) return undefined;
  const el = node('img');
  el.src = url;
  el.alt = typeof alt === 'string' ? alt : '';
  el.loading = 'lazy';
  return el;
}

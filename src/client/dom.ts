export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** 바뀐 곳만 고친다. 그림이 깜빡이거나 적던 글자가 사라지지 않게 한다. */
export function morph(root: Element, html: string): void {
  const next = root.cloneNode(false) as Element;
  next.innerHTML = html;
  kids(root, next);
}
function kids(a: Node, b: Node): void {
  const olds = [...a.childNodes], news = [...b.childNodes];
  news.forEach((n, i) => {
    const o = olds[i];
    if (!o) a.appendChild(n);
    else if (!same(o, n)) a.replaceChild(n, o);
    else if (o instanceof Element) { attrs(o, n as Element); if (o.innerHTML !== (n as Element).innerHTML) kids(o, n); }
    else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
  });
  olds.slice(news.length).forEach((o) => a.removeChild(o));
}
const same = (a: Node, b: Node) => a.nodeName === b.nodeName && (!(a instanceof Element) || (a as HTMLElement).dataset.key === (b as HTMLElement).dataset.key);
function attrs(a: Element, b: Element): void {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && name !== 'src') a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
}

// Only GROWI's own authenticated attachment routes, never arbitrary remote URLs.
export function pdfAttachment(href, label, base) {
  if (typeof href !== 'string' || typeof label !== 'string') return null;
  const name=label.trim();
  if (!/\.pdf$/i.test(name)) return null;
  try {
    const root=new URL(base);
    const url=new URL(href,root);
    if (url.origin!==root.origin || !/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    if (!/^\/(?:attachment|download)\/[a-f0-9]{24}\/?$/i.test(url.pathname)) return null;
    url.hash='';
    return {url:url.href,name};
  } catch { return null; }
}
export function textOf(children) {
  if (typeof children==='string' || typeof children==='number') return String(children);
  if (Array.isArray(children)) return children.map(textOf).join('');
  return children?.props ? textOf(children.props.children) : '';
}

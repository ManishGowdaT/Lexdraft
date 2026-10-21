export function ClientDetailNavigation({ links }: { links: { id: string; label: string }[] }) {
  return <nav className="client-detail-navigation" aria-label="On this page">{links.map(link => <a key={link.id} href={`#${link.id}`} onClick={event => {
    const section = document.getElementById(link.id);
    if (section) { event.preventDefault(); section.scrollIntoView({ block: 'start', behavior: 'instant' }); section.focus({ preventScroll: true }); }
  }}>{link.label}</a>)}</nav>;
}

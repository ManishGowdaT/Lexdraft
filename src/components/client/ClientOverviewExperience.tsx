import React, { useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, ClipboardList, FilePlus2, FileText, FolderOpen, Scale, ShieldCheck } from 'lucide-react';

const destinations = [
  { to: '/client/services', eyebrow: 'Legal services', title: 'Find a legal service', body: 'Explore legal services and send a request for your legal team to review.', icon: FilePlus2, number: '01' },
  { to: '/client/requests', eyebrow: 'Request management', title: 'Keep requests moving', body: 'Follow responses and provide additional information when it is requested.', icon: ClipboardList, number: '02' },
  { to: '/client/matters', eyebrow: 'Case progress', title: 'Follow your matter', body: 'Track shared matters, legal team tasks, signing, payments and delivery.', icon: FolderOpen, number: '03' },
  { to: '/client/documents', eyebrow: 'Released documents', title: 'Review shared versions', body: 'Open the document versions your legal team has released to your account.', icon: FileText, number: '04' },
];

type OverviewSummary = { requests: number; matters: number; documents: number };

export const ClientOverviewExperience: React.FC<{ summary?: OverviewSummary }> = ({ summary }) => {
  const railRef = useRef<HTMLDivElement>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(true);
  const updateControls = () => {
    const rail = railRef.current;
    if (!rail) return;
    setCanGoBack(rail.scrollLeft > 4);
    setCanGoForward(rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 4);
  };
  React.useEffect(() => {
    updateControls();
    const rail = railRef.current;
    if (!rail || !('ResizeObserver' in window)) return;
    const observer = new ResizeObserver(updateControls);
    observer.observe(rail);
    return () => observer.disconnect();
  }, []);
  const move = (direction: number) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: direction * (rail.firstElementChild?.getBoundingClientRect().width || 360) + direction * 24, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  return <>
    <nav aria-label="Quick access" className="client-destination-strip">
      {destinations.map(({ to, icon: Icon }, index) => <Link key={to} to={to}><span className="client-destination-icon"><Icon size={21} strokeWidth={1.5} aria-hidden="true" /></span><span className="client-destination-label">{['Services', 'My requests', 'Matters', 'Documents'][index]}<small>Open workspace</small></span><ArrowUpRight size={15} className="client-destination-arrow" aria-hidden="true" /></Link>)}
    </nav>
    <section className="client-showcase" aria-labelledby="client-showcase-title">
      <div className="client-showcase-copy"><p className="client-eyebrow">The LexDraft client workspace</p><h2 id="client-showcase-title">Your legal journey,<br />clearly connected.</h2><p>Follow the work your legal team shares with you, review released documents, and keep your next steps in view.</p>{summary && <dl className="client-overview-summary"><div><dt>Requests</dt><dd>{summary.requests}</dd></div><div><dt>Shared matters</dt><dd>{summary.matters}</dd></div><div><dt>Released versions</dt><dd>{summary.documents}</dd></div></dl>}<div className="client-showcase-actions"><Link className="client-primary-link" to="/client/services">Explore services <ArrowRight size={17} aria-hidden="true" /></Link><Link to="/client/matters" className="client-inline-link">View your matters <ArrowUpRight size={17} aria-hidden="true" /></Link></div><span className="client-trust-note"><ShieldCheck size={16} aria-hidden="true" />Only content shared with your account is visible.</span></div>
      <div className="client-document-art" aria-hidden="true"><div className="client-art-orbit" /><div className="client-art-paper client-art-paper-back" /><div className="client-art-paper client-art-paper-front"><div className="client-art-letterhead"><Scale size={25} strokeWidth={1.5} /><span>LexDraft<span>LEGAL WORK. CLEARLY CONNECTED.</span></span></div><div className="client-art-document-label">Your next chapter.</div><div className="client-art-line client-art-line-wide" /><div className="client-art-line" /><div className="client-art-line client-art-line-short" /><div className="client-art-rule" /><div className="client-art-line client-art-line-wide" /><div className="client-art-line" /><div className="client-art-line client-art-line-wide" /><div className="client-art-line client-art-line-short" /><div className="client-art-signature">LexDraft</div><div className="client-art-seal"><ShieldCheck size={30} strokeWidth={1.4} /></div></div><span className="client-art-caption">A little less complexity.<br />A lot more clarity.</span></div>
    </section>

    <section className="client-discover" aria-labelledby="client-discover-title" data-client-reveal>
      <div className="client-discover-heading"><div><p className="client-eyebrow">Workspace guide</p><h2 id="client-discover-title">Choose your next step.</h2></div><Link to="/client/services" className="client-inline-link">Explore services <ArrowUpRight size={17} aria-hidden="true" /></Link></div>
      <div ref={railRef} id="client-discover-rail" className="client-card-rail" onScroll={updateControls} tabIndex={0} aria-label="Workspace destinations">
        {destinations.map(({ to, eyebrow, title, body, icon: Icon, number }) => <Link key={to} to={to} className="client-discover-card"><p>{eyebrow}</p><h3>{title}</h3><span className="client-discover-description">{body}</span><div className="client-discover-art" aria-hidden="true"><span>{number}</span><Icon size={90} strokeWidth={0.8} /></div><span className="client-card-arrow"><ArrowUpRight size={20} aria-hidden="true" /><span className="sr-only">Open {eyebrow.toLowerCase()}</span></span></Link>)}
      </div>
      <div className="client-rail-controls"><button type="button" disabled={!canGoBack} aria-label="Previous workspace card" aria-controls="client-discover-rail" onClick={() => move(-1)}><ChevronLeft size={22} aria-hidden="true" /></button><button type="button" disabled={!canGoForward} aria-label="Next workspace card" aria-controls="client-discover-rail" onClick={() => move(1)}><ChevronRight size={22} aria-hidden="true" /></button></div>
    </section>
  </>;
};

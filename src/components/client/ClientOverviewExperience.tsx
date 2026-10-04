import React, { useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, ClipboardList, FilePlus2, FileText, FolderOpen, Scale, ShieldCheck } from 'lucide-react';

const destinations = [
  { to: '/client/services', eyebrow: 'Start something new', title: 'The right document.\nA clear first step.', body: 'Explore legal services and send a request for your legal team to review.', icon: FilePlus2, number: '01' },
  { to: '/client/requests', eyebrow: 'Stay connected', title: 'Your requests.\nAlways in view.', body: 'Follow responses and provide additional information when it is requested.', icon: ClipboardList, number: '02' },
  { to: '/client/matters', eyebrow: 'Follow the progress', title: 'See the work.\nKnow the next step.', body: 'Track shared matters, legal team tasks, signing, payments and delivery.', icon: FolderOpen, number: '03' },
  { to: '/client/documents', eyebrow: 'Review with clarity', title: 'Your documents.\nSecurely shared.', body: 'Open the document versions your legal team has released to your account.', icon: FileText, number: '04' },
];

export const ClientOverviewExperience: React.FC = () => {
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
      {destinations.map(({ to, icon: Icon }, index) => <Link key={to} to={to}><span><Icon size={29} strokeWidth={1.35} aria-hidden="true" /></span>{['Services', 'My requests', 'Matters', 'Documents'][index]}</Link>)}
    </nav>
    <section className="client-showcase" aria-labelledby="client-showcase-title">
      <div className="client-showcase-copy"><p className="client-eyebrow">Your legal work, connected</p><h2 id="client-showcase-title">Every step.<br />In one place.</h2><p>From your first request to the documents shared with you. Follow the work, review what matters, and see what comes next.</p><div className="client-showcase-actions"><Link className="client-primary-link" to="/client/services">Explore services <ArrowRight size={17} aria-hidden="true" /></Link><Link to="/client/matters" className="client-inline-link">View your matters <ArrowUpRight size={17} aria-hidden="true" /></Link></div><span className="client-trust-note"><ShieldCheck size={16} aria-hidden="true" />Only content shared with your account is visible.</span></div>
      <div className="client-document-art" aria-hidden="true"><div className="client-art-orbit" /><div className="client-art-paper client-art-paper-back" /><div className="client-art-paper client-art-paper-front"><div className="client-art-letterhead"><Scale size={25} strokeWidth={1.5} /><span>LexDraft<span>LEGAL WORK. CLEARLY CONNECTED.</span></span></div><div className="client-art-document-label">Your next chapter.</div><div className="client-art-line client-art-line-wide" /><div className="client-art-line" /><div className="client-art-line client-art-line-short" /><div className="client-art-rule" /><div className="client-art-line client-art-line-wide" /><div className="client-art-line" /><div className="client-art-line client-art-line-wide" /><div className="client-art-line client-art-line-short" /><div className="client-art-signature">LexDraft</div><div className="client-art-seal"><ShieldCheck size={30} strokeWidth={1.4} /></div></div><span className="client-art-caption">A little less complexity.<br />A lot more clarity.</span></div>
    </section>

    <section className="client-discover" aria-labelledby="client-discover-title" data-client-reveal>
      <div className="client-discover-heading"><h2 id="client-discover-title">A clearer way<br />to move forward.</h2><Link to="/client/services" className="client-inline-link">Explore services <ArrowUpRight size={17} aria-hidden="true" /></Link></div>
      <div ref={railRef} id="client-discover-rail" className="client-card-rail" onScroll={updateControls} tabIndex={0} aria-label="Workspace destinations">
        {destinations.map(({ to, eyebrow, title, body, icon: Icon, number }) => <Link key={to} to={to} className="client-discover-card"><p>{eyebrow}</p><h3>{title}</h3><span className="client-discover-description">{body}</span><div className="client-discover-art" aria-hidden="true"><span>{number}</span><Icon size={90} strokeWidth={0.8} /></div><span className="client-card-arrow"><ArrowUpRight size={20} aria-hidden="true" /><span className="sr-only">Open {eyebrow.toLowerCase()}</span></span></Link>)}
      </div>
      <div className="client-rail-controls"><button type="button" disabled={!canGoBack} aria-label="Previous workspace card" aria-controls="client-discover-rail" onClick={() => move(-1)}><ChevronLeft size={22} aria-hidden="true" /></button><button type="button" disabled={!canGoForward} aria-label="Next workspace card" aria-controls="client-discover-rail" onClick={() => move(1)}><ChevronRight size={22} aria-hidden="true" /></button></div>
    </section>
  </>;
};

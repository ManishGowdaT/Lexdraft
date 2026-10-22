import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, Search } from 'lucide-react';
import { api } from '../../services/api';
import { ClientCategoryFilter } from './ClientCategoryFilter';
import { clientServiceDescription } from './clientFormatting';

type Offering = { id: string; title: string; category: string; description: string };

/** An entry into the existing catalog, never a recommendation or new request workflow. */
export function ClientServiceDiscovery() {
  const [items, setItems] = React.useState<Offering[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  const [query, setQuery] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [selectedId, setSelectedId] = React.useState('');
  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(false);
    api.get('/client-services', { signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) setItems(response.data.offerings || []);
    }).catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry]);
  const categories = [...new Set(items.map(item => item.category).filter(Boolean))].sort();
  const visible = items.filter(item => (!category || item.category === category) && `${item.title} ${item.category} ${item.description}`.toLowerCase().includes(query.trim().toLowerCase()));
  const selected = visible.find(item => item.id === selectedId) || visible[0];
  return <section className="client-service-discovery" aria-labelledby="desk-discovery-heading" aria-busy={loading}>
    <div className="desk-section-heading"><div><p className="client-page-eyebrow">The starting point</p><h2 id="desk-discovery-heading">What brings you here?</h2></div><Link to="/client/services">Explore all services <ArrowRight size={16} aria-hidden="true" /></Link></div>
    {loading ? <div className="desk-catalog-status" role="status">Finding the available services…<div className="client-skeleton" /></div>
      : error ? <div className="desk-catalog-status" role="alert"><h3>Services couldn’t be loaded.</h3><p>Your existing work is unaffected. Try loading the catalog again.</p><button type="button" onClick={() => setRetry(n => n + 1)}>Retry services</button></div>
        : !items.length ? <div className="desk-catalog-status"><h3>Your legal team hasn’t published any services yet.</h3><p>Check again later or use the contact details your legal team provided.</p><Link to="/client/help">Sharing & service guidance <ArrowRight size={15} aria-hidden="true" /></Link></div>
          : <div className="desk-service-explorer">
            <div className="desk-service-selector">
              <label className="desk-service-search"><Search size={17} aria-hidden="true" /><span className="sr-only">Find a legal service</span><input type="search" placeholder="Search agreements…" value={query} onChange={event => setQuery(event.target.value)} /></label>
              <div className="desk-service-category"><span>Browse by category</span><ClientCategoryFilter label="Browse by category" value={category} onChange={setCategory} options={[{ value: '', label: 'All services' }, ...categories.map(value => ({ value, label: value }))]} /></div>
              <p className="desk-result-count" role="status">{visible.length} {visible.length === 1 ? 'service' : 'services'} available</p>
              <ul className="desk-service-options" aria-label="Available service choices">{visible.map((item, index) => <li key={item.id}><button type="button" aria-pressed={item.id === selected?.id} aria-controls="desk-selected-service" onClick={() => setSelectedId(item.id)}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><span>{item.title}<small>{item.category || 'Legal service'}</small></span><ArrowRight size={17} aria-hidden="true" /></button></li>)}</ul>
              {!visible.length && <p className="desk-no-services">No matching services. <button type="button" onClick={() => { setQuery(''); setCategory(''); }}>Clear search & filters</button></p>}
            </div>
            <div id="desk-selected-service" role="region" aria-label="Selected service details" className="desk-service-stage">
              {selected ? <><div className="desk-stage-top"><span>{selected.category || 'Legal service'}</span><span>LexDraft / Services</span></div><div className="desk-stage-content"><p className="desk-stage-overline">A clear beginning.</p><h3>{selected.title}</h3><p>{clientServiceDescription(selected.description)}</p></div><div className="desk-stage-bottom"><Link to="/client/services" state={{ serviceId: selected.id }}>Explore this document <ArrowRight size={18} aria-hidden="true" /></Link><p>You share the details. A Partner reviews your request before the work moves forward.</p></div></>
                : <p>Choose another search to explore the available services.</p>}
            </div>
          </div>}
  </section>;
}

import { Search } from 'lucide-react';
import { ClientCategoryFilter } from './ClientCategoryFilter';

export function ClientListTools({ query, onQuery, filter = '', onFilter, options = [], label, count, total, categoryButtons = false }: {
  query: string; onQuery: (value: string) => void; filter?: string; onFilter?: (value: string) => void;
  options?: { value: string; label: string }[]; label: string; count: number; total: number; categoryButtons?: boolean;
}) {
  return <div className="client-list-tools">
    <label className="client-search"><Search size={17} aria-hidden="true" /><span className="sr-only">Search {label}</span><input type="search" value={query} onChange={event => onQuery(event.target.value)} placeholder={`Search ${label}…`} /></label>
    {onFilter && (categoryButtons ? <ClientCategoryFilter label={`Filter ${label}`} value={filter} onChange={onFilter} options={options} /> : <label className="client-filter"><span className="sr-only">Filter {label}</span><select value={filter} onChange={event => onFilter(event.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>)}
    <span className="client-result-count" role="status">{count} of {total} {label}</span>
    {(query || filter) && <button type="button" className="client-action-quiet" onClick={() => { onQuery(''); onFilter?.(''); }}>Clear filters</button>}
  </div>;
}

export function ClientNoMatches() {
  return <div className="client-no-matches"><h2>No matching results</h2><p>Try another search or clear your filters to see all available items.</p></div>;
}

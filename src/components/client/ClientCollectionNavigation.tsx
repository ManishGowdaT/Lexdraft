import { NavLink } from 'react-router';
export function ClientCollectionNavigation() {
  return <nav className="client-collection-navigation" aria-label="Agreements and requests"><NavLink to="/client/matters">My agreements</NavLink><NavLink to="/client/requests">My requests</NavLink></nav>;
}

import React from 'react';
import './page-loading.css';

type PageLoadingProps = {
  message?: string;
  fullScreen?: boolean;
  className?: string;
};

/** Shared, brand-colored loading state for page and route transitions. */
export const PageLoading: React.FC<PageLoadingProps> = ({
  message = 'Preparing your workspace…',
  fullScreen = false,
  className = ''
}) => (
  <div
    className={`lexdraft-loading${fullScreen ? ' lexdraft-loading--screen' : ''}${className ? ` ${className}` : ''}`}
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <div className="lexdraft-loading-art" aria-hidden="true">
      <div className="lexdraft-loading-paper"><i /><i /><i /></div>
      <div className="lexdraft-loading-carriage"><span /></div>
      <div className="lexdraft-loading-keyboard"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
    </div>
    <p>{message}</p>
  </div>
);

import { createContext } from 'react';

/** Share the existing Overview snapshot with navigation without another polling loop. */
export const ClientChromeContext = createContext<{ data: any; publish: (data: any) => void }>({ data: null, publish: () => undefined });

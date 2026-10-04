import type { User } from '../types';
import { api, setAccessToken } from './api';
import { parseUserRole } from '../utils/roles';

let sessionInitializationPromise: Promise<User | null> | null = null;

/** Share one startup refresh/profile sequence across concurrent app mount effects. */
export const initializeSessionOnce = (): Promise<User | null> => {
  if (!sessionInitializationPromise) {
    const initialization = (async (): Promise<User | null> => {
      try {
        const refreshResult = await api.post('/auth/refresh');
        const token = refreshResult.data.accessToken;
        setAccessToken(token);

        const profileResult = await api.get('/auth/me');
        const user = profileResult.data.user;

        const role = parseUserRole(user.role);
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role,
          title: user.title || 'Legal Professional',
          avatar: user.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=0F172A&color=fff`,
          status: 'online',
          canInviteClients: role === 'client' ? false : user.canInviteClients !== false,
          canDownloadDocuments: role === 'client' ? false : user.canDownloadDocuments !== false
        };
      } catch {
        return null;
      }
    })();

    let coordinatedInitialization: Promise<User | null>;
    coordinatedInitialization = initialization.finally(() => {
      if (sessionInitializationPromise === coordinatedInitialization) {
        sessionInitializationPromise = null;
      }
    });
    sessionInitializationPromise = coordinatedInitialization;
  }

  return sessionInitializationPromise;
};

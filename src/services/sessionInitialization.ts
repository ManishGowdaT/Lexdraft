import type { User } from '../types';
import { ApiError, api, getAuthEpoch, refreshAccessToken } from './api';
import { parseUserRole } from '../utils/roles';
import { AUTH_SESSION_AUTO, type AuthSessionBoundaryRequest } from '../../shared/authSessionBoundary';

const sessionInitializationPromises = new Map<AuthSessionBoundaryRequest, Promise<User | null>>();

/** Share one startup refresh/profile sequence across concurrent app mount effects. */
export const initializeSessionOnce = (boundary: AuthSessionBoundaryRequest = AUTH_SESSION_AUTO): Promise<User | null> => {
  const existing = sessionInitializationPromises.get(boundary);
  if (existing) return existing;

  const initialization = (async (): Promise<User | null> => {
    const epoch = getAuthEpoch();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        await refreshAccessToken(boundary);
        if (epoch !== getAuthEpoch()) return null;
        const profileResult = await api.get('/auth/me');
        if (epoch !== getAuthEpoch()) return null;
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
          templateAccessMode: user.templateAccessMode, templateCategoryKeys: user.templateCategoryKeys, templateAccessRevision: user.templateAccessRevision,
          canDownloadDocuments: role === 'client' ? false : user.canDownloadDocuments !== false
        };
      } catch (error) {
        const transient = !(error instanceof ApiError) || error.status === 408 || error.status === 409 || error.status === 429 || error.status >= 500;
        if (attempt === 0 && transient && epoch === getAuthEpoch()) {
          await new Promise(resolve => setTimeout(resolve, 300));
          continue;
        }
        return null;
      }
    }
    return null;
  })();

  let coordinatedInitialization: Promise<User | null>;
  coordinatedInitialization = initialization.finally(() => {
    if (sessionInitializationPromises.get(boundary) === coordinatedInitialization) {
      sessionInitializationPromises.delete(boundary);
    }
  });
  sessionInitializationPromises.set(boundary, coordinatedInitialization);
  return coordinatedInitialization;
};

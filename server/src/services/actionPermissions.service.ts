import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';

export type ActionPermission = 'invite_clients' | 'download_documents';

/** Single server-side source of truth for lawyer-controlled actions. */
export const assertActionPermission = async (
  user: { userId: string; role: string },
  action: ActionPermission
): Promise<void> => {
  if (user.role !== 'EMPLOYEE') return;
  const record = await prisma.user.findUnique({
    where: { id: user.userId },
    select: { canInviteClients: true, canDownloadDocuments: true }
  });
  const allowed = action === 'invite_clients' ? record?.canInviteClients : record?.canDownloadDocuments;
  if (!allowed) {
    throw new AppError(action === 'invite_clients'
      ? 'Client invitation is disabled for your account.'
      : 'Agreement download is disabled for your account.', 403);
  }
};

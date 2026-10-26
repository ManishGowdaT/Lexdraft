import {
  User,
  Client,
  Matter,
  LegalTemplate,
  LegalDocument,
  DocumentStatus,
  WorkflowTask,
  ActivityLog,
  NotificationItem,
  Organization
} from '../types';
import { DocumentDeliveryDetails } from '../types';
import { api } from './api';
import { parseUserRole } from '../utils/roles';

// The API returns { status, data } envelopes. Keep the repository boundary
// responsible for unwrapping them so the rest of the UI receives domain data.
const unwrapApiData = (response: any): any =>
  response && response.data && response.status ? response.data : response;

const mapUserRole = parseUserRole;

const mapUser = (u: any): User => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: mapUserRole(u.role),
  title: u.title || 'Legal Professional',
  avatar: u.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(u.name)}&background=0F172A&color=fff`,
  status: (u.status || 'online') as 'online' | 'offline',
  canInviteClients: u.canInviteClients !== false,
  templateAccessMode: u.templateAccessMode, templateCategoryKeys: u.templateCategoryKeys, templateAccessRevision: u.templateAccessRevision,
        canDownloadDocuments: u.canDownloadDocuments !== false
});

const mapTemplate = (t: any): LegalTemplate => ({
  id: t.id,
  name: t.name,
  category: t.category,
  description: t.description || '',
  originalFileName: t.originalFileName || '',
  extractedVariables: (t.variables || []).map((v: any) => ({
    id: v.id || v.key,
    key: v.key,
    label: v.label || v.key,
    type: v.type.toLowerCase(),
    required: v.required ?? true,
    defaultValue: v.defaultValue || undefined,
    options: v.options || undefined,
    clause: v.clause || undefined,
    insertionStrategy: v.insertionStrategy || undefined,
    insertionTarget: v.insertionTarget || undefined
  })),
  contentTemplate: t.contentTemplate || '',
  createdBy: t.createdById || '',
  createdAt: t.createdAt,
  updatedAt: t.updatedAt,
  version: t.version || '1.0',
  usageCount: t.usageCount ?? 0,
  status: (t.status || 'ACTIVE').toLowerCase() as 'active' | 'inactive',
  documentType: t.documentType || null,
  manualDocxModel: t.documentType === 'manual_docx' && t.wizardSteps?.documentModel
    ? t.wizardSteps.documentModel
    : null,
  processingStatus: t.processingStatus || null,
  masterPdfUrl: t.masterPdfUrl || null,
  maskedPdfUrl: t.maskedPdfUrl || null,
  versionHistory: (t.versions || []).map((v: any, idx: number) => ({
    version: v.version ? `${v.version}` : (v.versionNumber ? `${v.versionNumber}` : `${t.version || '1.0'}`),
    editedBy: v.editedBy?.name || 'Senior Partner',
    editedAt: v.editedAt || v.createdAt || new Date().toISOString(),
    changeSummary: v.changeSummary || 'Master template snapshot',
    variablesSnapshot: v.variablesSnapshot || undefined,
    versionText: v.versionText || undefined
  })),
  pendingCustomizations: (t.customizationRequests || [])
    .map((cr: any) => ({
      id: cr.id,
      templateId: cr.templateId,
      templateName: t.name,
      requestedByLawyerId: cr.requestedById,
      requestedByLawyerName: cr.requestedBy?.name || 'Associate Lawyer',
      customVariables: cr.customVariables || [],
      reason: cr.reason || '',
      status: (cr.status || 'pending').toLowerCase() as 'pending' | 'approved' | 'rejected',
      timestamp: cr.timestamp || cr.createdAt
    }))
});

const mapDocument = (d: any): LegalDocument => ({
  id: d.id,
  templateId: d.templateId,
  templateVersionAtGeneration: d.templateVersionAtGeneration || '1.0',
  title: d.title,
  clientId: d.clientId,
  matterId: d.matterId,
  category: d.category || 'General',
  authorId: d.authorId || d.author?.id || '',
  authorName: d.author?.name || 'Associate',
  status: (d.status || 'draft').toLowerCase() as any,
  priority: (d.priority || 'medium').toLowerCase() as any,
  dueDate: d.dueDate || '',
  content: d.content || '',
  pageSetup: d.pageSetup || null,
  variables: d.variables || {},
  currentVersion: d.currentVersion || 1,
  versions: (d.versions || []).map((v: any) => ({
    versionNumber: v.versionNumber,
    timestamp: v.createdAt,
    authorId: v.authorId || '',
    authorName: v.author?.name || 'Associate',
    changeDescription: v.changeDescription || '',
    content: v.content,
    variablesState: v.variablesState || {}
  })),
  comments: (d.comments || []).map((c: any) => ({
    id: c.id,
    parentCommentId: c.parentCommentId,
    authorId: c.authorId,
    authorName: c.author?.name || 'Lawyer',
    authorRole: mapUserRole(c.author?.role || 'EMPLOYEE'),
    timestamp: c.createdAt,
    selectedText: c.selectedText || '',
    commentText: c.commentText || '',
    resolved: c.resolved ?? false
  })),
  reviewHistory: (d.reviewHistory || []).map((r: any) => ({
    cycleNumber: r.cycleNumber,
    documentVersionAtReview: r.documentVersionAtReview,
    reviewerId: r.reviewerId,
    reviewerName: r.reviewer?.name || 'Partner',
    decision: r.decision.toLowerCase() as 'approved' | 'rejected',
    notes: r.notes || '',
    timestamp: r.createdAt
  })),
  expiryDate: d.expiryDate,
  lockedAt: d.lockedAt,
  pdfExportUrl: d.pdfExportUrl,
  createdAt: d.createdAt,
  updatedAt: d.updatedAt,
  delivery: d.delivery ? {
    id: d.delivery.id,
    option: d.delivery.option,
    pricePaise: d.delivery.pricePaise,
    isMock: d.delivery.isMock,
    provider: d.delivery.provider,
    status: d.delivery.status,
    recipientName: d.delivery.recipientName,
    pickupAddress: d.delivery.pickupAddress,
    pickupContactName: d.delivery.pickupContactName,
    pickupContactPhone: d.delivery.pickupContactPhone,
    pickupInstructions: d.delivery.pickupInstructions,
    address: d.delivery.address,
    updatedAt: d.delivery.updatedAt
  } : null
});

const mapTask = (t: any): WorkflowTask => {
  const latestApproval = t.clientApprovals && t.clientApprovals.length > 0 ? t.clientApprovals[0] : undefined;
  return {
    acceptedIntakeSubmissionId: t.acceptedIntakeSubmissionId || null,
    id: t.id,
    documentId: t.documentId || null,
    linkedDocument: t.document ? {
      id: t.document.id,
      title: t.document.title,
      status: (t.document.status || 'draft').toLowerCase() as DocumentStatus,
      currentVersion: t.document.currentVersion || 1,
    } : null,
    templateId: t.templateId,
    templateName: t.template?.name || 'Template',
    title: t.title || 'Legal Task',
    clientId: t.clientId,
    matterId: t.matterId,
    assigneeId: t.assigneeId,
    assigneeName: t.assignee?.name || 'Assignee',
    assigneeAvatar: t.assignee?.avatarUrl || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200',
    assignedById: t.assignedById || '',
    assignedByName: t.assignedBy?.name || 'Partner',
    status: (t.status || 'assigned').toLowerCase() as any,
    priority: (t.priority || 'medium').toLowerCase() as any,
    dueDate: t.dueDate || '',
    notes: t.notes || undefined,
    requirements: t.requirements || undefined,
    latestClientApproval: latestApproval ? {
      id: latestApproval.id,
      status: latestApproval.status,
      documentVersion: latestApproval.documentVersion,
      approvedAt: latestApproval.approvedAt,
      rejectedAt: latestApproval.rejectedAt,
      rejectionReason: latestApproval.rejectionReason,
      recipientEmail: latestApproval.recipientEmail,
      createdAt: latestApproval.createdAt
    } : undefined,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt
  };
};

const mapActivityLog = (a: any): ActivityLog => ({
  id: a.id,
  userId: a.userId,
  userName: a.user?.name || 'System User',
  userRole: mapUserRole(a.user?.role || 'EMPLOYEE'),
  action: a.action,
  entityType: (a.entityType || 'document').toLowerCase() as any,
  entityId: a.entityId,
  entityName: a.entityName || '',
  details: a.details || '',
  timestamp: a.timestamp || a.createdAt
});

const mapNotification = (n: any): NotificationItem => ({
  id: n.id,
  title: n.title,
  message: n.message,
  timestamp: n.createdAt,
  read: n.read ?? false,
  type: (n.type || 'task').toLowerCase() as any,
  linkId: n.linkId || ''
});

export const dataRepository = {
  // Authentication / Users
  getUsers: async (): Promise<User[]> => {
    const res = await api.get('/auth/users');
    const data = unwrapApiData(res);
    return (data.users || []).map(mapUser);
  },
  updateUserActionPermissions: async (userId: string, permissions: { canInviteClients: boolean; canDownloadDocuments: boolean }): Promise<User> => {
    const res = await api.patch(`/auth/users/${userId}/action-permissions`, permissions);
    return mapUser(res.data.user);
  },

  removeOrganizationLawyer: async (userId: string): Promise<void> => {
    await api.delete(`/auth/users/${userId}`);
  },

  updateLawyerLimit: async (lawyerLimit: number): Promise<Organization> => {
    const res = await api.patch('/auth/organization/lawyer-limit', { lawyerLimit });
    const organization = res.data.organization;
    return { id: organization.id, name: organization.name, plan: organization.plan, totalMembers: organization.totalMembers, lawyerLimit: organization.lawyerLimit };
  },

  getOrganization: async (): Promise<Organization> => {
    const res = await api.get('/auth/me');
    const u = unwrapApiData(res).user;
    if (u && u.organization) {
      return {
        id: u.organization.id,
        name: u.organization.name,
        plan: u.organization.plan,
        totalMembers: u.organization.totalMembers,
        lawyerLimit: u.organization.lawyerLimit
      };
    }
    throw new Error('Organization profile details are unavailable.');
  },

  // Clients
  getClients: async (): Promise<Client[]> => {
    const res = await api.get('/clients');
    return unwrapApiData(res).clients || [];
  },
  addClient: async (client: Omit<Client, 'id' | 'createdAt'>): Promise<Client> => {
    const res = await api.post('/clients', client);
    return res.data.client;
  },
  updateClient: async (id: string, updates: Partial<Omit<Client, 'id' | 'createdAt'>>): Promise<Client> => {
    const res = await api.patch(`/clients/${id}`, updates);
    return res.data.client;
  },

  // Matters
  getMatters: async (): Promise<Matter[]> => {
    const res = await api.get('/matters');
    return unwrapApiData(res).matters || [];
  },
  addMatter: async (matter: Omit<Matter, 'id' | 'status' | 'createdAt' | 'documentIds'>): Promise<Matter> => {
    const res = await api.post('/matters', matter);
    return res.data.matter;
  },
  updateMatter: async (id: string, updates: Partial<Matter>): Promise<Matter> => {
    // Simple mock update fallback or not needed for workflow
    return { id, ...updates } as Matter;
  },

  // Templates
  getTemplates: async (status?: 'all' | 'active' | 'inactive'): Promise<LegalTemplate[]> => {
    const res = await api.get(status ? `/templates?status=${status}` : '/templates');
    return (unwrapApiData(res).templates || []).map(mapTemplate);
  },
  getTemplateById: async (id: string): Promise<LegalTemplate> => {
    const res = await api.get(`/templates/${id}`);
    return mapTemplate(unwrapApiData(res)?.template);
  },
  addTemplate: async (template: LegalTemplate): Promise<LegalTemplate> => {
    const res = await api.post('/templates', template);
    return mapTemplate(res.data.template);
  },
  updateTemplate: async (id: string, updates: Partial<LegalTemplate>): Promise<LegalTemplate> => {
    const res = await api.patch(`/templates/${id}`, updates);
    return mapTemplate(res.data.template);
  },
  deleteTemplate: async (id: string): Promise<void> => {
    await api.delete(`/templates/${id}`);
  },

  // Documents
  getDocuments: async (): Promise<LegalDocument[]> => {
    const res = await api.get('/documents');
    return (unwrapApiData(res).documents || []).map(mapDocument);
  },
  getDocumentById: async (id: string): Promise<LegalDocument | null> => {
    try {
      const res = await api.get(`/documents/${id}`);
      return mapDocument(unwrapApiData(res).document);
    } catch {
      return null;
    }
  },
  deleteDocument: async (id: string): Promise<void> => {
    await api.delete(`/documents/${id}`);
  },

  // Tasks
  getTasks: async (): Promise<WorkflowTask[]> => {
    const res = await api.get('/tasks');
    return (unwrapApiData(res).tasks || []).map(mapTask);
  },
  saveTasks: async (_tasks: WorkflowTask[]): Promise<void> => {
    // Handled via status patch
  },
  addTask: async (task: any): Promise<WorkflowTask> => {
    const res = await api.post('/tasks', task);
    return mapTask(res.data.task);
  },
  updateTask: async (id: string, updates: Partial<WorkflowTask>): Promise<WorkflowTask> => {
    const res = await api.patch(`/tasks/${id}/status`, { status: updates.status });
    return mapTask(res.data.task);
  },
  sendAgreementToClient: async (taskId: string, documentId?: string): Promise<any> => {
    const res = await api.post(`/tasks/${taskId}/send-to-client`, { documentId });
    return res.data;
  },
  deleteTask: async (id: string): Promise<void> => {
    await api.delete(`/tasks/${id}`);
  },

  // Activity Logs
  getActivityLogs: async (): Promise<ActivityLog[]> => {
    const res = await api.get('/activity-logs');
    return (unwrapApiData(res).logs || []).map(mapActivityLog);
  },

  // Notifications
  getNotifications: async (): Promise<NotificationItem[]> => {
    const res = await api.get('/notifications');
    return (unwrapApiData(res).notifications || []).map(mapNotification);
  },

  // Signatures
  createSignatureRequest: async (params: {
    taskId: string;
    documentId: string;
    signers: any[];
    signingMode?: 'DIGITAL' | 'MANUAL';
  }): Promise<any> => {
    const res = await api.post('/signatures/request', params);
    return res.data;
  },
  getDocumentDelivery: async (id: string): Promise<DocumentDeliveryDetails> => {
    const res = await api.get(`/documents/${id}/delivery`);
    // `api` returns the parsed server envelope directly (not an Axios response).
    return res.data;
  },
  updateDocumentDeliveryStatus: async (id: string, status: string, note?: string): Promise<any> => {
    const res = await api.post(`/documents/${id}/delivery/status`, { status, note });
    return res.data;
  },
  verifyMockAadhaar: async (params: { taskId: string; documentId: string; signerName: string; signerEmail: string; clientId?: string; aadhaarNumber: string; otp: string }): Promise<any> => {
    const res = await api.post('/signatures/mock-aadhaar/verify', params);
    return res.data;
  },
  getSignatureRequestForDocument: async (documentId: string): Promise<any> => {
    try {
      const res = await api.get(`/signatures/document/${documentId}`);
      return res.data.signatureRequest;
    } catch {
      return null;
    }
  },
  getSignatureRequestsForTask: async (taskId: string): Promise<any[]> => {
    try {
      const res = await api.get(`/signatures/task/${taskId}`);
      return res.data.signatureRequests || [];
    } catch {
      return [];
    }
  }
};

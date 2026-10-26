import { LawyerAgreementAccess } from './LawyerAgreementAccess';
import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Shield, Users, Building, Plus, Briefcase, Mail, Phone, UserX, Clock, RefreshCw, UserPlus, Edit3, MapPin, Search } from 'lucide-react';
import { validatePhone, validateEmailSyntax, normalizePhone } from '../../utils/validation';
import { PageHeader } from '../common/PageHeader';

export const SettingsView: React.FC = () => {
  const { organization, showToast, clients, matters, createClient, updateClient, createMatter, users, currentUser, updateUserActionPermissions, removeOrganizationLawyer, updateLawyerLimit } = useApp();
  const [lawyerLimit, setLawyerLimit] = useState(String(organization.lawyerLimit ?? 10));
  const [savedLawyerLimit, setSavedLawyerLimit] = useState(String(organization.lawyerLimit ?? 10));
  const [isSavingLawyerLimit, setIsSavingLawyerLimit] = useState(false);
  const lawyerLimitSaveLock = useRef(false);
  const [pickupLocation, setPickupLocation] = useState({ pickupAddress: '', pickupContactName: '', pickupContactPhone: '', pickupInstructions: '' });
  const [savedPickupLocation, setSavedPickupLocation] = useState({ pickupAddress: '', pickupContactName: '', pickupContactPhone: '', pickupInstructions: '' });
  const [isEditingPickupLocation, setIsEditingPickupLocation] = useState(false);
  const [isLoadingPickupLocation, setIsLoadingPickupLocation] = useState(false);
  const [isSavingPickupLocation, setIsSavingPickupLocation] = useState(false);

  useEffect(() => {
    const currentLimit = String(organization.lawyerLimit ?? 10);
    setLawyerLimit(currentLimit);
    setSavedLawyerLimit(currentLimit);
  }, [organization.lawyerLimit]);

  useEffect(() => {
    if (currentUser.role !== 'boss') return;
    let active = true;
    setIsLoadingPickupLocation(true);
    api.get('/auth/organization/pickup-location')
      .then((response) => {
        if (active) {
          const saved = {
            pickupAddress: response.data.pickupLocation.pickupAddress || '',
            pickupContactName: response.data.pickupLocation.pickupContactName || '',
            pickupContactPhone: response.data.pickupLocation.pickupContactPhone || '',
            pickupInstructions: response.data.pickupLocation.pickupInstructions || '',
          };
          setPickupLocation(saved);
          setSavedPickupLocation(saved);
          setIsEditingPickupLocation(!(saved.pickupAddress && saved.pickupContactName && saved.pickupContactPhone));
        }
      })
      .catch((error: any) => { if (active) showToast(error.message || 'Unable to load pickup details.', 'error'); })
      .finally(() => { if (active) setIsLoadingPickupLocation(false); });
    return () => { active = false; };
  }, [currentUser.role, showToast]);

  const savePickupLocation = async (event: React.FormEvent) => {
    event.preventDefault();
    const hasAnyValue = Object.values(pickupLocation).some((value) => value.trim());
    if (hasAnyValue) {
      if (pickupLocation.pickupAddress.trim().length < 10) { showToast('Enter the complete firm pickup address.', 'warning'); return; }
      if (pickupLocation.pickupContactName.trim().length < 2) { showToast('Enter the pickup contact name.', 'warning'); return; }
      if (!validatePhone(pickupLocation.pickupContactPhone)) { showToast('Enter a valid pickup contact phone number.', 'warning'); return; }
      if (pickupLocation.pickupInstructions.length > 500) { showToast('Pickup instructions cannot exceed 500 characters.', 'warning'); return; }
    }
    setIsSavingPickupLocation(true);
    try {
      const response = await api.patch('/auth/organization/pickup-location', pickupLocation);
      const saved = {
        pickupAddress: response.data.pickupLocation.pickupAddress || '',
        pickupContactName: response.data.pickupLocation.pickupContactName || '',
        pickupContactPhone: response.data.pickupLocation.pickupContactPhone || '',
        pickupInstructions: response.data.pickupLocation.pickupInstructions || '',
      };
      setPickupLocation(saved);
      setSavedPickupLocation(saved);
      setIsEditingPickupLocation(!(saved.pickupAddress && saved.pickupContactName && saved.pickupContactPhone));
      showToast(hasAnyValue ? 'Firm pickup details saved.' : 'Self-pickup has been disabled.', 'success');
    } catch (error: any) {
      showToast(error.message || 'Unable to save pickup details.', 'error');
    } finally {
      setIsSavingPickupLocation(false);
    }
  };

  const saveLawyerLimit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (lawyerLimitSaveLock.current || lawyerLimit.trim() === savedLawyerLimit) return;
    const limit = Number(lawyerLimit);
    if (!Number.isInteger(limit) || limit < 0 || limit > 100000) {
      showToast('Enter a whole number from 0 to 100,000 for the Lawyer seat limit.', 'warning');
      return;
    }
    lawyerLimitSaveLock.current = true;
    setIsSavingLawyerLimit(true);
    try {
      const updated = await updateLawyerLimit(limit);
      if (updated) {
        setLawyerLimit(String(updated.lawyerLimit));
        setSavedLawyerLimit(String(updated.lawyerLimit));
        showToast('Lawyer seat limit updated.', 'success');
      }
    } finally {
      lawyerLimitSaveLock.current = false;
      setIsSavingLawyerLimit(false);
    }
  };

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'boss' | 'employee'>('employee');
  const [isInviting, setIsInviting] = useState(false);

  const [invitations, setInvitations] = useState<any[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(false);
  const [invitationError, setInvitationError] = useState('');
  const invitationSubmitLock = useRef(false);
  const [savingPermissions, setSavingPermissions] = useState<Set<string>>(new Set());
  const permissionSaveLocks = useRef(new Set<string>());

  const activeLawyerCount = users.filter((member) => member.role === 'employee').length;
  const pendingLawyerCount = invitations.filter((invitation) =>
    String(invitation.role).toUpperCase() === 'EMPLOYEE' &&
    !invitation.acceptedAt &&
    !invitation.revokedAt &&
    (!invitation.expiresAt || new Date(invitation.expiresAt).getTime() > Date.now())
  ).length;
  const lawyerSeatsUsed = activeLawyerCount + pendingLawyerCount;
  const effectiveLawyerLimit = organization.lawyerLimit ?? 10;
  const lawyerLimitReached = lawyerSeatsUsed >= effectiveLawyerLimit;
  const lawyerSeatsAvailable = Math.max(0, effectiveLawyerLimit - lawyerSeatsUsed);
  const hasValidLawyerLimit = lawyerLimit.trim() !== '' && Number.isInteger(Number(lawyerLimit)) && Number(lawyerLimit) >= 0 && Number(lawyerLimit) <= 100000;

  // Client addition modal / form
  const [showAddClient, setShowAddClient] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [initialMatter, setInitialMatter] = useState('');
  const [isSubmittingClient, setIsSubmittingClient] = useState(false);
  const clientSubmitLock = useRef(false);
  const [clientDirectorySearch, setClientDirectorySearch] = useState('');
  const [pendingInitialMatter, setPendingInitialMatter] = useState<{ clientId: string; title: string; matterCode: string } | null>(null);

  const setLawyerPermission = async (member: any, key: 'canInviteClients' | 'canDownloadDocuments') => {
    const operationKey = `${member.id}:${key}`;
    if (permissionSaveLocks.current.has(operationKey)) return;
    permissionSaveLocks.current.add(operationKey);
    setSavingPermissions(current => new Set(current).add(operationKey));
    try {
      await updateUserActionPermissions(member.id, {
        canInviteClients: member.canInviteClients !== false,
        canDownloadDocuments: member.canDownloadDocuments !== false,
        [key]: !(member[key] !== false)
      });
    } finally {
      permissionSaveLocks.current.delete(operationKey);
      setSavingPermissions(current => { const next = new Set(current); next.delete(operationKey); return next; });
    }
  };

  const handleRemoveLawyer = async (member: any) => {
    const confirmed = confirm(
      `Remove ${member.name} from this workspace? They will lose access immediately. Existing documents, workflow tasks, and audit records will be retained.`
    );
    if (!confirmed) return;
    await removeOrganizationLawyer(member.id);
  };

  // Client edit modal state
  const [editingClient, setEditingClient] = useState<any | null>(null);
  const [editClientName, setEditClientName] = useState('');
  const [editClientEmail, setEditClientEmail] = useState('');
  const [editClientPhone, setEditClientPhone] = useState('');
  const [editClientPhoneError, setEditClientPhoneError] = useState('');
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Validation errors
  const [clientNameError, setClientNameError] = useState('');
  const [clientEmailError, setClientEmailError] = useState('');

  const handleSaveClientEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    if (!editClientName.trim() || !editClientEmail.trim() || !editClientPhone.trim()) {
      showToast('All client fields are required.', 'error');
      return;
    }
    if (!validateEmailSyntax(editClientEmail.trim())) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }
    setEditClientPhoneError('');
    if (!validatePhone(editClientPhone.trim())) {
      setEditClientPhoneError('Enter a valid phone number with 7 to 15 digits.');
      return;
    }
    setIsSubmittingEdit(true);
    try {
      const res = await updateClient(editingClient.id, {
        name: editClientName.trim(),
        contactEmail: editClientEmail.trim(),
        contactPhone: editClientPhone.trim()
      });
      if (res) {
        setEditingClient(null);
      }
    } finally {
      setIsSubmittingEdit(false);
    }
  };
  const [clientPhoneError, setClientPhoneError] = useState('');

  const fetchInvitations = async () => {
    setLoadingInvites(true);
    setInvitationError('');
    try {
      const res = await api.get('/invitations');
      setInvitations(res.data.invitations || []);
    } catch (err: any) {
      setInvitationError(err.message || 'Could not load invitations. Please try again.');
    } finally {
      setLoadingInvites(false);
    }
  };

  const pendingInvitations = invitations.filter(invitation =>
    !invitation.acceptedAt && !invitation.revokedAt && (!invitation.expiresAt || new Date(invitation.expiresAt).getTime() > Date.now())
  );
  const filteredClients = clients.filter(client => {
    const query = clientDirectorySearch.trim().toLowerCase();
    return !query || `${client.name} ${client.contactEmail} ${client.contactPhone}`.toLowerCase().includes(query);
  });

  useEffect(() => {
    fetchInvitations();
  }, []);

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clientSubmitLock.current || pendingInitialMatter) return;
    let hasError = false;
    setClientNameError('');
    setClientEmailError('');
    setClientPhoneError('');

    if (!clientName.trim()) {
      setClientNameError('Client name is required');
      hasError = true;
    }

    const emailInput = clientEmail.trim();
    if (!emailInput) {
      setClientEmailError('Contact email is required');
      hasError = true;
    } else if (!validateEmailSyntax(emailInput)) {
      setClientEmailError('Invalid email address format');
      hasError = true;
    }

    const phoneInput = clientPhone.trim();
    if (!phoneInput) {
      setClientPhoneError('Contact phone number is required');
      hasError = true;
    } else if (!validatePhone(phoneInput)) {
      setClientPhoneError('Phone number must contain 7 to 15 digits');
      hasError = true;
    }

    if (hasError) return;

    clientSubmitLock.current = true;
    setIsSubmittingClient(true);
    try {
      const email = emailInput;
      const phone = normalizePhone(phoneInput);
      const created = await createClient(clientName.trim(), email, phone);
      if (created) {
        const mTitle = initialMatter.trim() || `${clientName.trim()} - General Legal Matter`;
        const mCode = `MAT-${crypto.randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
        const matter = await createMatter(created.id, mTitle, mCode);
        if (matter) {
          setShowAddClient(false);
          setClientName('');
          setClientEmail('');
          setClientPhone('');
          setInitialMatter('');
          showToast(`Client "${created.name}" and the initial matter were created.`, 'success');
        } else {
          setPendingInitialMatter({ clientId: created.id, title: mTitle, matterCode: mCode });
          showToast('The Client was created, but the initial matter could not be saved. Retry the matter step below; this will not create another Client.', 'warning');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to create client', 'error');
    } finally {
      clientSubmitLock.current = false;
      setIsSubmittingClient(false);
    }
  };

  const retryInitialMatter = async () => {
    if (!pendingInitialMatter || clientSubmitLock.current) return;
    clientSubmitLock.current = true;
    setIsSubmittingClient(true);
    try {
      const matter = await createMatter(pendingInitialMatter.clientId, pendingInitialMatter.title, pendingInitialMatter.matterCode);
      if (matter) {
        setPendingInitialMatter(null);
        setShowAddClient(false);
        setClientName(''); setClientEmail(''); setClientPhone(''); setInitialMatter('');
        showToast('Initial matter created successfully.', 'success');
      }
    } finally {
      clientSubmitLock.current = false;
      setIsSubmittingClient(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invitationSubmitLock.current) return;
    if (String(inviteRole).toUpperCase() === 'EMPLOYEE' && lawyerLimitReached) {
      showToast(`Lawyer invitation limit reached (${lawyerLimit}).`, 'warning');
      return;
    }
    if (!inviteEmail || !inviteName) return;

    const trimmedEmail = inviteEmail.trim();
    if (!validateEmailSyntax(trimmedEmail)) {
      showToast('Invalid email address format', 'warning');
      return;
    }

    invitationSubmitLock.current = true;
    setIsInviting(true);
    try {
      const res = await api.post('/invitations', {
        name: inviteName.trim(),
        email: trimmedEmail,
        role: inviteRole === 'boss' ? 'BOSS' : 'EMPLOYEE',
      });
      showToast(res.message || 'Invitation sent successfully.', 'success');
      setInviteEmail('');
      setInviteName('');
      await fetchInvitations();
    } catch (err: any) {
      showToast(err.message || 'Failed to send invitation.', 'error');
    } finally {
      invitationSubmitLock.current = false;
      setIsInviting(false);
    }
  };

  const handleRevokeInvitation = async (id: string) => {
    if (!confirm('Are you sure you want to revoke this invitation?')) return;
    try {
      await api.delete(`/invitations/${id}`);
      showToast('Invitation revoked successfully.', 'success');
      fetchInvitations();
    } catch (err: any) {
      showToast(err.message || 'Failed to revoke invitation.', 'error');
    }
  };

  return (
    <div className="p-6 space-y-6 w-full animate-page-fade">
      <PageHeader
        eyebrow="ORGANIZATION · ACCESS & OPERATIONS"
        title="Firm settings"
        subtitle="Manage team access, Lawyer seats, pickup details, and your client directory."
      />

      <nav aria-label="Settings sections" className="flex flex-wrap gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
        {[
          ['organization-settings', 'Organization'],
          ...(currentUser.role === 'boss' ? [['pickup-settings', 'Pickup details']] : []),
          ['team-access-settings', 'Team access'],
          ['client-directory-settings', 'Client directory'],
          ['role-access-settings', 'Role access'],
        ].map(([id, label]) => <a key={id} href={`#${id}`} className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-slate-400 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white">{label}</a>)}
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main section */}
        <div className="lg:col-span-2 space-y-8">
          {/* Workspace info */}
          <div id="organization-settings" className="floating-artifact scroll-mt-6 space-y-6">
            <h3 className="text-lg serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
              <Building className="w-4 h-4 text-slate-450" />
              <span>Organization overview</span>
            </h3>

            <div className="grid grid-cols-2 gap-4 p-5 rounded-[20px] bg-mist-gray/40 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 text-xs">
              <div className="space-y-1">
                <span className="text-slate-400 font-light">Organization</span>
                <p className="font-semibold text-ink-black dark:text-white mt-0.5">{organization.name}</p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 font-light">Plan</span>
                <p className="font-semibold text-sienna-brown dark:text-blush-peach mt-0.5">{organization.plan} Edition</p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 font-light">Team members</span>
                <p className="font-semibold text-ink-black dark:text-white mt-0.5">{organization.totalMembers} active members</p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 font-light">Lawyer seat limit</span>
                <form onSubmit={saveLawyerLimit} className="mt-1 space-y-2" aria-busy={isSavingLawyerLimit}>
                  <div className="flex items-center gap-2">
                    <input type="number" min="0" max="100000" step="1" value={lawyerLimit} onChange={(event) => setLawyerLimit(event.target.value)} className="input-composer w-24 py-2 px-2 text-sm" aria-label="Lawyer seat limit" aria-describedby="lawyer-seat-help" aria-invalid={!hasValidLawyerLimit} />
                    <button type="submit" disabled={isSavingLawyerLimit || lawyerLimit.trim() === savedLawyerLimit} className="min-h-9 rounded-lg bg-ink-black px-3 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{isSavingLawyerLimit ? 'Saving…' : 'Save limit'}</button>
                  </div>
                  <p id="lawyer-seat-help" className="text-[11px] leading-5 text-slate-500">{lawyerSeatsUsed} of {effectiveLawyerLimit} seats used · {lawyerSeatsAvailable} available, including pending invitations.{lawyerLimit.trim() !== savedLawyerLimit && <span className="block text-amber-700 dark:text-amber-300">Save the new limit to apply it; invitation checks use the current saved limit.</span>}</p>
                </form>
              </div>
            </div>
          </div>

          {currentUser.role === 'boss' && (
            <form id="pickup-settings" onSubmit={savePickupLocation} className="floating-artifact scroll-mt-6 space-y-4">
              <h3 className="text-lg serif-heading font-normal text-ink-black dark:text-paper-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-450" /> Firm self-pickup location
              </h3>
              <p className="text-xs text-slate-500">These saved firm details are shown to clients after they verify their agreement review link.</p>
              {isLoadingPickupLocation ? <p className="text-xs text-slate-500">Loading pickup details…</p> : <>
                {!isEditingPickupLocation && savedPickupLocation.pickupAddress ? <>
                  <div className="rounded-xl border border-slate-200 bg-white/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Pickup location saved</p>
                        <p className="mt-3 whitespace-pre-wrap text-sm font-medium text-slate-800 dark:text-slate-100">{savedPickupLocation.pickupAddress}</p>
                        <p className="mt-3 text-xs text-slate-500">Pickup contact</p>
                        <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{savedPickupLocation.pickupContactName} · {savedPickupLocation.pickupContactPhone}</p>
                        {savedPickupLocation.pickupInstructions && <><p className="mt-3 text-xs text-slate-500">Pickup instructions</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{savedPickupLocation.pickupInstructions}</p></>}
                      </div>
                      <button type="button" onClick={() => { setPickupLocation(savedPickupLocation); setIsEditingPickupLocation(true); }} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                    </div>
                  </div>
                </> : <>
                  <label className="block text-xs font-semibold">Pickup address
                    <textarea maxLength={1000} value={pickupLocation.pickupAddress} onChange={(event) => setPickupLocation((previous) => ({ ...previous, pickupAddress: event.target.value }))} className="input-composer mt-1 min-h-20 w-full text-sm" placeholder="Office name, building, street, locality, city, state and PIN code" />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-semibold">Pickup contact name
                      <input maxLength={120} value={pickupLocation.pickupContactName} onChange={(event) => setPickupLocation((previous) => ({ ...previous, pickupContactName: event.target.value }))} className="input-composer mt-1 w-full text-sm" />
                    </label>
                    <label className="block text-xs font-semibold">Pickup contact phone
                      <input maxLength={15} type="tel" value={pickupLocation.pickupContactPhone} onChange={(event) => setPickupLocation((previous) => ({ ...previous, pickupContactPhone: event.target.value }))} className="input-composer mt-1 w-full text-sm" />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold">Pickup instructions (optional)
                    <textarea maxLength={500} value={pickupLocation.pickupInstructions} onChange={(event) => setPickupLocation((previous) => ({ ...previous, pickupInstructions: event.target.value }))} className="input-composer mt-1 min-h-16 w-full text-sm" placeholder="Office hours, floor, reception instructions" />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" disabled={isSavingPickupLocation} className="btn-filled rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-50">
                      {isSavingPickupLocation ? 'Saving…' : pickupLocation.pickupAddress ? 'Save pickup details' : 'Save / disable self-pickup'}
                    </button>
                    {savedPickupLocation.pickupAddress && <button type="button" disabled={isSavingPickupLocation} onClick={() => { setPickupLocation(savedPickupLocation); setIsEditingPickupLocation(false); }} className="rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">Cancel</button>}
                  </div>
                </>}
              </>}
            </form>
          )}

          {/* Invitation Form */}
          <div id="team-access-settings" className="floating-artifact scroll-mt-6 space-y-6">
            <h3 className="text-lg serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
              <Users className="w-4 h-4 text-slate-450" />
              <span>Invite a team member</span>
            </h3>
            <p className="max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">Send an invitation to add a Lawyer or Partner to this organization. Invitations expire automatically if they are not accepted.</p>
            <div className={`rounded-lg border px-4 py-3 text-sm ${lawyerLimitReached ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100' : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300'}`} role={lawyerLimitReached ? 'status' : undefined}>
              {lawyerLimitReached ? `Lawyer seat limit reached (${lawyerSeatsUsed}/${effectiveLawyerLimit}). Save a higher limit above or revoke a pending Lawyer invitation.` : `${activeLawyerCount} active Lawyer${activeLawyerCount === 1 ? '' : 's'} · ${pendingLawyerCount} pending invitation${pendingLawyerCount === 1 ? '' : 's'} · ${lawyerSeatsAvailable} seat${lawyerSeatsAvailable === 1 ? '' : 's'} available`}
            </div>

            <form onSubmit={handleInvite} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1" htmlFor="invite-name">Full name</label>
                  <input
                    type="text"
                    id="invite-name"
                    required
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Adv. Priya Sharma"
                    className="w-full input-composer text-sm py-2 px-3"
                  />
                </div>
                <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1" htmlFor="invite-email">Work email</label>
                  <input
                    type="email"
                    id="invite-email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="priya@apexlegal.in"
                    className="w-full input-composer text-sm py-2 px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1" htmlFor="invite-role">Role</label>
                  <select
                    id="invite-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value.toLowerCase() as 'boss' | 'employee')}
                    className="w-full input-composer text-sm py-2 px-3 cursor-pointer"
                  >
                    <option value="employee">Lawyer</option>
                    <option value="boss">Partner</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isInviting || (String(inviteRole).toUpperCase() === 'EMPLOYEE' && lawyerLimitReached)}
                title={String(inviteRole).toUpperCase() === 'EMPLOYEE' && lawyerLimitReached ? `Lawyer invitation limit reached (${effectiveLawyerLimit})` : undefined}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#171717] hover:bg-[#262626] dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-lg text-sm font-semibold transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shadow-xs"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isInviting ? 'Sending invite…' : 'Send invitation'}</span>
              </button>
            </form>

            {/* Workspace Directory (Pending Invitations & Active Members) */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-6">
              
              {/* Active Workspace Members */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Team members ({users.length})</h4>
                <div className="grid grid-cols-1 gap-2">
                  {users.map((member) => (
                    <div
                      key={member.id}
                      className="flex flex-col gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center space-x-3">
                        {member.avatar ? <img src={member.avatar} className="w-8 h-8 rounded-full object-cover" alt="" /> : <div aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-100">{member.name.split(/\s+/).slice(0, 2).map((part: string) => part[0]).join('').toUpperCase()}</div>}
                        <div>
                          <div className="text-sm font-semibold text-ink-black dark:text-white flex items-center gap-1.5">
                            {member.name}
                            {member.id === currentUser.id && (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#f5f5f5] text-[#404040] dark:bg-slate-800 dark:text-slate-200 border border-[#e5e5e5] dark:border-slate-700 font-medium uppercase">You</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 font-light font-mono">{member.email}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-start gap-3 sm:justify-end">
                        {member.role === 'employee' && currentUser.role === 'boss' && (
                          <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
                            <LawyerAgreementAccess userId={member.id} name={member.name} />
                            {(['canInviteClients', 'canDownloadDocuments'] as const).map((permission) => {
                              const enabled = member[permission] !== false;
                              const label = permission === 'canInviteClients' ? 'Client invitations' : 'Document downloads';
                              const operationKey = `${member.id}:${permission}`;
                              const isSaving = savingPermissions.has(operationKey);
                              return <div key={permission} className="flex items-center gap-2 whitespace-nowrap" title={label}>
                                <span id={`permission-label-${member.id}-${permission}`}>{label}</span>
                <button type="button" role="switch" aria-labelledby={`permission-label-${member.id}-${permission}`} aria-checked={enabled} disabled={isSaving} onClick={() => void setLawyerPermission(member, permission)} className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:cursor-wait disabled:opacity-60 ${enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
                                  <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-4' : 'translate-x-1'}`} />
                                </button>
                                {isSaving && <span className="text-[10px] text-slate-500">Saving</span>}
                              </div>;
                            })}
                            <button
                              type="button"
                              onClick={() => void handleRemoveLawyer(member)}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2 py-1 text-[10px] font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-900/70 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
                              aria-label={`Remove ${member.name} from workspace`}
                              title="Remove lawyer from workspace"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          </div>
                        )}
                        <div className="text-right">
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase ${
                          member.role === 'boss' ? 'bg-[#F3D6C4] text-sienna-brown' : 'bg-[#EEF4FA] text-[#6F8FB8]'
                        }`}>
                          {member.role === 'boss' ? 'Partner' : 'Lawyer'}
                        </span>
                          <div className="text-xs text-slate-405 mt-0.5">{member.title || 'Legal Professional'}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pending Workspace Invitations */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Pending invitations ({pendingInvitations.length})</h4>
                  <button
                    type="button"
                    onClick={fetchInvitations}
                    disabled={loadingInvites}
                    className="text-xs text-slate-450 hover:text-ink-black dark:hover:text-white flex items-center space-x-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingInvites ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {invitationError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><span>{invitationError}</span><button type="button" onClick={() => void fetchInvitations()} disabled={loadingInvites} className="font-semibold underline disabled:opacity-50">{loadingInvites ? 'Retrying…' : 'Try again'}</button></div>}
                {loadingInvites && invitations.length === 0 ? (
                  <div className="text-center py-4 text-xs text-slate-450">Loading invitations...</div>
                ) : invitationError && invitations.length === 0 ? null : pendingInvitations.length === 0 ? (
                  <div className="text-center py-4 text-xs text-slate-400 dark:text-slate-500 font-light border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">No pending invitations.</div>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {pendingInvitations.map((invite) => (
                      <div
                        key={invite.id}
                        className="flex flex-col gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-ink-black dark:text-white">{invite.name}</div>
                          <div className="text-xs text-slate-400 font-light font-mono">{invite.email}</div>
                          <div className="flex items-center space-x-1.5 text-xs text-slate-450 pt-0.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{invite.expiresAt && Number.isFinite(new Date(invite.expiresAt).getTime()) ? <>Expires {new Date(invite.expiresAt).toLocaleDateString()} {new Date(invite.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</> : 'Expiry date unavailable'}</span>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          <div className="text-right">
                            <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase ${
                              invite.role === 'BOSS' ? 'bg-[#F3D6C4] text-sienna-brown' : 'bg-[#EEF4FA] text-[#6F8FB8]'
                            }`}>
                              {invite.role === 'BOSS' ? 'Partner' : 'Lawyer'}
                            </span>
                            <div className="text-[9px] text-slate-450 mt-0.5 font-light">By {invite.invitedByUser?.name || 'Partner'}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRevokeInvitation(invite.id)}
                            className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-full transition-colors cursor-pointer"
                            title="Revoke Invitation"
                          >
                            <UserX className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Clients & Retainers Directory */}
          <div id="client-directory-settings" className="floating-artifact scroll-mt-6 space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-lg serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
                <Briefcase className="w-4 h-4 text-slate-450" />
                <span>Client directory ({clients.length})</span>
              </h3>
              <button type="button" onClick={() => setShowAddClient(true)} className="btn-filled min-h-10 text-xs rounded-full cursor-pointer flex items-center justify-center space-x-1 py-1.5 px-3">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Client</span>
              </button>
            </div>

            {clients.length > 0 && <div className="relative w-full sm:max-w-sm"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="search" value={clientDirectorySearch} onChange={event => setClientDirectorySearch(event.target.value)} aria-label="Search clients by name, email, or phone" placeholder="Search clients by name or contact" className="input-composer min-h-10 w-full py-2 pl-10 pr-3 text-sm" /></div>}

            {/* List of Clients */}
            <div className="space-y-3">
              {filteredClients.length === 0 ? <div className="rounded-xl border border-dashed border-slate-200 px-5 py-10 text-center dark:border-slate-800"><p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{clients.length === 0 ? 'No clients yet' : 'No clients match that search'}</p><p className="mt-1 text-sm text-slate-500">{clients.length === 0 ? 'Add a client to start a matter in your workspace.' : 'Try another name, email, or phone number.'}</p>{clients.length === 0 && <button type="button" onClick={() => setShowAddClient(true)} className="mt-4 btn-filled min-h-10 rounded-full px-4 text-xs font-semibold">Add your first client</button>}</div> : filteredClients.map(c => {
                const clientMatters = matters.filter(m => m.clientId === c.id);
                return (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <h4 className="text-xs font-semibold text-ink-black dark:text-white">{c.name}</h4>
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                          {clientMatters.length} {clientMatters.length === 1 ? 'Matter' : 'Matters'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400 font-light">
                        {c.contactEmail && (
                          <span className="flex items-center space-x-1">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{c.contactEmail}</span>
                          </span>
                        )}
                        {c.contactPhone && (
                          <span className="flex items-center space-x-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{c.contactPhone}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right text-[11px] text-slate-400 font-light">
                        {clientMatters.map(m => (
                          <div key={m.id} className="text-slate-600 dark:text-slate-300 font-medium">
                            {m.title} <span className="font-mono text-[10px] text-slate-400">({m.matterCode})</span>
                          </div>
                        ))}
                      </div>

                      <button
                        onClick={() => {
                          setEditingClient(c);
                          setEditClientName(c.name);
                          setEditClientEmail(c.contactEmail);
                          setEditClientPhone(c.contactPhone);
                          setEditClientPhoneError('');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer flex items-center space-x-1.5 text-xs font-semibold shrink-0 shadow-2xs"
                        title="Edit client contact details"
                        type="button"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Edit contact</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Edit Client Modal */}
          {editingClient && (
            <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4" onKeyDown={(event) => { if (event.key === 'Escape' && !isSubmittingEdit) setEditingClient(null); }}>
              <div role="dialog" aria-modal="true" aria-labelledby="edit-client-heading" className="w-full max-w-md max-h-[90vh] overflow-y-auto border border-slate-150 dark:border-slate-850 rounded-[24px] bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center space-x-2">
                    <Mail className="w-4 h-4 text-blue-600" />
                    <h3 id="edit-client-heading" className="text-base font-semibold serif-heading text-ink-black dark:text-paper-white">
                      Edit client contact details
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Close edit client dialog"
                    disabled={isSubmittingEdit}
                    onClick={() => setEditingClient(null)}
                    className="text-slate-400 hover:text-ink-black dark:hover:text-white p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleSaveClientEdit} className="space-y-4" aria-busy={isSubmittingEdit}>
                  <div>
                    <label htmlFor="edit-client-name" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Client name *
                    </label>
                    <input
                      type="text"
                      id="edit-client-name"
                      required
                      autoFocus
                      value={editClientName}
                      onChange={(e) => setEditClientName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="edit-client-email" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Contact email *
                    </label>
                    <input
                      type="email"
                      id="edit-client-email"
                      required
                      value={editClientEmail}
                      onChange={(e) => setEditClientEmail(e.target.value)}
                      aria-describedby="edit-client-email-help"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white"
                      placeholder="client@company.com"
                    />
                    <p id="edit-client-email-help" className="text-[10px] text-slate-400 mt-1">
                      Future review, signing, and delivery messages for this client will use this address.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="edit-client-phone" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Contact phone *
                    </label>
                    <input
                      type="tel"
                      id="edit-client-phone"
                      required
                      value={editClientPhone}
                      aria-invalid={Boolean(editClientPhoneError)}
                      aria-describedby={editClientPhoneError ? 'edit-client-phone-error' : undefined}
                      onChange={(e) => { setEditClientPhone(e.target.value); setEditClientPhoneError(''); }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white"
                    />
                    {editClientPhoneError && <p id="edit-client-phone-error" role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-300">{editClientPhoneError}</p>}
                  </div>

                  <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={isSubmittingEdit}
                      onClick={() => setEditingClient(null)}
                      className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingEdit}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-md disabled:opacity-50 flex items-center space-x-1.5"
                    >
                      {isSubmittingEdit ? <span>Saving...</span> : <span>Save Changes</span>}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Add Client Modal */}
          {showAddClient && (
            <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4" onKeyDown={(event) => { if (event.key === 'Escape' && !isSubmittingClient) setShowAddClient(false); }}>
              <div role="dialog" aria-modal="true" aria-labelledby="add-client-heading" className="w-full max-w-md max-h-[90vh] overflow-y-auto border border-slate-150 dark:border-slate-850 rounded-[24px] bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center space-x-2">
                    <Briefcase className="w-4 h-4 text-blue-600" />
                    <h3 id="add-client-heading" className="text-base font-semibold serif-heading text-ink-black dark:text-paper-white">
                      Add a client
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Close add client dialog"
                    disabled={isSubmittingClient}
                    onClick={() => setShowAddClient(false)}
                    className="text-slate-400 hover:text-ink-black dark:hover:text-white p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {pendingInitialMatter ? <div className="space-y-4" role="alert">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                    <p className="font-semibold">Client created; matter setup is incomplete</p>
                    <p className="mt-1">The client record is saved. Retry creating the initial matter below; this will not add the client again.</p>
                  </div>
                  <button type="button" onClick={() => void retryInitialMatter()} disabled={isSubmittingClient} className="btn-filled min-h-10 rounded-full px-4 text-xs font-semibold disabled:cursor-wait disabled:opacity-50">
                    {isSubmittingClient ? 'Creating matter…' : 'Retry matter setup'}
                  </button>
                </div> : <form onSubmit={handleCreateClient} className="space-y-4" aria-busy={isSubmittingClient}>
                  <div>
                    <label htmlFor="new-client-name" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Client or entity name *
                    </label>
                    <input
                      type="text"
                      id="new-client-name"
                      required
                      autoFocus
                      value={clientName}
                      onChange={(e) => { setClientName(e.target.value); setClientNameError(''); }}
                      aria-invalid={Boolean(clientNameError)}
                      aria-describedby={clientNameError ? 'new-client-name-error' : undefined}
                      placeholder="e.g. Ramesh Enterprises Pvt Ltd"
                      className="w-full input-composer text-xs"
                    />
                    {clientNameError && (
                      <p id="new-client-name-error" className="text-[10px] text-red-650 dark:text-red-400 mt-0.5">{clientNameError}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="new-client-email" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Contact email *
                    </label>
                    <input
                      type="email"
                      id="new-client-email"
                      required
                      value={clientEmail}
                      onChange={(e) => { setClientEmail(e.target.value); setClientEmailError(''); }}
                      aria-invalid={Boolean(clientEmailError)}
                      aria-describedby={clientEmailError ? 'new-client-email-error' : undefined}
                      placeholder="contact@ramesh.in"
                      className="w-full input-composer text-xs"
                    />
                    {clientEmailError && (
                      <p id="new-client-email-error" className="text-[10px] text-red-650 dark:text-red-400 mt-0.5">{clientEmailError}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="new-client-phone" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Contact phone *
                    </label>
                    <input
                      type="tel"
                      id="new-client-phone"
                      required
                      value={clientPhone}
                      onChange={(e) => { setClientPhone(e.target.value); setClientPhoneError(''); }}
                      aria-invalid={Boolean(clientPhoneError)}
                      aria-describedby={clientPhoneError ? 'new-client-phone-error' : undefined}
                      placeholder="+91 9876543210"
                      className="w-full input-composer text-xs"
                    />
                    {clientPhoneError && (
                      <p id="new-client-phone-error" className="text-[10px] text-red-650 dark:text-red-400 mt-0.5">{clientPhoneError}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="new-client-matter" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Initial matter title (optional)
                    </label>
                    <input
                      type="text"
                      id="new-client-matter"
                      value={initialMatter}
                      onChange={(e) => setInitialMatter(e.target.value)}
                      placeholder="e.g. Commercial Lease Diligence"
                      className="w-full input-composer text-xs"
                    />
                    <p className="mt-1 text-[10px] text-slate-500">Leave blank to use “{clientName.trim() || 'Client name'} - General Legal Matter”.</p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setShowAddClient(false)}
                      disabled={isSubmittingClient}
                      className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingClient}
                      className="px-4 py-2 bg-ink-black hover:opacity-90 dark:bg-paper-white text-paper-white dark:text-ink-black font-semibold text-xs rounded-full shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      {isSubmittingClient ? 'Creating...' : 'Create Client'}
                    </button>
                  </div>
                </form>}
              </div>
            </div>
          )}
        </div>

        {/* Permissions Matrix */}
        <div id="role-access-settings" className="card-neutral h-fit scroll-mt-6 space-y-6">
          <h3 className="text-base font-semibold text-ink-black dark:text-paper-white flex items-center space-x-2">
            <Shield className="w-4 h-4 text-slate-405" />
            <span>Role access at a glance</span>
          </h3>

          <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Typical responsibilities for each role. Individual Lawyer permissions can also be restricted here.</p>

          <div className="space-y-4 text-xs">
            <div className="space-y-2">
              <span className="font-bold text-sienna-brown dark:text-blush-peach uppercase text-[10px] tracking-wider">Partner</span>
              <ul className="text-[11px] text-slate-450 dark:text-slate-500 list-disc pl-4 space-y-1 font-light leading-relaxed">
                <li>Manage master legal templates</li>
                <li>Assign and review workbench tasks</li>
                <li>Approve & seal drafts</li>
                <li>Access performance logs & analytics</li>
              </ul>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
              <span className="font-bold text-slate-650 dark:text-slate-350 uppercase text-[10px] tracking-wider">Lawyer</span>
              <ul className="text-[11px] text-slate-455 dark:text-slate-500 list-disc pl-4 space-y-1 font-light leading-relaxed">
                <li>Draft new agreements</li>
                <li>Edit documents in workspace editor</li>
                <li>Manage save history checkpoints</li>
                <li>Submit drafts for review</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

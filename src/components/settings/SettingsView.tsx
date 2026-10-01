import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Settings, Shield, Users, Building, Plus, Briefcase, Mail, Phone, CheckCircle2, UserX, Clock, Check, RefreshCw, UserPlus, Edit3, MapPin } from 'lucide-react';
import { validatePhone, validateEmailSyntax, normalizePhone } from '../../utils/validation';
import { PageHeader } from '../common/PageHeader';

export const SettingsView: React.FC = () => {
  const { organization, showToast, theme, clients, matters, createClient, updateClient, createMatter, users, currentUser, updateUserActionPermissions, removeOrganizationLawyer, updateLawyerLimit } = useApp();
  const isDark = theme === 'dark';
  const [lawyerLimit, setLawyerLimit] = useState(String(organization.lawyerLimit ?? 10));
  const [isSavingLawyerLimit, setIsSavingLawyerLimit] = useState(false);
  const [pickupLocation, setPickupLocation] = useState({ pickupAddress: '', pickupContactName: '', pickupContactPhone: '', pickupInstructions: '' });
  const [savedPickupLocation, setSavedPickupLocation] = useState({ pickupAddress: '', pickupContactName: '', pickupContactPhone: '', pickupInstructions: '' });
  const [isEditingPickupLocation, setIsEditingPickupLocation] = useState(false);
  const [isLoadingPickupLocation, setIsLoadingPickupLocation] = useState(false);
  const [isSavingPickupLocation, setIsSavingPickupLocation] = useState(false);

  useEffect(() => {
    setLawyerLimit(String(organization.lawyerLimit ?? 10));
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
    const limit = Number(lawyerLimit);
    if (!Number.isInteger(limit) || limit < 0) {
      showToast('Lawyer limit must be a whole number of 0 or more.', 'warning');
      return;
    }
    setIsSavingLawyerLimit(true);
    await updateLawyerLimit(limit);
    setIsSavingLawyerLimit(false);
  };

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'boss' | 'employee'>('employee');
  const [isInviting, setIsInviting] = useState(false);

  const [invitations, setInvitations] = useState<any[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(false);

  const activeLawyerCount = users.filter((member) => member.role === 'employee').length;
  const pendingLawyerCount = invitations.filter((invitation) =>
    String(invitation.role).toUpperCase() === 'EMPLOYEE' &&
    !invitation.acceptedAt &&
    !invitation.revokedAt &&
    (!invitation.expiresAt || new Date(invitation.expiresAt).getTime() > Date.now())
  ).length;
  const lawyerLimitReached = Number.isInteger(Number(lawyerLimit)) &&
    Number(lawyerLimit) >= 0 &&
    activeLawyerCount + pendingLawyerCount >= Number(lawyerLimit);

  // Client addition modal / form
  const [showAddClient, setShowAddClient] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [initialMatter, setInitialMatter] = useState('');
  const [isSubmittingClient, setIsSubmittingClient] = useState(false);

  const setLawyerPermission = async (member: any, key: 'canInviteClients' | 'canDownloadDocuments') => {
    await updateUserActionPermissions(member.id, {
      canInviteClients: member.canInviteClients !== false,
      canDownloadDocuments: member.canDownloadDocuments !== false,
      [key]: !(member[key] !== false)
    });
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
    try {
      const res = await api.get('/invitations');
      setInvitations(res.data.invitations || []);
    } catch (err: any) {
      console.error('Failed to fetch workspace invitations:', err);
    } finally {
      setLoadingInvites(false);
    }
  };

  useEffect(() => {
    fetchInvitations();
  }, []);

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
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

    setIsSubmittingClient(true);
    try {
      const email = emailInput;
      const phone = normalizePhone(phoneInput);
      const created = await createClient(clientName.trim(), email, phone);
      if (created) {
        const mTitle = initialMatter.trim() || `${clientName.trim()} - General Legal Matter`;
        const mCode = `MAT-${Date.now().toString().slice(-4)}`;
        await createMatter(created.id, mTitle, mCode);
        setShowAddClient(false);
        setClientName('');
        setClientEmail('');
        setClientPhone('');
        setInitialMatter('');
        showToast(`Client "${created.name}" created successfully!`, 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to create client', 'error');
    } finally {
      setIsSubmittingClient(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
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
      fetchInvitations();
    } catch (err: any) {
      showToast(err.message || 'Failed to send invitation.', 'error');
    } finally {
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
        eyebrow="ADMIN PORTAL · FIRM SCOPE CONTROLS"
        title="Settings & Firm Profile"
        subtitle="Manage law firm organization profile parameters, subscription settings, and lawyer account invites."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main section */}
        <div className="lg:col-span-2 space-y-8">
          {/* Workspace info */}
          <div className="floating-artifact space-y-6">
            <h3 className="text-lg serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
              <Building className="w-4 h-4 text-slate-450" />
              <span>Law Firm Workspace Info</span>
            </h3>

            <div className="grid grid-cols-2 gap-4 p-5 rounded-[20px] bg-mist-gray/40 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 text-xs">
              <div className="space-y-1">
                <span className="text-slate-400 font-light">Firm Name:</span>
                <p className="font-semibold text-ink-black dark:text-white mt-0.5">{organization.name}</p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 font-light">Service Tier:</span>
                <p className="font-semibold text-sienna-brown dark:text-blush-peach mt-0.5">{organization.plan} Edition</p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 font-light">Seat Allocations:</span>
                <p className="font-semibold text-ink-black dark:text-white mt-0.5">{organization.totalMembers} Members</p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 font-light">Lawyer Limit:</span>
                <form onSubmit={saveLawyerLimit} className="flex items-center gap-2 mt-0.5">
                  <input type="number" min="0" step="1" value={lawyerLimit} onChange={(event) => setLawyerLimit(event.target.value)} onBlur={() => void saveLawyerLimit()} className="input-composer w-20 py-1 px-2 text-xs" aria-label="Lawyer invitation limit" />
                  <button type="submit" disabled={isSavingLawyerLimit} className="px-2.5 py-1 rounded-full bg-ink-black text-white text-[10px] font-semibold disabled:opacity-50">{isSavingLawyerLimit ? 'Saving…' : 'Save'}</button>
                </form>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400 font-light">Sandbox Status:</span>
                <p className="font-semibold text-emerald-600 dark:text-emerald-450 mt-0.5">Active Isolation Sandbox</p>
              </div>
            </div>
          </div>

          {currentUser.role === 'boss' && (
            <form onSubmit={savePickupLocation} className="floating-artifact space-y-4">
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
          <div className="floating-artifact space-y-6">
            <h3 className="text-lg serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
              <Users className="w-4 h-4 text-slate-450" />
              <span>Invite Lawyer to Workspace</span>
            </h3>

            <form onSubmit={handleInvite} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Adv. Priya Sharma"
                    className="w-full input-composer text-sm py-2 px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="priya@apexlegal.in"
                    className="w-full input-composer text-sm py-2 px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as any)}
                    className="w-full input-composer text-sm py-2 px-3 cursor-pointer"
                  >
                    <option value="EMPLOYEE">Associate Lawyer</option>
                    <option value="BOSS">Senior Partner</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isInviting || (String(inviteRole).toUpperCase() === 'EMPLOYEE' && lawyerLimitReached)}
                title={String(inviteRole).toUpperCase() === 'EMPLOYEE' && lawyerLimitReached ? `Lawyer invitation limit reached (${lawyerLimit})` : undefined}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#171717] hover:bg-[#262626] dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-lg text-sm font-semibold transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shadow-xs"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isInviting ? 'Sending Invitation...' : 'Send Invitation'}</span>
              </button>
            </form>

            {/* Workspace Directory (Pending Invitations & Active Members) */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-6">
              
              {/* Active Workspace Members */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Active Firm Members ({users.length})</h4>
                <div className="grid grid-cols-1 gap-2">
                  {users.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30"
                    >
                      <div className="flex items-center space-x-3">
                        <img src={member.avatar || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200'} className="w-8 h-8 rounded-full object-cover" alt="" />
                        <div>
                          <div className="text-sm font-semibold text-ink-black dark:text-white flex items-center gap-1.5">
                            {member.name}
                            {member.id === users[0]?.id && (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#f5f5f5] text-[#404040] dark:bg-slate-800 dark:text-slate-200 border border-[#e5e5e5] dark:border-slate-700 font-medium uppercase">Owner</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 font-light font-mono">{member.email}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        {member.role === 'employee' && currentUser.role === 'boss' && (
                          <div className="flex items-center gap-3 text-[10px] text-slate-500">
                            {(['canInviteClients', 'canDownloadDocuments'] as const).map((permission) => {
                              const enabled = member[permission] !== false;
                              const label = permission === 'canInviteClients' ? 'Allow Client Invitation' : 'Allow Agreement Download';
                              return <label key={permission} className="flex items-center gap-1.5 whitespace-nowrap cursor-pointer" title={label}>
                                <span>{label}</span>
                                <button type="button" role="switch" aria-checked={enabled} aria-label={`${label} for ${member.name}`} onClick={() => void setLawyerPermission(member, permission)} className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
                                  <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-4' : 'translate-x-1'}`} />
                                </button>
                              </label>;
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
                  <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Pending Invitations ({invitations.filter(i => !i.acceptedAt && !i.revokedAt && new Date(i.expiresAt) > new Date()).length})</h4>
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

                {loadingInvites && invitations.length === 0 ? (
                  <div className="text-center py-4 text-xs text-slate-450">Loading invitations...</div>
                ) : invitations.filter(i => !i.acceptedAt && !i.revokedAt && new Date(i.expiresAt) > new Date()).length === 0 ? (
                  <div className="text-center py-4 text-xs text-slate-400 dark:text-slate-500 font-light border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">No pending invitations.</div>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {invitations.filter(i => !i.acceptedAt && !i.revokedAt && new Date(i.expiresAt) > new Date()).map((invite) => (
                      <div
                        key={invite.id}
                        className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-ink-black dark:text-white">{invite.name}</div>
                          <div className="text-xs text-slate-400 font-light font-mono">{invite.email}</div>
                          <div className="flex items-center space-x-1.5 text-xs text-slate-450 pt-0.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Expires {new Date(invite.expiresAt).toLocaleDateString()} {new Date(invite.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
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
          <div className="floating-artifact space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg serif-heading font-normal text-ink-black dark:text-paper-white flex items-center space-x-2">
                <Briefcase className="w-4 h-4 text-slate-450" />
                <span>Firm Clients & Retainers ({clients.length})</span>
              </h3>
              <button
                onClick={() => setShowAddClient(true)}
                className="btn-filled text-xs rounded-full cursor-pointer flex items-center space-x-1 py-1.5 px-3"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Client</span>
              </button>
            </div>

            {/* List of Clients */}
            <div className="space-y-3">
              {clients.map(c => {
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
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer flex items-center space-x-1.5 text-xs font-semibold shrink-0 shadow-2xs"
                        title="Edit Client Email & Details"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Edit Email</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Edit Client Modal */}
          {editingClient && (
            <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
              <div className="w-full max-w-md border border-slate-150 dark:border-slate-850 rounded-[24px] bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center space-x-2">
                    <Mail className="w-4 h-4 text-blue-600" />
                    <h3 className="text-base font-semibold serif-heading text-ink-black dark:text-paper-white">
                      Edit Client Email & Details
                    </h3>
                  </div>
                  <button
                    onClick={() => setEditingClient(null)}
                    className="text-slate-400 hover:text-ink-black dark:hover:text-white p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleSaveClientEdit} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Client Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={editClientName}
                      onChange={(e) => setEditClientName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Contact Email (All Reviews & Agreements sent here) *
                    </label>
                    <input
                      type="email"
                      required
                      value={editClientEmail}
                      onChange={(e) => setEditClientEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white"
                      placeholder="client@company.com"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Updating this email will ensure all future client review links, signature dispatches, and PDF emails go to this updated address.
                    </p>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Contact Phone *
                    </label>
                    <input
                      type="text"
                      required
                      value={editClientPhone}
                      onChange={(e) => setEditClientPhone(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setEditingClient(null)}
                      className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
            <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
              <div className="w-full max-w-md border border-slate-150 dark:border-slate-850 rounded-[24px] bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center space-x-2">
                    <Briefcase className="w-4 h-4 text-blue-600" />
                    <h3 className="text-base font-semibold serif-heading text-ink-black dark:text-paper-white">
                      Add New Law Firm Client
                    </h3>
                  </div>
                  <button
                    onClick={() => setShowAddClient(false)}
                    className="text-slate-400 hover:text-ink-black dark:hover:text-white p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleCreateClient} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Client / Entity Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="e.g. Ramesh Enterprises Pvt Ltd"
                      className="w-full input-composer text-xs"
                    />
                    {clientNameError && (
                      <p className="text-[10px] text-red-650 dark:text-red-400 mt-0.5">{clientNameError}</p>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Contact Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="contact@ramesh.in"
                      className="w-full input-composer text-xs"
                    />
                    {clientEmailError && (
                      <p className="text-[10px] text-red-650 dark:text-red-400 mt-0.5">{clientEmailError}</p>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Contact Phone *
                    </label>
                    <input
                      type="tel"
                      required
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="+91 9876543210"
                      className="w-full input-composer text-xs"
                    />
                    {clientPhoneError && (
                      <p className="text-[10px] text-red-650 dark:text-red-400 mt-0.5">{clientPhoneError}</p>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Primary Matter Title (Optional)
                    </label>
                    <input
                      type="text"
                      value={initialMatter}
                      onChange={(e) => setInitialMatter(e.target.value)}
                      placeholder="e.g. Commercial Lease Diligence"
                      className="w-full input-composer text-xs"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setShowAddClient(false)}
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
                </form>
              </div>
            </div>
          )}
        </div>

        {/* Permissions Matrix */}
        <div className="card-neutral h-fit space-y-6">
          <h3 className="text-base font-semibold text-ink-black dark:text-paper-white flex items-center space-x-2">
            <Shield className="w-4 h-4 text-slate-405" />
            <span>Firm Role Matrix</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div className="space-y-2">
              <span className="font-bold text-sienna-brown dark:text-blush-peach uppercase text-[10px] tracking-wider">Senior Partner</span>
              <ul className="text-[11px] text-slate-450 dark:text-slate-500 list-disc pl-4 space-y-1 font-light leading-relaxed">
                <li>Manage master legal templates</li>
                <li>Assign and review workbench tasks</li>
                <li>Approve & seal drafts</li>
                <li>Access performance logs & analytics</li>
              </ul>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
              <span className="font-bold text-slate-650 dark:text-slate-350 uppercase text-[10px] tracking-wider">Associate Lawyer</span>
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

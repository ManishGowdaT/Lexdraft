import React, { useState, useEffect } from 'react';
import { CreateSignerInput, SignerType, User, Client } from '../../types';
import { api } from '../../services/api';
import { dataRepository } from '../../services/dataRepository';
import { validateEmailSyntax } from '../../utils/validation';
import { getSigningParties } from '../../config/signingProfiles';
import {
  PenTool,
  Globe,
  UserCheck,
  User as UserIcon,
  Trash2,
  Plus,
  X,
  Check,
  Loader2,
  Sparkles,
  ChevronRight
} from 'lucide-react';

interface SignatureConfigModalProps {
  taskId: string;
  documentId: string;
  documentTitle: string;
  users: User[];
  client: Client | null;
  onClose: () => void;
  onSuccess: (taskId?: string, documentId?: string) => void;
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  initialSigningMode?: 'DIGITAL' | 'MANUAL';
  hideSigningModeSelector?: boolean;
}

// ─── Role constants ─────────────────────────────────────────────────────────

const ROLE_GROUPS = [
  {
    group: 'PARTY & PROPERTY ROLES',
    roles: ['Owner', 'Landlord', 'Tenant', 'Lessor', 'Lessee', 'Manager', 'Property Manager']
  },
  {
    group: 'FIRM & CLIENT ROLES',
    roles: ['Lawyer', 'Senior Partner', 'Client']
  },
  {
    group: 'ATTESTATION & GUARANTEES',
    roles: ['Witness', 'Co-Signer', 'Guarantor']
  }
];

/**
 * Extracts signature roles directly from document HTML content.
 */
export function extractRolesFromHtml(html: string): string[] {
  if (!html) return [];
  const foundRoles: string[] = [];

  // Match elements with class "sig-role"
  const sigRoleRegex = /<(?:p|span|div|td|th)\b[^>]*class="[^"]*sig-role[^"]*"[^>]*>([\s\S]*?)<\/(?:p|span|div|td|th)>/gi;
  let match: RegExpExecArray | null;
  while ((match = sigRoleRegex.exec(html)) !== null) {
    const cleanRole = match[1].replace(/<[^>]+>/g, '').trim();
    if (cleanRole && !foundRoles.includes(cleanRole)) {
      foundRoles.push(cleanRole);
    }
  }

  return foundRoles;
}

function buildSignerForRole(
  role: string,
  order: number,
  client: Client | null,
  users: User[]
): CreateSignerInput {
  const roleLower = role.toLowerCase();

  // If role is Client / Tenant / Lessee
  if (['client', 'tenant', 'lessee', 'buyer'].some(r => roleLower.includes(r))) {
    if (client) {
      return {
        signerName: client.name,
        signerEmail: client.contactEmail,
        signerRole: role,
        signerType: 'EXISTING_CLIENT',
        clientId: client.id,
        signingOrder: order
      };
    }
  }

  // If role is Lawyer / Partner / Advocate
  if (['lawyer', 'partner', 'associate', 'advocate', 'attorney'].some(r => roleLower.includes(r))) {
    const assignedUser = users[0];
    if (assignedUser) {
      return {
        signerName: assignedUser.name,
        signerEmail: assignedUser.email,
        signerRole: role,
        signerType: 'INTERNAL_USER',
        userId: assignedUser.id,
        signingOrder: order
      };
    }
  }

  // Otherwise (Owner, Lessor, Manager, Witness, Landlord, etc.) -> External
  return {
    signerName: '',
    signerEmail: '',
    signerRole: role,
    signerType: 'EXTERNAL',
    signingOrder: order
  };
}

// ─── Shared style helpers (inline, using CSS custom properties) ───────────────

const css = {
  label: {
    display: 'block',
    fontSize: '12.5px',
    fontWeight: 600,
    fontFamily: 'var(--font-geist-mono)',
    color: 'var(--color-warm-gray)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
    marginBottom: '6px',
  },
  input: {
    width: '100%',
    boxSizing: 'border-box' as const,
    padding: '9px 12px',
    fontSize: '14.5px',
    fontFamily: 'var(--font-inter)',
    color: 'var(--color-ink-black)',
    background: 'var(--color-pure-white)',
    border: '1px solid var(--color-stone-muted)',
    borderRadius: '6px',
    outline: 'none',
    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
  },
};

// ─── Component ────────────────────────────────────────────────────────────────

export const SignatureConfigModal: React.FC<SignatureConfigModalProps> = ({
  taskId,
  documentId,
  documentTitle,
  users,
  client,
  onClose,
  onSuccess,
  showToast,
  initialSigningMode = 'DIGITAL',
  hideSigningModeSelector = false
}) => {
  const [signers, setSigners] = useState<CreateSignerInput[]>([]);
  const [portalAccounts, setPortalAccounts] = useState<{id:string;name:string;email:string}[]>([]);
  useEffect(() => { let active=true; api.get('/partner/tasks/' + encodeURIComponent(taskId) + '/client-signers').then(r => {if(active) setPortalAccounts(r.data.accounts || []);}).catch(() => {if(active) setPortalAccounts([]);}); return () => {active=false;}; }, [taskId]);
  const [detectedRoles, setDetectedRoles] = useState<string[]>([]);
  const [availableRoles, setAvailableRoles] = useState<string[]>([]);
  const [isLoadingDoc, setIsLoadingDoc] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [signingMode, setSigningMode] = useState<'DIGITAL' | 'MANUAL'>(initialSigningMode);

  useEffect(() => {
    let isMounted = true;
    async function loadDocAndDetectRoles() {
      setIsLoadingDoc(true);
      setSigners([]);
      setDetectedRoles([]);
      setAvailableRoles([]);
      try {
        const doc = await dataRepository.getDocumentById(documentId);
        const templateParties = doc ? getSigningParties(doc.templateId, doc.variables) : [];
        const explicitRoles = doc?.content ? extractRolesFromHtml(doc.content) : [];
        const parties = templateParties.length ? templateParties : explicitRoles.map((role) => ({ role, name: '' }));
        const roles = parties.map((party) => party.role);

        if (isMounted) {
          setDetectedRoles(roles);
          setAvailableRoles([...new Set(roles)]);
          if (parties.length > 0) {
            const initial = parties.map(({ role, name }, idx) => ({ ...buildSignerForRole(role, idx + 1, client, users), ...(name ? { signerName: name } : {}) }));
            setSigners(initial);
          }
        }
      } catch {
        if (isMounted) setSigners([]);
      } finally {
        if (isMounted) setIsLoadingDoc(false);
      }
    }
    loadDocAndDetectRoles();
    return () => { isMounted = false; };
  }, [documentId, client, users]);

  const addSignerWithRole = (roleName: string) => {
    setSigners((prev) => [
      ...prev,
      buildSignerForRole(roleName, prev.length + 1, client, users)
    ]);
  };

  const removeSigner = (index: number) => {
    setSigners((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      return updated.map((s, i) => ({ ...s, signingOrder: i + 1 }));
    });
  };

  const updateSigner = (index: number, updates: Partial<CreateSignerInput>) => {
    setSigners((prev) => prev.map((s, i) => (i === index ? { ...s, ...updates } : s)));
  };

  const handleTypeChange = (index: number, type: SignerType) => {
    const updates: Partial<CreateSignerInput> = { signerType: type, userId: undefined, clientId: undefined };
    if (type === 'EXISTING_CLIENT' && client) {
      updates.signerName = client.name;
      updates.signerEmail = client.contactEmail;
      updates.signerRole = 'Client';
      updates.clientId = client.id;
    } else if (type === 'INTERNAL_USER') {
      const user = users[0];
      if (user) {
        updates.signerName = user.name;
        updates.signerEmail = user.email;
        updates.signerRole = user.title || 'Lawyer';
        updates.userId = user.id;
      }
    } else {
      updates.signerName = '';
      updates.signerEmail = '';
    }
    updateSigner(index, updates);
  };

  const handleUserSelect = (index: number, userId: string) => {
    const user = users.find((u) => u.id === userId);
    if (user) {
      updateSigner(index, {
        userId,
        signerName: user.name,
        signerEmail: user.email,
        signerRole: user.title || 'Lawyer'
      });
    }
  };

  const handleSubmit = async () => {
    if (signers.length === 0) {
      showToast('Please add at least one signer.', 'warning');
      return;
    }

    // Validation
    for (let i = 0; i < signers.length; i++) {
      const s = signers[i];
      if (!s.signerName.trim()) {
        showToast(`Signer ${i + 1} (${s.signerRole}): Name is required.`, 'error');
        return;
      }
      if (signingMode === 'DIGITAL' && (!s.signerEmail.trim() || !validateEmailSyntax(s.signerEmail))) {
        showToast(`Signer ${i + 1} (${s.signerRole}): Valid email address is required.`, 'error');
        return;
      }
      if (!s.signerRole.trim()) {
        showToast(`Signer ${i + 1}: Role is required.`, 'error');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await dataRepository.createSignatureRequest({ taskId, documentId, signers, signingMode });
      showToast(signingMode === 'DIGITAL'
        ? 'Digital signing process started! First signer has been notified by email.'
        : 'Manual signing process started. No signer emails were sent.', 'success');
      onSuccess(taskId, documentId);
      onClose();
    } catch (err: any) {
      showToast(err?.data?.message || err?.message || 'Failed to start signing process.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayedRoles = availableRoles;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(12, 10, 9, 0.55)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '16px',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <style>{`
        @keyframes sigModalIn {
          from { opacity: 0; transform: translateY(10px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0)   scale(1); }
        }
        .sig-input:focus {
          border-color: var(--color-cyan-signal) !important;
          box-shadow: 0 0 0 3px rgba(45,143,212,0.15) !important;
        }
        .sig-type-btn:hover {
          border-color: var(--color-stone-muted) !important;
          background: var(--color-paper-mist) !important;
        }
        .sig-role-chip:hover {
          border-color: var(--color-stone-muted) !important;
          background: var(--color-paper-mist) !important;
        }
        .sig-add-btn:hover {
          background: var(--color-paper-mist) !important;
          border-color: var(--color-stone-muted) !important;
        }
        .sig-cancel-btn:hover {
          background: var(--color-paper-mist) !important;
        }
        .sig-remove-btn:hover {
          background: #fee2e2 !important;
          border-color: #fca5a5 !important;
        }
        .sig-detected-chip:hover {
          background: var(--color-paper-mist) !important;
          border-color: var(--color-cyan-signal) !important;
          color: var(--color-cyan-signal) !important;
        }
      `}</style>

      <div
        style={{
          width: '100%',
          maxWidth: '820px',
          maxHeight: '92vh',
          background: 'var(--color-stone-canvas)',
          borderRadius: '14px',
          border: '1px solid var(--color-stone-border)',
          boxShadow: '0 20px 60px rgba(12,10,9,0.18), 0 4px 16px rgba(12,10,9,0.08)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          animation: 'sigModalIn 0.18s cubic-bezier(0.16,1,0.3,1)',
        }}
      >
        {/* ── Header ── */}
        <div style={{
          background: 'var(--color-pure-white)',
          borderBottom: '1px solid var(--color-stone-border)',
          padding: '18px 24px',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            {/* Icon badge */}
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '9px',
              background: 'rgba(45,143,212,0.1)',
              border: '1px solid rgba(45,143,212,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              <PenTool size={16} color="var(--color-cyan-signal)" strokeWidth={1.8} />
            </div>

            <div>
              <h2 style={{
                margin: 0,
                fontSize: '16.5px',
                fontWeight: 600,
                color: 'var(--color-ink-black)',
                fontFamily: 'var(--font-inter)',
                letterSpacing: '-0.01em',
                lineHeight: 1.3,
              }}>
                Configure Signing Process
              </h2>
              <p style={{
                margin: '3px 0 0',
                fontSize: '13.5px',
                color: 'var(--color-warm-gray)',
                fontFamily: 'var(--font-inter)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '380px',
              }}>
                {documentTitle}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="sig-cancel-btn"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: '1px solid var(--color-stone-border)',
              background: 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--color-warm-gray)',
              transition: 'background 0.12s ease',
              flexShrink: 0,
            }}
            title="Close"
          >
            <X size={15} strokeWidth={1.8} />
          </button>
        </div>

        {/* ── Signing Mode ── */}
        {!hideSigningModeSelector && <div style={{ background: 'var(--color-pure-white)', borderBottom: '1px solid var(--color-stone-border)', padding: '14px 24px', flexShrink: 0 }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {([
              { mode: 'DIGITAL' as const, label: 'Digital Signature', help: 'Signers receive secure email links and sign online.' },
              { mode: 'MANUAL' as const, label: 'Manual Signature', help: 'Use the same signer names and signing layout. No signing email is sent; the Partner records completed offline signatures.' }
            ]).map((option) => {
              const selected = signingMode === option.mode;
              return (
                <button key={option.mode} type="button" onClick={() => setSigningMode(option.mode)}
                  aria-pressed={selected}
                  style={{ flex: '1 1 240px', textAlign: 'left', padding: '10px 12px', borderRadius: '9px', border: selected ? '1.5px solid var(--color-cyan-signal)' : '1px solid var(--color-stone-border)', background: selected ? 'rgba(45,143,212,0.06)' : 'var(--color-pure-white)', cursor: 'pointer' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 600, color: selected ? 'var(--color-cyan-signal)' : 'var(--color-ink-black)' }}>{option.label}</div>
                  <div style={{ fontSize: '12px', lineHeight: 1.4, color: 'var(--color-warm-gray)', marginTop: '3px' }}>{option.help}</div>
                </button>
              );
            })}
          </div>
        </div>}

        {/* ── Detected Roles Banner ── */}
        <div style={{
          background: 'var(--color-pure-white)',
          borderBottom: '1px solid var(--color-stone-border)',
          padding: '14px 24px',
          flexShrink: 0,
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}>
            {/* Left: label + chips */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={13} color="var(--color-cyan-signal)" strokeWidth={1.8} />
                <span style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--color-ink-black)',
                  textTransform: 'uppercase' as const,
                  letterSpacing: '0.06em',
                  fontFamily: 'var(--font-geist-mono)',
                }}>
                  DETECTED AGREEMENT ROLES
                  <span style={{
                    marginLeft: '6px',
                    fontSize: '11px',
                    fontWeight: 600,
                    background: 'var(--color-sky-wash)',
                    color: 'var(--color-cyan-signal)',
                    padding: '1.5px 7px',
                    borderRadius: '9999px',
                    border: '1px solid rgba(45,143,212,0.2)',
                  }}>
                    {detectedRoles.length > 0 ? detectedRoles.length : 'STANDARD'}
                  </span>
                </span>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                {displayedRoles.map((role) => (
                  <button
                    key={role}
                    type="button"
                    className="sig-detected-chip"
                    onClick={() => addSignerWithRole(role)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      border: '1px solid var(--color-stone-border)',
                      background: 'var(--color-stone-canvas)',
                      color: 'var(--color-ink-black)',
                      fontSize: '13px',
                      fontWeight: 500,
                      fontFamily: 'var(--font-inter)',
                      cursor: 'pointer',
                      transition: 'all 0.12s ease',
                    }}
                    title={`Add ${role} signer`}
                  >
                    <Plus size={11} strokeWidth={2.5} />
                    {role}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sequential signing note */}
          <p style={{
            margin: '10px 0 0',
            fontSize: '13px',
            color: 'var(--color-warm-gray)',
            fontFamily: 'var(--font-inter)',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            lineHeight: 1.4,
          }}>
            <ChevronRight size={12} color="var(--color-cyan-signal)" strokeWidth={2.5} style={{ flexShrink: 0 }} />
            {signingMode === 'DIGITAL'
              ? 'Signers are executed sequentially (1 → 2 → 3). The next signer is notified only after the previous one signs.'
              : 'The Partner records each offline signature here. No signing links or emails are sent to signers.'}
          </p>
        </div>

        {/* ── Signers List ── */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}>
          {isLoadingDoc ? (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '48px 24px',
              gap: '12px',
            }}>
              <Loader2 size={24} color="var(--color-cyan-signal)" strokeWidth={1.8} className="animate-spin" />
              <p style={{
                margin: 0,
                fontSize: '13px',
                color: 'var(--color-warm-gray)',
                fontFamily: 'var(--font-inter)',
              }}>
                Analyzing document structure and signature blocks…
              </p>
            </div>
          ) : (
            signers.map((signer, index) => (
              <React.Fragment key={index}><SignerCard

                index={index}
                signer={signer}
                signingMode={signingMode}
                users={users}
                signerCount={signers.length}
                availableRoles={availableRoles}
                onRemove={() => removeSigner(index)}
                onTypeChange={(type) => handleTypeChange(index, type)}
                onUserSelect={(userId) => handleUserSelect(index, userId)}
                onUpdate={(updates) => updateSigner(index, updates)}
              />
              {signer.signerType === 'EXISTING_CLIENT' && signingMode === 'DIGITAL' && <label className="block text-sm">Authorized Client workspace signer<select className="mt-2 w-full rounded border p-2" value={signer.userId || ''} onChange={e => {const account=portalAccounts.find(a => a.id===e.target.value);updateSigner(index, account ? {userId:account.id,signerName:account.name,signerEmail:account.email} : {userId:undefined});}}><option value="">Secure email invitation only</option>{portalAccounts.map(a => <option key={a.id} value={a.id}>{a.name} · {a.email}</option>)}</select></label>}</React.Fragment>
            ))
          )}

          {/* Add Another Signer */}
          {!isLoadingDoc && (
            <button
              type="button"
              className="sig-add-btn"
              onClick={() => addSignerWithRole(availableRoles[0] || 'Signer')}
              style={{
                width: '100%',
                padding: '12px',
                border: '1.5px dashed var(--color-stone-muted)',
                borderRadius: '10px',
                background: 'transparent',
                color: 'var(--color-warm-gray)',
                fontWeight: 500,
                fontFamily: 'var(--font-inter)',
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '7px',
                transition: 'all 0.12s ease',
              }}
            >
              <Plus size={14} color="var(--color-cyan-signal)" strokeWidth={2.5} />
              Add Another Signer
            </button>
          )}
        </div>

        {/* ── Footer ── */}
        <div style={{
          padding: '14px 24px',
          borderTop: '1px solid var(--color-stone-border)',
          background: 'var(--color-pure-white)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '10px',
          flexShrink: 0,
        }}>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="btn-ghost sig-cancel-btn"
            style={{ fontSize: '14.5px', padding: '8px 16px' }}
          >
            Cancel
          </button>

          <button
            onClick={handleSubmit}
            disabled={isSubmitting || isLoadingDoc}
            className="btn-filled"
            style={{
              fontSize: '14.5px',
              padding: '8px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              opacity: isSubmitting || isLoadingDoc ? 0.55 : 1,
              cursor: isSubmitting || isLoadingDoc ? 'not-allowed' : 'pointer',
            }}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={14} className="animate-spin" strokeWidth={2} />
                Starting…
              </>
            ) : (
              <>
                <Check size={14} strokeWidth={2.5} />
                {signingMode === 'DIGITAL' ? 'Start Digital Signing' : 'Start Manual Signing'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Signer Card sub-component ────────────────────────────────────────────────

interface SignerCardProps {
  index: number;
  signer: CreateSignerInput;
  signingMode: 'DIGITAL' | 'MANUAL';
  users: User[];
  signerCount: number;
  availableRoles: string[];
  onRemove: () => void;
  onTypeChange: (type: SignerType) => void;
  onUserSelect: (userId: string) => void;
  onUpdate: (updates: Partial<CreateSignerInput>) => void;
}

const SIGNER_TYPE_OPTIONS: { type: SignerType; label: string; sub: string; icon: React.FC<{ size: number; strokeWidth: number; color: string }> }[] = [
  { type: 'EXTERNAL',        label: 'External Party',  sub: 'Owner / Manager / Witness', icon: Globe },
  { type: 'EXISTING_CLIENT', label: 'Client',          sub: 'Linked Client Party',       icon: UserCheck },
  { type: 'INTERNAL_USER',   label: 'Internal User',   sub: 'Lawyer / Partner',          icon: UserIcon },
];

const SignerCard: React.FC<SignerCardProps> = ({
  index,
  signer,
  signingMode,
  users,
  signerCount,
  availableRoles,
  onRemove,
  onTypeChange,
  onUserSelect,
  onUpdate,
}) => (
  <div style={{
    background: 'var(--color-pure-white)',
    border: '1px solid var(--color-stone-border)',
    borderRadius: '12px',
    boxShadow: '0 1px 4px rgba(12,10,9,0.04)',
  }}>
    {/* Card header */}
    <div style={{
      padding: '14px 18px',
      borderBottom: '1px solid var(--color-stone-border)',
      borderRadius: '12px 12px 0 0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      background: 'var(--color-stone-canvas)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {/* Stage badge */}
        <span style={{
          fontSize: '11px',
          fontWeight: 700,
          fontFamily: 'var(--font-geist-mono)',
          color: 'var(--color-pure-white)',
          background: 'var(--color-ink-black)',
          padding: '2.5px 9px',
          borderRadius: '9999px',
          letterSpacing: '0.06em',
          textTransform: 'uppercase' as const,
        }}>
          STAGE {index + 1}
        </span>
        <h3 style={{
          margin: 0,
          fontSize: '15px',
          fontWeight: 600,
          color: 'var(--color-ink-black)',
          fontFamily: 'var(--font-inter)',
          letterSpacing: '-0.01em',
        }}>
          Signer {index + 1}
        </h3>
        {signer.signerRole && (
          <span style={{
            fontSize: '12.5px',
            color: 'var(--color-warm-gray)',
            fontFamily: 'var(--font-inter)',
          }}>
            · {signer.signerRole}
          </span>
        )}
      </div>

      {signerCount > 1 && (
        <button
          onClick={onRemove}
          className="sig-remove-btn"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 10px',
            borderRadius: '6px',
            border: '1px solid #fca5a5',
            background: '#fee2e2',
            color: '#dc2626',
            fontSize: '12px',
            fontWeight: 500,
            fontFamily: 'var(--font-inter)',
            cursor: 'pointer',
            transition: 'all 0.12s ease',
          }}
          title="Remove signer"
        >
          <Trash2 size={12} strokeWidth={2} />
          Remove
        </button>
      )}
    </div>

    {/* Card body */}
    <div style={{ padding: '18px 18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>

      {/* Signer Type segmented control */}
      <div>
        <label style={css.label}>SIGNER TYPE</label>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '8px',
        }}>
          {SIGNER_TYPE_OPTIONS.map(({ type, label, sub, icon: IconComponent }) => {
            const isSelected = signer.signerType === type;
            return (
              <button
                key={type}
                type="button"
                className="sig-type-btn"
                onClick={() => onTypeChange(type)}
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: isSelected
                    ? '1.5px solid var(--color-cyan-signal)'
                    : '1px solid var(--color-stone-border)',
                  background: isSelected
                    ? 'rgba(45,143,212,0.06)'
                    : 'var(--color-pure-white)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  textAlign: 'left' as const,
                  transition: 'all 0.12s ease',
                  boxShadow: isSelected ? '0 0 0 3px rgba(45,143,212,0.1)' : 'none',
                }}
              >
                <IconComponent
                  size={15}
                  strokeWidth={1.8}
                  color={isSelected ? 'var(--color-cyan-signal)' : 'var(--color-ash-gray)'}
                />
                <div>
                  <div style={{
                    fontSize: '12.5px',
                    fontWeight: isSelected ? 600 : 500,
                    color: isSelected ? 'var(--color-cyan-signal)' : 'var(--color-ink-black)',
                    fontFamily: 'var(--font-inter)',
                    lineHeight: 1.3,
                  }}>
                    {label}
                  </div>
                  <div style={{
                    fontSize: '10.5px',
                    color: 'var(--color-warm-gray)',
                    fontFamily: 'var(--font-inter)',
                    marginTop: '1px',
                  }}>
                    {sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Internal User Picker */}
      {signer.signerType === 'INTERNAL_USER' && (
        <div>
          <label style={css.label}>Select Organisation User *</label>
          <select
            className="sig-input"
            value={signer.userId || ''}
            onChange={(e) => onUserSelect(e.target.value)}
            style={{ ...css.input, cursor: 'pointer' }}
          >
            <option value="">— Select a lawyer / user —</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.title || u.role}) — {u.email}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Name + Email row */}
      <div style={{ display: 'grid', gridTemplateColumns: signingMode === 'DIGITAL' ? '1fr 1fr' : '1fr', gap: '14px' }}>
        <div>
          <label style={css.label}>Full Name *</label>
          <input
            className="sig-input"
            type="text"
            value={signer.signerName}
            onChange={(e) => onUpdate({ signerName: e.target.value })}
            placeholder="e.g. Ramesh Gowda"
            style={css.input}
            readOnly={!!signer.userId && (signer.signerType === 'INTERNAL_USER' || signer.signerType === 'EXISTING_CLIENT')}
          />
        </div>
        {signingMode === 'DIGITAL' ? <div>
          <label style={css.label}>Email Address *</label>
          <input
            className="sig-input"
            type="email"
            value={signer.signerEmail}
            onChange={(e) => onUpdate({ signerEmail: e.target.value })}
            placeholder="e.g. ramesh@gmail.com"
            style={css.input}
            readOnly={!!signer.userId && (signer.signerType === 'INTERNAL_USER' || signer.signerType === 'EXISTING_CLIENT')}
          />
        </div> : <div style={{ fontSize: '12.5px', color: 'var(--color-warm-gray)', alignSelf: 'center' }}>Email is not required for manual signing. No signer email will be sent.</div>}
      </div>

      {/* Role / Capacity */}
      <div>
        <label style={css.label}>ROLE / CAPACITY IN AGREEMENT *</label>

        {/* Role groups */}
        <div style={{
          padding: '12px 14px',
          background: 'var(--color-stone-canvas)',
          border: '1px solid var(--color-stone-border)',
          borderRadius: '8px',
          marginBottom: '8px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}>
          {ROLE_GROUPS.map((group) => ({ ...group, roles: group.roles.filter((role) => availableRoles.includes(role)) })).filter((group) => group.roles.length > 0).map((group) => (
            <div key={group.group}>
              <p style={{
                margin: '0 0 6px',
                fontSize: '11px',
                fontWeight: 700,
                color: 'var(--color-ash-gray)',
                textTransform: 'uppercase' as const,
                letterSpacing: '0.07em',
                fontFamily: 'var(--font-geist-mono)',
              }}>
                {group.group}
              </p>
              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                {group.roles.map((r) => {
                  const isSelected = signer.signerRole === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      className="sig-role-chip"
                      onClick={() => onUpdate({ signerRole: r })}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '9999px',
                        border: isSelected
                          ? '1.5px solid var(--color-cyan-signal)'
                          : '1px solid var(--color-stone-border)',
                        background: isSelected
                          ? 'rgba(45,143,212,0.08)'
                          : 'var(--color-pure-white)',
                        color: isSelected
                          ? 'var(--color-cyan-signal)'
                          : 'var(--color-ink-black)',
                        fontSize: '13px',
                        fontWeight: isSelected ? 600 : 400,
                        fontFamily: 'var(--font-inter)',
                        cursor: 'pointer',
                        transition: 'all 0.12s ease',
                      }}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Custom role input */}
        <input
          className="sig-input"
          type="text"
          value={signer.signerRole}
          onChange={(e) => onUpdate({ signerRole: e.target.value })}
          placeholder="Or type a custom role (e.g. Authorized Signatory, Property Trustee…)"
          style={css.input}
        />
      </div>
    </div>
  </div>
);

import React, { useState, useEffect } from 'react';
import { CreateSignerInput, SignerType, User, Client } from '../../types';
import { dataRepository } from '../../services/dataRepository';
import { validateEmailSyntax } from '../../utils/validation';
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
  Sparkles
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
}

// ─── Brand Design Tokens ─────────────────────────────────────────────────────
const TOKENS = {
  ink: '#14213D',
  inkSoft: '#3A4A6B',
  slate: '#4B5565',
  slateLight: '#8891A0',
  paper: '#F7F5EF',
  paperDim: '#EFEBE0',
  card: '#FFFFFF',
  line: '#E4DFD2',
  seal: '#8B1E3F',
  sealTint: '#F7E7EB',
  gold: '#A6803D',
  goldTint: '#F1E8D6',
};

const COMMON_ROLES = [
  'Owner',
  'Tenant',
  'Landlord',
  'Lessor',
  'Lessee',
  'Manager',
  'Property Manager',
  'Lawyer',
  'Senior Partner',
  'Client',
  'Witness',
  'Co-Signer',
  'Guarantor'
];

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

  // Fallback: search for known legal role keywords in content
  if (foundRoles.length === 0) {
    for (const role of COMMON_ROLES) {
      const reg = new RegExp(`\\b${role}\\b`, 'i');
      if (reg.test(html) && !foundRoles.includes(role)) {
        foundRoles.push(role);
      }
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

export const SignatureConfigModal: React.FC<SignatureConfigModalProps> = ({
  taskId,
  documentId,
  documentTitle,
  users,
  client,
  onClose,
  onSuccess,
  showToast
}) => {
  const [signers, setSigners] = useState<CreateSignerInput[]>([]);
  const [detectedRoles, setDetectedRoles] = useState<string[]>([]);
  const [isLoadingDoc, setIsLoadingDoc] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadDocAndDetectRoles() {
      setIsLoadingDoc(true);
      try {
        const doc = await dataRepository.getDocumentById(documentId);
        const roles = doc?.content ? extractRolesFromHtml(doc.content) : [];

        if (isMounted) {
          setDetectedRoles(roles);
          if (roles.length > 0) {
            const initial = roles.map((role, idx) => buildSignerForRole(role, idx + 1, client, users));
            setSigners(initial);
          } else {
            // Default setup: Lawyer + Client + Witness
            const defaultList: CreateSignerInput[] = [
              buildSignerForRole('Lawyer', 1, client, users),
              buildSignerForRole('Client', 2, client, users),
              buildSignerForRole('Witness', 3, client, users)
            ];
            setSigners(defaultList);
          }
        }
      } catch {
        if (isMounted) {
          setSigners([
            buildSignerForRole('Lawyer', 1, client, users),
            buildSignerForRole('Client', 2, client, users)
          ]);
        }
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
      if (!s.signerEmail.trim() || !validateEmailSyntax(s.signerEmail)) {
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
      await dataRepository.createSignatureRequest({ taskId, documentId, signers });
      showToast('Signing process started! First signer has been notified by email.', 'success');
      onSuccess(taskId, documentId);
      onClose();
    } catch (err: any) {
      showToast(err?.data?.message || err?.message || 'Failed to start signing process.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    background: 'rgba(20, 33, 61, 0.72)',
    backdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: '16px'
  };

  const modalStyle: React.CSSProperties = {
    background: TOKENS.paper,
    borderRadius: '16px',
    border: `1px solid ${TOKENS.line}`,
    width: '100%',
    maxWidth: '740px',
    maxHeight: '92vh',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 24px 64px rgba(20, 33, 61, 0.28)'
  };

  return (
    <div style={overlayStyle} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;0,9..144,700&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@400;500;600;700&display=swap');
        .lexdraft-config-input:focus {
          border-color: ${TOKENS.gold} !important;
          box-shadow: 0 0 0 3px rgba(166, 128, 61, 0.15) !important;
          outline: none !important;
        }
        .lexdraft-btn-hover:hover {
          background-color: ${TOKENS.paperDim} !important;
        }
        .lexdraft-role-pill:hover {
          background-color: #E8DAC0 !important;
          border-color: ${TOKENS.gold} !important;
        }
      `}</style>
      <div style={modalStyle}>
        {/* Header */}
        <div style={{
          background: TOKENS.ink,
          borderBottom: `1px solid rgba(228, 223, 210, 0.15)`,
          padding: '22px 28px',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '9px',
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(228, 223, 210, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <PenTool size={18} strokeWidth={1.5} color={TOKENS.paper} />
              </div>
              <div>
                <h2 style={{
                  margin: 0,
                  fontFamily: "'Fraunces', Georgia, serif",
                  color: TOKENS.paper,
                  fontSize: '20px',
                  fontWeight: 600,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.2
                }}>
                  Configure Signing Process
                </h2>
                <p style={{
                  margin: '3px 0 0 0',
                  fontFamily: "'IBM Plex Mono', monospace",
                  color: TOKENS.slateLight,
                  fontSize: '11px',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase'
                }}>
                  {documentTitle}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(228, 223, 210, 0.15)',
                borderRadius: '8px',
                color: TOKENS.slateLight,
                cursor: 'pointer',
                padding: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
              title="Close modal"
            >
              <X size={16} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Dynamic Detected Roles Banner */}
        <div style={{
          background: TOKENS.goldTint,
          borderBottom: `1px solid ${TOKENS.line}`,
          padding: '14px 28px',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
            <Sparkles size={13} strokeWidth={1.6} color={TOKENS.gold} />
            <span style={{
              fontFamily: "'IBM Plex Mono', monospace",
              fontSize: '11px',
              fontWeight: 600,
              color: TOKENS.gold,
              textTransform: 'uppercase',
              letterSpacing: '0.06em'
            }}>
              DETECTED AGREEMENT ROLES ({detectedRoles.length > 0 ? detectedRoles.length : 'STANDARD'})
            </span>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            {(detectedRoles.length > 0 ? detectedRoles : ['Owner', 'Tenant', 'Manager', 'Lawyer', 'Witness']).map((role) => (
              <button
                key={role}
                type="button"
                className="lexdraft-role-pill"
                onClick={() => addSignerWithRole(role)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '9999px',
                  border: `1px solid rgba(166, 128, 61, 0.4)`,
                  background: TOKENS.card,
                  color: TOKENS.ink,
                  fontSize: '11px',
                  fontWeight: 600,
                  fontFamily: "'Inter', sans-serif",
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  transition: 'all 0.15s ease'
                }}
                title={`Add ${role} signer to process`}
              >
                <Plus size={11} strokeWidth={2} color={TOKENS.gold} />
                <span>{role}</span>
              </button>
            ))}
          </div>
          <p style={{
            margin: '8px 0 0',
            fontFamily: "'Inter', sans-serif",
            fontSize: '11px',
            color: TOKENS.slate,
            lineHeight: 1.4
          }}>
            Signers are executed sequentially (1 → 2 → 3). The next signer is notified only after the previous one signs.
          </p>
        </div>

        {/* Signers list */}
        <div style={{
          overflowY: 'auto',
          padding: '24px 28px',
          flex: 1,
          background: TOKENS.paper
        }}>
          {isLoadingDoc ? (
            <div style={{ padding: '48px', color: TOKENS.slate, textAlign: 'center' }}>
              <Loader2 size={24} strokeWidth={1.5} className="animate-spin inline-block mb-2" color={TOKENS.gold} />
              <p style={{ margin: 0, fontFamily: "'Inter', sans-serif", fontSize: '13px', color: TOKENS.slate }}>
                Analyzing document structure and signature blocks...
              </p>
            </div>
          ) : (
            signers.map((signer, index) => (
              <div
                key={index}
                style={{
                  border: `1px solid ${TOKENS.line}`,
                  borderRadius: '14px',
                  padding: '24px 26px',
                  marginBottom: '20px',
                  background: TOKENS.card,
                  boxShadow: '0 2px 8px rgba(20, 33, 61, 0.03)',
                  position: 'relative'
                }}
              >
                {/* Header Row */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '18px',
                  paddingBottom: '12px',
                  borderBottom: `1px solid ${TOKENS.paperDim}`
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      background: TOKENS.ink,
                      color: TOKENS.paper,
                      fontSize: '11px',
                      fontFamily: "'IBM Plex Mono', monospace",
                      fontWeight: 600,
                      padding: '3px 8px',
                      borderRadius: '6px',
                      letterSpacing: '0.04em'
                    }}>
                      STAGE {index + 1}
                    </div>
                    <h3 style={{
                      margin: 0,
                      fontFamily: "'Fraunces', Georgia, serif",
                      fontSize: '16px',
                      fontWeight: 600,
                      color: TOKENS.ink
                    }}>
                      Signer {index + 1}
                    </h3>
                  </div>

                  {signers.length > 1 && (
                    <button
                      onClick={() => removeSigner(index)}
                      style={{
                        background: TOKENS.sealTint,
                        border: `1px solid rgba(139, 30, 63, 0.18)`,
                        borderRadius: '8px',
                        color: TOKENS.seal,
                        cursor: 'pointer',
                        fontSize: '11px',
                        fontWeight: 600,
                        fontFamily: "'Inter', sans-serif",
                        padding: '4px 9px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.15s ease'
                      }}
                      title="Remove this signer"
                    >
                      <Trash2 size={12} strokeWidth={1.5} />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  {/* Signer Type Segmented Control */}
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={labelStyle}>
                      SIGNER TYPE
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                      {[
                        { type: 'EXTERNAL' as SignerType, label: 'External Party', sub: 'Owner / Manager / Witness', icon: Globe },
                        { type: 'EXISTING_CLIENT' as SignerType, label: 'Client', sub: 'Linked Client Party', icon: UserCheck },
                        { type: 'INTERNAL_USER' as SignerType, label: 'Internal User', sub: 'Lawyer / Partner', icon: UserIcon }
                      ].map((item) => {
                        const isSelected = signer.signerType === item.type;
                        const IconComponent = item.icon;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            onClick={() => handleTypeChange(index, item.type)}
                            style={{
                              padding: '8px 12px',
                              borderRadius: '9px',
                              border: isSelected ? `1px solid ${TOKENS.ink}` : `1px solid ${TOKENS.line}`,
                              background: isSelected ? TOKENS.ink : TOKENS.card,
                              color: isSelected ? TOKENS.paper : TOKENS.slate,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              textAlign: 'left',
                              transition: 'all 0.15s ease',
                              boxShadow: isSelected ? '0 2px 6px rgba(20, 33, 61, 0.12)' : 'none'
                            }}
                          >
                            <IconComponent
                              size={15}
                              strokeWidth={1.5}
                              color={isSelected ? TOKENS.gold : TOKENS.slateLight}
                            />
                            <div>
                              <div style={{
                                fontFamily: "'Inter', sans-serif",
                                fontSize: '12px',
                                fontWeight: isSelected ? 600 : 500,
                                color: isSelected ? TOKENS.paper : TOKENS.ink
                              }}>
                                {item.label}
                              </div>
                              <div style={{
                                fontSize: '10px',
                                color: isSelected ? 'rgba(247, 245, 239, 0.7)' : TOKENS.slateLight
                              }}>
                                {item.sub}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* If Internal User: user picker */}
                  {signer.signerType === 'INTERNAL_USER' && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={labelStyle}>
                        SELECT ORGANIZATION USER *
                      </label>
                      <select
                        className="lexdraft-config-input"
                        value={signer.userId || ''}
                        onChange={(e) => handleUserSelect(index, e.target.value)}
                        style={inputStyle}
                      >
                        <option value="">— Select a lawyer/user —</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>{u.name} ({u.title || u.role}) — {u.email}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Name */}
                  <div>
                    <label style={labelStyle}>FULL NAME *</label>
                    <input
                      className="lexdraft-config-input"
                      type="text"
                      value={signer.signerName}
                      onChange={(e) => updateSigner(index, { signerName: e.target.value })}
                      placeholder="e.g. Ramesh Gowda"
                      style={inputStyle}
                      readOnly={signer.signerType === 'INTERNAL_USER' && !!signer.userId}
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <label style={labelStyle}>SIGNER EMAIL *</label>
                    <input
                      className="lexdraft-config-input"
                      type="email"
                      value={signer.signerEmail}
                      onChange={(e) => updateSigner(index, { signerEmail: e.target.value })}
                      placeholder="e.g. ramesh@gmail.com"
                      style={inputStyle}
                      readOnly={signer.signerType === 'INTERNAL_USER' && !!signer.userId}
                    />
                  </div>

                  {/* Role / Capacity Chip Row */}
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={labelStyle}>ROLE / CAPACITY IN AGREEMENT *</label>
                    
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      marginBottom: '10px',
                      background: TOKENS.paper,
                      border: `1px solid ${TOKENS.line}`,
                      borderRadius: '10px',
                      padding: '12px 14px'
                    }}>
                      {ROLE_GROUPS.map((group) => (
                        <div key={group.group}>
                          <div style={{
                            fontFamily: "'IBM Plex Mono', monospace",
                            fontSize: '9px',
                            fontWeight: 600,
                            color: TOKENS.slateLight,
                            letterSpacing: '0.06em',
                            marginBottom: '5px'
                          }}>
                            {group.group}
                          </div>
                          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                            {group.roles.map((r) => {
                              const isSelected = signer.signerRole === r;
                              return (
                                <button
                                  key={r}
                                  type="button"
                                  onClick={() => updateSigner(index, { signerRole: r })}
                                  style={{
                                    padding: '4px 9px',
                                    borderRadius: '6px',
                                    border: isSelected ? `1px solid ${TOKENS.ink}` : `1px solid ${TOKENS.line}`,
                                    background: isSelected ? TOKENS.ink : TOKENS.card,
                                    color: isSelected ? TOKENS.paper : TOKENS.slate,
                                    fontSize: '11px',
                                    fontWeight: isSelected ? 600 : 400,
                                    fontFamily: "'Inter', sans-serif",
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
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

                    <input
                      className="lexdraft-config-input"
                      type="text"
                      value={signer.signerRole}
                      onChange={(e) => updateSigner(index, { signerRole: e.target.value })}
                      placeholder="Or specify custom role (e.g. Authorized Signatory, Property Trustee...)"
                      style={{ ...inputStyle, fontSize: '13px' }}
                    />
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Add Signer Button */}
          {!isLoadingDoc && (
            <button
              type="button"
              className="lexdraft-btn-hover"
              onClick={() => addSignerWithRole('Witness')}
              style={{
                width: '100%',
                padding: '14px',
                border: `1.5px dashed ${TOKENS.line}`,
                borderRadius: '12px',
                background: TOKENS.card,
                color: TOKENS.ink,
                fontWeight: 600,
                fontFamily: "'Inter', sans-serif",
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                transition: 'all 0.15s ease',
                marginBottom: '8px'
              }}
            >
              <Plus size={15} color={TOKENS.gold} strokeWidth={2} />
              <span>Add Another Signer</span>
            </button>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '16px 28px',
          borderTop: `1px solid ${TOKENS.line}`,
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: '12px',
          background: TOKENS.card,
          flexShrink: 0
        }}>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="lexdraft-btn-hover"
            style={{
              padding: '10px 18px',
              borderRadius: '9px',
              border: `1px solid ${TOKENS.line}`,
              background: TOKENS.card,
              color: TOKENS.ink,
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: 500,
              fontFamily: "'Inter', sans-serif",
              transition: 'all 0.15s ease'
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || isLoadingDoc}
            style={{
              padding: '10px 22px',
              borderRadius: '9px',
              border: 'none',
              background: isSubmitting || isLoadingDoc ? TOKENS.slateLight : TOKENS.ink,
              color: TOKENS.paper,
              cursor: isSubmitting || isLoadingDoc ? 'not-allowed' : 'pointer',
              fontSize: '13px',
              fontWeight: 600,
              fontFamily: "'Inter', sans-serif",
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              boxShadow: '0 2px 8px rgba(20, 33, 61, 0.18)',
              transition: 'all 0.15s ease'
            }}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Starting Process...</span>
              </>
            ) : (
              <>
                <Check size={16} strokeWidth={2} color={TOKENS.paper} />
                <span>Start Signing Process</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontFamily: "'IBM Plex Mono', monospace",
  fontWeight: 600,
  color: TOKENS.slate,
  marginBottom: '6px',
  textTransform: 'uppercase',
  letterSpacing: '0.06em'
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 14px',
  borderRadius: '10px',
  border: `1px solid ${TOKENS.line}`,
  fontSize: '13px',
  color: TOKENS.ink,
  background: TOKENS.card,
  boxSizing: 'border-box',
  fontFamily: "'Inter', sans-serif",
  transition: 'border-color 0.15s ease, box-shadow 0.15s ease'
};

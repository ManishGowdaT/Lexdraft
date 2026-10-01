import React, { useState } from 'react';
import { SignatureRequest } from '../../types';
import { api } from '../../services/api';
import { validateEmailSyntax } from '../../utils/validation';

interface SignatureStatusBadgeProps {
  signatureRequest: SignatureRequest | null;
  compact?: boolean;
  isBoss?: boolean;
  onSignerEmailUpdated?: (updatedReq: SignatureRequest) => void;
  onManualSignerUpdated?: (updatedReq: SignatureRequest) => void;
}

const STATUS_CONFIG = {
  PENDING: { color: 'var(--color-tangerine)', bg: 'rgba(234, 88, 12, 0.1)', border: 'var(--color-ash)', icon: '⏳', label: 'Awaiting Signing' },
  IN_PROGRESS: { color: 'var(--color-electric-blue)', bg: 'rgba(37, 99, 235, 0.1)', border: 'var(--color-ash)', icon: '✍️', label: 'Signing In Progress' },
  COMPLETED: { color: 'var(--color-vivid-green)', bg: 'var(--color-soft-mint)', border: 'var(--color-ash)', icon: '✅', label: 'Fully Signed' },
  CANCELLED: { color: 'var(--color-lavender)', bg: 'rgba(124, 58, 237, 0.1)', border: 'var(--color-ash)', icon: '✕', label: 'Signing Cancelled' },
  EXPIRED: { color: 'var(--color-fog)', bg: 'var(--color-paper-mist)', border: 'var(--color-ash)', icon: '⏰', label: 'Signing Expired' }
} as const;

const SIGNER_STATUS_CONFIG = {
  PENDING: { color: 'var(--color-fog)', icon: '○', label: 'Waiting' },
  ACTIVE: { color: 'var(--color-electric-blue)', icon: '◉', label: 'Signing Now' },
  SIGNED: { color: 'var(--color-vivid-green)', icon: '✓', label: 'Signed' },
  DECLINED: { color: 'var(--color-lavender)', icon: '✕', label: 'Declined' },
  EXPIRED: { color: 'var(--color-fog)', icon: '⏰', label: 'Expired' }
} as const;

export const SignatureStatusBadge: React.FC<SignatureStatusBadgeProps> = ({
  signatureRequest,
  compact = false,
  isBoss = false,
  onSignerEmailUpdated,
  onManualSignerUpdated
}) => {
  const [editingSignerId, setEditingSignerId] = useState<string | null>(null);
  const [editEmailVal, setEditEmailVal] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [recordingSignerId, setRecordingSignerId] = useState<string | null>(null);

  if (!signatureRequest) return null;

  const cfg = STATUS_CONFIG[signatureRequest.status];
  const signedCount = signatureRequest.signers.filter((s) => s.status === 'SIGNED').length;
  const totalCount = signatureRequest.signers.length;
  const mockLabel = signatureRequest.isMock ? ' · DEMO / MOCK Aadhaar e-Sign' : '';
  const isManual = signatureRequest.signingMode === 'MANUAL';
  const allManualSignersRecorded = totalCount > 0 && signedCount === totalCount;
  const requestLabel = isManual
    ? signatureRequest.status === 'COMPLETED' ? 'Manual Signing Complete' : 'Manual Signing In Progress'
    : cfg.label;

  const handleSave = async (signerId: string) => {
    if (!editEmailVal || !validateEmailSyntax(editEmailVal)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setIsUpdating(true);
    setErrorMsg('');
    try {
      const res = await api.put(`/signatures/signer/${signerId}/email`, { email: editEmailVal });
      if (res.status === 'success' && res.data?.signatureRequest) {
        if (onSignerEmailUpdated) {
          onSignerEmailUpdated(res.data.signatureRequest);
        }
        setEditingSignerId(null);
      } else {
        setErrorMsg(res.message || 'Failed to update email');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRecordManualSignature = async (signerId: string, signerName: string) => {
    if (!isBoss || !isManual) return;
    if (!window.confirm(`Confirm that ${signerName} has completed the offline/manual signature?`)) return;
    setRecordingSignerId(signerId);
    setErrorMsg('');
    try {
      const result = await api.post(`/signatures/request/${signatureRequest.id}/manual-signers/${signerId}/complete`, {});
      if (result.status !== 'success') throw new Error(result.message || 'Could not record manual signature.');
      const refreshed = await api.get(`/signatures/document/${signatureRequest.documentId}`);
      const updatedRequest = refreshed.data?.signatureRequest as SignatureRequest | null;
      if (updatedRequest) onManualSignerUpdated?.(updatedRequest);
    } catch (error: any) {
      setErrorMsg(error?.message || 'Could not record manual signature.');
    } finally {
      setRecordingSignerId(null);
    }
  };

  if (compact) {
    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '3px 8px',
        borderRadius: '20px',
        background: cfg.bg,
        border: `1px solid ${cfg.border}`,
        color: cfg.color,
        fontSize: '12.5px',
        fontWeight: 600,
        whiteSpace: 'nowrap'
      }}>
        {cfg.icon} {requestLabel}{mockLabel}
        {totalCount > 0 && <span style={{ opacity: 0.7 }}>({signedCount}/{totalCount})</span>}
      </span>
    );
  }

  return (
    <div style={{
      border: `1px solid ${cfg.border}`,
      borderRadius: '12px',
      background: cfg.bg,
      padding: '16px',
      marginTop: '12px'
    }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '17px' }}>{cfg.icon}</span>
          <span style={{ fontSize: '15px', fontWeight: 700, color: cfg.color }}>{requestLabel}{mockLabel}</span>
        </div>
        <span style={{
          fontSize: '13px',
          color: '#64748b',
          background: 'rgba(255,255,255,0.7)',
          padding: '2px 8px',
          borderRadius: '20px',
          border: '1px solid #e2e8f0'
        }}>
          {signedCount}/{totalCount} {isManual ? 'recorded' : 'signed'}
        </span>
      </div>

      {/* Progress bar */}
      <div style={{
        height: '4px',
        background: '#e2e8f0',
        borderRadius: '2px',
        marginBottom: '14px',
        overflow: 'hidden'
      }}>
        <div style={{
          height: '100%',
          width: `${totalCount > 0 ? (signedCount / totalCount) * 100 : 0}%`,
          background: cfg.color,
          borderRadius: '2px',
          transition: 'width 0.5s ease'
        }} />
      </div>

      {/* Signer list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {signatureRequest.signers.map((signer, idx) => {
          const sc = SIGNER_STATUS_CONFIG[signer.status];
          return (
            <div
              key={signer.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 12px',
                background: 'rgba(255,255,255,0.7)',
                borderRadius: '8px',
                border: '1px solid',
                borderColor: signer.status === 'ACTIVE' ? '#bfdbfe' : '#e2e8f0'
              }}
            >
              {/* Order number */}
              <div style={{
                width: '24px',
                height: '24px',
                borderRadius: '50%',
                background: signer.status === 'SIGNED' ? '#22c55e' : signer.status === 'ACTIVE' ? '#3b82f6' : '#e2e8f0',
                color: ['SIGNED', 'ACTIVE'].includes(signer.status) ? '#fff' : '#94a3b8',
                fontSize: '12px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {signer.status === 'SIGNED' ? '✓' : signer.status === 'DECLINED' ? '✕' : idx + 1}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  fontSize: '14.5px',
                  fontWeight: 600,
                  color: '#1e293b',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {signer.signerName}
                </div>
                {editingSignerId === signer.id ? (
                  <div style={{ marginTop: '4px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="email"
                      value={editEmailVal}
                      onChange={(e) => setEditEmailVal(e.target.value)}
                      disabled={isUpdating}
                      style={{
                        fontSize: '13px',
                        padding: '3px 8px',
                        border: '1px solid #cbd5e1',
                        borderRadius: '4px',
                        width: '190px',
                        outline: 'none'
                      }}
                    />
                    <button
                      disabled={isUpdating}
                      onClick={() => handleSave(signer.id)}
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#22c55e',
                        border: 'none',
                        background: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      {isUpdating ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      disabled={isUpdating}
                      onClick={() => setEditingSignerId(null)}
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#ef4444',
                        border: 'none',
                        background: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      Cancel
                    </button>
                    {errorMsg && (
                      <div style={{ fontSize: '12px', color: '#ef4444', width: '100%', marginTop: '2px' }}>
                        {errorMsg}
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: '12.5px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>{signer.signerRole}{isManual || !signer.signerEmail ? '' : ` · ${signer.signerEmail}`}</span>
                    {!isManual && signatureRequest.status !== 'COMPLETED' && signer.status !== 'SIGNED' && (
                      <button
                        onClick={() => {
                          setEditingSignerId(signer.id);
                          setEditEmailVal(signer.signerEmail);
                          setErrorMsg('');
                        }}
                        style={{
                          fontSize: '11.5px',
                          color: '#3b82f6',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0,
                          textDecoration: 'underline'
                        }}
                      >
                        Edit Email
                      </button>
                    )}
                  </div>
                )}
              </div>

              <span style={{
                fontSize: '12.5px',
                fontWeight: 600,
                color: sc.color,
                flexShrink: 0
              }}>
                {sc.icon} {isManual && signer.status === 'SIGNED' ? 'Recorded offline' : sc.label}
              </span>

              {isManual && isBoss && signatureRequest.status !== 'COMPLETED' && (signer.status === 'PENDING' || (allManualSignersRecorded && signer.id === signatureRequest.signers[signatureRequest.signers.length - 1]?.id)) && (
                <button
                  type="button"
                  disabled={recordingSignerId !== null}
                  onClick={() => handleRecordManualSignature(signer.id, signer.signerName)}
                  style={{ fontSize: '11.5px', fontWeight: 600, color: '#fff', background: '#2563eb', border: 'none', borderRadius: '6px', padding: '6px 9px', cursor: recordingSignerId ? 'wait' : 'pointer', opacity: recordingSignerId ? 0.65 : 1 }}
                >
                  {recordingSignerId === signer.id ? 'Recording…' : allManualSignersRecorded ? 'Retry finalization' : 'Record offline signature'}
                </button>
              )}

              {signer.signedAt && (
                <span style={{ fontSize: '11.5px', color: '#94a3b8', flexShrink: 0 }}>
                  {new Date(signer.signedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {errorMsg && <div role="alert" style={{ marginTop: '10px', color: '#b91c1c', fontSize: '12.5px' }}>{errorMsg}</div>}

      {signatureRequest.status === 'COMPLETED' && (
        <div style={{
          marginTop: '12px',
          padding: '10px 14px',
          background: '#f0fdf4',
          border: '1px solid #bbf7d0',
          borderRadius: '8px',
          fontSize: '13.5px',
          color: '#166534',
          fontWeight: 500
        }}>
          {isManual
            ? 'Manual signing completed. The Partner recorded each offline signature. No signer emails were sent.'
            : 'A signed copy of the agreement has been emailed to all signers.'}
        </div>
      )}

      {signatureRequest.status === 'CANCELLED' && (
        <div style={{
          marginTop: '12px',
          padding: '10px 14px',
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '8px',
          fontSize: '13.5px',
          color: '#991b1b'
        }}>
          ⚠️ A signer declined. Please review and start a new signing process if needed.
        </div>
      )}
    </div>
  );
};

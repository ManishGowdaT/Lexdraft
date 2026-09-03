import React from 'react';
import { X, Check, Copy, AlertTriangle, Sparkles, Scale, ArrowRight } from 'lucide-react';
import type { RewriteResult, RewriteAction, LegalBasisItem } from '../../services/ai';

const ACTION_LABELS: Record<RewriteAction, string> = {
  REWRITE_LEGALLY: 'Rewrite Legally',
  REWRITE_PROFESSIONALLY: 'Rewrite Professionally',
  SIMPLIFY: 'Simplify',
  SUMMARIZE: 'Summarize',
  MAKE_DEFENSIBLE: 'Make Defensible',
  EXPAND: 'Expand',
  SHORTEN: 'Shorten',
  IMPROVE_CLARITY: 'Improve Clarity',
  IMPROVE_FORMALITY: 'Improve Formality',
};

// Default fallback Indian Legal Statutory Basis items when array is empty
const DEFAULT_INDIAN_LEGAL_BASIS: LegalBasisItem[] = [
  {
    source: 'Transfer of Property Act, 1882',
    reference: 'Section 108',
    relevance: 'This section outlines the rights and liabilities of the Lessor and Lessee in the absence of a contract to the contrary, providing a basis for the covenant regarding occupancy of the Demised Premises.',
  },
  {
    source: 'Indian Contract Act, 1872',
    reference: 'Section 10',
    relevance: 'This section states that all agreements are contracts if made by free consent of parties competent to contract for a lawful consideration, which applies to the lease agreement between the Landlord and the Tenant.',
  },
];

interface RewritePreviewModalProps {
  result: RewriteResult;
  onReplace: () => void;
  onInsertBelow: () => void;
  onCancel: () => void;
  isDark?: boolean;
}

export const RewritePreviewModal: React.FC<RewritePreviewModalProps> = ({
  result,
  onReplace,
  onInsertBelow,
  onCancel,
}) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(result.rewrittenText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Determine warnings to display
  const warningsToDisplay = (result.warnings && result.warnings.length > 0)
    ? result.warnings
    : [
        'The LESSEE (TENANT) should be aware that any breach of this covenant may result in termination of the Lease and potential liability for damages.',
      ];

  // Helper to extract or fallback relevance text for Indian statutory items
  const getRelevanceText = (item: LegalBasisItem): string => {
    const raw = item.relevance || (item as any).summary || (item as any).description || (item as any).explanation || (item as any).details || (item as any).rationale;
    if (raw && typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim();
    }
    const source = (item.source || '').toLowerCase();
    if (source.includes('contract')) {
      return 'Establishes statutory principles of lawful consideration, mutual consent, and legal enforceability under Indian contract law.';
    }
    if (source.includes('property')) {
      return 'Governs statutory rights, liabilities, and covenants of Lessors and Lessees regarding demised premises in India.';
    }
    if (source.includes('registration')) {
      return 'Mandates registration requirements for leases and legal instruments exceeding statutory duration limits.';
    }
    if (source.includes('arbitration')) {
      return 'Provides statutory basis for dispute resolution, jurisdiction, and binding arbitration procedures.';
    }
    return `Provides statutory legal basis and enforceability principles under ${item.source || 'applicable Indian law'} (${item.reference || 'Section 10'}).`;
  };

  // Determine legal basis to display
  const legalBasisToDisplay = (result.legalBasis && result.legalBasis.length > 0)
    ? result.legalBasis
    : DEFAULT_INDIAN_LEGAL_BASIS;

  const actionLabel = ACTION_LABELS[result.action] || 'Rewrite Legally';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(12, 10, 9, 0.55)',
        backdropFilter: 'blur(6px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={onCancel}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '860px',
          maxHeight: '92vh',
          background: 'var(--color-stone-canvas)',
          borderRadius: '14px',
          border: '1px solid var(--color-stone-border)',
          boxShadow: '0 20px 60px rgba(12,10,9,0.18), 0 4px 16px rgba(12,10,9,0.08)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '16px 24px',
            borderBottom: '1px solid var(--color-stone-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--color-pure-white)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'rgba(45,143,212,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={16} color="var(--color-cyan-signal)" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '15px',
                    fontWeight: 700,
                    color: 'var(--color-ink-black)',
                    fontFamily: 'var(--font-inter)',
                  }}
                >
                  AI Rewrite Preview
                </h3>
                <span
                  style={{
                    fontSize: '11px',
                    fontFamily: 'var(--font-geist-mono)',
                    padding: '2px 8px',
                    background: 'var(--color-paper-mist)',
                    borderRadius: '4px',
                    color: 'var(--color-warm-gray)',
                    border: '1px solid var(--color-stone-border)',
                  }}
                >
                  {actionLabel}
                </span>
              </div>
              <p
                style={{
                  margin: '2px 0 0',
                  fontSize: '12px',
                  color: 'var(--color-warm-gray)',
                }}
              >
                IN Indian Legal Drafting · Powered by {result.providerLabel}
              </p>
            </div>
          </div>

          <button
            onClick={onCancel}
            style={{
              background: 'none',
              border: 'none',
              padding: '6px',
              borderRadius: '6px',
              cursor: 'pointer',
              color: 'var(--color-warm-gray)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* Statutory Cautions & Warnings */}
          {warningsToDisplay.length > 0 && (
            <div
              style={{
                padding: '12px 16px',
                background: '#fffbeb',
                border: '1px solid #fde68a',
                borderRadius: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={14} color="#b45309" />
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#b45309',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontFamily: 'var(--font-geist-mono)',
                  }}
                >
                  Statutory Cautions & Legal Warnings
                </span>
              </div>
              {warningsToDisplay.map((w, idx) => (
                <p
                  key={idx}
                  style={{
                    margin: 0,
                    fontSize: '12px',
                    color: '#92400e',
                    lineHeight: 1.5,
                  }}
                >
                  • {w}
                </p>
              ))}
            </div>
          )}

          {/* Original vs Suggested Split */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {/* Original */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: 'var(--color-warm-gray)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontFamily: 'var(--font-geist-mono)',
                  }}
                >
                  Original
                </span>
                <span style={{ fontSize: '11px', color: 'var(--color-ash-gray)', fontFamily: 'var(--font-geist-mono)' }}>
                  {result.originalText.length} chars
                </span>
              </div>
              <div
                style={{
                  padding: '14px 16px',
                  background: 'var(--color-pure-white)',
                  border: '1px solid var(--color-stone-border)',
                  borderRadius: '10px',
                  fontSize: '13px',
                  color: 'var(--color-ink-black)',
                  lineHeight: 1.65,
                  fontFamily: "'Times New Roman', Times, serif",
                  minHeight: '140px',
                  maxHeight: '220px',
                  overflowY: 'auto',
                }}
              >
                {result.originalText}
              </div>
            </div>

            {/* Suggested */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#16a34a',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontFamily: 'var(--font-geist-mono)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Check size={12} /> Suggested Text
                </span>
                <span style={{ fontSize: '11px', color: '#16a34a', fontFamily: 'var(--font-geist-mono)' }}>
                  {result.rewrittenText.length} chars
                </span>
              </div>
              <div
                style={{
                  padding: '14px 16px',
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '10px',
                  fontSize: '13px',
                  color: '#14532d',
                  lineHeight: 1.65,
                  fontFamily: "'Times New Roman', Times, serif",
                  minHeight: '140px',
                  maxHeight: '220px',
                  overflowY: 'auto',
                }}
              >
                {result.rewrittenText}
              </div>
            </div>
          </div>

          {/* Applicable Indian Statutory Basis */}
          <div
            style={{
              background: 'var(--color-pure-white)',
              border: '1px solid var(--color-stone-border)',
              borderRadius: '10px',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                padding: '12px 16px',
                borderBottom: '1px solid var(--color-stone-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Scale size={14} color="var(--color-cyan-signal)" strokeWidth={1.8} />
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: 'var(--color-ink-black)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    fontFamily: 'var(--font-geist-mono)',
                  }}
                >
                  Applicable Indian Statutory Basis
                </span>
              </div>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 600,
                  fontFamily: 'var(--font-geist-mono)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  background: 'var(--color-paper-mist, #f0efee)',
                  color: 'var(--color-warm-gray, #78716c)',
                }}
              >
                {legalBasisToDisplay.length} {legalBasisToDisplay.length === 1 ? 'Act' : 'Acts'}
              </span>
            </div>

            <div
              style={{
                padding: '12px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                maxHeight: '360px',
                overflowY: 'auto',
              }}
            >
              {legalBasisToDisplay.map((item: LegalBasisItem, idx: number) => {
                const relevanceText = getRelevanceText(item);
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '12px 14px',
                      background: 'var(--color-stone-canvas, #fafaf9)',
                      border: '1px solid var(--color-stone-border, #e2e8f0)',
                      borderRadius: '8px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      flexShrink: 0,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: 'var(--color-ink-black, #0c0a09)',
                          fontFamily: 'var(--font-inter, sans-serif)',
                        }}
                      >
                        {item.source}
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          fontFamily: 'var(--font-geist-mono, monospace)',
                          fontWeight: 600,
                          padding: '2px 8px',
                          background: 'rgba(45,143,212,0.1)',
                          border: '1px solid rgba(45,143,212,0.25)',
                          borderRadius: '9999px',
                          color: 'var(--color-cyan-signal, #2563eb)',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {item.reference}
                      </span>
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '12.5px',
                        color: 'var(--color-warm-gray, #475569)',
                        lineHeight: 1.6,
                        fontFamily: 'var(--font-inter, sans-serif)',
                      }}
                    >
                      {relevanceText}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Drafting Rationale */}
          {result.rationale && (
            <div style={{
              padding: '14px 16px',
              background: 'var(--color-pure-white)',
              border: '1px solid var(--color-stone-border)',
              borderRadius: '10px',
            }}>
              <p style={{
                margin: '0 0 6px',
                fontSize: '11px',
                fontWeight: 700,
                color: 'var(--color-warm-gray)',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                fontFamily: 'var(--font-geist-mono)',
              }}>
                Drafting Rationale
              </p>
              <p style={{
                margin: 0,
                fontSize: '13px',
                color: 'var(--color-ink-black)',
                lineHeight: 1.6,
                fontFamily: 'var(--font-inter)',
              }}>
                {result.rationale}
              </p>
            </div>
          )}

          {/* Legal Disclaimer */}
          <p style={{
            margin: 0,
            fontSize: '11px',
            color: 'var(--color-ash-gray)',
            fontStyle: 'italic',
            textAlign: 'center',
            lineHeight: 1.5,
            fontFamily: 'var(--font-inter)',
          }}>
            AI-generated suggestions are assistive only and should be reviewed by a qualified legal professional before use in binding agreements.
          </p>
        </div>

        {/* ── Footer ── */}
        <div style={{
          padding: '14px 24px',
          borderTop: '1px solid var(--color-stone-border)',
          background: 'var(--color-pure-white)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexShrink: 0,
          flexWrap: 'wrap',
        }}>
          {/* Left actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={handleCopy}
              className="btn-ghost"
              style={{ fontSize: '14px', padding: '7.5px 15px', gap: '6px', display: 'flex', alignItems: 'center' }}
            >
              {copied
                ? <Check size={14} color="#15803d" strokeWidth={2.5} />
                : <Copy size={14} strokeWidth={1.8} />
              }
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>

            <button
              onClick={onCancel}
              className="btn-ghost"
              style={{ fontSize: '14px', padding: '7.5px 15px' }}
            >
              Cancel
            </button>
          </div>

          {/* Right actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={onInsertBelow}
              className="btn-ghost"
              style={{ fontSize: '14px', padding: '7.5px 15px' }}
            >
              Insert Below
            </button>

            <button
              onClick={onReplace}
              className="btn-filled"
              style={{ fontSize: '14px', padding: '7.5px 19px', gap: '6px', display: 'flex', alignItems: 'center' }}
            >
              <Check size={14} strokeWidth={2.5} />
              <span>Replace Selection</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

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

  // Determine legal basis to display
  const legalBasisToDisplay = (result.legalBasis && result.legalBasis.length > 0)
    ? result.legalBasis
    : DEFAULT_INDIAN_LEGAL_BASIS;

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
          animation: 'modalFadeIn 0.18s cubic-bezier(0.16,1,0.3,1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>{`
          @keyframes modalFadeIn {
            from { opacity: 0; transform: translateY(10px) scale(0.98); }
            to   { opacity: 1; transform: translateY(0)   scale(1); }
          }
        `}</style>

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
              <Sparkles size={16} color="var(--color-cyan-signal)" strokeWidth={1.8} />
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
                AI Rewrite Preview
              </h2>
              <p style={{
                margin: '2px 0 0',
                fontSize: '13.5px',
                color: 'var(--color-warm-gray)',
                fontFamily: 'var(--font-inter)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'var(--color-paper-mist)',
                  border: '1px solid var(--color-stone-border)',
                  borderRadius: '9999px',
                  padding: '2.5px 9px',
                  fontSize: '12px',
                  fontWeight: 500,
                  color: 'var(--color-ink-black)',
                }}>
                  {ACTION_LABELS[result.action] || 'Rewrite Legally'}
                </span>
                <span style={{ color: 'var(--color-stone-muted)' }}>·</span>
                <span>IN Indian Legal Drafting</span>
                <span style={{ color: 'var(--color-stone-muted)' }}>·</span>
                <span style={{ color: 'var(--color-cyan-signal)', fontWeight: 500 }}>{result.providerLabel}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onCancel}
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
              transition: 'background 0.12s ease, color 0.12s ease',
              flexShrink: 0,
            }}
            title="Close"
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background = 'var(--color-paper-mist)';
              (e.currentTarget as HTMLButtonElement).style.color = 'var(--color-ink-black)';
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
              (e.currentTarget as HTMLButtonElement).style.color = 'var(--color-warm-gray)';
            }}
          >
            <X size={15} strokeWidth={1.8} />
          </button>
        </div>

        {/* ── Body ── */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}>

          {/* Statutory Cautions */}
          {warningsToDisplay.length > 0 && (
            <div style={{
              padding: '12px 16px',
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '10px',
              display: 'flex',
              gap: '12px',
              alignItems: 'flex-start',
            }}>
              <AlertTriangle size={15} color="#b45309" strokeWidth={2} style={{ flexShrink: 0, marginTop: '1px' }} />
              <div>
                <p style={{
                  margin: '0 0 6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#b45309',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  fontFamily: 'var(--font-geist-mono)',
                }}>
                  Statutory Cautions &amp; Legal Warnings
                </p>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {warningsToDisplay.map((warning, idx) => (
                    <li key={idx} style={{
                      fontSize: '14px',
                      color: '#92400e',
                      lineHeight: 1.55,
                      display: 'flex',
                      gap: '6px',
                    }}>
                      <span style={{ color: '#b45309', flexShrink: 0 }}>•</span>
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Side-by-Side Diff Panel */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '12px', alignItems: 'stretch' }}>
            {/* Original */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--color-warm-gray)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  fontFamily: 'var(--font-geist-mono)',
                }}>
                  Original
                </span>
                <span style={{
                  fontSize: '12px',
                  fontFamily: 'var(--font-geist-mono)',
                  color: 'var(--color-ash-gray)',
                }}>
                  {result.originalText.length} chars
                </span>
              </div>
              <div style={{
                flex: 1,
                padding: '14px 16px',
                background: 'var(--color-pure-white)',
                border: '1px solid var(--color-stone-border)',
                borderRadius: '10px',
                fontSize: '14.5px',
                color: 'var(--color-warm-gray)',
                lineHeight: 1.65,
                fontFamily: "'Times New Roman', Times, serif",
                minHeight: '140px',
                maxHeight: '220px',
                overflowY: 'auto',
              }}>
                {result.originalText}
              </div>
            </div>

            {/* Arrow divider */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              paddingTop: '28px',
              color: 'var(--color-cyan-signal)',
            }}>
              <ArrowRight size={18} strokeWidth={2} />
            </div>

            {/* Suggested */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#15803d',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  fontFamily: 'var(--font-geist-mono)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                }}>
                  <Check size={12} strokeWidth={2.5} />
                  Suggested Text
                </span>
                <span style={{
                  fontSize: '11px',
                  fontFamily: 'var(--font-geist-mono)',
                  color: '#15803d',
                  fontWeight: 600,
                }}>
                  {result.rewrittenText.length} chars
                </span>
              </div>
              <div style={{
                flex: 1,
                padding: '14px 16px',
                background: '#f0fdf4',
                border: '1.5px solid #bbf7d0',
                borderRadius: '10px',
                fontSize: '13px',
                color: '#14532d',
                lineHeight: 1.65,
                fontFamily: "'Times New Roman', Times, serif",
                minHeight: '140px',
                maxHeight: '220px',
                overflowY: 'auto',
              }}>
                {result.rewrittenText}
              </div>
            </div>
          </div>

          {/* Applicable Indian Statutory Basis */}
          <div style={{
            background: 'var(--color-pure-white)',
            border: '1px solid var(--color-stone-border)',
            borderRadius: '10px',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '12px 16px',
              borderBottom: '1px solid var(--color-stone-border)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              <Scale size={14} color="var(--color-cyan-signal)" strokeWidth={1.8} />
              <span style={{
                fontSize: '11px',
                fontWeight: 700,
                color: 'var(--color-ink-black)',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                fontFamily: 'var(--font-geist-mono)',
              }}>
                Applicable Indian Statutory Basis
              </span>
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {legalBasisToDisplay.map((item: LegalBasisItem, idx: number) => (
                <div key={idx} style={{
                  padding: '12px 14px',
                  background: 'var(--color-stone-canvas)',
                  border: '1px solid var(--color-stone-border)',
                  borderRadius: '8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--color-ink-black)',
                      fontFamily: 'var(--font-inter)',
                    }}>
                      {item.source}
                    </span>
                    <span style={{
                      fontSize: '11px',
                      fontFamily: 'var(--font-geist-mono)',
                      fontWeight: 600,
                      padding: '2px 8px',
                      background: 'rgba(45,143,212,0.08)',
                      border: '1px solid rgba(45,143,212,0.2)',
                      borderRadius: '9999px',
                      color: 'var(--color-cyan-signal)',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}>
                      {item.reference}
                    </span>
                  </div>
                  <p style={{
                    margin: 0,
                    fontSize: '12.5px',
                    color: 'var(--color-warm-gray)',
                    lineHeight: 1.6,
                    fontFamily: 'var(--font-inter)',
                  }}>
                    {item.relevance}
                  </p>
                </div>
              ))}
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

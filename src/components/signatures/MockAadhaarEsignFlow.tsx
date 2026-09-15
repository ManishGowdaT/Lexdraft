import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import {
  createMockAadhaarSignatureRecord,
  MOCK_AADHAAR_OTP,
  validateMockAadhaarNumber,
  validateMockOtp,
  type MockAadhaarSignatureRecord,
} from '../../services/mockAadhaarEsignService';

interface MockAadhaarEsignFlowProps {
  signerName: string;
  onVerified: (record: MockAadhaarSignatureRecord, aadhaarNumber: string, otp: string) => void | Promise<void>;
  onCancel: () => void;
}

const DEMO_BANNER = 'MOCK DEMO ONLY — No Aadhaar, OTP, identity verification, or government service is connected.';

export const MockAadhaarEsignFlow: React.FC<MockAadhaarEsignFlowProps> = ({ signerName, onVerified, onCancel }) => {
  const [step, setStep] = useState<'aadhaar' | 'otp' | 'verified'>('aadhaar');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [record, setRecord] = useState<MockAadhaarSignatureRecord | null>(null);

  const sendOtp = () => {
    if (!validateMockAadhaarNumber(aadhaarNumber)) {
      setError('Enter exactly 12 digits for the demo Aadhaar number.');
      return;
    }
    setError('');
    setStep('otp');
  };

  const verifyOtp = () => {
    if (!validateMockOtp(otp)) {
      setError(`Enter the demo OTP ${MOCK_AADHAAR_OTP}.`);
      return;
    }
    const nextRecord = createMockAadhaarSignatureRecord(signerName, aadhaarNumber);
    setRecord(nextRecord);
    setError('');
    setStep('verified');
  };

  return (
    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900" role="dialog" aria-modal="true" aria-labelledby="mock-aadhaar-title">
      <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
        <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>{DEMO_BANNER}</span></div>
      </div>
      <div className="mb-5 flex items-center gap-3"><ShieldCheck className="h-7 w-7 text-emerald-600" /><div><h2 id="mock-aadhaar-title" className="text-lg font-semibold">Mock Aadhaar E-Sign</h2><p className="text-xs text-slate-500">Signer: {signerName || 'Not specified'}</p></div></div>

      {step === 'aadhaar' && <div className="space-y-4"><p className="text-sm text-slate-600 dark:text-slate-300">Enter any 12 digits to simulate Aadhaar verification.</p><label className="block text-sm font-medium">Demo Aadhaar number<input value={aadhaarNumber} onChange={(event) => setAadhaarNumber(event.target.value.replace(/\D/g, '').slice(0, 12))} inputMode="numeric" maxLength={12} className="input-composer mt-1 w-full" placeholder="123456789012" /></label><button type="button" onClick={sendOtp} className="btn-filled w-full">Send Demo OTP</button></div>}
      {step === 'otp' && <div className="space-y-4"><p className="text-sm text-slate-600 dark:text-slate-300">A demo OTP was generated locally. No message was sent.</p><div className="rounded-lg bg-blue-50 p-3 text-sm font-semibold text-blue-800 dark:bg-blue-950/40 dark:text-blue-200">Demo OTP: {MOCK_AADHAAR_OTP}</div><label className="block text-sm font-medium">Enter demo OTP<input value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" maxLength={6} className="input-composer mt-1 w-full" placeholder="123456" /></label><div className="flex gap-2"><button type="button" onClick={() => { setError(''); setStep('aadhaar'); }} className="btn-ghost flex-1">Back</button><button type="button" onClick={verifyOtp} className="btn-filled flex-1">Verify Demo OTP</button></div></div>}
      {step === 'verified' && record && <div className="space-y-4"><div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-5 w-5" /><span className="font-semibold">Mock identity verified</span></div><dl className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800"><div className="flex justify-between gap-3"><dt className="text-slate-500">Reference</dt><dd className="font-mono text-right">{record.certificateReference}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">Aadhaar</dt><dd>XXXX-XXXX-{record.aadhaarLastFour}</dd></div></dl><button type="button" onClick={() => onVerified(record, aadhaarNumber, otp)} className="btn-filled w-full">Continue with Mock Signature</button></div>}
      {error && <p className="mt-3 text-sm text-rose-600" role="alert">{error}</p>}
      <button type="button" onClick={onCancel} className="btn-ghost mt-3 w-full">Cancel</button>
    </div>
  );
};

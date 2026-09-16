export const MOCK_AADHAAR_OTP = '123456';

export interface MockAadhaarSignatureRecord {
  isMock: true;
  certificateReference: string;
  aadhaarLastFour: string;
  signerName: string;
  status: 'VERIFIED';
  verifiedAt: string;
  ipAddress: 'MOCK_CLIENT_IP';
}

export function validateMockAadhaarNumber(value: string): boolean {
  return /^\d{12}$/.test(value);
}

export function validateMockOtp(value: string): boolean {
  return value === MOCK_AADHAAR_OTP;
}

export function createMockAadhaarSignatureRecord(
  signerName: string,
  aadhaarNumber: string,
): MockAadhaarSignatureRecord {
  if (!validateMockAadhaarNumber(aadhaarNumber)) {
    throw new Error('Enter a valid 12-digit demo Aadhaar number.');
  }

  const suffix = Math.random().toString(36).slice(2, 10).toUpperCase();
  return {
    isMock: true,
    certificateReference: `MOCK-AADHAAR-${Date.now()}-${suffix}`,
    aadhaarLastFour: aadhaarNumber.slice(-4),
    signerName: signerName.trim(),
    status: 'VERIFIED',
    verifiedAt: new Date().toISOString(),
    ipAddress: 'MOCK_CLIENT_IP',
  };
}

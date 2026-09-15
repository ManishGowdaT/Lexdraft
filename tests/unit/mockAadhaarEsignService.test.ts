import { describe, expect, it } from 'vitest';
import {
  createMockAadhaarSignatureRecord,
  MOCK_AADHAAR_OTP,
  validateMockAadhaarNumber,
  validateMockOtp,
} from '../../src/services/mockAadhaarEsignService';

describe('mock Aadhaar e-sign service', () => {
  it('accepts only exactly 12 digits for the demo Aadhaar value', () => {
    expect(validateMockAadhaarNumber('123456789012')).toBe(true);
    expect(validateMockAadhaarNumber('12345678901')).toBe(false);
    expect(validateMockAadhaarNumber('12345678901a')).toBe(false);
  });

  it('accepts only the visible demo OTP', () => {
    expect(validateMockOtp(MOCK_AADHAAR_OTP)).toBe(true);
    expect(validateMockOtp('000000')).toBe(false);
  });

  it('creates an unmistakably mock verified record', () => {
    const record = createMockAadhaarSignatureRecord('Demo Signer', '123456789012');
    expect(record.isMock).toBe(true);
    expect(record.certificateReference).toMatch(/^MOCK-AADHAAR-/);
    expect(record.aadhaarLastFour).toBe('9012');
    expect(record.status).toBe('VERIFIED');
    expect(record.ipAddress).toBe('MOCK_CLIENT_IP');
  });

  it('rejects an invalid demo Aadhaar value when creating a record', () => {
    expect(() => createMockAadhaarSignatureRecord('Demo Signer', '123')).toThrow(/12-digit/);
  });
});

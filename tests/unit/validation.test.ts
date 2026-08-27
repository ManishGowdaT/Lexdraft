import { describe, it, expect } from 'vitest';
import { normalizePhone, validatePhone, validateEmailSyntax } from '../../src/utils/validation';
import { validateTabFields } from '../../src/utils/wizardValidation';
import { HouseWizardState, WizardQuestion } from '../../src/types/houseWizardTypes';

describe('Validation Unit Tests', () => {
  describe('normalizePhone', () => {
    it('should strip spaces, hyphens, and parentheses', () => {
      expect(normalizePhone('+91 98765-43210')).toBe('+919876543210');
      expect(normalizePhone('(080) 1234-5678')).toBe('08012345678');
    });
  });

  describe('validatePhone', () => {
    it('should accept valid normalized phones', () => {
      expect(validatePhone('+919876543210')).toBe(true);
      expect(validatePhone('1234567890123')).toBe(true);
    });

    it('should reject invalid length phones', () => {
      expect(validatePhone('123456')).toBe(false); // too short
      expect(validatePhone('1234567890123456')).toBe(false); // too long
    });

    it('should reject non-numeric characters', () => {
      expect(validatePhone('1234567abc')).toBe(false);
    });
  });

  describe('validateEmailSyntax', () => {
    it('should accept valid emails', () => {
      expect(validateEmailSyntax('user@example.com')).toBe(true);
      expect(validateEmailSyntax('first.last@domain.co.in')).toBe(true);
    });

    it('should reject malformed email strings', () => {
      expect(validateEmailSyntax('abc')).toBe(false);
      expect(validateEmailSyntax('abc@')).toBe(false);
      expect(validateEmailSyntax('@domain.com')).toBe(false);
      expect(validateEmailSyntax('abc@domain')).toBe(false);
    });

    it('should trim whitespace and accept', () => {
      expect(validateEmailSyntax('  user@example.com  ')).toBe(true);
    });
  });

  describe('validateTabFields', () => {
    const baseState: HouseWizardState = {
      governingLaw: 'KA',
      governingLawLabel: 'Karnataka',
      leaseTermType: 'fixedTerm',
      leaseStartDate: '2026-08-27',
      fixedEndDateEnd: '2027-07-27',
      possessionDate: '2026-08-27',
      renewalTermType: '11months',
      renewalTermOther: '',
      propertyAddress: 'No. 12, Indiranagar, Bangalore',
      propertyPhoto: 'no',
      furtherDescribe: 'no',
      describeProperty: '',
      furnished: 'semi',
      furnishedList: '',
      showFurnishedList: 'no',
      landlordType: 'individual',
      landlords: ['Rajesh Kumar'],
      propertyManager: 'no',
      propertyManagerName: '',
      landlordPhone: '9876543210',
      landlordEmail: 'rajesh@example.com',
      landlordAddress: 'No. 1, MG Road, Bangalore',
      rentAddressSameLandlord: 'yes',
      rentAddress: '',
      tenants: ['Amit Sharma'],
      otherOccupants: 'no',
      otherOccupantsList: '',
      tenantPhone: '9876543211',
      tenantEmail: 'amit@example.com',
      tenantCurrentAddress: 'No. 4, HSR Layout, Bangalore',
      guarantorRequired: 'no',
      guarantorType: 'individual',
      guarantorName: '',
      guarantorAddress: '',
      rent: 25000,
      rentPaymentPeriod: 'monthly',
      rentPayDay: '5',
      rentPaidByCheque: false,
      rentPaidByCash: false,
      rentPaidByBank: true,
      bankAccountName: 'Rajesh Kumar',
      bankAccountNumber: '123456789012',
      rentPaidByOnline: true,
      rentPaidByOther: false,
      rentPaidByOtherDescription: '',
      securityDeposit: 'yes',
      securityDepositAmount: 100000,
      specifyDepositDeadline: 'yes',
      specifySecurityDepositDeadline: '2026-08-27',
      pets: 'no',
      smoking: 'no',
      subletting: 'no',
      noticePeriod: 60,
      noticePeriodUnit: 'days',
      terminationNoticePeriod: 30,
      terminationNoticePeriodUnit: 'days',
      lateFee: 500,
      lateFeeGracePeriod: 5,
      lockKeyDeposit: 1000,
      waterCharges: 'tenant',
      electricityCharges: 'tenant',
      gasCharges: 'tenant',
      internetCharges: 'tenant',
      cableCharges: 'tenant',
      parkingCharges: 'landlord',
      associationDues: 'landlord',
      otherChargesDescription: '',
      agreementDate: '2026-08-27',
      stampPaperDuty: 200,
      stampPaperNumber: 'IN-KA1234567890',
      placeOfExecution: 'Bangalore',
      witnesses: ['Suresh Rao'],
      witnessAddresses: ['No. 2, Indiranagar, Bangalore'],
      guarantors: [],
      guarantorAddresses: [],
      rentPaymentMethods: ['Bank Transfer'],
      utilitiesResponsibility: { water: 'tenant', electricity: 'tenant', gas: 'tenant' },
      parkingSlots: 1,
      rentIncreasePercentage: 5,
      customFieldValues: {}
    };

    const questions: WizardQuestion[] = [
      { id: 'landlords', label: 'Landlords', type: 'repeater', required: true },
      { id: 'landlordEmail', label: 'Landlord Email', type: 'text', required: true },
      { id: 'landlordPhone', label: 'Landlord Phone', type: 'text', required: true }
    ];

    it('should validate correctly for valid inputs', () => {
      const res = validateTabFields(baseState, questions);
      expect(res.isValid).toBe(true);
      expect(Object.keys(res.errors).length).toBe(0);
    });

    it('should flag errors when required fields are empty', () => {
      const invalidState = { ...baseState, landlords: [] };
      const res = validateTabFields(invalidState, questions);
      expect(res.isValid).toBe(false);
      expect(res.errors.landlords).toContain('requires at least one entry');
    });

    it('should flag errors for invalid email syntax', () => {
      const invalidState = { ...baseState, landlordEmail: 'bad-email' };
      const res = validateTabFields(invalidState, questions);
      expect(res.isValid).toBe(false);
      expect(res.errors.landlordEmail).toContain('Invalid email format');
    });

    it('should enforce payment method selection if payment fields are evaluated', () => {
      const paymentQuestions: WizardQuestion[] = [
        { id: 'rentPayDay', label: 'Rent Pay Day', type: 'text', required: true }
      ];
      const stateNoPayments = {
        ...baseState,
        rentPaidByCheque: false,
        rentPaidByCash: false,
        rentPaidByBank: false,
        rentPaidByOnline: false,
        rentPaidByOther: false
      };
      const res = validateTabFields(stateNoPayments, paymentQuestions);
      expect(res.isValid).toBe(false);
      expect(res.errors.rentPaidByCheque).toContain('At least one payment method must be selected');
    });
  });
});

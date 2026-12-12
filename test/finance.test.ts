import { describe, it, expect } from 'vitest';
import { monthlyPayment, amortization, scoreApplicant, validateClabe } from '../src/finance.js';

describe('monthlyPayment', () => {
    it('100,000 to 36% annual interest rate for 30 years should be 10,046.21', () => {
        expect(monthlyPayment(100000, 36, 30)).toBeCloseTo(10046.21, 2);
    });
    it('rate 0 should divide the amount by the months', () => {
        expect(monthlyPayment(12_000, 0, 12)).toBe(1000);
    });
});

describe('amortization', () => {
    it('has one row per month and ends with a zero balance', () => {
      const { rows } = amortization(100_000, 36, 12);
      expect(rows).toHaveLength(12);
      expect(rows.at(-1)!.balance).toBe(0);
    });
});


describe('scoreApplicant', () => {
    it('approves a healthy profile', () => {
      const r = scoreApplicant({ monthlyIncome: 30000, monthlyDebt: 3000, requestedPayment: 4000, monthsEmployed: 24, latePayments12m: 0 });
      expect(r.decision).toBe('APPROVE');
      expect(r.reasons).toEqual([]);
    });
    it('rejects high DTI, short employment and late payments, with reasons', () => {
      const r = scoreApplicant({ monthlyIncome: 20000, monthlyDebt: 6000, requestedPayment: 5000, monthsEmployed: 3, latePayments12m: 1 });
      expect(r.decision).toBe('REJECT');
      expect(r.reasons).toHaveLength(3);
    });
  });

  describe('validateClabe', () => {
    it('accepts a valid CLABE and identifies the bank', () => {
      expect(validateClabe('002010077777777771')).toMatchObject({ valid: true, bank: 'Banamex' });
    });
    it('rejects a wrong check digit', () => {
      expect(validateClabe('002010077777777772').valid).toBe(false);
    });
    it('rejects wrong length or non-digit characters', () => {
      expect(validateClabe('12345').valid).toBe(false);
      expect(validateClabe('00201007777777777a').valid).toBe(false);
    });
  });
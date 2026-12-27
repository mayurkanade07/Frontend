import { describe, expect, it } from 'vitest';
import { validateVisitor } from './visitorValidation.js';

const NOW = new Date('2026-06-01T10:00:00');
const valid = {
  visitorName: 'Jane Doe',
  companyName: 'Contoso Ltd',
  mobileNumber: '+919876543210',
  email: 'jane@contoso.com',
  visitDateTime: '2026-06-02T09:30',
  hostId: 3,
  purposeId: '2',
  remarks: '',
};

describe('validateVisitor', () => {
  it('accepts a valid visitor', () => {
    expect(validateVisitor(valid, { now: NOW })).toEqual({});
  });

  it('requires the mandatory fields', () => {
    const errors = validateVisitor(
      { ...valid, visitorName: ' ', companyName: '', mobileNumber: '', email: '', visitDateTime: '', hostId: null, purposeId: '' },
      { now: NOW }
    );
    expect(Object.keys(errors).sort()).toEqual(
      ['companyName', 'email', 'hostId', 'mobileNumber', 'purposeId', 'visitDateTime', 'visitorName']
    );
  });

  it('enforces max lengths', () => {
    const errors = validateVisitor(
      {
        ...valid,
        visitorName: 'a'.repeat(101),
        companyName: 'b'.repeat(151),
        email: `${'c'.repeat(250)}@x.com`,
        remarks: 'd'.repeat(501),
      },
      { now: NOW }
    );
    expect(errors.visitorName).toBeDefined();
    expect(errors.companyName).toBeDefined();
    expect(errors.email).toBeDefined();
    expect(errors.remarks).toBeDefined();
  });

  it.each(['12345', 'abc1234567', '+1234567890123456', '123-456-7890'])('rejects mobile number %s', (mobile) => {
    expect(validateVisitor({ ...valid, mobileNumber: mobile }, { now: NOW }).mobileNumber).toBeDefined();
  });

  it.each(['9876543210', '+919876543210'])('accepts mobile number %s', (mobile) => {
    expect(validateVisitor({ ...valid, mobileNumber: mobile }, { now: NOW }).mobileNumber).toBeUndefined();
  });

  it('rejects an invalid email', () => {
    expect(validateVisitor({ ...valid, email: 'not-an-email' }, { now: NOW }).email).toBeDefined();
  });

  it('requires a future visit date', () => {
    const errors = validateVisitor({ ...valid, visitDateTime: '2026-05-31T09:30' }, { now: NOW });
    expect(errors.visitDateTime).toBe('Visit date must be in the future.');
  });

  it('skips the future rule on edit when the date is unchanged', () => {
    const past = '2026-05-31T09:30';
    const values = { ...valid, visitDateTime: past, status: 'Scheduled' };
    expect(validateVisitor(values, { isEdit: true, originalDate: past, now: NOW }).visitDateTime).toBeUndefined();
  });

  it('re-validates the date on edit when it was changed to the past', () => {
    const values = { ...valid, visitDateTime: '2026-05-30T09:30', status: 'Scheduled' };
    const errors = validateVisitor(values, { isEdit: true, originalDate: '2026-05-31T09:30', now: NOW });
    expect(errors.visitDateTime).toBeDefined();
  });

  it('validates the status only on edit', () => {
    expect(validateVisitor({ ...valid, status: 'Bogus' }, { isEdit: true, originalDate: valid.visitDateTime, now: NOW }).status).toBeDefined();
    expect(validateVisitor({ ...valid, status: 'Bogus' }, { now: NOW }).status).toBeUndefined();
  });
});

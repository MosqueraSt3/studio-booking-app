import { ContactType } from '@studio/types';
import { allowedTypes, colombianHolidays, contactWindow } from './contact-rules';

const at = (local: string) => new Date(`${local}-05:00`);

describe('what may be sent to a client (#22)', () => {
  it.each([
    [{ promotions: true, consentForm: 'v02', permissionAskedAt: null }, [ContactType.REMINDER, ContactType.OFFER]],
    [{ promotions: false, consentForm: 'v01', permissionAskedAt: null }, [ContactType.REMINDER, ContactType.PERMISSION]],
    [{ promotions: false, consentForm: 'v01', permissionAskedAt: '2026-12-01' }, [ContactType.REMINDER]],
    [{ promotions: false, consentForm: null, permissionAskedAt: null }, [ContactType.PERMISSION]],
    [{ promotions: false, consentForm: null, permissionAskedAt: '2026-12-01' }, []],
  ])('%o → %o', (client, types) => {
    expect(allowedTypes(client)).toEqual(types);
  });
});

describe('Colombian holidays', () => {
  it('match the official 2027 calendar', () => {
    expect([...colombianHolidays(2027)].sort()).toEqual([
      '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01', '2027-05-10',
      '2027-05-31', '2027-06-07', '2027-07-05', '2027-07-20', '2027-08-07', '2027-08-16', '2027-10-18',
      '2027-11-01', '2027-11-15', '2027-12-08', '2027-12-25',
    ]);
  });
});

describe('hours for promotional messages (Ley 2300)', () => {
  it.each([
    ['2027-02-01T07:00', true],
    ['2027-02-01T06:59', false],
    ['2027-02-01T18:59', true],
    ['2027-02-01T19:00', false],
    ['2027-02-06T08:00', true],
    ['2027-02-06T15:00', false],
    ['2027-02-07T10:00', false], // Sunday
    ['2027-03-22T10:00', false], // Saint Joseph, moved to Monday
  ])('%s → %s', (local, open) => {
    expect(contactWindow(at(local)).open).toBe(open);
  });
});

import { redact } from '../talent/talent.controller';
import { totalsOf } from './finance.service';

describe('totalsOf', () => {
  it('nets income against costs and tracks what is unpaid', () => {
    expect(
      totalsOf([
        { kind: 'INCOME', amountMinor: 1000, paid: true },
        { kind: 'INCOME', amountMinor: 200, paid: false },
        { kind: 'EXPENSE', amountMinor: 300, paid: false },
        { kind: 'EXPENSE', amountMinor: 100, paid: true },
      ]),
    ).toEqual({
      incomeMinor: 1200,
      expenseMinor: 400,
      netMinor: 800,
      owedMinor: 300,
      dueMinor: 200,
    });
  });
});

describe('redact', () => {
  const artist = {
    name: 'A',
    defaultFeeMinor: 100,
    email: 'a@example.com',
    phone: '1',
    bookings: [{ feeMinor: 100, financeEntry: { paid: true } }],
  };
  it('hides money and contact details below manager', () => {
    expect(redact(artist, 'LEAD')).toEqual({
      name: 'A',
      defaultFeeMinor: null,
      email: null,
      phone: null,
      bookings: [{ feeMinor: null, financeEntry: null }],
    });
  });
  it('leaves rows alone for managers', () => {
    expect(redact(artist, 'MANAGER')).toBe(artist);
  });
});

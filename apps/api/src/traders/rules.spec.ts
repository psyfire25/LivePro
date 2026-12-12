import { NEXT_STATUS } from './orders.service';
import { isLow } from './stock.service';

describe('order status rules', () => {
  it('treats completed and cancelled as final', () => {
    expect(NEXT_STATUS.COMPLETED).toEqual([]);
    expect(NEXT_STATUS.CANCELLED).toEqual([]);
  });

  it('allows cancelling anything still in progress', () => {
    for (const s of ['OPEN', 'PREPARING', 'READY'] as const) {
      expect(NEXT_STATUS[s]).toContain('CANCELLED');
    }
  });
});

describe('isLow', () => {
  it('flags stock at or below its warning level', () => {
    expect(isLow({ quantity: 5, lowAt: 5 })).toBe(true);
    expect(isLow({ quantity: -1, lowAt: 0 })).toBe(true);
    expect(isLow({ quantity: 6, lowAt: 5 })).toBe(false);
  });

  it('never flags items without a warning level', () => {
    expect(isLow({ quantity: -10, lowAt: null })).toBe(false);
  });
});

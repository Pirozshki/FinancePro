import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addMoney,
  formatCurrency,
  parseMoney,
  sumMoney,
  summarizeMonth,
} from './money.js';

describe('parseMoney', () => {
  it('parses Chase-style comma amounts that parseFloat mishandles', () => {
    // Historical weed: CSVImport used parseFloat(cols[amtIdx]) which stops at commas.
    assert.equal(Number.parseFloat('-1,250.00'), -1);
    assert.equal(parseMoney('-1,250.00'), -1250);
    assert.equal(parseMoney('1,250.50'), 1250.5);
  });

  it('rounds to cents instead of leaving binary float dust', () => {
    assert.equal(parseMoney(0.1 + 0.2), 0.3);
  });
});

describe('addMoney / sumMoney', () => {
  it('sums without classic 0.1 + 0.2 float drift', () => {
    assert.equal(addMoney(0.1, 0.2), 0.3);
    assert.equal(sumMoney([{ amount: 0.1 }, { amount: 0.2 }]), 0.3);
  });
});

describe('formatCurrency', () => {
  it('puts the minus before the dollar sign (avoids "$-1.00")', () => {
    assert.equal(formatCurrency(-1), '-$1.00');
    assert.equal(formatCurrency(12.5), '$12.50');
    assert.equal(formatCurrency(40, { signed: true }), '+$40.00');
  });
});

describe('summarizeMonth', () => {
  it('keeps income entries out of expense totals', () => {
    const summary = summarizeMonth({
      income: 2000,
      expenses: [
        { amount: 40.1, type: 'expense', category: '🍔 Dining Out' },
        { amount: 10.2, type: 'income', category: 'Bonus' },
        { amount: 9.9, type: 'expense', category: '🍔 Dining Out' },
      ],
      limits: { '🍔 Dining Out': 100 },
    });

    assert.equal(summary.totalExp, 50);
    assert.equal(summary.extraIncome, 10.2);
    assert.equal(summary.effectiveIncome, 2010.2);
    assert.equal(summary.balance, 1960.2);
    assert.equal(summary.categoryTotals['🍔 Dining Out'], 50);
    assert.equal(summary.projectedSavings, 1910.2);
  });
});

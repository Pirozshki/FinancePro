import React from 'react';
import { addMoney, formatCurrency, parseMoney, sumMoney } from '../utils/money';

const LimitManager = ({ categories, limits, income, onUpdateLimit }) => {
  const totalBudgeted = sumMoney(Object.values(limits || {}), (v) => v);
  const remaining = addMoney(income, -totalBudgeted);
  const budgetPct = income > 0 ? Math.min((totalBudgeted / income) * 100, 100) : 0;
  const isOverBudget = totalBudgeted > income;

  return (
    <section className="neu-flat p-8 space-y-5" aria-labelledby="targets-heading">
      <div className="space-y-1">
        <h2 id="targets-heading" className="text-sm font-black text-indigo-500 uppercase tracking-wide">
          Monthly Targets
        </h2>
        <p className="text-xs text-[--text-muted]">Set a spending ceiling for each category</p>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-xs font-semibold text-[--text-muted]">
          <span>
            {formatCurrency(totalBudgeted, { fractionDigits: 0 })} budgeted
          </span>
          <span className={isOverBudget ? 'text-red-500' : ''}>
            {isOverBudget
              ? `${formatCurrency(addMoney(totalBudgeted, -income), { fractionDigits: 0 })} over income`
              : `${formatCurrency(remaining, { fractionDigits: 0 })} unallocated`}
          </span>
        </div>
        <div
          className="neu-inset h-2 w-full p-px"
          role="progressbar"
          aria-valuenow={Math.round(budgetPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${Math.round(budgetPct)}% of income budgeted`}
        >
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              isOverBudget ? 'bg-red-500' : budgetPct >= 90 ? 'bg-amber-500' : 'bg-indigo-500'
            }`}
            style={{ width: `${budgetPct}%` }}
          />
        </div>
      </div>

      <div className="space-y-3 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
        {categories.map(cat => {
          const inputId = `limit-${cat.replace(/\s+/g, '-').toLowerCase()}`;
          return (
            <div key={cat} className="flex items-center justify-between gap-3">
              <label
                htmlFor={inputId}
                className="text-xs font-semibold text-[--text-muted] flex-1 min-w-0 truncate"
                title={cat}
              >
                {cat}
              </label>
              <div className="neu-inset flex items-center gap-1 px-3 py-2 shrink-0">
                <span className="text-xs font-bold text-indigo-500/60" aria-hidden="true">$</span>
                <input
                  id={inputId}
                  type="number"
                  min="0"
                  step="50"
                  placeholder="0"
                  aria-label={`Budget limit for ${cat}`}
                  value={limits[cat] || ''}
                  onChange={(e) => onUpdateLimit(cat, parseMoney(e.target.value))}
                  className="bg-transparent text-sm font-bold text-indigo-500 text-right w-20"
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-[--text-faint] italic text-center">
        Targets drive the Savings Potential stat and category progress bars
      </p>
    </section>
  );
};

export default LimitManager;

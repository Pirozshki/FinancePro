import React, { useState } from 'react';
import { parseMoney } from '../utils/money';

const TransactionForm = ({ categories, onAdd }) => {
  const [form, setForm] = useState({
    description: '',
    amount: '',
    category: categories[0],
    date: new Date().toISOString().split('T')[0],
    type: 'expense',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.description || !form.amount) return;
    onAdd({ ...form, id: Date.now(), amount: parseMoney(form.amount) });
    setForm(prev => ({ ...prev, description: '', amount: '' }));
  };

  const isIncome = form.type === 'income';

  return (
    <form onSubmit={handleSubmit} className="neu-flat p-8 space-y-5" aria-labelledby="quick-entry-heading">
      <div className="space-y-1">
        <h2 id="quick-entry-heading" className="text-lg font-black text-indigo-500">Quick Entry</h2>
        <p className="text-xs text-[--text-muted]">Log daily spending or income</p>
      </div>

      {/* Income / Expense toggle */}
      <fieldset>
        <legend className="text-xs font-semibold text-[--text-muted] mb-1.5">Type</legend>
        <div className="neu-inset flex rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setForm(f => ({ ...f, type: 'expense' }))}
            aria-pressed={!isIncome}
            className={`flex-1 py-3 text-xs font-bold uppercase tracking-wide transition-all ${
              !isIncome ? 'text-red-500' : 'text-[--text-faint] hover:text-[--text-secondary]'
            }`}
          >
            − Expense
          </button>
          <div className="w-px bg-current opacity-10" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setForm(f => ({ ...f, type: 'income' }))}
            aria-pressed={isIncome}
            className={`flex-1 py-3 text-xs font-bold uppercase tracking-wide transition-all ${
              isIncome ? 'text-green-500' : 'text-[--text-faint] hover:text-[--text-secondary]'
            }`}
          >
            + Income
          </button>
        </div>
      </fieldset>

      <div className="space-y-4">
        {/* Description */}
        <div className="space-y-1.5">
          <label htmlFor="txn-desc" className="text-xs font-semibold text-[--text-muted]">
            Description
          </label>
          <input
            id="txn-desc"
            type="text"
            placeholder={isIncome ? 'e.g. Freelance Payment' : 'e.g. Sloan Park Tickets'}
            className="neu-inset w-full p-4 bg-transparent dark:text-white placeholder:text-[--text-faint] text-sm"
            value={form.description}
            onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
          />
        </div>

        {/* Date */}
        <div className="space-y-1.5">
          <label htmlFor="txn-date" className="text-xs font-semibold text-[--text-muted]">
            Date
          </label>
          <input
            id="txn-date"
            type="date"
            className="neu-inset w-full p-4 bg-transparent dark:text-white text-sm"
            value={form.date}
            onChange={(e) => setForm(f => ({ ...f, date: e.target.value }))}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Amount */}
          <div className="space-y-1.5">
            <label htmlFor="txn-amount" className="text-xs font-semibold text-[--text-muted]">
              Amount
            </label>
            <div className="neu-inset flex items-center px-4 gap-1">
              <span className={`font-bold text-sm ${isIncome ? 'text-green-500' : 'text-indigo-500'}`} aria-hidden="true">$</span>
              <input
                id="txn-amount"
                type="number"
                placeholder="0.00"
                step="0.01"
                min="0"
                className={`w-full py-4 bg-transparent font-bold text-sm ${isIncome ? 'text-green-500' : 'text-indigo-500'}`}
                value={form.amount}
                onChange={(e) => setForm(f => ({ ...f, amount: e.target.value }))}
              />
            </div>
          </div>

          {/* Category — expenses only */}
          {!isIncome && (
            <div className="space-y-1.5">
              <label htmlFor="txn-category" className="text-xs font-semibold text-[--text-muted]">
                Category
              </label>
              <select
                id="txn-category"
                className="neu-inset w-full p-4 bg-transparent text-sm appearance-none"
                value={form.category}
                onChange={(e) => setForm(f => ({ ...f, category: e.target.value }))}
              >
                {categories.map(c => (
                  <option key={c} value={c} className="dark:bg-gray-800">{c}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      <button
        type="submit"
        className={`neu-button w-full py-4 rounded-2xl font-bold uppercase tracking-wide text-sm active:scale-95 transition-all ${
          isIncome
            ? 'text-green-600 hover:text-green-500'
            : 'text-indigo-600 hover:text-indigo-500'
        }`}
      >
        {isIncome ? '+ Save Income' : 'Save Transaction'}
      </button>
    </form>
  );
};

export default TransactionForm;

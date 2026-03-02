import React from 'react';
import { ResponsiveContainer, Tooltip, Cell, PieChart, Pie, Legend } from 'recharts';

const Dashboard = ({ income, expenses, limits, monthName }) => {
  const expenseItems = expenses.filter(i => i.type !== 'income');
  const incomeItems  = expenses.filter(i => i.type === 'income');

  const totalExp       = expenseItems.reduce((sum, i) => sum + i.amount, 0);
  const extraIncome    = incomeItems.reduce((sum, i) => sum + i.amount, 0);
  const effectiveIncome = income + extraIncome;
  const balance        = effectiveIncome - totalExp;

  const totalLimit     = Object.values(limits || {}).reduce((a, b) => a + b, 0);
  const hasTargets     = totalLimit > 0;
  const projectedSavings = effectiveIncome - totalLimit;

  const usagePct = effectiveIncome > 0
    ? Math.min((totalExp / effectiveIncome) * 100, 100)
    : 0;

  const categoryTotals = expenseItems.reduce((acc, curr) => {
    acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
    return acc;
  }, {});

  const chartData = Object.keys(categoryTotals).map(name => ({
    name,
    value: categoryTotals[name],
  }));

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

  const formatCurrency = (val, opts = {}) =>
    '$' + val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2, ...opts });

  return (
    <section aria-label={`${monthName} dashboard`} className="grid grid-cols-1 md:grid-cols-4 gap-6">

      {/* ── BALANCE ── */}
      <div className="neu-flat p-6 flex flex-col justify-center">
        <h3 className="text-xs font-semibold text-[--text-muted] uppercase tracking-wide mb-2">
          {monthName} Balance
        </h3>
        <p className={`text-3xl font-black tabular-nums ${balance >= 0 ? 'text-indigo-500' : 'text-red-500'}`}>
          {formatCurrency(balance)}
        </p>
        <p className="text-xs text-[--text-faint] mt-1">
          Income minus spending
        </p>
      </div>

      {/* ── PROJECTED LEFT ── */}
      <div className="neu-flat p-6 flex flex-col justify-center">
        <h3 className="text-xs font-semibold text-[--text-muted] uppercase tracking-wide mb-2">
          Savings Potential
        </h3>
        {hasTargets ? (
          <>
            <p className={`text-3xl font-black tabular-nums ${projectedSavings >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {formatCurrency(projectedSavings)}
            </p>
            <p className="text-xs text-[--text-faint] mt-1">
              After all budget targets
            </p>
          </>
        ) : (
          <>
            <p className="text-2xl font-black text-[--text-faint]">—</p>
            <p className="text-xs text-[--text-faint] mt-1">
              Set monthly targets to preview
            </p>
          </>
        )}
      </div>

      {/* ── TOTAL USAGE ── */}
      <div className="neu-flat p-6 flex flex-col justify-center">
        <h3 className="text-xs font-semibold text-[--text-muted] uppercase tracking-wide mb-3">
          Total Usage
        </h3>
        <div className="flex justify-between text-xs font-semibold text-[--text-muted] mb-2">
          <span>{formatCurrency(totalExp, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} spent</span>
          <span>{usagePct.toFixed(0)}%</span>
        </div>
        <div
          className="neu-inset h-3 w-full p-0.5"
          role="progressbar"
          aria-valuenow={Math.round(usagePct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${Math.round(usagePct)}% of income spent`}
        >
          <div
            className={`h-full rounded-full transition-all duration-1000 ${
              usagePct >= 100 ? 'bg-red-500' : usagePct >= 80 ? 'bg-amber-500' : 'bg-indigo-500'
            }`}
            style={{ width: `${usagePct}%` }}
          />
        </div>
        <p className="text-xs text-[--text-faint] mt-2">
          of {formatCurrency(effectiveIncome, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} income
        </p>
      </div>

      {/* ── DONUT CHART ── */}
      <div className="neu-flat p-4 h-[180px] relative" aria-label="Spending by category chart">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <p className="text-sm text-[--text-faint] italic">No expenses yet</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} innerRadius={32} outerRadius={52} dataKey="value" paddingAngle={2}>
                {chartData.map((e, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ fontSize: '12px', borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                formatter={(v) => formatCurrency(v)}
              />
              <Legend
                wrapperStyle={{ fontSize: '10px', paddingTop: '4px' }}
                formatter={(value) => <span className="text-[--text-muted]">{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>

    </section>
  );
};

export default Dashboard;

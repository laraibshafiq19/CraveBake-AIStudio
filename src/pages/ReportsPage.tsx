import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { exportToCSV, formatPKR, formatPKRDecimal, toDateObject, toISODate } from '../utils/formatters';

type ReportTab = 'sales' | 'pnl' | 'expenses' | 'inventory' | 'products' | 'customers';
type DatePreset = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom';

export const ReportsPage: React.FC = () => {
  const { sales, expenses, products, ingredients, customers } = useBakeryData();
  const [tab, setTab] = useState<ReportTab>('sales');
  const [preset, setPreset] = useState<DatePreset>('month');
  const [customStart, setCustomStart] = useState(toISODate(new Date(Date.now() - 30 * 86400000)));
  const [customEnd, setCustomEnd] = useState(toISODate());

  const dateBounds = useMemo(() => {
    const now = new Date();
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);

    if (preset === 'all') return { start: new Date(0), end };
    if (preset === 'today') {
      const s = new Date(now);
      s.setHours(0, 0, 0, 0);
      return { start: s, end };
    }
    if (preset === 'week') {
      const s = new Date(now);
      s.setDate(s.getDate() - 7);
      s.setHours(0, 0, 0, 0);
      return { start: s, end };
    }
    if (preset === 'month') {
      const s = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: s, end };
    }
    if (preset === 'year') {
      const s = new Date(now.getFullYear(), 0, 1);
      return { start: s, end };
    }
    const cs = new Date(customStart);
    const safeStart = Number.isNaN(cs.getTime()) ? new Date(0) : cs;
    safeStart.setHours(0, 0, 0, 0);
    const ce = new Date(customEnd);
    const safeEnd = Number.isNaN(ce.getTime()) ? new Date(now) : ce;
    safeEnd.setHours(23, 59, 59, 999);
    return { start: safeStart, end: safeEnd };
  }, [preset, customStart, customEnd]);

  const filteredSales = useMemo(
    () =>
      sales.filter((s) => {
        if (s.status !== 'completed') return false;
        const d = toDateObject(s.createdAt);
        return d >= dateBounds.start && d <= dateBounds.end;
      }),
    [sales, dateBounds]
  );

  const filteredExpenses = useMemo(
    () =>
      expenses.filter((e) => {
        const d = new Date(e.expenseDate);
        if (Number.isNaN(d.getTime())) return false;
        return d >= dateBounds.start && d <= dateBounds.end;
      }),
    [expenses, dateBounds]
  );

  const pnl = useMemo(() => {
    const grossRevenue = filteredSales.reduce((sum, s) => sum + s.grandTotal, 0);
    const cogs = filteredSales.reduce(
      (sum, s) =>
        sum +
        (Array.isArray(s.items) ? s.items : []).reduce(
          (isum, i) => isum + i.costPrice * i.quantity,
          0
        ),
      0
    );
    const grossProfit = grossRevenue - cogs;
    const operatingExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = grossProfit - operatingExpenses;
    return { grossRevenue, cogs, grossProfit, operatingExpenses, netProfit };
  }, [filteredSales, filteredExpenses]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredExpenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    }
    return Array.from(map.entries()).map(([category, amount]) => ({ category, amount }));
  }, [filteredExpenses]);

  const productWiseSales = useMemo(() => {
    const map = new Map<string, { name: string; sku: string; qty: number; revenue: number; cost: number }>();
    for (const s of filteredSales) {
      for (const i of Array.isArray(s.items) ? s.items : []) {
        const cur = map.get(i.productId) || { name: i.name, sku: i.sku, qty: 0, revenue: 0, cost: 0 };
        cur.qty += i.quantity;
        cur.revenue += i.lineTotal;
        cur.cost += i.costPrice * i.quantity;
        map.set(i.productId, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredSales]);

  const handleExportCSV = () => {
    if (tab === 'sales') {
      exportToCSV(
        `cravebake-sales-${preset}.csv`,
        ['Receipt #', 'Date', 'Customer', 'Payment', 'Subtotal', 'Discount', 'Tax', 'Grand Total (PKR)'],
        filteredSales.map((s) => [
          s.receiptNumber,
          toISODate(toDateObject(s.createdAt)),
          s.customerName || 'Walk-in',
          s.paymentMethod,
          s.subtotal,
          s.discount,
          s.taxAmount,
          s.grandTotal,
        ])
      );
    } else if (tab === 'pnl') {
      exportToCSV(
        `cravebake-profit-loss-${preset}.csv`,
        ['Metric', 'Amount (PKR)'],
        [
          ['Gross Revenue', pnl.grossRevenue],
          ['Cost of Goods Sold (COGS)', pnl.cogs],
          ['Gross Profit', pnl.grossProfit],
          ['Operating Expenses', pnl.operatingExpenses],
          ['Net Profit / Loss', pnl.netProfit],
        ]
      );
    } else if (tab === 'expenses') {
      exportToCSV(
        `cravebake-expenses-${preset}.csv`,
        ['Date', 'Category', 'Title', 'Method', 'Amount (PKR)'],
        filteredExpenses.map((e) => [e.expenseDate, e.category, e.title, e.paymentMethod || 'Cash', e.amount])
      );
    } else if (tab === 'inventory') {
      exportToCSV(
        'cravebake-inventory-report.csv',
        ['Type', 'Name', 'Stock', 'Unit', 'Unit Cost (PKR)', 'Total Value (PKR)'],
        [
          ...products.map((p) => ['Product', p.name, p.stockQuantity, 'pcs', p.costPrice, p.stockQuantity * p.costPrice]),
          ...ingredients.map((i) => ['Ingredient', i.name, i.stockQuantity, i.unit, i.costPerUnit, i.stockQuantity * i.costPerUnit]),
        ]
      );
    } else if (tab === 'products') {
      exportToCSV(
        `cravebake-product-sales-${preset}.csv`,
        ['SKU', 'Product', 'Units Sold', 'Revenue (PKR)', 'Cost (PKR)', 'Profit (PKR)'],
        productWiseSales.map((p) => [p.sku, p.name, p.qty, p.revenue, p.cost, p.revenue - p.cost])
      );
    } else {
      exportToCSV(
        'cravebake-customer-report.csv',
        ['Name', 'Phone', 'Email', 'Orders', 'Loyalty Points', 'Total Spend (PKR)'],
        customers.map((c) => [c.name, c.phone, c.email || '', c.ordersCount, c.loyaltyPoints, c.totalSpending])
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['sales', 'Sales Summary'],
                ['pnl', 'Profit & Loss'],
                ['expenses', 'Expenses'],
                ['inventory', 'Inventory Valuation'],
                ['products', 'Product-wise Sales'],
                ['customers', 'Customer Report'],
              ] as Array<[ReportTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  tab === id
                    ? 'bg-[#513729] text-white'
                    : 'bg-[#FFF8EF] text-[#513729]/80 border border-[#EADCCB] hover:bg-[#EADCCB]/40'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-xl bg-[#C58B55] text-white text-xs font-medium hover:bg-[#b07946] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EADCCB]/70 text-xs">
          <span className="text-[#513729]/70 font-medium">Period:</span>
          {(
            [
              ['today', 'Today'],
              ['week', 'Weekly (7d)'],
              ['month', 'Monthly'],
              ['year', 'Yearly'],
              ['all', 'All Time'],
              ['custom', 'Custom Range'],
            ] as Array<[DatePreset, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreset(id)}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                preset === id ? 'border-[#513729] bg-[#EADCCB]/50 text-[#513729] font-semibold' : 'border-[#EADCCB] text-[#513729]/75'
              }`}
            >
              {label}
            </button>
          ))}
          {preset === 'custom' && (
            <div className="flex items-center gap-2 ml-2">
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-2 py-1 rounded-lg border border-[#EADCCB] font-mono-num" />
              <span>to</span>
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-2 py-1 rounded-lg border border-[#EADCCB] font-mono-num" />
            </div>
          )}
        </div>
      </div>

      {/* Report Views */}
      {tab === 'sales' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#EADCCB] rounded-2xl p-5">
              <p className="text-xs text-[#513729]/65">Filtered Revenue</p>
              <p className="font-mono-num text-2xl font-semibold text-[#513729] mt-1">{formatPKR(pnl.grossRevenue)}</p>
            </div>
            <div className="bg-white border border-[#EADCCB] rounded-2xl p-5">
              <p className="text-xs text-[#513729]/65">Transactions Count</p>
              <p className="font-mono-num text-2xl font-semibold text-[#513729] mt-1">{filteredSales.length}</p>
            </div>
            <div className="bg-white border border-[#EADCCB] rounded-2xl p-5">
              <p className="text-xs text-[#513729]/65">Average Ticket Size</p>
              <p className="font-mono-num text-2xl font-semibold text-[#C58B55] mt-1">
                {formatPKR(filteredSales.length > 0 ? pnl.grossRevenue / filteredSales.length : 0)}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-[#513729]/70">
                  <th className="py-3 px-4 font-medium">Receipt #</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Method</th>
                  <th className="py-3 px-4 font-medium text-right">Tax</th>
                  <th className="py-3 px-4 font-medium text-right">Total (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EADCCB]/70">
                {filteredSales.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-4 font-mono-num font-medium">{s.receiptNumber}</td>
                    <td className="py-2.5 px-4 font-mono-num">{toISODate(toDateObject(s.createdAt))}</td>
                    <td className="py-2.5 px-4">{s.customerName || 'Walk-in'}</td>
                    <td className="py-2.5 px-4">{s.paymentMethod}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num">{formatPKRDecimal(s.taxAmount)}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{formatPKRDecimal(s.grandTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'pnl' && (
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-6 max-w-2xl space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#513729]">Profit & Loss Statement (PKR)</h2>
          <div className="divide-y divide-[#EADCCB] text-sm">
            <div className="py-3 flex justify-between">
              <span className="text-[#513729]/80">Gross POS Revenue</span>
              <span className="font-mono-num font-semibold text-[#513729]">{formatPKRDecimal(pnl.grossRevenue)}</span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-[#513729]/80">Less: Cost of Goods Sold (COGS)</span>
              <span className="font-mono-num text-[#DC2626]">- {formatPKRDecimal(pnl.cogs)}</span>
            </div>
            <div className="py-3 flex justify-between bg-[#FFF8EF]/60 px-2 rounded-lg">
              <span className="font-semibold text-[#513729]">Gross Profit</span>
              <span className="font-mono-num font-semibold text-[#513729]">{formatPKRDecimal(pnl.grossProfit)}</span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-[#513729]/80">Less: Operating Expenses</span>
              <span className="font-mono-num text-[#DC2626]">- {formatPKRDecimal(pnl.operatingExpenses)}</span>
            </div>
            <div className="py-4 flex justify-between text-base font-bold">
              <span className="text-[#513729]">Net Profit / (Loss)</span>
              <span className={`font-mono-num ${pnl.netProfit >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                {formatPKRDecimal(pnl.netProfit)}
              </span>
            </div>
          </div>
        </div>
      )}

      {tab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white border border-[#EADCCB] rounded-2xl p-6">
            <h3 className="font-display text-base font-semibold text-[#513729] mb-4">Expense Distribution</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expenseByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EADCCB" vertical={false} />
                  <XAxis dataKey="category" tick={{ fill: '#513729', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#513729', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val: unknown) => formatPKR(Number(val))} />
                  <Bar dataKey="amount" fill="#C58B55" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="lg:col-span-6 bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-[#513729]/70">
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-right">Amount (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EADCCB]/70">
                {expenseByCategory.map((row) => (
                  <tr key={row.category}>
                    <td className="py-3 px-4 font-medium text-[#513729]">{row.category}</td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold">{formatPKRDecimal(row.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-[#513729]/70">
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Item Name</th>
                <th className="py-3 px-4 font-medium text-right">Stock</th>
                <th className="py-3 px-4 font-medium text-right">Unit Cost</th>
                <th className="py-3 px-4 font-medium text-right">Total Value (PKR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 text-[#513729]/70">Finished Product</td>
                  <td className="py-2.5 px-4 font-medium text-[#513729]">{p.name}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">{p.stockQuantity} pcs</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">{formatPKRDecimal(p.costPrice)}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{formatPKRDecimal(p.stockQuantity * p.costPrice)}</td>
                </tr>
              ))}
              {ingredients.map((i) => (
                <tr key={i.id}>
                  <td className="py-2.5 px-4 text-[#C58B55]">Raw Ingredient</td>
                  <td className="py-2.5 px-4 font-medium text-[#513729]">{i.name}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">{i.stockQuantity} {i.unit}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">{formatPKRDecimal(i.costPerUnit)}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{formatPKRDecimal(i.stockQuantity * i.costPerUnit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'products' && (
        <div className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-[#513729]/70">
                <th className="py-3 px-4 font-medium">SKU</th>
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-4 font-medium text-right">Units Sold</th>
                <th className="py-3 px-4 font-medium text-right">Revenue (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Est. Gross Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70">
              {productWiseSales.map((p) => (
                <tr key={p.sku + p.name}>
                  <td className="py-2.5 px-4 font-mono-num">{p.sku}</td>
                  <td className="py-2.5 px-4 font-medium text-[#513729]">{p.name}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">{p.qty}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{formatPKRDecimal(p.revenue)}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num text-[#16A34A] font-semibold">
                    {formatPKRDecimal(p.revenue - p.cost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'customers' && (
        <div className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-[#513729]/70">
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Phone</th>
                <th className="py-3 px-4 font-medium text-right">Orders</th>
                <th className="py-3 px-4 font-medium text-right">Loyalty Points</th>
                <th className="py-3 px-4 font-medium text-right">Lifetime Spend (PKR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70">
              {[...customers]
                .sort((a, b) => b.totalSpending - a.totalSpending)
                .map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 px-4 font-medium text-[#513729]">{c.name}</td>
                    <td className="py-2.5 px-4 font-mono-num">{c.phone}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num">{c.ordersCount}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num text-[#C58B55]">{c.loyaltyPoints} pts</td>
                    <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{formatPKRDecimal(c.totalSpending)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

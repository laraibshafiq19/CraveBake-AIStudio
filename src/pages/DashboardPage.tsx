import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, Clock, Package, Receipt, ShoppingBag, TrendingUp, Wallet } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { getRoutePath } from '../navigation/routes';
import { NavPageId } from '../types/bakery';
import { formatDateShort, formatPKR, toDateObject, toISODate } from '../utils/formatters';
import { isOrderActiveQueue } from '../utils/orderTracking';
import { BakeryImage } from '../components/BakeryImage';

export const DashboardPage: React.FC = () => {
  const { sales, orders, expenses, products, ingredients } = useBakeryData();
  const navigate = useNavigate();
  const [chartWindow, setChartWindow] = useState<'weekly' | 'monthly'>('weekly');

  const goTo = (page: NavPageId) => {
    navigate(getRoutePath(page));
  };

  const metrics = useMemo(() => {
    const todayStr = toISODate(new Date());
    const completedSales = sales.filter((s) => s.status === 'completed');

    const todaysSales = completedSales
      .filter((s) => toISODate(toDateObject(s.createdAt)) === todayStr)
      .reduce((acc, s) => acc + s.grandTotal, 0);

    const totalRevenue = completedSales.reduce((acc, s) => acc + s.grandTotal, 0);
    const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = totalRevenue - totalExpenses;

    const lowStockProducts = products.filter((p) => p.stockQuantity <= p.lowStockThreshold);
    const lowStockIngredients = ingredients.filter((i) => i.stockQuantity <= i.lowStockThreshold);
    const pendingOrders = orders.filter((o) => isOrderActiveQueue(o.status));

    return {
      todaysSales,
      totalRevenue,
      totalOrders: orders.length,
      totalExpenses,
      netProfit,
      totalProducts: products.length,
      lowStockCount: lowStockProducts.length + lowStockIngredients.length,
      lowStockProducts,
      lowStockIngredients,
      pendingOrdersCount: pendingOrders.length,
      pendingOrders,
    };
  }, [sales, orders, expenses, products, ingredients]);

  const weeklyChartData = useMemo(() => {
    const days: Array<{ label: string; revenue: number; expenses: number }> = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const iso = toISODate(d);
      const rev = sales
        .filter((s) => s.status === 'completed' && toISODate(toDateObject(s.createdAt)) === iso)
        .reduce((acc, s) => acc + (Number(s.grandTotal) || 0), 0);
      const exp = expenses
        .filter((e) => e.expenseDate === iso)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      days.push({
        label: d.toLocaleDateString('en-PK', { weekday: 'short' }),
        revenue: Math.round(rev),
        expenses: Math.round(exp),
      });
    }
    return days;
  }, [sales, expenses]);

  const monthlyChartData = useMemo(() => {
    const months: Array<{ label: string; revenue: number; expenses: number }> = [];
    const today = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const rev = sales
        .filter((s) => s.status === 'completed' && toISODate(toDateObject(s.createdAt)).startsWith(ym))
        .reduce((acc, s) => acc + (Number(s.grandTotal) || 0), 0);
      const exp = expenses
        .filter((e) => (e.expenseDate || '').startsWith(ym))
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      months.push({
        label: d.toLocaleDateString('en-PK', { month: 'short' }),
        revenue: Math.round(rev),
        expenses: Math.round(exp),
      });
    }
    return months;
  }, [sales, expenses]);

  const bestSellingProducts = useMemo(() => {
    const tally = new Map<string, { name: string; qty: number; revenue: number; imageUrl?: string }>();
    for (const s of sales.filter((x) => x.status === 'completed')) {
      const saleItems = Array.isArray(s.items) ? s.items : [];
      for (const item of saleItems) {
        const prod = products.find((p) => p.id === item.productId);
        const cur = tally.get(item.productId) || {
          name: item.name,
          qty: 0,
          revenue: 0,
          imageUrl: prod?.imageUrl,
        };
        cur.qty += item.quantity;
        cur.revenue += item.lineTotal;
        tally.set(item.productId, cur);
      }
    }
    return Array.from(tally.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [sales, products]);

  const recentTransactions = useMemo(() => {
    return [...sales]
      .sort((a, b) => toDateObject(b.createdAt).getTime() - toDateObject(a.createdAt).getTime())
      .slice(0, 6);
  }, [sales]);

  const kpis = [
    { label: "Today's Sales", value: formatPKR(metrics.todaysSales), sub: 'POS counter today', icon: Receipt },
    { label: 'Total Revenue', value: formatPKR(metrics.totalRevenue), sub: `${sales.filter((s) => s.status === 'completed').length} completed sales`, icon: TrendingUp },
    { label: 'Total Orders', value: String(metrics.totalOrders), sub: `${metrics.pendingOrdersCount} pending queue`, icon: ShoppingBag },
    { label: 'Total Expenses', value: formatPKR(metrics.totalExpenses), sub: 'Utilities, rent & supplies', icon: Wallet },
    { label: 'Net Profit', value: formatPKR(metrics.netProfit), sub: metrics.netProfit >= 0 ? 'Positive operating margin' : 'Expenses exceed sales', icon: TrendingUp },
    { label: 'Total Products', value: String(metrics.totalProducts), sub: `${products.filter((p) => p.active).length} active in POS`, icon: Package },
    { label: 'Low Stock Alerts', value: String(metrics.lowStockCount), sub: 'Products & ingredients', icon: AlertTriangle, alert: metrics.lowStockCount > 0 },
    { label: 'Pending Orders', value: String(metrics.pendingOrdersCount), sub: 'Awaiting bake or pickup', icon: Clock },
  ];

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="min-w-0 bg-white border border-[#EADCCB] rounded-2xl p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-[#513729]/70 truncate">{kpi.label}</span>
                <Icon className={`w-4 h-4 shrink-0 ${kpi.alert ? 'text-[#D97706]' : 'text-[#C58B55]'}`} />
              </div>
              <p className="font-mono-num text-2xl font-semibold text-[#513729] tracking-tight truncate">
                {kpi.value}
              </p>
              <p className={`text-xs mt-1.5 truncate ${kpi.alert ? 'text-[#D97706] font-medium' : 'text-[#513729]/60'}`}>
                {kpi.sub}
              </p>
            </div>
          );
        })}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 min-w-0 bg-white border border-[#EADCCB] rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#513729]">
                Sales Analytics & Revenue
              </h2>
              <p className="text-xs text-[#513729]/65">
                {chartWindow === 'weekly' ? 'Last 7 days revenue vs expenses (PKR)' : '6-month revenue vs expenses (PKR)'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FFF8EF] border border-[#EADCCB]">
              <button
                type="button"
                onClick={() => setChartWindow('weekly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  chartWindow === 'weekly' ? 'bg-[#513729] text-white' : 'text-[#513729]/75 hover:text-[#513729]'
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => setChartWindow('monthly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  chartWindow === 'monthly' ? 'bg-[#513729] text-white' : 'text-[#513729]/75 hover:text-[#513729]'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartWindow === 'weekly' ? weeklyChartData : monthlyChartData}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C58B55" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#C58B55" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EADCCB" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#513729', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#513729', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: unknown) => formatPKR(Number(value))}
                  contentStyle={{ borderRadius: 12, borderColor: '#EADCCB', fontSize: 12 }}
                />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#513729" strokeWidth={2.5} fill="url(#revGrad)" />
                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#C58B55" strokeWidth={2} fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 min-w-0 bg-white border border-[#EADCCB] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#513729]">Monthly Revenue Trend</h2>
              <p className="text-xs text-[#513729]/65">6-month PKR comparison</p>
            </div>
            <button
              type="button"
              onClick={() => goTo('reports')}
              className="text-xs font-medium text-[#C58B55] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Full Reports
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EADCCB" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#513729', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#513729', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: unknown) => formatPKR(Number(value))}
                  contentStyle={{ borderRadius: 12, borderColor: '#EADCCB', fontSize: 12 }}
                />
                <Bar dataKey="revenue" name="Revenue" fill="#513729" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#C58B55" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 min-w-0 bg-white border border-[#EADCCB] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-[#513729]">Best-Selling Products</h2>
            <button
              type="button"
              onClick={() => goTo('products')}
              className="text-xs font-medium text-[#C58B55] hover:underline cursor-pointer"
            >
              Catalog
            </button>
          </div>
          {bestSellingProducts.length === 0 ? (
            <p className="text-xs text-[#513729]/60 py-8 text-center">Complete POS sales to rank top products.</p>
          ) : (
            <div className="divide-y divide-[#EADCCB]">
              {bestSellingProducts.map((item) => (
                <div key={item.name} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <BakeryImage src={item.imageUrl} alt={item.name} className="w-11 h-11 rounded-xl shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#513729] truncate">{item.name}</p>
                      <p className="text-xs text-[#513729]/60 font-mono-num">{item.qty} sold</p>
                    </div>
                  </div>
                  <span className="font-mono-num text-sm font-semibold text-[#513729] shrink-0">
                    {formatPKR(item.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 min-w-0 bg-white border border-[#EADCCB] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-[#513729]">Recent Transactions</h2>
            <button
              type="button"
              onClick={() => goTo('sales_history')}
              className="text-xs font-medium text-[#C58B55] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          {recentTransactions.length === 0 ? (
            <p className="text-xs text-[#513729]/60 py-8 text-center">No sales recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EADCCB] text-[#513729]/65">
                    <th className="pb-2.5 font-medium">Receipt</th>
                    <th className="pb-2.5 font-medium">Customer</th>
                    <th className="pb-2.5 font-medium">Method</th>
                    <th className="pb-2.5 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EADCCB]/60">
                  {recentTransactions.map((s) => (
                    <tr key={s.id} className="hover:bg-[#FFF8EF]/60">
                      <td className="py-2.5 font-mono-num font-medium text-[#513729]">{s.receiptNumber}</td>
                      <td className="py-2.5 text-[#513729]/80">
                        <div>{s.customerName || 'Walk-in'}</div>
                        <div className="text-[11px] text-[#513729]/55">{formatDateShort(s.createdAt)}</div>
                      </td>
                      <td className="py-2.5 text-[#513729]/75">{s.paymentMethod}</td>
                      <td className="py-2.5 text-right font-mono-num font-semibold text-[#513729]">
                        {formatPKR(s.grandTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-3 min-w-0 bg-white border border-[#EADCCB] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-semibold text-[#513729]">Stock Alerts</h2>
              <button
                type="button"
                onClick={() => goTo('inventory')}
                className="text-xs font-medium text-[#C58B55] hover:underline cursor-pointer"
              >
                Restock
              </button>
            </div>
            {metrics.lowStockCount === 0 ? (
              <p className="text-xs text-[#16A34A] py-4">All products & ingredients are well stocked.</p>
            ) : (
              <div className="divide-y divide-[#EADCCB]/70">
                {metrics.lowStockProducts.slice(0, 3).map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#513729] truncate">{p.name}</span>
                    <span className="font-mono-num text-[#D97706] font-semibold shrink-0">
                      {p.stockQuantity} left
                    </span>
                  </div>
                ))}
                {metrics.lowStockIngredients.slice(0, 3).map((i) => (
                  <div key={i.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#513729] truncate">{i.name} (Raw)</span>
                    <span className="font-mono-num text-[#DC2626] font-semibold shrink-0">
                      {i.stockQuantity} {i.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-[#EADCCB]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#513729]">Pending Orders Queue</span>
              <button
                type="button"
                onClick={() => goTo('orders')}
                className="text-xs text-[#C58B55] font-medium hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            <p className="text-xs text-[#513729]/70">
              {metrics.pendingOrdersCount} order(s) currently in preparation or awaiting confirmation.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

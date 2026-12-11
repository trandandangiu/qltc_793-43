import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  ChevronRight,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { formatNumber, formatVnd } from '../utils/format';

const UNIT_LINE_COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

type DrilldownType = 'income' | 'expense' | 'utility' | null;

export function DashboardPage() {
  const [selectedPeriod, setSelectedPeriod] = useState<{ year: number; month: number } | null>(
    null,
  );
  const [drilldown, setDrilldown] = useState<DrilldownType>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['analytics-overview', selectedPeriod?.year, selectedPeriod?.month],
    queryFn: () => api.getAnalyticsOverview(selectedPeriod ?? undefined),
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-32 animate-pulse rounded-2xl bg-white p-5 shadow-sm" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700">
        Không thể tải dữ liệu tổng quan: {error instanceof Error ? error.message : 'Lỗi kết nối'}
      </div>
    );
  }

  const latest = data.latest;
  const breakdown = data.breakdown;
  const kwhChartData = data.monthlyTrend.map((point) => ({
    label: point.label,
    ...point.kwhByUnit,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Tổng quan Tòa nhà
          </h1>
          <p className="mt-1 text-sm text-slate-500">

          </p>
        </div>

        {data.monthlyTrend.length > 0 && latest && (
          <select
            value={`${latest.year}-${latest.month}`}
            onChange={(e) => {
              const [y, m] = e.target.value.split('-').map(Number);
              setSelectedPeriod({ year: y, month: m });
            }}
            className="min-h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 shadow-sm"
          >
            {[...data.monthlyTrend].reverse().map((m) => (
              <option key={m.label} value={`${m.year}-${m.month}`}>
                Kỳ {m.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 4 Interactive Building KPI Cards (NO personal expenses here) */}
      {latest && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => setDrilldown('income')}
            className="group rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Tổng thu tòa nhà ({latest.label})
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ArrowUpRight className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-emerald-700 tabular-nums">
              {formatVnd(latest.totalBuildingIncome)}
            </p>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Đã thực thu: {formatVnd(latest.unitPaidRevenue)}</span>
              <span className="inline-flex items-center font-semibold text-emerald-600 group-hover:translate-x-0.5 transition">
                Chi tiết <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setDrilldown('expense')}
            className="group rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Tổng chi tòa nhà ({latest.label})
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <ArrowDownRight className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-rose-600 tabular-nums">
              {formatVnd(latest.totalBuildingExpense)}
            </p>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>EVN, nước, cố định & sửa chữa</span>
              <span className="inline-flex items-center font-semibold text-rose-600 group-hover:translate-x-0.5 transition">
                Chi tiết <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setDrilldown('utility')}
            className={`group rounded-2xl border p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${latest.totalUtilityDiff < 0
              ? 'border-rose-200 bg-rose-50/60 hover:border-rose-400'
              : 'border-emerald-200 bg-emerald-50/50 hover:border-emerald-400'
              }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-slate-600 uppercase">
                Điện & Nước ({latest.label})
              </span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${latest.totalUtilityDiff < 0
                  ? 'bg-rose-100 text-rose-600'
                  : 'bg-emerald-100 text-emerald-600'
                  }`}
              >
                {latest.totalUtilityDiff < 0 ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <Zap className="h-5 w-5" />
                )}
              </span>
            </div>
            <p
              className={`mt-3 text-2xl font-extrabold tabular-nums ${latest.totalUtilityDiff < 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
            >
              {latest.totalUtilityDiff > 0 ? '+' : ''}
              {formatVnd(latest.totalUtilityDiff)}
            </p>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
              <span>
                Điện: {latest.electricDiff > 0 ? '+' : ''}
                {formatVnd(latest.electricDiff)}
              </span>
              <span className="inline-flex items-center font-semibold text-slate-800 group-hover:translate-x-0.5 transition">
                Đối soát <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Lãi ròng tòa nhà ({latest.label})
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Building2 className="h-5 w-5" />
              </span>
            </div>
            <p
              className={`mt-3 text-2xl font-extrabold tabular-nums ${latest.buildingNetProfit >= 0 ? 'text-indigo-700' : 'text-rose-600'
                }`}
            >
              {formatVnd(latest.buildingNetProfit)}
            </p>
            <p className="mt-2 text-xs text-slate-500">Tổng thu nhà − Tổng chi nhà</p>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-800">
              So sánh Thu — Chi — Lãi ròng Tòa nhà theo tháng
            </h2>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) => `${Math.round(v / 1000000)}tr`}
                />
                <Tooltip
                  formatter={(value: number) => formatVnd(value)}
                  contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0' }}
                />
                <Legend />
                <Bar dataKey="totalBuildingIncome" name="Tổng thu" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="totalBuildingExpense" name="Tổng chi" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="buildingNetProfit" name="Lãi ròng" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-bold text-slate-800">
              Biến động điện tiêu thụ (kWh) theo từng tầng
            </h2>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={kwhChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} unit=" kWh" />
                <Tooltip
                  formatter={(value: number) => `${formatNumber(value)} kWh`}
                  contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0' }}
                />
                <Legend />
                {data.unitNames.map((name, idx) => (
                  <Line
                    key={name}
                    type="monotone"
                    dataKey={name}
                    stroke={UNIT_LINE_COLORS[idx % UNIT_LINE_COLORS.length]}
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Building-only Monthly Comparison Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-800">
            Bảng so sánh Tòa nhà qua các tháng
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Kỳ</th>
                <th className="px-4 py-3 text-right">Thu các tầng</th>
                <th className="px-4 py-3 text-right">Tổng thu nhà</th>
                <th className="px-4 py-3 text-right">Tổng chi nhà</th>
                <th className="px-4 py-3 text-right">Lãi ròng nhà</th>
                <th className="px-4 py-3 text-right">Chênh lệch Đ/N</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {data.monthlyTrend.map((row) => (
                <tr
                  key={row.label}
                  onClick={() => setSelectedPeriod({ year: row.year, month: row.month })}
                  className="cursor-pointer hover:bg-indigo-50/40"
                >
                  <td className="px-4 py-3 font-semibold text-slate-800">{row.label}</td>
                  <td className="px-4 py-3 text-right text-slate-700">
                    {formatVnd(row.unitRevenue)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-700">
                    {formatVnd(row.totalBuildingIncome)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-rose-600">
                    {formatVnd(row.totalBuildingExpense)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-indigo-700">
                    {formatVnd(row.buildingNetProfit)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-semibold ${row.totalUtilityDiff < 0 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                  >
                    {row.totalUtilityDiff > 0 ? '+' : ''}
                    {formatVnd(row.totalUtilityDiff)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drill-down Drawer when clicking Income / Expense / Utility KPI */}
      {drilldown && breakdown && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {drilldown === 'income' &&
                    `Chi tiết Tổng Thu — Tháng ${breakdown.month}/${breakdown.year}`}
                  {drilldown === 'expense' &&
                    `Chi tiết Tổng Chi — Tháng ${breakdown.month}/${breakdown.year}`}
                  {drilldown === 'utility' &&
                    `Chi tiết Chênh lệch Điện Nước — Tháng ${breakdown.month}/${breakdown.year}`}
                </h3>
                <p className="text-xs text-slate-500">Dữ liệu tự động tổng hợp từ sổ Tòa nhà</p>
              </div>
              <button
                type="button"
                onClick={() => setDrilldown(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {drilldown === 'income' && (
                <div className="space-y-3">
                  {breakdown.incomeItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 p-3.5 text-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{item.source}</span>
                        <span className="font-extrabold text-emerald-700 tabular-nums">
                          {formatVnd(item.amount)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{item.title}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${item.rentPaid
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                            }`}
                        >
                          Tiền nhà: {item.rentPaid ? 'Đã thu' : 'Chưa thu'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${item.utilityPaid
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                            }`}
                        >
                          Điện nước: {item.utilityPaid ? 'Đã thu' : 'Chưa thu'}
                        </span>
                        <span className="ml-auto font-semibold text-slate-600 tabular-nums">
                          Thực thu: {formatVnd(item.paidAmount)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {drilldown === 'expense' && (
                <div className="space-y-3">
                  {breakdown.expenseItems.length === 0 && (
                    <p className="py-10 text-center text-sm text-slate-400">
                      Không có khoản chi tòa nhà nào trong kỳ này.
                    </p>
                  )}
                  {breakdown.expenseItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-sm"
                    >
                      <div>
                        <p className="font-bold text-slate-800">{item.title}</p>
                        <p className="text-xs text-slate-500">
                          {item.source} · {item.category}
                        </p>
                      </div>
                      <span className="font-extrabold text-rose-600 tabular-nums">
                        -{formatVnd(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {drilldown === 'utility' && (
                <div className="space-y-3">
                  {breakdown.utilityReconciliation.map((row) => (
                    <div
                      key={row.key}
                      className={`rounded-xl border p-4 text-sm ${row.key === 'total'
                        ? 'border-indigo-200 bg-indigo-50/50'
                        : 'border-slate-200 bg-white'
                        }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{row.label}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${row.status === 'DEFICIT'
                            ? 'bg-rose-100 text-rose-700'
                            : row.status === 'SURPLUS'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-100 text-slate-700'
                            }`}
                        >
                          {row.statusLabel}
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs tabular-nums">
                        <div>
                          <p className="text-slate-400">Thu từ tầng</p>
                          <p className="font-semibold text-slate-800">{formatVnd(row.collected)}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Hóa đơn thực</p>
                          <p className="font-semibold text-slate-800">{formatVnd(row.actual)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-slate-400">Chênh lệch</p>
                          <p
                            className={`font-extrabold ${row.difference < 0 ? 'text-rose-600' : 'text-emerald-600'
                              }`}
                          >
                            {row.difference > 0 ? '+' : ''}
                            {formatVnd(row.difference)} ({row.diffPercent}%)
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

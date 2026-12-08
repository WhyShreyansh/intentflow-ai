import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Download, Search, ArrowUpDown, CheckCircle2, FileText } from 'lucide-react';
import { api } from '../services/api';
import { GeneratedReport } from '../types';
import { Button, Card } from './ui/Primitives';

interface ResultViewerProps {
  summary?: Record<string, unknown>;
  records?: Record<string, unknown>[];
  report?: GeneratedReport | null;
  resultSummary?: string | null;
}

export function ResultViewer({ summary, records = [], report, resultSummary }: ResultViewerProps) {
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const columns = useMemo(() => {
    if (!records.length) return [];
    return Object.keys(records[0]);
  }, [records]);

  const filtered = useMemo(() => {
    let rows = records;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((r) =>
        Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q))
      );
    }
    if (sortField) {
      rows = [...rows].sort((a, b) => {
        const av = a[sortField];
        const bv = b[sortField];
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortAsc ? av - bv : bv - av;
        }
        return sortAsc
          ? String(av ?? '').localeCompare(String(bv ?? ''))
          : String(bv ?? '').localeCompare(String(av ?? ''));
      });
    }
    return rows;
  }, [records, search, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  // Detect chartable numeric metric
  const chartConfig = useMemo(() => {
    if (!records.length) return null;
    const labelCol = columns.find((c) => ['productName', 'name', 'orderNumber', 'transactionId', 'customer'].includes(c)) || columns[0];
    const valueCol = columns.find((c) => ['unitsSold', 'revenue', 'amount', 'totalAmount', 'daysPending', 'totalSpent'].includes(c));
    if (!labelCol || !valueCol) return null;
    return {
      labelCol,
      valueCol,
      data: records.slice(0, 10).map((r) => ({
        name: String(r[labelCol] ?? '').slice(0, 18),
        value: Number(r[valueCol] ?? 0),
      })),
    };
  }, [records, columns]);

  const handleDownloadReport = async (rep: GeneratedReport) => {
    const res = await api.get(`/reports/${rep.id}/download`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', rep.fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {resultSummary && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm text-emerald-200">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{resultSummary}</span>
          </div>
          {report && (
            <Button size="sm" onClick={() => handleDownloadReport(report)}>
              <Download className="w-3.5 h-3.5" />
              Download {report.format.toUpperCase()} ({report.fileName})
            </Button>
          )}
        </div>
      )}

      {summary && Object.keys(summary).length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(summary)
            .filter(([, v]) => typeof v !== 'object')
            .slice(0, 8)
            .map(([k, v]) => (
              <Card key={k} className="p-3.5">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  {k.replace(/([A-Z])/g, ' $1')}
                </div>
                <div className="text-base font-semibold text-slate-100 mt-1 truncate">
                  {typeof v === 'number' && k.toLowerCase().includes('amount') || k.toLowerCase().includes('revenue')
                    ? `$${Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : String(v)}
                </div>
              </Card>
            ))}
        </div>
      )}

      {chartConfig && chartConfig.data.length > 0 && (
        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-3">
            Visual Comparison ({chartConfig.valueCol.replace(/([A-Z])/g, ' $1')})
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartConfig.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f131c',
                    borderColor: '#1f293d',
                    borderRadius: '8px',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="value" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {records.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-[#1f293d]">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <FileText className="w-4 h-4 text-indigo-400" />
              Verified Query Results ({filtered.length})
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search results..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#090b10] border border-[#1f293d] text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#151b28] text-slate-400 uppercase tracking-wider">
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col}
                      onClick={() => {
                        if (sortField === col) setSortAsc(!sortAsc);
                        else {
                          setSortField(col);
                          setSortAsc(true);
                        }
                      }}
                      className="px-4 py-3 font-medium cursor-pointer hover:text-slate-200 whitespace-nowrap"
                    >
                      <span className="inline-flex items-center gap-1">
                        {col.replace(/([A-Z])/g, ' $1')}
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f293d]">
                {paged.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#151b28]/60 transition-colors">
                    {columns.map((col) => (
                      <td key={col} className="px-4 py-3 text-slate-200 whitespace-nowrap">
                        {typeof row[col] === 'number' &&
                        ['price', 'revenue', 'amount', 'totalAmount', 'totalSpent'].includes(col)
                          ? `$${Number(row[col]).toFixed(2)}`
                          : String(row[col] ?? '-')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-[#1f293d] text-xs text-slate-400">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      ) : (
        <Card className="p-6 text-center text-sm text-slate-400">
          No tabular records returned for this execution.
        </Card>
      )}
    </div>
  );
}

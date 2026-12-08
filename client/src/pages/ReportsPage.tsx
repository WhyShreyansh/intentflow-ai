import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, Download } from 'lucide-react';
import { api } from '../services/api';
import { GeneratedReport } from '../types';
import { Button, Card } from '../components/ui/Primitives';

export function ReportsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => (await api.get('/reports')).data,
  });

  const handleDownload = async (rep: GeneratedReport) => {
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <FileText className="w-6 h-6 text-indigo-400" />
          Generated Reports
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Download verified PDF and CSV reports created from live workflow executions.
        </p>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6 text-sm text-slate-400">Loading reports...</div>
        ) : (data?.reports || []).length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No reports generated yet. Run a command in the Intent Center like "Find the five worst-performing products this month and generate a PDF report."
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#151b28] text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-medium">Title</th>
                  <th className="px-4 py-3 font-medium">Format</th>
                  <th className="px-4 py-3 font-medium">Records</th>
                  <th className="px-4 py-3 font-medium">Created By</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium text-right">Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f293d]">
                {(data?.reports || []).map((rep: GeneratedReport) => (
                  <tr key={rep.id} className="hover:bg-[#151b28]/60">
                    <td className="px-4 py-3 font-medium text-slate-200">{rep.title}</td>
                    <td className="px-4 py-3 uppercase font-mono text-indigo-400">{rep.format}</td>
                    <td className="px-4 py-3 text-slate-300">{rep.recordCount}</td>
                    <td className="px-4 py-3 text-slate-400">{rep.createdBy?.name || '-'}</td>
                    <td className="px-4 py-3 text-slate-400">{new Date(rep.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => handleDownload(rep)}>
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

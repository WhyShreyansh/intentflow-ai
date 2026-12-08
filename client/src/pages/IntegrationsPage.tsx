import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plug, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { Button, Card, StatusBadge } from '../components/ui/Primitives';

export function IntegrationsPage() {
  const { hasPermission } = useAuth();
  const { data, refetch, isLoading } = useQuery({
    queryKey: ['integrations'],
    queryFn: async () => (await api.get('/integrations')).data,
  });

  const toggleIntegration = async (id: string, currentStatus: string) => {
    const next = currentStatus === 'connected' ? 'disconnected' : 'connected';
    await api.patch(`/integrations/${id}`, { status: next });
    refetch();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <Plug className="w-6 h-6 text-indigo-400" />
          Integrations
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Self-contained PostgreSQL operational store and modular service connectors.
        </p>
      </div>

      {isLoading ? (
        <div className="text-sm text-slate-400">Loading integrations...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.integrations || []).map((item: any) => (
            <Card key={item.id} className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase text-indigo-400">{item.category}</span>
                  <StatusBadge status={item.status} />
                </div>
                <h3 className="text-sm font-semibold text-white">{item.name}</h3>
                <p className="text-xs text-slate-400">{item.description}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#1f293d]">
                <span className="text-[11px] text-slate-500">
                  {item.lastSyncAt ? `Synced ${new Date(item.lastSyncAt).toLocaleDateString()}` : 'Not synced'}
                </span>
                {hasPermission('integrations:manage') && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => toggleIntegration(item.id, item.status)}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {item.status === 'connected' ? 'Disconnect' : 'Connect'}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

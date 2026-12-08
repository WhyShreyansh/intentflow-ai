import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Settings, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { Card } from '../components/ui/Primitives';

export function SettingsPage() {
  const { user, hasPermission } = useAuth();
  const canManageUsers = hasPermission('users:manage');

  const { data: rolesData } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: async () => (await api.get('/admin/roles')).data,
  });

  const { data: usersData, refetch: refetchUsers } = useQuery({
    queryKey: ['admin-users'],
    enabled: canManageUsers,
    queryFn: async () => (await api.get('/admin/users')).data,
  });

  const handleRoleChange = async (userId: string, roleId: string) => {
    await api.patch(`/admin/users/${userId}`, { roleId });
    refetchUsers();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-indigo-400" />
          User Permissions & Security Settings
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Backend-enforced Role-Based Access Control (RBAC) across every allowlisted action.
        </p>
      </div>

      {/* Current User Profile */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-indigo-400" />
          <div>
            <div className="text-sm font-semibold text-white">
              {user?.name} ({user?.email})
            </div>
            <div className="text-xs text-indigo-400">Active Role: {user?.role}</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 pt-2">
          {user?.permissions.map((p) => (
            <span
              key={p}
              className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#090b10] border border-[#1f293d] text-slate-300"
            >
              {p}
            </span>
          ))}
        </div>
      </Card>

      {/* Role Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(rolesData?.roles || []).map((r: any) => (
          <Card key={r.id} className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">{r.name}</h3>
              <span className="text-xs text-slate-400">{r.userCount} user(s)</span>
            </div>
            <p className="text-xs text-slate-400">{r.description}</p>
            <div className="flex flex-wrap gap-1 pt-1">
              {r.permissions.map((perm: string) => (
                <span key={perm} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-300">
                  {perm}
                </span>
              ))}
            </div>
          </Card>
        ))}
      </div>

      {/* User Role Management (Admin only) */}
      {canManageUsers && (
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1f293d] text-sm font-semibold text-white">
            User Account Management
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#151b28] text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f293d]">
                {(usersData?.users || []).map((u: any) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 text-slate-200 font-medium">{u.name}</td>
                    <td className="px-4 py-3 text-slate-400">{u.email}</td>
                    <td className="px-4 py-3">
                      <select
                        value={u.roleId}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="px-2.5 py-1 rounded bg-[#090b10] border border-[#1f293d] text-slate-200"
                      >
                        {(rolesData?.roles || []).map((r: any) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { ShieldAlert, Users, Megaphone, Send, CheckCircle2, XCircle } from 'lucide-react';
import api from '../services/api';

export default function AdminPortal() {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ totalCampaigns: 0, totalMessages: 0 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/overview');
      if (res.data.success) {
        setUsers(res.data.users);
        setStats({
          totalCampaigns: res.data.totalCampaigns,
          totalMessages: res.data.totalMessages
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const toggleUserStatus = async (user) => {
    try {
      const res = await api.patch(`/admin/users/${user._id}/status`, {
        isActive: !user.isActive
      });
      if (res.data.success) {
        setUsers(users.map(u => u._id === user._id ? { ...u, isActive: !u.isActive } : u));
      }
    } catch (e) {
      alert('Error updating user');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
            <ShieldAlert className="w-5 h-5" />
          </span>
          <h2 className="text-xl font-bold text-slate-900">Super Admin Portal</h2>
        </div>
        <p className="text-xs text-slate-500 mt-0.5">
          Platform-wide user management, tenant status governance and system observability.
        </p>
      </div>

      {/* Global Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500">Total Registered Tenants</span>
          <p className="text-2xl font-bold text-slate-800 mt-1">{users.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500">Global Campaigns Launched</span>
          <p className="text-2xl font-bold text-slate-800 mt-1">{stats.totalCampaigns}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500">Total Messages Processed</span>
          <p className="text-2xl font-bold text-slate-800 mt-1">{stats.totalMessages}</p>
        </div>
      </div>

      {/* Users table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <h3 className="text-xs font-bold text-slate-800">Platform Tenants</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
              <tr>
                <th className="p-3.5 font-semibold">User</th>
                <th className="p-3.5 font-semibold">Email</th>
                <th className="p-3.5 font-semibold">Role</th>
                <th className="p-3.5 font-semibold">Status</th>
                <th className="p-3.5 font-semibold">Registered</th>
                <th className="p-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map(u => (
                <tr key={u._id} className="hover:bg-slate-50">
                  <td className="p-3.5 font-semibold text-slate-900">{u.name}</td>
                  <td className="p-3.5 text-slate-600">{u.email}</td>
                  <td className="p-3.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      u.role === 'super_admin' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                      u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {u.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="p-3.5 text-slate-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="p-3.5 text-right">
                    <button
                      onClick={() => toggleUserStatus(u)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                        u.isActive ? 'bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { History, Filter, Download, CheckCheck, Eye, AlertCircle, Clock } from 'lucide-react';
import api from '../services/api';

export default function HistoryTab({ campaigns }) {
  const [messages, setMessages] = useState([]);
  const [campaignId, setCampaignId] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadMessages();
  }, [campaignId, status]);

  const loadMessages = async () => {
    setLoading(true);
    try {
      const res = await api.get('/messages', {
        params: { campaignId: campaignId || undefined, status: status || undefined }
      });
      if (res.data.success) {
        setMessages(res.data.messages || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = () => {
    if (messages.length === 0) return;
    const headers = ['Recipient Phone', 'Contact Name', 'Campaign', 'Status', 'Sent At', 'Content'];
    const rows = messages.map(m => [
      `"${m.recipientPhone}"`,
      `"${m.contactId?.name || ''}"`,
      `"${m.campaignId?.name || ''}"`,
      `"${m.status}"`,
      `"${m.sentAt ? new Date(m.sentAt).toLocaleString() : ''}"`,
      `"${m.content?.replace(/"/g, '""') || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `whatsapp_campaign_report_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Message Dispatch & Delivery History</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit-grade dispatch ledger tracking API-accepted, delivered, read and customer replies.
          </p>
        </div>
        <button
          onClick={exportCSV}
          disabled={messages.length === 0}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold text-xs hover:bg-slate-50 shadow-xs flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5 text-slate-600" /> Export CSV Report
        </button>
      </div>

      {/* Filter row */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3">
        <select
          value={campaignId}
          onChange={(e) => setCampaignId(e.target.value)}
          className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700"
        >
          <option value="">All Campaigns</option>
          {campaigns.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700"
        >
          <option value="">All Statuses</option>
          <option value="sent">Sent</option>
          <option value="delivered">Delivered</option>
          <option value="read">Read</option>
          <option value="failed">Failed</option>
          <option value="replied">Customer Replied</option>
        </select>
      </div>

      {/* Messages Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
              <tr>
                <th className="p-3.5 font-semibold">Recipient</th>
                <th className="p-3.5 font-semibold">Campaign</th>
                <th className="p-3.5 font-semibold">Message Preview</th>
                <th className="p-3.5 font-semibold">Timestamp</th>
                <th className="p-3.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {messages.length > 0 ? (
                messages.map(m => (
                  <tr key={m._id} className="hover:bg-slate-50">
                    <td className="p-3.5">
                      <p className="font-semibold text-slate-900">{m.contactId?.name || 'Contact'}</p>
                      <p className="font-mono text-[11px] text-slate-500">{m.recipientPhone}</p>
                    </td>
                    <td className="p-3.5 text-slate-700 font-medium">{m.campaignId?.name || 'Manual'}</td>
                    <td className="p-3.5 max-w-xs text-slate-600 truncate">{m.content}</td>
                    <td className="p-3.5 text-slate-400 text-[11px]">
                      {m.sentAt ? new Date(m.sentAt).toLocaleString() : 'Queued'}
                    </td>
                    <td className="p-3.5">
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                        m.status === 'read' ? 'bg-teal-100 text-teal-800' :
                        m.status === 'delivered' ? 'bg-indigo-100 text-indigo-800' :
                        m.status === 'sent' ? 'bg-emerald-100 text-emerald-800' :
                        m.status === 'failed' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {m.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="p-8 text-center text-slate-400 text-xs">
                    {loading ? 'Loading message records...' : 'No messages found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

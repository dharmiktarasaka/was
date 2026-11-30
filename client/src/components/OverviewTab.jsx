import React from 'react';
import { 
  Users, 
  Megaphone, 
  Send, 
  CheckCheck, 
  Eye, 
  AlertCircle, 
  MessageSquare, 
  Clock, 
  ArrowUpRight,
  TrendingUp,
  Sparkles
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import LiveCampaignTracker from './LiveCampaignTracker';

export default function OverviewTab({ stats, campaigns, liveEvents, dailyTrends, recentActivity, onRefresh, onNavigate }) {
  const cards = [
    { label: 'Total Contacts', value: stats.totalContacts || 0, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Active Campaigns', value: stats.totalCampaigns || 0, icon: Megaphone, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Messages Sent', value: stats.sentCount || 0, icon: Send, color: 'text-sky-600', bg: 'bg-sky-50' },
    { label: 'Delivered', value: stats.deliveredCount || 0, icon: CheckCheck, color: 'text-emerald-600', bg: 'bg-emerald-50', sub: `${stats.deliveryRate || 0}% rate` },
    { label: 'Messages Read', value: stats.readCount || 0, icon: Eye, color: 'text-teal-600', bg: 'bg-teal-50', sub: `${stats.readRate || 0}% read` },
    { label: 'Replies Received', value: stats.replyCount || 0, icon: MessageSquare, color: 'text-purple-600', bg: 'bg-purple-50', sub: `${stats.replyRate || 0}% reply` },
    { label: 'Scheduled Follow-Ups', value: stats.scheduledFollowUps || 0, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Failed Messages', value: stats.failedCount || 0, icon: AlertCircle, color: 'text-rose-600', bg: 'bg-rose-50' }
  ];

  const chartData = (dailyTrends && dailyTrends.length > 0) ? dailyTrends.map(d => ({
    name: d._id?.slice(5),
    sent: d.sent,
    delivered: d.delivered,
    replies: d.replies
  })) : [
    { name: 'Mon', sent: 12, delivered: 12, replies: 3 },
    { name: 'Tue', sent: 28, delivered: 27, replies: 7 },
    { name: 'Wed', sent: 45, delivered: 44, replies: 12 },
    { name: 'Thu', sent: 32, delivered: 31, replies: 8 },
    { name: 'Fri', sent: 64, delivered: 62, replies: 19 },
    { name: 'Sat', sent: 50, delivered: 49, replies: 14 },
    { name: 'Sun', sent: 75, delivered: 73, replies: 22 },
  ];

  return (
    <div className="space-y-6">
      {/* Live Active Campaign Tracker Monitor */}
      <LiveCampaignTracker 
        campaigns={campaigns} 
        liveEvents={liveEvents} 
        onRefresh={onRefresh} 
        onNavigate={onNavigate} 
      />

      {/* Quick Action Banner */}
      <div className="bg-gradient-to-r from-brand-wadark to-brand-wa rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-semibold tracking-wide uppercase mb-2">
            <Sparkles className="w-3.5 h-3.5" /> AI Engine Ready
          </span>
          <h2 className="text-xl font-bold">Launch a personalized WhatsApp Campaign in minutes</h2>
          <p className="text-emerald-50 text-xs mt-1 max-w-xl">
            Upload your contacts Excel, let Google Gemini write tailored marketing copy, and automated multi-day follow-ups will run 24/7 on the backend.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button 
            onClick={() => onNavigate('upload')}
            className="px-4 py-2.5 rounded-xl bg-white text-slate-900 font-semibold text-xs hover:bg-slate-50 transition-all shadow-sm"
          >
            Upload Excel Contacts
          </button>
          <button 
            onClick={() => onNavigate('campaigns')}
            className="px-4 py-2.5 rounded-xl bg-slate-900/40 text-white font-semibold text-xs hover:bg-slate-900/60 transition-all backdrop-blur-xs"
          >
            Create Campaign
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map((c, i) => {
          const Icon = c.icon;
          return (
            <div key={i} className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs hover:shadow-sm transition-all">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{c.label}</span>
                <div className={`w-8 h-8 rounded-lg ${c.bg} flex items-center justify-center ${c.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-800">{c.value}</span>
                {c.sub && (
                  <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                    {c.sub}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts & Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Outreach & Engagement Trends</h3>
              <p className="text-xs text-slate-500">Daily message dispatch and response performance</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-brand-wa"></span>Sent</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>Delivered</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>Replies</div>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#25D366" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#25D366" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorDeliv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  labelStyle={{ fontWeight: 600, color: '#1e293b' }}
                />
                <Area type="monotone" dataKey="sent" stroke="#25D366" strokeWidth={2} fillOpacity={1} fill="url(#colorSent)" />
                <Area type="monotone" dataKey="delivered" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorDeliv)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity List */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-800 text-sm">Recent Dispatch Log</h3>
            <button onClick={() => onNavigate('history')} className="text-xs text-brand-600 hover:underline font-medium">View all</button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto max-h-64">
            {recentActivity && recentActivity.length > 0 ? (
              recentActivity.map((act) => (
                <div key={act._id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-800">{act.contactId?.name || act.recipientPhone}</p>
                    <p className="text-[11px] text-slate-400 truncate max-w-[140px]">{act.content}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                    act.status === 'read' ? 'bg-teal-100 text-teal-700' :
                    act.status === 'delivered' ? 'bg-indigo-100 text-indigo-700' :
                    act.status === 'sent' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {act.status}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-slate-400 text-xs">
                No recent activity recorded yet.<br/>Upload contacts to start.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { 
  Radio, 
  Send, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Pause, 
  Play, 
  Sparkles, 
  CheckCheck, 
  ShieldCheck, 
  TrendingUp, 
  ArrowUpRight,
  RefreshCw,
  Zap
} from 'lucide-react';
import api from '../services/api';

export default function LiveCampaignTracker({ 
  campaigns = [], 
  liveEvents = [], 
  onRefresh, 
  onNavigate 
}) {
  // Find any active/running campaign, or the most recent running/completed campaign
  const runningCampaigns = campaigns.filter(c => c.status === 'running');
  const activeCampaign = runningCampaigns.length > 0 
    ? runningCampaigns[0] 
    : campaigns.find(c => c.status === 'completed' && c.sentCount > 0);

  const [toggling, setToggling] = useState(false);
  const [dbMessages, setDbMessages] = useState([]);

  const isRunning = activeCampaign?.status === 'running';
  const totalContacts = activeCampaign?.eligibleContacts || activeCampaign?.totalContacts || 0;
  const sentCount = activeCampaign?.sentCount || 0;
  const failedCount = activeCampaign?.failedCount || 0;
  const processed = sentCount + failedCount;
  const progressPercent = totalContacts > 0 ? Math.min(100, Math.round((processed / totalContacts) * 100)) : (isRunning ? 15 : 100);
  const remainingCount = Math.max(0, totalContacts - processed);
  const estimatedSecondsLeft = remainingCount * (activeCampaign?.delayBetweenMessagesSec || 2);

  // Auto-poll campaign status while running so progress and metrics never freeze
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      if (onRefresh) onRefresh();
    }, 2000);
    return () => clearInterval(timer);
  }, [isRunning, onRefresh]);

  // Fetch real delivered messages from database so Live Feed is always accurate
  useEffect(() => {
    let isMounted = true;
    const fetchRecent = async () => {
      if (!activeCampaign?._id) return;
      try {
        const res = await api.get(`/messages?campaignId=${activeCampaign._id}&limit=5`);
        if (isMounted && res.data?.messages) {
          setDbMessages(res.data.messages);
        }
      } catch (e) {
        // ignore
      }
    };
    fetchRecent();
    const interval = setInterval(fetchRecent, 2500);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [activeCampaign?._id, sentCount]);

  if (!activeCampaign) {
    return null;
  }

  // Filter live events for this campaign & merge with database message records
  const campaignLiveEvents = liveEvents.filter(e => String(e.campaignId) === String(activeCampaign._id));
  const formattedDbEvents = dbMessages.map(m => ({
    messageId: m._id,
    campaignId: m.campaignId?._id || m.campaignId,
    contactId: m.contactId?._id || m.contactId,
    contactName: m.contactId?.name || 'Contact',
    recipientPhone: m.recipientPhone,
    status: m.status,
    timestamp: m.sentAt || m.createdAt
  }));

  const combinedMap = new Map();
  campaignLiveEvents.forEach(e => combinedMap.set(String(e.messageId), e));
  formattedDbEvents.forEach(e => {
    if (!combinedMap.has(String(e.messageId))) {
      combinedMap.set(String(e.messageId), e);
    }
  });
  const recentEvents = Array.from(combinedMap.values()).slice(0, 5);

  const handlePause = async () => {
    setToggling(true);
    try {
      await api.post(`/campaigns/${activeCampaign._id}/pause`);
      if (onRefresh) onRefresh();
    } catch (e) {
      alert(e.response?.data?.message || 'Error pausing campaign');
    } finally {
      setToggling(false);
    }
  };

  const handleResume = async () => {
    setToggling(true);
    try {
      await api.post(`/campaigns/${activeCampaign._id}/resume`);
      if (onRefresh) onRefresh();
    } catch (e) {
      alert(e.response?.data?.message || 'Error resuming campaign');
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-6 text-white shadow-xl relative overflow-hidden transition-all animate-fadeIn">
      {/* Background Ambient Glow */}
      <div className="absolute -top-24 -right-24 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80 relative z-10">
        <div className="flex items-center gap-3">
          <div className="relative flex h-3.5 w-3.5">
            {isRunning && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            )}
            <span className={`relative inline-flex rounded-full h-3.5 w-3.5 ${isRunning ? 'bg-emerald-500' : 'bg-emerald-400'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                {isRunning ? 'Live Campaign Dispatch in Progress' : 'Campaign Outreach Completed'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-semibold text-slate-300 border border-slate-700">
                {activeCampaign.name}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Topic: <strong className="text-slate-200">{activeCampaign.topic}</strong>
              {activeCampaign.targetAudience && ` • Audience: ${activeCampaign.targetAudience}`}
            </p>
          </div>
        </div>

        {/* Right Status Controls */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/90 border border-slate-700/80 text-[11px] text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Anti-Ban Safe Pacing ({activeCampaign.delayBetweenMessagesSec || 2}s delay)</span>
          </div>

          {isRunning ? (
            <div className="flex items-center gap-2">
              {remainingCount > 0 && (
                <button
                  onClick={handleResume}
                  disabled={toggling}
                  title="Force resume sequential automated dispatch"
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  {toggling ? 'Dispatching...' : 'Dispatch Next'}
                </button>
              )}
              <button
                onClick={handlePause}
                disabled={toggling}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {toggling ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Pause className="w-3.5 h-3.5" />}
                Pause Outreach
              </button>
            </div>
          ) : activeCampaign.status === 'paused' ? (
            <button
              onClick={handleResume}
              disabled={toggling}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              {toggling ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              Resume Outreach
            </button>
          ) : (
            <span className="px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1">
              <CheckCheck className="w-3.5 h-3.5" /> All Dispatched
            </span>
          )}
        </div>
      </div>

      {/* Progress Bar & Real-time Metrics Grid */}
      <div className="py-5 space-y-4 relative z-10">
        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-slate-300 font-medium flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Live Outreach Progression
            </span>
            <span className="text-sm font-bold text-emerald-400">
              {progressPercent}% Complete ({sentCount} of {totalContacts} contacts)
            </span>
          </div>

          {/* Animated Glowing Progress Track */}
          <div className="w-full h-3.5 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700/80 relative">
            <div 
              className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-brand-wa rounded-full transition-all duration-500 relative overflow-hidden"
              style={{ width: `${Math.max(progressPercent, 4)}%` }}
            >
              {/* Shimmer overlay animation */}
              {isRunning && (
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer" />
              )}
            </div>
          </div>
        </div>

        {/* 4 Quick KPI Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="bg-slate-800/60 border border-slate-700/60 p-3 rounded-xl">
            <span className="text-[11px] text-slate-400 block">Total Eligible</span>
            <span className="text-lg font-bold text-white mt-0.5 block">{totalContacts}</span>
          </div>
          <div className="bg-slate-800/60 border border-slate-700/60 p-3 rounded-xl">
            <span className="text-[11px] text-emerald-400 block">✓ Dispatched to WhatsApp</span>
            <span className="text-lg font-bold text-emerald-300 mt-0.5 block">{sentCount}</span>
          </div>
          <div className="bg-slate-800/60 border border-slate-700/60 p-3 rounded-xl">
            <span className="text-[11px] text-amber-400 block">In Queue / Remaining</span>
            <span className="text-lg font-bold text-amber-300 mt-0.5 block">{remainingCount}</span>
          </div>
          <div className="bg-slate-800/60 border border-slate-700/60 p-3 rounded-xl">
            <span className="text-[11px] text-sky-400 block">
              {isRunning ? 'Est. Time Left' : 'Delivery Status'}
            </span>
            <span className="text-lg font-bold text-sky-300 mt-0.5 block">
              {isRunning ? (estimatedSecondsLeft > 60 ? `~${Math.round(estimatedSecondsLeft / 60)}m` : `~${estimatedSecondsLeft}s`) : '100% Delivered'}
            </span>
          </div>
        </div>
      </div>

      {/* Live Dispatch Stream Console (Real-time feed) */}
      <div className="bg-slate-950/70 rounded-xl border border-slate-800/80 p-3.5 space-y-2 relative z-10">
        <div className="flex items-center justify-between text-[11px] pb-2 border-b border-slate-800/60">
          <span className="font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            Live Dispatch Stream (Real-Time Feed)
          </span>
          <span className="text-slate-500 font-mono text-[10px]">
            {isRunning ? '● Listening for WhatsApp delivery confirmations...' : '✓ Batch sending finished'}
          </span>
        </div>

        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
          {recentEvents.length > 0 ? (
            recentEvents.map((evt, idx) => (
              <div 
                key={evt.messageId || idx}
                className="flex items-center justify-between py-1 px-2.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs animate-fadeIn"
              >
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span className="font-semibold text-slate-200">{evt.contactName}</span>
                  <span className="text-[11px] font-mono text-slate-400">({evt.recipientPhone})</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-500 font-mono">
                    {evt.timestamp ? new Date(evt.timestamp).toLocaleTimeString() : 'Just now'}
                  </span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider ${
                    evt.status === 'sent' 
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : evt.status === 'sending'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  }`}>
                    {evt.status === 'sent' ? '✓ Sent' : evt.status === 'sending' ? 'Sending...' : '✕ Failed'}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-4 text-xs text-slate-400 flex items-center justify-center gap-2">
              <Clock className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
              <span>
                {isRunning 
                  ? 'Background worker is actively dispatching messages with anti-ban delay...' 
                  : 'Outreach campaign processed successfully.'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
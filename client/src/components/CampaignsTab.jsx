import React, { useState } from 'react';
import { 
  Plus, 
  Megaphone, 
  Play, 
  Pause, 
  Clock, 
  CheckCircle, 
  CheckCircle2,
  AlertCircle, 
  FileSpreadsheet, 
  Sparkles,
  ChevronRight,
  TrendingUp,
  RefreshCw,
  Lock,
  Smartphone,
  RotateCcw,
  Trash2
} from 'lucide-react';
import api from '../services/api';
import LiveCampaignTracker from './LiveCampaignTracker';

export default function CampaignsTab({ campaigns, liveEvents = [], whatsappStatus, stats = {}, onRefresh, onSelectCampaign, onNavigateUpload, onNavigateAi, onNavigate }) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('Website Development Services');
  const [industry, setIndustry] = useState('Information Technology');
  const [targetAudience, setTargetAudience] = useState('Business Owners');
  const [language, setLanguage] = useState('English');
  const [delayBetweenMessagesSec, setDelayBetweenMessagesSec] = useState(3);
  const [creating, setCreating] = useState(false);
  const [launchingId, setLaunchingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const handleDeleteCampaign = async (cId, cName) => {
    if (!window.confirm(`Are you sure you want to delete campaign "${cName}"?\n\nThis will remove the campaign and its message records.`)) {
      return;
    }
    setDeletingId(cId);
    try {
      const res = await api.delete(`/campaigns/${cId}`);
      if (res.data?.success) {
        onRefresh();
      } else {
        alert(res.data?.message || 'Failed to delete campaign.');
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message || 'Failed to delete campaign.';
      alert(`Delete Notice: ${errMsg}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!name || !topic) return;

    setCreating(true);
    try {
      const res = await api.post('/campaigns', {
        name,
        topic,
        industry,
        targetAudience,
        language,
        delayBetweenMessagesSec: Number(delayBetweenMessagesSec) || 3
      });
      if (res.data.success) {
        setShowCreateModal(false);
        setName('');
        onRefresh();
      }
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to create campaign');
    } finally {
      setCreating(false);
    }
  };

  const handleLaunch = async (c, forceRetry = false) => {
    const isStep1Done = Boolean(whatsappStatus?.isConnected);
    const totalUserContacts = Number(stats?.totalContacts || 0);
    const hasContacts = (c.totalContacts || 0) > 0 || totalUserContacts > 0;
    const isStep2Done = hasContacts;
    const isStep3Done = Boolean(c.approvedMessageContent && c.approvedMessageContent.trim().length > 0);

    if (!isStep1Done) {
      alert('🔒 Step 1 Required: Please link your WhatsApp phone before launching a campaign.');
      if (onNavigate) onNavigate('whatsapp');
      return;
    }
    if (!isStep2Done) {
      alert('🔒 Step 2 Required: Please upload your Excel contacts sheet first.');
      if (onNavigateUpload) onNavigateUpload(c._id);
      return;
    }
    if (!isStep3Done) {
      alert('🔒 Step 3 Required: Please generate and approve your AI marketing message first.');
      if (onNavigateAi) onNavigateAi(c._id);
      return;
    }

    setLaunchingId(c._id);
    try {
      const res = await api.post(`/campaigns/${c._id}/launch`, { force: forceRetry });
      alert(res.data.message || 'Campaign launched! Outreach is active.');
      onRefresh();
    } catch (err) {
      alert(err.response?.data?.message || 'Error launching campaign');
    } finally {
      setLaunchingId(null);
    }
  };

  const handlePause = async (cId) => {
    try {
      await api.post(`/campaigns/${cId}/pause`);
      onRefresh();
    } catch (e) {
      alert(e.response?.data?.message || 'Error pausing campaign');
    }
  };

  const handleResume = async (cId) => {
    try {
      await api.post(`/campaigns/${cId}/resume`);
      onRefresh();
    } catch (e) {
      alert(e.response?.data?.message || 'Error resuming campaign');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Campaign Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, launch, pause and inspect multi-day automated WhatsApp outreach.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2.5 rounded-xl bg-brand-wa hover:bg-brand-wadark text-white font-semibold text-xs shadow-sm flex items-center gap-1.5 transition-all"
        >
          <Plus className="w-4 h-4" /> New Campaign
        </button>
      </div>

      {/* Live Campaign Dispatcher Monitor */}
      <LiveCampaignTracker 
        campaigns={campaigns} 
        liveEvents={liveEvents} 
        onRefresh={onRefresh} 
        onNavigate={onNavigate} 
      />

      {/* Campaigns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {campaigns.map((c) => {
          const isStep1Done = Boolean(whatsappStatus?.isConnected);
          const totalUserContacts = Number(stats?.totalContacts || 0);
          const contactCount = (c.totalContacts || 0) > 0 ? c.totalContacts : totalUserContacts;
          const isStep2Done = contactCount > 0;
          const isStep3Done = Boolean(c.approvedMessageContent && c.approvedMessageContent.trim().length > 0);
          const isLaunchReady = isStep1Done && isStep2Done && isStep3Done;
          const isRunning = c.status === 'running';
          const isPaused = c.status === 'paused';

          // Completed / Delivered State checks
          const sent = Number(c.sentCount || 0);
          const failed = Number(c.failedCount || 0);
          const isCompletedSuccess = (c.status === 'completed' && sent > 0) || 
            (sent >= contactCount && contactCount > 0 && sent > 0);
          const isFailedOutreach = c.status === 'failed' || (c.status === 'completed' && sent === 0) || (sent === 0 && failed > 0);

          return (
            <div key={c._id} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
              <div className="p-5 border-b border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                    isRunning ? 'bg-emerald-100 text-emerald-800 animate-pulse' :
                    isPaused ? 'bg-amber-100 text-amber-800' :
                    isCompletedSuccess ? 'bg-emerald-100 text-emerald-800 border border-emerald-200/60' :
                    isFailedOutreach ? 'bg-amber-100 text-amber-800 border border-amber-200/60' :
                    c.status === 'completed' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {isCompletedSuccess ? '✓ Completed' : isFailedOutreach ? 'Needs Retry' : c.status.replace('_', ' ')}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 font-medium">{c.language}</span>
                    <button
                      onClick={() => handleDeleteCampaign(c._id, c.name)}
                      disabled={deletingId === c._id || isRunning}
                      title={isRunning ? 'Cannot delete running campaign' : 'Delete Campaign'}
                      className={`p-1 rounded-lg transition-all cursor-pointer ${
                        isRunning 
                          ? 'text-slate-300 cursor-not-allowed' 
                          : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                      }`}
                    >
                      {deletingId === c._id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-rose-500" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <h3 className="font-bold text-slate-900 text-sm">{c.name}</h3>
                <p className="text-xs text-brand-600 font-medium mt-0.5">Topic: {c.topic}</p>
                
                {/* Stats row */}
                <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-center text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Contacts</span>
                    <span className="font-bold text-slate-800">{contactCount}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Sent</span>
                    <span className="font-bold text-brand-700">{sent}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Replies</span>
                    <span className="font-bold text-purple-700">{c.replyCount || 0}</span>
                  </div>
                </div>

                {/* Approved Message preview tag */}
                <div className="mt-3">
                  {c.approvedMessageContent ? (
                    <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-100 text-[11px] text-emerald-800 truncate">
                      ✓ Approved Message Strategy Ready
                    </div>
                  ) : (
                    <div className="p-2 rounded-lg bg-amber-50/70 border border-amber-100 text-[11px] text-amber-800 flex items-center justify-between">
                      <span>No Message Approved</span>
                      <button 
                        onClick={() => onNavigateAi(c._id)} 
                        className="font-bold underline text-amber-900 hover:text-amber-950 cursor-pointer"
                      >
                        Generate AI Copy
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Bottom Bar */}
              <div className="p-3 bg-slate-50/60 flex items-center justify-between gap-2 border-t border-slate-100">
                <button
                  onClick={() => onNavigateUpload(c._id)}
                  title="Upload Excel Contacts to this campaign"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> +Excel
                </button>

                {isRunning ? (
                  <button
                    onClick={() => handlePause(c._id)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Pause className="w-3.5 h-3.5" /> Pause
                  </button>
                ) : isPaused ? (
                  <button
                    onClick={() => handleResume(c._id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Play className="w-3.5 h-3.5" /> Resume
                  </button>
                ) : isCompletedSuccess ? (
                  /* Attractive frosted/blurred completed badge so user cannot accidentally click again */
                  <div className="flex items-center gap-1.5">
                    <div 
                      title="Outreach complete: all recipient messages were successfully dispatched"
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-xs font-bold flex items-center gap-1.5 select-none shadow-xs backdrop-blur-xs cursor-default"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>✓ Completed ({sent})</span>
                    </div>
                    <button
                      onClick={() => {
                        if (confirm(`Campaign "${c.name}" is already completed.\n\nDo you want to re-dispatch messages to all contacts?`)) {
                          handleLaunch(c, true);
                        }
                      }}
                      disabled={launchingId === c._id}
                      title="Re-run campaign"
                      className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-800 text-xs font-semibold flex items-center transition-all cursor-pointer shadow-xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : isFailedOutreach ? (
                  <button
                    onClick={() => handleLaunch(c, true)}
                    disabled={launchingId === c._id}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm hover:shadow-md transition-all"
                    title="Retry dispatching to contacts"
                  >
                    {launchingId === c._id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5" />
                    )}
                    {launchingId === c._id ? 'Retrying...' : 'Retry Outreach'}
                  </button>
                ) : !isStep1Done ? (
                  <button
                    onClick={() => {
                      alert('🔒 Step 1 Required: Link your WhatsApp first before launching outreach.');
                      if (onNavigate) onNavigate('whatsapp');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Click to complete Step 1: Link WhatsApp"
                  >
                    <Smartphone className="w-3.5 h-3.5" /> Link WhatsApp
                  </button>
                ) : !isStep2Done ? (
                  <button
                    onClick={() => {
                      alert('🔒 Step 2 Required: Upload Excel contacts for this campaign first.');
                      if (onNavigateUpload) onNavigateUpload(c._id);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Click to complete Step 2: Upload Excel Contacts"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" /> Upload Excel
                  </button>
                ) : !isStep3Done ? (
                  <button
                    onClick={() => {
                      alert('🔒 Step 3 Required: Generate & approve AI copy for this campaign first.');
                      if (onNavigateAi) onNavigateAi(c._id);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Click to complete Step 3: Generate AI Copy"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Generate AI Copy
                  </button>
                ) : (
                  <button
                    onClick={() => handleLaunch(c)}
                    disabled={launchingId === c._id}
                    className="px-3.5 py-1.5 rounded-xl bg-brand-wa hover:bg-brand-wadark text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm hover:shadow-md transition-all"
                  >
                    {launchingId === c._id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                    {launchingId === c._id ? 'Launching...' : 'Launch Campaign'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Campaign Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100">
            <h3 className="text-base font-bold text-slate-900 mb-1">Create New Marketing Campaign</h3>
            <p className="text-xs text-slate-500 mb-4">Each campaign maintains its own contacts, AI templates and follow-up strategy.</p>

            <form onSubmit={handleCreateCampaign} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Campaign Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Website Marketing Campaign"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Marketing Topic *</label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Website Development, Festive Offers, Lead Gen"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Industry</label>
                <input
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. Software, E-Commerce, Healthcare, Real Estate"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Target Audience</label>
                <input
                  type="text"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  placeholder="e.g. Founders & Decision Makers"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Anti-Ban Safe Delay Between Messages
                </label>
                <select
                  value={delayBetweenMessagesSec}
                  onChange={(e) => setDelayBetweenMessagesSec(Number(e.target.value))}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-medium"
                >
                  <option value={2}>⚡ 2 Seconds (Fast Outreach)</option>
                  <option value={3}>🛡️ 3 Seconds (Recommended Pacing)</option>
                  <option value={5}>🔒 5 Seconds (Safe & Natural)</option>
                  <option value={8}>🛡️ 8 Seconds (Strict Anti-Ban)</option>
                  <option value={15}>🐢 15 Seconds (Ultra Safe Spacing)</option>
                </select>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Automatically pauses between each message to simulate real human typing and protect your WhatsApp number from bans.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2.5 rounded-xl bg-brand-wa hover:bg-brand-wadark text-white font-semibold text-xs shadow-sm"
                >
                  {creating ? 'Creating...' : 'Create Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

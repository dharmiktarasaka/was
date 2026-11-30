import React, { useState, useEffect } from 'react';
import { Clock, Plus, Trash2, CheckCircle2, ShieldCheck, AlertCircle, Save } from 'lucide-react';
import api from '../services/api';

export default function FollowUpsTab({ campaigns }) {
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [sequence, setSequence] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    if (campaigns.length > 0 && !selectedCampaignId) {
      setSelectedCampaignId(campaigns[0]._id);
    }
  }, [campaigns]);

  useEffect(() => {
    if (selectedCampaignId) {
      loadSequence(selectedCampaignId);
      loadJobs(selectedCampaignId);
    }
  }, [selectedCampaignId]);

  const loadSequence = async (cId) => {
    setLoading(true);
    try {
      const res = await api.get(`/followups/sequence/${cId}`);
      if (res.data.success && res.data.sequence) {
        setSequence(res.data.sequence);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadJobs = async (cId) => {
    try {
      const res = await api.get(`/followups/jobs?campaignId=${cId}`);
      if (res.data.success) {
        setJobs(res.data.jobs || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveSequence = async () => {
    if (!sequence) return;
    setSaving(true);
    try {
      await api.put(`/followups/sequence/${selectedCampaignId}`, {
        steps: sequence.steps,
        isActive: sequence.isActive
      });
      alert('Follow-up sequence saved successfully!');
    } catch (e) {
      alert(e.response?.data?.message || 'Error saving sequence');
    } finally {
      setSaving(false);
    }
  };

  const addStep = () => {
    if (!sequence) return;
    const newStepNumber = sequence.steps.length + 1;
    const newStep = {
      stepNumber: newStepNumber,
      title: `Follow-Up Step ${newStepNumber}`,
      delayDays: newStepNumber * 3,
      messageContent: 'Hello {{name}}, checking in regarding our earlier conversation!',
      isEnabled: true
    };
    setSequence({
      ...sequence,
      steps: [...sequence.steps, newStep]
    });
  };

  const removeStep = (index) => {
    const updated = sequence.steps.filter((_, i) => i !== index);
    setSequence({ ...sequence, steps: updated });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Automated Follow-Up Sequences</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Backend daemon checks and schedules follow-up messages automatically on Day 3, Day 7, etc., stopping instantly if a customer replies or opts out.
          </p>
        </div>
        <select
          value={selectedCampaignId}
          onChange={(e) => setSelectedCampaignId(e.target.value)}
          className="text-xs font-semibold bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-slate-800 shadow-xs"
        >
          {campaigns.map(c => (
            <option key={c._id} value={c._id}>Campaign: {c.name}</option>
          ))}
        </select>
      </div>

      {/* Safety Compliance notice */}
      <div className="p-4 rounded-xl bg-blue-50 border border-blue-100 flex items-start gap-3 text-xs text-blue-900">
        <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Autonomous Stopping Guarantee:</span> If a customer replies with any text, button click, or opt-out keyword like STOP, all subsequent automated marketing follow-up jobs are automatically terminated in the background to ensure compliance with Meta WhatsApp policies.
        </div>
      </div>

      {/* Visual Sequence Builder */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-brand-600" />
            <h3 className="text-sm font-bold text-slate-800">Sequence Timeline Builder</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={addStep}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Step
            </button>
            <button
              onClick={handleSaveSequence}
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-brand-wa hover:bg-brand-wadark text-white text-xs font-semibold shadow-xs flex items-center gap-1"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Strategy'}
            </button>
          </div>
        </div>

        {sequence?.steps && sequence.steps.map((step, idx) => (
          <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-brand-wa text-white font-bold text-xs flex items-center justify-center">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  value={step.title}
                  onChange={(e) => {
                    const steps = [...sequence.steps];
                    steps[idx].title = e.target.value;
                    setSequence({ ...sequence, steps });
                  }}
                  className="text-xs font-bold bg-transparent border-b border-dashed border-slate-300 pb-0.5 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <span>Send after:</span>
                  <input
                    type="number"
                    min="1"
                    value={step.delayDays}
                    onChange={(e) => {
                      const steps = [...sequence.steps];
                      steps[idx].delayDays = Number(e.target.value);
                      setSequence({ ...sequence, steps });
                    }}
                    className="w-14 p-1 text-center bg-white border border-slate-200 rounded font-bold"
                  />
                  <span>days</span>
                </div>

                <button
                  onClick={() => removeStep(idx)}
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <textarea
                rows={2}
                value={step.messageContent}
                onChange={(e) => {
                  const steps = [...sequence.steps];
                  steps[idx].messageContent = e.target.value;
                  setSequence({ ...sequence, steps });
                }}
                className="w-full text-xs bg-white border border-slate-200 rounded-lg p-2.5 font-mono"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Real-time Follow-Up Jobs Queue table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800">Per-Contact Scheduled Jobs In Execution</h3>
          <span className="text-[11px] text-slate-400">{jobs.length} jobs tracked</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
              <tr>
                <th className="p-3 font-semibold">Contact</th>
                <th className="p-3 font-semibold">Phone</th>
                <th className="p-3 font-semibold">Step</th>
                <th className="p-3 font-semibold">Scheduled Date</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold">Stop Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.length > 0 ? (
                jobs.map(j => (
                  <tr key={j._id} className="hover:bg-slate-50">
                    <td className="p-3 font-semibold text-slate-800">{j.contactId?.name || 'Contact'}</td>
                    <td className="p-3 font-mono text-slate-600">{j.contactId?.phone}</td>
                    <td className="p-3">Step {j.stepNumber}</td>
                    <td className="p-3 text-slate-500">{new Date(j.scheduledFor).toLocaleDateString()}</td>
                    <td className="p-3">
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                        j.status === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                        j.status === 'scheduled' ? 'bg-amber-100 text-amber-800' :
                        j.status.startsWith('stopped') ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {j.status}
                      </span>
                    </td>
                    <td className="p-3 text-[11px] text-slate-400">{j.stopReason || '—'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="p-6 text-center text-slate-400 text-xs">
                    No follow-ups currently pending. Launch a campaign with contacts to see jobs scheduled.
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

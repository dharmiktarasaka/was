import React, { useState, useEffect } from 'react';
import { 
  UploadCloud, 
  FileCheck, 
  AlertOctagon, 
  CheckCircle, 
  Copy, 
  Users, 
  ArrowRight, 
  Filter,
  Download,
  RefreshCw,
  Lock,
  Smartphone
} from 'lucide-react';
import api from '../services/api';

export default function UploadExcelTab({ campaigns = [], onImportSuccess, selectedCampaignId, whatsappStatus, onNavigate }) {
  const [file, setFile] = useState(null);
  const [campaignId, setCampaignId] = useState(selectedCampaignId || '');
  const [analyzing, setAnalyzing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [columnMapping, setColumnMapping] = useState({
    name: '',
    phone: '',
    email: '',
    company: '',
    city: ''
  });
  const [message, setMessage] = useState(null);

  // Auto-select target campaign so uploaded contacts are linked immediately
  useEffect(() => {
    if (selectedCampaignId) {
      setCampaignId(selectedCampaignId);
    } else if (!campaignId && campaigns.length > 0) {
      setCampaignId(campaigns[0]._id);
    }
  }, [selectedCampaignId, campaigns]);

  const isWhatsAppConnected = Boolean(whatsappStatus?.isConnected);

  if (!isWhatsAppConnected) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-3xl border border-amber-200/80 p-8 text-center shadow-lg">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4 border border-amber-200">
          <Lock className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold uppercase tracking-widest text-amber-700 bg-amber-100/70 px-3 py-1 rounded-full border border-amber-200">
          Step 2 Locked
        </span>
        <h2 className="text-xl font-bold text-slate-800 mt-4">Step 1 Required: Connect WhatsApp First</h2>
        <p className="text-slate-600 text-sm max-w-md mx-auto mt-2 mb-6 leading-relaxed">
          To prevent invalid contact uploads without an active sender phone, please complete <strong className="text-slate-800">Step 1: Connect WhatsApp</strong> before importing your Excel sheet.
        </p>
        <button
          onClick={() => onNavigate && onNavigate('whatsapp')}
          className="px-6 py-3 rounded-xl bg-brand-wa hover:bg-brand-wadark text-white font-bold text-sm shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
        >
          <Smartphone className="w-4 h-4" /> Go to Step 1: Connect WhatsApp <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setAnalysisResult(null);
      setMessage(null);
    }
  };

  const handleUploadAndAnalyze = async () => {
    if (!file) {
      alert('Please select an Excel or CSV file.');
      return;
    }

    setAnalyzing(true);
    setMessage(null);

    const formData = new FormData();
    formData.append('file', file);
    if (campaignId) formData.append('campaignId', campaignId);

    try {
      const res = await api.post('/contacts/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (res.data.success) {
        setAnalysisResult(res.data);
        setColumnMapping(res.data.detectedColumns);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Error uploading file' });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleMappingChange = async (newMapping) => {
    setColumnMapping(newMapping);
    if (!analysisResult?.filePath) return;

    try {
      const res = await api.post('/contacts/reanalyze', {
        filePath: analysisResult.filePath,
        columnMapping: newMapping
      });
      if (res.data.success) {
        setAnalysisResult({
          ...analysisResult,
          analysisSummary: res.data.analysisSummary,
          previewEligible: res.data.previewEligible,
          previewInvalid: res.data.previewInvalid
        });
      }
    } catch (e) {
      console.error('Re-analysis error:', e);
    }
  };

  const handleConfirmImport = async () => {
    if (!analysisResult) return;
    if (!columnMapping.phone) {
      alert('A Phone Number column must be mapped.');
      return;
    }

    setImporting(true);
    try {
      const res = await api.post('/contacts/import', {
        filePath: analysisResult.filePath,
        campaignId: campaignId || undefined,
        columnMapping
      });

      if (res.data.success) {
        setMessage({ type: 'success', text: res.data.message });
        setAnalysisResult(null);
        setFile(null);
        if (onImportSuccess) onImportSuccess(campaignId);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Import failed.' });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Title */}
      <div>
        <h2 className="text-xl font-bold text-slate-900">Excel / CSV Contact Upload & Validation</h2>
        <p className="text-xs text-slate-500 mt-1">
          Upload phone lists, validate international & Indian +91 formats, automatically suppress opt-outs and prevent duplicate messaging.
        </p>
      </div>

      {message && (
        <div className={`p-4 rounded-xl text-xs font-semibold flex items-center gap-2 ${
          message.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
        }`}>
          {message.type === 'success' ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertOctagon className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Target Campaign Selection */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Target Campaign (Optional: Attach Contacts Directly)
        </label>
        <select
          value={campaignId}
          onChange={(e) => setCampaignId(e.target.value)}
          className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium cursor-pointer"
        >
          {campaigns.map((c) => (
            <option key={c._id} value={c._id}>
              🎯 {c.name} ({c.topic}) - Status: {c.status}
            </option>
          ))}
          <option value="">🌐 All Active Campaigns (Universal Contact List)</option>
        </select>
        <p className="text-[11px] text-slate-500 mt-1.5">
          *Contacts uploaded will be linked to your chosen campaign and ready for instant outreach.
        </p>
      </div>

      {/* Upload Zone */}
      {!analysisResult && (
        <div className="bg-white p-8 rounded-2xl border-2 border-dashed border-slate-200 hover:border-brand-400 transition-all text-center">
          <input
            type="file"
            id="excelUpload"
            accept=".xlsx, .xls, .csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <label htmlFor="excelUpload" className="cursor-pointer flex flex-col items-center">
            <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mb-4">
              <UploadCloud className="w-7 h-7" />
            </div>
            <h3 className="font-bold text-slate-800 text-sm">
              {file ? file.name : 'Click to select or drag and drop Excel/CSV'}
            </h3>
            <p className="text-xs text-slate-400 mt-1">Supports .xlsx, .xls, .csv files up to 10MB</p>
          </label>

          {file && (
            <div className="mt-6 flex justify-center">
              <button
                onClick={handleUploadAndAnalyze}
                disabled={analyzing}
                className="px-6 py-2.5 rounded-xl bg-brand-wa hover:bg-brand-wadark text-white font-semibold text-xs transition-all shadow-sm flex items-center gap-2"
              >
                {analyzing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FileCheck className="w-4 h-4" />}
                {analyzing ? 'Analyzing Excel & Validating Phone Numbers...' : 'Analyze Columns & Validate Numbers'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Analysis and Column Mapping View */}
      {analysisResult && (
        <div className="space-y-6">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-center">
              <span className="text-[11px] text-slate-400 block">Total Rows</span>
              <span className="text-lg font-bold text-slate-800">{analysisResult.analysisSummary.totalRows}</span>
            </div>
            <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-100 text-center">
              <span className="text-[11px] text-emerald-600 block">Eligible Contacts</span>
              <span className="text-lg font-bold text-emerald-700">{analysisResult.analysisSummary.eligibleCount}</span>
            </div>
            <div className="bg-rose-50/60 p-3.5 rounded-xl border border-rose-100 text-center">
              <span className="text-[11px] text-rose-600 block">Invalid Numbers</span>
              <span className="text-lg font-bold text-rose-700">{analysisResult.analysisSummary.invalidCount}</span>
            </div>
            <div className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-100 text-center">
              <span className="text-[11px] text-amber-600 block">Duplicates In File</span>
              <span className="text-lg font-bold text-amber-700">{analysisResult.analysisSummary.duplicateCount}</span>
            </div>
            <div className="bg-sky-50/60 p-3.5 rounded-xl border border-sky-100 text-center">
              <span className="text-[11px] text-sky-600 block">Already in Database</span>
              <span className="text-lg font-bold text-sky-700">{analysisResult.analysisSummary.existingCount}</span>
            </div>
            <div className="bg-purple-50/60 p-3.5 rounded-xl border border-purple-100 text-center">
              <span className="text-[11px] text-purple-600 block">Suppressed / Opt-outs</span>
              <span className="text-lg font-bold text-purple-700">{analysisResult.analysisSummary.suppressedCount || 0}</span>
            </div>
          </div>

          {/* Column Mapping Section */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h3 className="text-sm font-bold text-slate-800 mb-4">Step 2: Verify & Adjust Column Mapping</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Phone Number Column *</label>
                <select
                  value={columnMapping.phone || ''}
                  onChange={(e) => handleMappingChange({ ...columnMapping, phone: e.target.value })}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
                >
                  <option value="">-- Select Column --</option>
                  {analysisResult.headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Contact Name Column</label>
                <select
                  value={columnMapping.name || ''}
                  onChange={(e) => handleMappingChange({ ...columnMapping, name: e.target.value })}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
                >
                  <option value="">-- Select Column --</option>
                  {analysisResult.headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Company Column</label>
                <select
                  value={columnMapping.company || ''}
                  onChange={(e) => handleMappingChange({ ...columnMapping, company: e.target.value })}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
                >
                  <option value="">-- Select Column --</option>
                  {analysisResult.headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">City Column</label>
                <select
                  value={columnMapping.city || ''}
                  onChange={(e) => handleMappingChange({ ...columnMapping, city: e.target.value })}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
                >
                  <option value="">-- Select Column --</option>
                  {analysisResult.headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Email Column</label>
                <select
                  value={columnMapping.email || ''}
                  onChange={(e) => handleMappingChange({ ...columnMapping, email: e.target.value })}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
                >
                  <option value="">-- Select Column --</option>
                  {analysisResult.headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Contacts Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Preview of Validated Eligible Contacts</span>
              <span className="text-xs text-slate-400">Showing first {analysisResult.previewEligible.length} rows</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
                  <tr>
                    <th className="p-3 font-semibold">Row</th>
                    <th className="p-3 font-semibold">Name</th>
                    <th className="p-3 font-semibold">Normalized Phone</th>
                    <th className="p-3 font-semibold">Company</th>
                    <th className="p-3 font-semibold">City</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analysisResult.previewEligible.map((c, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="p-3 font-mono text-slate-400">{c.row}</td>
                      <td className="p-3 font-semibold text-slate-800">{c.name}</td>
                      <td className="p-3 font-mono text-brand-700">{c.phone}</td>
                      <td className="p-3 text-slate-600">{c.company || '—'}</td>
                      <td className="p-3 text-slate-600">{c.city || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => setAnalysisResult(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel & Upload Different File
            </button>
            <button
              onClick={handleConfirmImport}
              disabled={importing || analysisResult.analysisSummary.eligibleCount === 0}
              className="px-6 py-2.5 rounded-xl bg-brand-wa hover:bg-brand-wadark text-white font-semibold text-xs shadow-sm flex items-center gap-2"
            >
              {importing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              {importing ? 'Importing Contacts...' : `Import ${analysisResult.analysisSummary.eligibleCount} Eligible Contacts`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

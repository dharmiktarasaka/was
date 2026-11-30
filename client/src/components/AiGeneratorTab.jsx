import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Check, 
  RefreshCw, 
  Copy, 
  CheckCircle, 
  Send, 
  MessageSquareText, 
  AlertCircle, 
  X, 
  Rocket, 
  ChevronRight,
  Image as ImageIcon,
  Upload,
  Trash2,
  Camera,
  Lock,
  Smartphone,
  FileSpreadsheet,
  ArrowRight
} from 'lucide-react';
import api from '../services/api';

export default function AiGeneratorTab({ 
  campaigns = [], 
  initialCampaignId = '', 
  whatsappStatus,
  stats = {},
  onNavigate, 
  onMessageApproved 
}) {
  const isStep1Done = Boolean(whatsappStatus?.isConnected);
  const totalContactsCount = Number(stats?.totalContacts || 0) + 
    campaigns.reduce((acc, c) => acc + Number(c.eligibleContacts || c.contactsCount || c.totalContacts || 0), 0);
  const isStep2Done = isStep1Done && totalContactsCount > 0;

  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [topic, setTopic] = useState('Website Development Services');
  const [targetAudience, setTargetAudience] = useState('Business owners looking to scale online enquiries');
  const [language, setLanguage] = useState('English');
  const [tone, setTone] = useState('professional');
  const [length, setLength] = useState('medium');
  const [businessName, setBusinessName] = useState('');
  const [customInstructions, setCustomInstructions] = useState('');

  // Attached Photo / Marketing Flyer state
  const [attachedImageUrl, setAttachedImageUrl] = useState('');
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [loading, setLoading] = useState(false);
  const [variants, setVariants] = useState([]);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [editableContent, setEditableContent] = useState('');
  const [approvedSuccess, setApprovedSuccess] = useState(false);
  const [approvedCampaignName, setApprovedCampaignName] = useState('');
  const [approving, setApproving] = useState(false);

  // Modal and error states
  const [showSelectModal, setShowSelectModal] = useState(false);
  const [highlightCampaignSelect, setHighlightCampaignSelect] = useState(false);
  const [newCampaignName, setNewCampaignName] = useState('');
  const [creatingCampaign, setCreatingCampaign] = useState(false);

  // Dynamic variable tracking from uploaded Excel contacts
  const [availableVars, setAvailableVars] = useState(['name']);
  const [detectedInCampaign, setDetectedInCampaign] = useState(null);

  // Step Lock Guards
  if (!isStep1Done) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-3xl border border-amber-200/80 p-8 text-center shadow-lg">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4 border border-amber-200">
          <Lock className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold uppercase tracking-widest text-amber-700 bg-amber-100/70 px-3 py-1 rounded-full border border-amber-200">
          Step 3 Locked
        </span>
        <h2 className="text-xl font-bold text-slate-800 mt-4">Step 1 Required: Connect WhatsApp First</h2>
        <p className="text-slate-600 text-sm max-w-md mx-auto mt-2 mb-6 leading-relaxed">
          Before generating tailored AI outreach copy, please link your WhatsApp phone in <strong className="text-slate-800">Step 1: Connect WhatsApp</strong>.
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

  if (!isStep2Done) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-3xl border border-blue-200/80 p-8 text-center shadow-lg">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4 border border-blue-200">
          <Lock className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold uppercase tracking-widest text-blue-700 bg-blue-100/70 px-3 py-1 rounded-full border border-blue-200">
          Step 3 Locked
        </span>
        <h2 className="text-xl font-bold text-slate-800 mt-4">Step 2 Required: Upload Excel Contacts First</h2>
        <p className="text-slate-600 text-sm max-w-md mx-auto mt-2 mb-6 leading-relaxed">
          The AI copy generator dynamically inspects columns from your Excel file (e.g. name, company, city) to personalize each message. Please upload contacts in <strong className="text-slate-800">Step 2: Upload Excel</strong>.
        </p>
        <button
          onClick={() => onNavigate && onNavigate('upload')}
          className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" /> Go to Step 2: Upload Excel Contacts <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  // Auto-sync initial campaign or auto-select if only 1 campaign exists
  useEffect(() => {
    if (initialCampaignId && campaigns.some(c => c._id === initialCampaignId)) {
      handleCampaignChange(initialCampaignId);
    } else if (!selectedCampaignId && campaigns.length === 1) {
      handleCampaignChange(campaigns[0]._id);
    }
  }, [initialCampaignId, campaigns]);

  const fetchCampaignVariables = async (cId) => {
    if (!cId) {
      setDetectedInCampaign(null);
      setAvailableVars(['name']);
      return;
    }
    try {
      const res = await api.get(`/ai/campaign-variables/${cId}`);
      if (res.data.success) {
        setDetectedInCampaign(res.data);
        setAvailableVars(res.data.variables);
      }
    } catch (e) {
      console.warn('Could not fetch campaign variables', e);
    }
  };

  // Auto-sync topic & detected variables if a campaign is selected
  const handleCampaignChange = (cId) => {
    setSelectedCampaignId(cId);
    setHighlightCampaignSelect(false);
    fetchCampaignVariables(cId);
    const campaign = campaigns.find(c => c._id === cId);
    if (campaign) {
      setTopic(campaign.topic || 'Website Development Services');
      if (campaign.targetAudience) setTargetAudience(campaign.targetAudience);
      if (campaign.language) setLanguage(campaign.language);
      if (campaign.approvedMessageContent) {
        setEditableContent(campaign.approvedMessageContent);
      }
      if (campaign.mediaUrl) {
        setAttachedImageUrl(campaign.mediaUrl);
        setLocalPreviewUrl('');
      } else {
        setAttachedImageUrl('');
        setLocalPreviewUrl('');
      }
    }
  };

  const handleImageSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show local preview immediately using blob
    const localUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(localUrl);
    setUploadingImage(true);

    try {
      const formData = new FormData();
      formData.append('photo', file);
      const res = await api.post('/campaigns/upload-photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data.success && res.data.mediaUrl) {
        setAttachedImageUrl(res.data.mediaUrl);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to upload photo attachment.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveImage = () => {
    setAttachedImageUrl('');
    setLocalPreviewUrl('');
  };

  const handleGenerate = async () => {
    if (!topic) {
      alert('Please enter a campaign topic.');
      return;
    }
    setLoading(true);
    setApprovedSuccess(false);

    try {
      const res = await api.post('/ai/generate-message', {
        campaignId: selectedCampaignId || undefined,
        topic,
        targetAudience,
        language,
        tone,
        length,
        businessName,
        customInstructions,
        availableVariables: availableVars
      });

      if (res.data.success && res.data.variants) {
        setVariants(res.data.variants);
        setSelectedVariant(res.data.variants[0]);
        setEditableContent(res.data.variants[0].content);
        if (res.data.availableVariables) {
          setAvailableVars(res.data.availableVariables);
        }
      }
    } catch (e) {
      alert(e.response?.data?.message || 'Error generating message with Gemini AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectVariant = (v) => {
    setSelectedVariant(v);
    setEditableContent(v.content);
    setApprovedSuccess(false);
  };

  const handleApproveButtonClick = () => {
    if (!editableContent || !editableContent.trim()) {
      alert('Please generate or enter message content before approving.');
      return;
    }

    if (!selectedCampaignId) {
      setHighlightCampaignSelect(true);
      setShowSelectModal(true);
      return;
    }

    executeApprove(selectedCampaignId);
  };

  const executeApprove = async (campaignIdToApprove) => {
    if (!campaignIdToApprove) return;
    setApproving(true);
    try {
      const res = await api.post(`/campaigns/${campaignIdToApprove}/approve-message`, {
        messageContent: editableContent,
        mediaUrl: attachedImageUrl || '',
        mediaType: attachedImageUrl ? 'image' : 'none'
      });

      if (res.data.success) {
        const targetCamp = campaigns.find(c => c._id === campaignIdToApprove);
        const campName = targetCamp ? targetCamp.name : (res.data.campaign?.name || 'Campaign');
        setApprovedCampaignName(campName);
        setSelectedCampaignId(campaignIdToApprove);
        setApprovedSuccess(true);
        setShowSelectModal(false);
        setHighlightCampaignSelect(false);
        if (onMessageApproved) onMessageApproved(campaignIdToApprove);
      }
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to approve message for campaign.');
    } finally {
      setApproving(false);
    }
  };

  const handleCreateAndApprove = async (e) => {
    e.preventDefault();
    if (!newCampaignName.trim()) {
      alert('Please enter a campaign name.');
      return;
    }

    setCreatingCampaign(true);
    try {
      const res = await api.post('/campaigns/create-and-approve', {
        name: newCampaignName.trim(),
        topic: topic || 'Marketing Campaign',
        messageContent: editableContent,
        mediaUrl: attachedImageUrl || '',
        mediaType: attachedImageUrl ? 'image' : 'none'
      });

      if (res.data.success && res.data.campaign) {
        const newCamp = res.data.campaign;
        setApprovedCampaignName(newCamp.name);
        setSelectedCampaignId(newCamp._id);
        setApprovedSuccess(true);
        setShowSelectModal(false);
        setNewCampaignName('');
        if (onMessageApproved) onMessageApproved(newCamp._id);
      }
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to create campaign and approve message.');
    } finally {
      setCreatingCampaign(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-purple-100 text-purple-700">
            <Sparkles className="w-5 h-5" />
          </span>
          <h2 className="text-xl font-bold text-slate-900">Gemini AI WhatsApp Message Generator</h2>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Draft high-converting, compliant WhatsApp copy with Google Gemini. Includes personalization tags like {'{{name}}'}, {'{{company}}'} and opt-out compliance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Inputs Controls */}
        <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">Select Target Campaign *</label>
            <select
              value={selectedCampaignId}
              onChange={(e) => handleCampaignChange(e.target.value)}
              className={`w-full text-xs rounded-lg p-2.5 font-medium transition-all ${
                highlightCampaignSelect
                  ? 'bg-amber-50 border-2 border-amber-500 ring-4 ring-amber-100 animate-pulse'
                  : 'bg-slate-50 border border-slate-200'
              }`}
            >
              <option value="">-- Choose Campaign (To sync contacts & variables) --</option>
              {campaigns.map(c => (
                <option key={c._id} value={c._id}>{c.name} ({c.topic})</option>
              ))}
            </select>
            {highlightCampaignSelect && (
              <p className="text-[11px] font-semibold text-amber-700 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Please select a target campaign to link this message!
              </p>
            )}
          </div>

          {/* Dynamic Excel Variable Analysis Card */}
          <div className="p-3 bg-purple-50/70 border border-purple-200/90 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-purple-900 uppercase tracking-wide">
                Detected Excel Variables
              </span>
              <span className="text-[10px] text-purple-700 font-semibold">
                {selectedCampaignId ? (detectedInCampaign?.contactCount ? `${detectedInCampaign.contactCount} contacts detected` : 'No contacts uploaded') : 'Custom Selection'}
              </span>
            </div>
            <p className="text-[11px] text-purple-700 leading-tight">
              Only variables present in your uploaded contacts are fed into Gemini. Missing fields are excluded so messages never show blank or awkward tags.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                { id: 'name', label: 'Name {{name}}' },
                { id: 'company', label: 'Company {{company}}' },
                { id: 'city', label: 'City {{city}}' }
              ].map((item) => {
                const isSelected = availableVars.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'name') return;
                      setAvailableVars(prev => 
                        prev.includes(item.id) ? prev.filter(x => x !== item.id) : [...prev, item.id]
                      );
                    }}
                    title={item.id === 'name' ? 'Name is always active' : 'Click to toggle variable'}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-2xs'
                        : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="text-[9px] font-normal no-underline">
                      {isSelected ? '✓ Active' : '✕ Excluded'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">Marketing Topic *</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Website Development, Festive Sale, B2B Consultation"
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">Target Audience</label>
            <input
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="e.g. Retail shop owners in Ahmedabad, Clinic managers"
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
              >
                <option value="English">English</option>
                <option value="Hinglish">Hinglish (Hindi-English)</option>
                <option value="Hindi">Hindi</option>
                <option value="Gujarati">Gujarati</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">Tone</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
              >
                <option value="professional">Professional</option>
                <option value="friendly">Friendly</option>
                <option value="conversational">Conversational</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">Business Name (Optional)</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. WebMatrix Tech Agency"
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">Custom Instructions</label>
            <textarea
              rows={2}
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              placeholder="e.g. Emphasize speed to launch and complimentary SEO audit"
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          {/* Photo / Marketing Flyer Attachment Box */}
          <div className="p-3.5 bg-purple-50/50 border border-purple-200/70 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-purple-900 flex items-center gap-1.5 uppercase tracking-wide">
                <ImageIcon className="w-3.5 h-3.5 text-purple-600" />
                Attach Photo / Flyer (Optional)
              </span>
              {attachedImageUrl && (
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="text-[11px] text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              )}
            </div>
            <p className="text-[11px] text-purple-700 leading-tight">
              Attach a product flyer, poster or photo. The message text below will be delivered as the photo's caption.
            </p>

            {(localPreviewUrl || attachedImageUrl) ? (
              <div className="relative rounded-xl overflow-hidden border border-purple-200 bg-white p-2 flex items-center gap-3 shadow-2xs">
                <img 
                  src={localPreviewUrl || attachedImageUrl} 
                  alt="Attachment Thumbnail" 
                  onError={(e) => {
                    const fallback = attachedImageUrl;
                    if (fallback && !e.target.src.includes(':5005') && fallback.startsWith('/uploads')) {
                      e.target.src = `http://localhost:5005${fallback}`;
                    }
                  }}
                  className="w-14 h-14 object-cover rounded-lg border border-slate-200 shrink-0" 
                />
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-bold text-slate-800 block truncate">Photo Attached</span>
                  <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                    <Check className="w-3 h-3" /> Ready to send with caption
                  </span>
                  <label className="text-[11px] text-purple-600 hover:text-purple-700 font-semibold cursor-pointer inline-flex items-center gap-1 mt-1">
                    <Camera className="w-3 h-3" /> Change Photo
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageSelect} 
                      className="hidden" 
                    />
                  </label>
                </div>
              </div>
            ) : (
              <label className="border-2 border-dashed border-purple-200 hover:border-purple-400 rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 cursor-pointer bg-white hover:bg-purple-50/50 transition-all text-center">
                {uploadingImage ? (
                  <RefreshCw className="w-5 h-5 text-purple-600 animate-spin" />
                ) : (
                  <Upload className="w-5 h-5 text-purple-500" />
                )}
                <span className="text-xs font-semibold text-slate-700">
                  {uploadingImage ? 'Uploading Image to Server...' : 'Click to Upload Photo or Marketing Flyer'}
                </span>
                <span className="text-[10px] text-slate-400">Supports PNG, JPG, WebP up to 15MB</span>
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleImageSelect} 
                  disabled={uploadingImage}
                  className="hidden" 
                />
              </label>
            )}
          </div>

          <button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs transition-all shadow-sm flex items-center justify-center gap-2"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Consulting Gemini AI...' : 'Generate 3 AI Variations'}
          </button>
        </div>

        {/* Right Output Variations & WhatsApp Mockup Preview */}
        <div className="lg:col-span-7 space-y-4">
          {variants.length > 0 && (
            <div className="flex items-center gap-2">
              {variants.map((v, i) => (
                <button
                  key={v.variantId || i}
                  onClick={() => handleSelectVariant(v)}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                    selectedVariant?.variantId === v.variantId
                      ? 'bg-purple-50 text-purple-700 border-purple-300 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Variation {i + 1}
                </button>
              ))}
            </div>
          )}

          {/* Editable text area and WhatsApp Phone Mockup */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Customize & Fine-Tune Content</span>
              <span className="text-[11px] text-slate-500 font-medium">
                Active variables: {availableVars.map(v => `{{${v}}}`).join(', ')}
              </span>
            </div>

            <textarea
              rows={8}
              value={editableContent}
              onChange={(e) => setEditableContent(e.target.value)}
              placeholder="Click 'Generate 3 AI Variations' to let Gemini draft messages or write your copy here..."
              className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl p-3.5 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />

            {/* WhatsApp Visual Chat Bubble Preview */}
            <div className="bg-[#e5ddd5] p-4 rounded-xl border border-slate-200/60 shadow-inner">
              <div className="text-[10px] uppercase font-bold text-slate-500 mb-2 flex items-center justify-between">
                <span>WhatsApp Message Preview {availableVars.includes('company') ? '(Rahul • ABC Ltd)' : '(Rahul)'}</span>
                {(localPreviewUrl || attachedImageUrl) && (
                  <span className="text-[9px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider flex items-center gap-1">
                    <ImageIcon className="w-2.5 h-2.5" /> Photo + Caption
                  </span>
                )}
              </div>
              <div className="bg-white rounded-lg p-3 max-w-sm shadow-xs border border-emerald-100 text-xs text-slate-800 whitespace-pre-line relative">
                {/* Attached Image Preview inside bubble */}
                {(localPreviewUrl || attachedImageUrl) && (
                  <div className="relative mb-2.5 rounded-lg overflow-hidden border border-slate-200/80 bg-slate-100 shadow-2xs group">
                    <img 
                      src={localPreviewUrl || attachedImageUrl} 
                      alt="WhatsApp Marketing Attachment" 
                      onError={(e) => {
                        const fallback = attachedImageUrl;
                        if (fallback && !e.target.src.includes(':5005') && fallback.startsWith('/uploads')) {
                          e.target.src = `http://localhost:5005${fallback}`;
                        }
                      }}
                      className="w-full max-h-52 object-cover rounded-lg" 
                    />
                    {uploadingImage && (
                      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center text-white text-[11px] font-semibold gap-1.5">
                        <RefreshCw className="w-4 h-4 animate-spin" /> Uploading image...
                      </div>
                    )}
                  </div>
                )}

                {editableContent 
                  ? editableContent
                      .replace(/for\s+\{\{company\}\}/gi, availableVars.includes('company') ? 'for ABC Ltd' : 'for your business')
                      .replace(/at\s+\{\{company\}\}/gi, availableVars.includes('company') ? 'at ABC Ltd' : 'at your business')
                      .replace(/with\s+\{\{company\}\}/gi, availableVars.includes('company') ? 'with ABC Ltd' : 'with your business')
                      .replace(/\{\{company\}\}/gi, availableVars.includes('company') ? 'ABC Ltd' : 'your business')
                      .replace(/in\s+\{\{city\}\}/gi, availableVars.includes('city') ? 'in Ahmedabad' : '')
                      .replace(/across\s+\{\{city\}\}/gi, availableVars.includes('city') ? 'across Ahmedabad' : '')
                      .replace(/\{\{city\}\}/gi, availableVars.includes('city') ? 'Ahmedabad' : '')
                      .replace(/\{\{name\}\}/gi, 'Rahul')
                  : 'Your personalized message preview will appear here.'
                }
                <div className="text-[10px] text-slate-400 text-right mt-1.5 flex items-center justify-end gap-1">
                  <span>10:45 AM</span>
                  <Check className="w-3 h-3 text-brand-wadark" />
                </div>
              </div>
            </div>

            {/* Approved Success Alert Card */}
            {approvedSuccess && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 animate-fadeIn">
                <div className="flex items-center gap-2.5">
                  <span className="p-1.5 rounded-full bg-emerald-100 text-emerald-700">
                    <CheckCircle className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-emerald-950">
                      Message Approved & Linked to "{approvedCampaignName}"!
                    </p>
                    <p className="text-[11px] text-emerald-700">
                      This copy is locked in and ready for campaign outreach.
                    </p>
                  </div>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('campaigns')}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs shrink-0 transition-all"
                  >
                    Launch Campaign <Rocket className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(editableContent);
                  alert('Copied to clipboard!');
                }}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Text
              </button>

              <button
                type="button"
                onClick={handleApproveButtonClick}
                disabled={approving}
                className={`px-5 py-2.5 rounded-xl font-semibold text-xs shadow-sm flex items-center gap-2 transition-all cursor-pointer ${
                  approvedSuccess
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-brand-wa hover:bg-brand-wadark text-white'
                }`}
              >
                {approving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : approvedSuccess ? (
                  <CheckCircle className="w-4 h-4" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {approving
                  ? 'Linking to Campaign...'
                  : approvedSuccess
                  ? 'Approved & Linked!'
                  : 'Approve & Use in Campaign'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Target Campaign Selection Modal */}
      {showSelectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                  <Send className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-slate-900">Select Campaign to Approve Message</h3>
              </div>
              <button 
                type="button"
                onClick={() => setShowSelectModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Please choose which campaign should use this marketing copy:
            </p>

            {campaigns && campaigns.length > 0 ? (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {campaigns.map((camp) => (
                  <div
                    key={camp._id}
                    onClick={() => executeApprove(camp._id)}
                    className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 cursor-pointer transition-all flex items-center justify-between group"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 group-hover:text-emerald-900">{camp.name}</h4>
                      <p className="text-[11px] text-slate-500">Topic: {camp.topic} • {camp.totalContacts || 0} contacts</p>
                    </div>
                    <button
                      type="button"
                      disabled={approving}
                      className="px-3 py-1 rounded-lg bg-brand-wa text-white text-[11px] font-bold group-hover:bg-brand-wadark flex items-center gap-1 shadow-2xs transition-all"
                    >
                      {approving ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                      Approve
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <form onSubmit={handleCreateAndApprove} className="space-y-3 pt-2">
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800">
                  You don't have any campaigns yet! Name your campaign below to create it and approve this copy immediately.
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">New Campaign Name *</label>
                  <input
                    type="text"
                    value={newCampaignName}
                    onChange={(e) => setNewCampaignName(e.target.value)}
                    placeholder="e.g. Website Launch Outreach"
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingCampaign}
                  className="w-full py-2.5 rounded-xl bg-brand-wa hover:bg-brand-wadark text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all"
                >
                  {creatingCampaign ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
                  {creatingCampaign ? 'Creating & Linking...' : 'Create Campaign & Approve'}
                </button>
              </form>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowSelectModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg border border-slate-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Smartphone, CheckCircle, AlertTriangle, QrCode, Key, Send, RefreshCw, Unlink, Camera, ShieldCheck, ArrowRight } from 'lucide-react';
import api from '../services/api';

export default function WhatsAppConnectionTab({ whatsappStatus, onRefresh, liveQr }) {
  const [connectMethod, setConnectMethod] = useState('qr'); // 'qr' or 'api'
  
  // QR state
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [qrInstructions, setQrInstructions] = useState([]);
  const [loadingQR, setLoadingQR] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('+91 ');
  const [businessName, setBusinessName] = useState('');
  const [confirmingQR, setConfirmingQR] = useState(false);

  // Sync real-time WebSocket QR code push
  useEffect(() => {
    if (liveQr) {
      setQrCodeDataUrl(liveQr);
      setLoadingQR(false);
    }
  }, [liveQr]);

  // API credentials state
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [isTestMode, setIsTestMode] = useState(false);
  const [connecting, setConnecting] = useState(false);

  // Test send state
  const [testPhone, setTestPhone] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    let interval = null;
    if (!whatsappStatus?.isConnected && connectMethod === 'qr') {
      fetchQRCode();

      // Poll connection status and QR refresh every 3 seconds
      interval = setInterval(async () => {
        try {
          const statusRes = await api.get('/whatsapp/status');
          if (statusRes.data.success && statusRes.data.isConnected) {
            onRefresh();
            return;
          }

          if (!qrCodeDataUrl) {
            const qrRes = await api.get('/whatsapp/qr');
            if (qrRes.data.success && qrRes.data.qrCodeDataUrl) {
              setQrCodeDataUrl(qrRes.data.qrCodeDataUrl);
            }
          }
        } catch (e) {}
      }, 3000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [whatsappStatus?.isConnected, connectMethod]);

  const fetchQRCode = async (force = false) => {
    setLoadingQR(true);
    try {
      const res = await api.get(`/whatsapp/qr${force ? '?force=true' : ''}`);
      if (res.data.success && res.data.qrCodeDataUrl) {
        setQrCodeDataUrl(res.data.qrCodeDataUrl);
        setQrInstructions(res.data.instructions || []);
      }
    } catch (e) {
      console.error('Failed to generate QR code', e);
    } finally {
      setLoadingQR(false);
    }
  };

  const handleConfirmQRScan = async (e) => {
    e.preventDefault();
    if (!phoneNumber || phoneNumber.trim().length < 8) {
      alert('Please enter your WhatsApp phone number to finalize linking.');
      return;
    }
    setConfirmingQR(true);
    try {
      const res = await api.post('/whatsapp/qr/confirm', {
        phoneNumber,
        businessName: businessName || 'My WhatsApp Business'
      });
      if (res.data.success) {
        alert('🎉 WhatsApp Linked Successfully via QR Scan!');
        onRefresh();
      }
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to confirm QR scan link.');
    } finally {
      setConfirmingQR(false);
    }
  };

  const handleConnectAPI = async (e) => {
    e.preventDefault();
    setConnecting(true);
    try {
      const res = await api.post('/whatsapp/connect', {
        phoneNumberId,
        wabaId,
        accessToken,
        isTestMode
      });
      if (res.data.success) {
        alert('WhatsApp Business Account Connected!');
        onRefresh();
      }
    } catch (e) {
      alert(e.response?.data?.message || 'Connection failed.');
    } finally {
      setConnecting(false);
    }
  };

  const handleSendTest = async () => {
    if (!testPhone) {
      alert('Please enter a recipient phone number.');
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.post('/whatsapp/test', { testPhone });
      setTestResult({ success: true, message: res.data.message });
    } catch (e) {
      setTestResult({ success: false, message: e.response?.data?.message || 'Test failed' });
    } finally {
      setTesting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Disconnect your WhatsApp Account from this workspace?')) return;
    try {
      await api.delete('/whatsapp/disconnect');
      setQrCodeDataUrl('');
      onRefresh();
    } catch (e) {
      alert('Error disconnecting');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">WhatsApp Account Connection</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Scan the QR code with your phone's WhatsApp app to link instantly, or enter official Meta Cloud credentials.
        </p>
      </div>

      {/* Status Banner */}
      <div className={`p-6 rounded-2xl border ${
        whatsappStatus?.isConnected ? 'bg-emerald-50/60 border-emerald-200' : 'bg-slate-50 border-slate-200'
      } flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}>
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
            whatsappStatus?.isConnected ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-600'
          }`}>
            <Smartphone className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-sm">
                {whatsappStatus?.isConnected ? 'WhatsApp Connected & Active' : 'No WhatsApp Account Linked'}
              </h3>
              {whatsappStatus?.isConnected && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold uppercase">
                  Live
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {whatsappStatus?.isConnected
                ? `Phone: ${whatsappStatus.account.displayPhoneNumber} • Verified Name: ${whatsappStatus.account.verifiedName || 'Business Account'}`
                : 'Choose a connection method below to start dispatching automated campaigns.'}
            </p>
          </div>
        </div>

        {whatsappStatus?.isConnected && (
          <button
            onClick={handleDisconnect}
            className="px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 flex items-center gap-1.5 shadow-xs"
          >
            <Unlink className="w-3.5 h-3.5" /> Disconnect
          </button>
        )}
      </div>

      {/* If Not Connected -> Tab Selector for QR Code vs Meta Cloud API */}
      {!whatsappStatus?.isConnected ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <button
              onClick={() => setConnectMethod('qr')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                connectMethod === 'qr'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <QrCode className="w-4 h-4" /> Direct WhatsApp QR Scan (Recommended)
            </button>
            <button
              onClick={() => setConnectMethod('api')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                connectMethod === 'api'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Key className="w-4 h-4" /> Meta Cloud API Credentials
            </button>
          </div>

          {/* METHOD 1: DIRECT QR CODE SCAN */}
          {connectMethod === 'qr' && (
            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              {/* QR Code Container */}
              <div className="md:col-span-5 flex flex-col items-center justify-center p-6 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="bg-white p-3 rounded-2xl shadow-md border border-slate-100 flex items-center justify-center w-64 h-64">
                  {loadingQR || !qrCodeDataUrl ? (
                    <div className="flex flex-col items-center gap-2 text-slate-500 text-xs text-center p-4">
                      <RefreshCw className="w-8 h-8 animate-spin text-emerald-600 mb-1" />
                      <span className="font-semibold text-slate-700">Generating WhatsApp QR...</span>
                      <span className="text-[11px] text-slate-400">Connecting to WhatsApp servers</span>
                    </div>
                  ) : (
                    <img 
                      src={qrCodeDataUrl} 
                      alt="WhatsApp QR Code" 
                      className="w-full h-full object-contain rounded-xl"
                    />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fetchQRCode(true)}
                  className="mt-3 text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Reload QR Code
                </button>
              </div>

              {/* Instructions and Quick Phone Link */}
              <div className="md:col-span-7 space-y-5">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Camera className="w-5 h-5 text-emerald-600" />
                    How to Link using WhatsApp on your phone:
                  </h3>
                  <ol className="mt-3 space-y-2.5 text-xs text-slate-600 list-decimal list-inside font-medium">
                    <li>Open <strong>WhatsApp</strong> on your mobile phone</li>
                    <li>Tap <strong>Settings</strong> or <strong>Menu (⋮)</strong> &gt; <strong>Linked Devices</strong></li>
                    <li>Tap <strong>Link a Device</strong> and point your camera at the QR code on the left</li>
                  </ol>
                </div>

                {/* Confirm Phone Number */}
                <form onSubmit={handleConfirmQRScan} className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Your WhatsApp Number *</label>
                      <input
                        type="text"
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="e.g. +91 98765 43210"
                        className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Display Name (Optional)</label>
                      <input
                        type="text"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g. Rahul Sharma Digital"
                        className="w-full text-xs bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={confirmingQR}
                    className="w-full py-3 rounded-xl bg-[#25D366] hover:bg-[#128C7E] text-white font-bold text-xs shadow-md shadow-green-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {confirmingQR ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                    {confirmingQR ? 'Connecting...' : 'I Have Scanned QR Code — Link Account'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* METHOD 2: OFFICIAL META CLOUD API FORM */}
          {connectMethod === 'api' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-800">Enter Meta Cloud API System User Credentials</h3>
              <form onSubmit={handleConnectAPI} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Phone Number ID *</label>
                  <input
                    type="text"
                    required
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value)}
                    placeholder="From Meta Developer App -> WhatsApp -> API Setup"
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">WhatsApp Business Account ID (WABA ID)</label>
                  <input
                    type="text"
                    value={wabaId}
                    onChange={(e) => setWabaId(e.target.value)}
                    placeholder="e.g. 10928371928301"
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Permanent System Access Token *</label>
                  <input
                    type="password"
                    required
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    placeholder="Encrypted with AES-256-GCM before saving to database"
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="testModeCheck"
                    checked={isTestMode}
                    onChange={(e) => setIsTestMode(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <label htmlFor="testModeCheck" className="text-xs text-slate-600 font-medium">
                    Simulation Sandbox Mode (Allows complete dry-run testing)
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={connecting}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-2"
                >
                  {connecting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  {connecting ? 'Validating with Meta...' : 'Connect via Meta Credentials'}
                </button>
              </form>
            </div>
          )}
        </div>
      ) : (
        /* When Connected -> Test Messaging Section */
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-800">Send WhatsApp Test Message</h3>
          <p className="text-xs text-slate-500">Verify your connection health by dispatching an instant test message to any phone number.</p>

          <div className="flex items-center gap-3">
            <input
              type="text"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="Recipient phone e.g. +919876543210"
              className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono"
            />
            <button
              onClick={handleSendTest}
              disabled={testing}
              className="px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#128C7E] text-white font-semibold text-xs shadow-sm flex items-center gap-2 cursor-pointer"
            >
              {testing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {testing ? 'Sending...' : 'Send Test'}
            </button>
          </div>

          {testResult && (
            <div className={`p-3 rounded-lg text-xs font-semibold ${
              testResult.success ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
            }`}>
              {testResult.message}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

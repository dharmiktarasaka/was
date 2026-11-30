import React from 'react';
import { Bell, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Header({ whatsappStatus, onConnectClick }) {
  const { user } = useAuth();

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between shrink-0">
      <div>
        <h1 className="text-lg font-bold text-slate-900 leading-tight">
          Welcome back, {user?.name?.split(' ')[0] || 'Partner'} 👋
        </h1>
        <p className="text-xs text-slate-500">
          {user?.businessName ? `${user.businessName} • ` : ''}Real-time WhatsApp campaign operations
        </p>
      </div>

      <div className="flex items-center gap-4">
        {/* Connection status badge */}
        <div 
          onClick={onConnectClick}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium cursor-pointer transition-all ${
            whatsappStatus?.isConnected
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
          }`}
        >
          {whatsappStatus?.isConnected ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>WhatsApp Connected {whatsappStatus?.account?.displayPhoneNumber ? `(${whatsappStatus.account.displayPhoneNumber})` : ''}</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>WhatsApp Disconnected (Click to Connect)</span>
            </>
          )}
        </div>

        {/* Security badge */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-500 bg-slate-100 rounded-lg">
          <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
          <span>Meta Cloud API</span>
        </div>
      </div>
    </header>
  );
}

import React from 'react';
import { 
  LayoutDashboard, 
  Megaphone, 
  Users, 
  FileSpreadsheet, 
  Sparkles, 
  Clock, 
  Smartphone, 
  MessageSquare, 
  History, 
  BarChart3, 
  Settings, 
  LogOut,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ currentTab, setCurrentTab, whatsappStatus, campaigns = [], stats = {} }) {
  const { user, logout } = useAuth();

  const isStep1Done = Boolean(whatsappStatus?.isConnected);
  const totalContactsCount = Number(stats?.totalContacts || 0) + 
    campaigns.reduce((acc, c) => acc + Number(c.eligibleContacts || c.contactsCount || 0), 0);
  const isStep2Done = isStep1Done && totalContactsCount > 0;
  const hasApprovedCopy = campaigns.some(c => Boolean(c.approvedMessageContent && c.approvedMessageContent.trim().length > 0));
  const isStep3Done = isStep2Done && hasApprovedCopy;

  const menuItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { 
      id: 'whatsapp', 
      label: '1. WhatsApp Connect', 
      icon: Smartphone, 
      badge: isStep1Done ? '✓ Linked' : 'Step 1',
      badgeColor: isStep1Done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800 font-bold'
    },
    { 
      id: 'upload', 
      label: '2. Upload Excel', 
      icon: FileSpreadsheet,
      isLocked: !isStep1Done,
      badge: isStep2Done ? '✓ Contacts' : !isStep1Done ? '🔒 Locked' : 'Step 2',
      badgeColor: isStep2Done ? 'bg-emerald-100 text-emerald-800' : !isStep1Done ? 'bg-slate-100 text-slate-400' : 'bg-blue-100 text-blue-800 font-bold'
    },
    { 
      id: 'ai-generator', 
      label: '3. AI Message Gen', 
      icon: Sparkles,
      isLocked: !isStep2Done,
      badge: isStep3Done ? '✓ Approved' : !isStep2Done ? '🔒 Locked' : 'Step 3',
      badgeColor: isStep3Done ? 'bg-emerald-100 text-emerald-800' : !isStep2Done ? 'bg-slate-100 text-slate-400' : 'bg-purple-100 text-purple-800 font-bold'
    },
    { 
      id: 'campaigns', 
      label: '4. Campaigns', 
      icon: Megaphone,
      badge: (isStep1Done && isStep2Done && isStep3Done) ? '🚀 Ready' : 'Step 4',
      badgeColor: (isStep1Done && isStep2Done && isStep3Done) ? 'bg-emerald-100 text-emerald-800 font-bold' : 'bg-slate-100 text-slate-600'
    },
    { id: 'contacts', label: 'Contacts', icon: Users },
    { id: 'follow-ups', label: 'Follow-Up Rules', icon: Clock },
    { id: 'inbox', label: 'Conversations', icon: MessageSquare },
    { id: 'history', label: 'Message History', icon: History },
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleTabClick = (item) => {
    if (item.isLocked) {
      if (!isStep1Done) {
        alert('🔒 Step Locked: Please link your WhatsApp account first in Step 1.');
        setCurrentTab('whatsapp');
      } else if (!isStep2Done) {
        alert('🔒 Step Locked: Please upload your Excel contacts sheet in Step 2 first.');
        setCurrentTab('upload');
      }
      return;
    }
    setCurrentTab(item.id);
  };

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col h-screen shrink-0 select-none">
      {/* Brand Header */}
      <div className="h-16 px-6 border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-brand-wa flex items-center justify-center text-white shadow-sm shadow-green-200">
          <Smartphone className="w-5 h-5" />
        </div>
        <div>
          <span className="font-bold text-slate-800 tracking-tight text-base block leading-none">AutomateWA</span>
          <span className="text-[11px] font-medium text-brand-600 uppercase tracking-wider">AI Marketing SaaS</span>
        </div>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Main Menu</div>
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleTabClick(item)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                item.isLocked ? 'opacity-50 hover:bg-transparent cursor-not-allowed' : ''
              } ${
                isActive 
                  ? 'bg-brand-50 text-brand-700 font-semibold shadow-xs' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-brand-600' : 'text-slate-400'}`} />
                <span className={item.isLocked ? 'line-through text-slate-400' : ''}>{item.label}</span>
              </div>
              {item.badge && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                  item.badgeColor || (item.badge === 'Gemini' ? 'bg-purple-100 text-purple-700' : 'bg-amber-100 text-amber-700')
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* User Footer Profile */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/50">
        <div className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-brand-100 text-brand-700 font-bold flex items-center justify-center text-xs shrink-0">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-slate-800 truncate">{user?.name || 'User'}</p>
              <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>
          <button 
            onClick={logout} 
            title="Log out"
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

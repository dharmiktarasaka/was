import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import OverviewTab from './components/OverviewTab';
import CampaignsTab from './components/CampaignsTab';
import ContactsTab from './components/ContactsTab';
import UploadExcelTab from './components/UploadExcelTab';
import AiGeneratorTab from './components/AiGeneratorTab';
import FollowUpsTab from './components/FollowUpsTab';
import WhatsAppConnectionTab from './components/WhatsAppConnectionTab';
import InboxTab from './components/InboxTab';
import HistoryTab from './components/HistoryTab';
import WorkflowStepper from './components/WorkflowStepper';
import api from './services/api';
import { io } from 'socket.io-client';

export default function App() {
  const { isAuthenticated, loading, user } = useAuth();
  const [currentTab, setCurrentTab] = useState('overview');
  const [whatsappStatus, setWhatsappStatus] = useState(null);
  const [liveQr, setLiveQr] = useState('');
  const [campaigns, setCampaigns] = useState([]);
  const [stats, setStats] = useState({});
  const [dailyTrends, setDailyTrends] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [selectedCampaignForUpload, setSelectedCampaignForUpload] = useState('');
  const [selectedCampaignForAi, setSelectedCampaignForAi] = useState('');
  const [liveEvents, setLiveEvents] = useState([]);

  useEffect(() => {
    if (isAuthenticated) {
      loadInitialData();

      // Setup live socket updates with auto-reconnect and polling fallback
      const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
      const socket = io(backendUrl || '/', {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 20,
        reconnectionDelay: 1000
      });

      socket.on('connect', () => {
        socket.emit('join', user?.id || user?._id);
      });

      socket.on('whatsapp:status', (data) => {
        if (data) {
          setWhatsappStatus(data);
        }
      });

      socket.on('whatsapp:qr', (data) => {
        if (data?.qrDataUrl) {
          setLiveQr(data.qrDataUrl);
        }
      });

      socket.on('message:status', (data) => {
        if (data) {
          setLiveEvents(prev => [data, ...prev].slice(0, 50));
        }
        loadOverviewStats();
        loadCampaigns();
      });

      socket.on('campaign:completed', (data) => {
        loadOverviewStats();
        loadCampaigns();
      });

      socket.on('conversation:message', () => {
        loadOverviewStats();
      });

      return () => socket.disconnect();
    }
  }, [isAuthenticated]);

  const loadInitialData = async () => {
    await Promise.all([
      loadWhatsAppStatus(),
      loadCampaigns(),
      loadOverviewStats()
    ]);
  };

  const loadWhatsAppStatus = async () => {
    try {
      const res = await api.get('/whatsapp/status');
      if (res.data.success) {
        setWhatsappStatus(res.data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadCampaigns = async () => {
    try {
      const res = await api.get('/campaigns');
      if (res.data.success) {
        setCampaigns(res.data.campaigns || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadOverviewStats = async () => {
    try {
      const res = await api.get('/analytics/overview');
      if (res.data.success) {
        setStats(res.data.stats || {});
        setDailyTrends(res.data.dailyTrends || []);
        setRecentActivity(res.data.recentActivity || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-xs font-semibold">
        Loading WhatsApp Automation Platform...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      <Sidebar 
        currentTab={currentTab} 
        setCurrentTab={setCurrentTab} 
        whatsappStatus={whatsappStatus}
        campaigns={campaigns}
        stats={stats}
      />

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <Header 
          whatsappStatus={whatsappStatus} 
          onConnectClick={() => setCurrentTab('whatsapp')} 
        />

        <main className="flex-1 overflow-y-auto p-8">
          {/* 4-Step Progressive Workflow Stepper */}
          <WorkflowStepper 
            currentTab={currentTab} 
            onNavigate={(tab) => setCurrentTab(tab)} 
            whatsappStatus={whatsappStatus} 
            campaigns={campaigns} 
            stats={stats} 
          />

          {currentTab === 'overview' && (
            <OverviewTab 
              stats={stats} 
              campaigns={campaigns}
              liveEvents={liveEvents}
              dailyTrends={dailyTrends} 
              recentActivity={recentActivity} 
              onRefresh={loadCampaigns}
              onNavigate={(tab) => setCurrentTab(tab)} 
            />
          )}

          {currentTab === 'campaigns' && (
            <CampaignsTab 
              campaigns={campaigns} 
              liveEvents={liveEvents}
              whatsappStatus={whatsappStatus}
              stats={stats}
              onRefresh={loadCampaigns} 
              onNavigate={(tab) => setCurrentTab(tab)}
              onNavigateUpload={(cId) => {
                setSelectedCampaignForUpload(cId);
                setCurrentTab('upload');
              }}
              onNavigateAi={(cId) => {
                setSelectedCampaignForAi(cId || '');
                setCurrentTab('ai-generator');
              }}
            />
          )}

          {currentTab === 'contacts' && (
            <ContactsTab campaigns={campaigns} />
          )}

          {currentTab === 'upload' && (
            <UploadExcelTab 
              campaigns={campaigns} 
              selectedCampaignId={selectedCampaignForUpload}
              whatsappStatus={whatsappStatus}
              onNavigate={(tab) => setCurrentTab(tab)}
              onImportSuccess={(cId) => {
                loadCampaigns();
                loadOverviewStats();
                // Advance to Step 3 (AI Generator)
                if (cId) setSelectedCampaignForAi(cId);
                setCurrentTab('ai-generator');
              }}
            />
          )}

          {currentTab === 'ai-generator' && (
            <AiGeneratorTab 
              campaigns={campaigns} 
              initialCampaignId={selectedCampaignForAi}
              whatsappStatus={whatsappStatus}
              stats={stats}
              onNavigate={(tab) => setCurrentTab(tab)}
              onMessageApproved={() => {
                loadCampaigns();
                loadOverviewStats();
                // Advance to Step 4 (Campaigns) ready to launch
                setCurrentTab('campaigns');
              }}
            />
          )}

          {currentTab === 'follow-ups' && (
            <FollowUpsTab campaigns={campaigns} />
          )}

          {currentTab === 'whatsapp' && (
            <WhatsAppConnectionTab 
              whatsappStatus={whatsappStatus} 
              liveQr={liveQr}
              onRefresh={loadWhatsAppStatus} 
            />
          )}

          {currentTab === 'inbox' && (
            <InboxTab />
          )}

          {currentTab === 'history' && (
            <HistoryTab campaigns={campaigns} />
          )}

          {currentTab === 'settings' && (
            <div className="max-w-2xl mx-auto bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h2 className="text-lg font-bold text-slate-800">Workspace & Tenant Settings</h2>
              <div className="text-xs space-y-2 text-slate-600">
                <p><strong>Tenant ID:</strong> {user?._id || user?.id}</p>
                <p><strong>Registered Email:</strong> {user?.email}</p>
                <p><strong>Business Name:</strong> {user?.businessName || 'Not configured'}</p>
                <p><strong>Tenant Isolation:</strong> Strict DB Query & Queue isolation enabled.</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

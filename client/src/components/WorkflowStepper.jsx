import React from 'react';
import { Smartphone, FileSpreadsheet, Sparkles, Rocket, CheckCircle2, Lock, ArrowRight } from 'lucide-react';

export default function WorkflowStepper({ 
  currentTab, 
  onNavigate, 
  whatsappStatus, 
  campaigns = [], 
  stats = {} 
}) {
  const isStep1Done = Boolean(whatsappStatus?.isConnected);

  const totalContactsCount = Number(stats?.totalContacts || 0) + 
    campaigns.reduce((acc, c) => acc + Number(c.eligibleContacts || c.contactsCount || 0), 0);
  const isStep2Done = isStep1Done && totalContactsCount > 0;

  const hasApprovedCopy = campaigns.some(c => Boolean(c.approvedMessageContent && c.approvedMessageContent.trim().length > 0));
  const isStep3Done = isStep2Done && hasApprovedCopy;

  const isStep4Ready = isStep1Done && isStep2Done && isStep3Done;

  const steps = [
    {
      id: 1,
      tab: 'whatsapp',
      title: 'Step 1: Connect WhatsApp',
      desc: isStep1Done 
        ? `Linked (${whatsappStatus?.account?.displayPhoneNumber || 'Active'})` 
        : 'Scan QR code with your phone',
      icon: Smartphone,
      isDone: isStep1Done,
      isUnlocked: true,
      badge: isStep1Done ? 'Completed' : 'Required First'
    },
    {
      id: 2,
      tab: 'upload',
      title: 'Step 2: Upload Excel Contacts',
      desc: isStep2Done 
        ? `${totalContactsCount} contacts loaded` 
        : isStep1Done ? 'Upload customer phone list' : 'Locked until Step 1',
      icon: FileSpreadsheet,
      isDone: isStep2Done,
      isUnlocked: isStep1Done,
      badge: isStep2Done ? 'Completed' : isStep1Done ? 'Ready to Upload' : 'Locked'
    },
    {
      id: 3,
      tab: 'ai-generator',
      title: 'Step 3: Generate AI Copy',
      desc: isStep3Done 
        ? 'Marketing copy approved' 
        : isStep2Done ? 'Create personalized message' : 'Locked until Step 2',
      icon: Sparkles,
      isDone: isStep3Done,
      isUnlocked: isStep2Done,
      badge: isStep3Done ? 'Completed' : isStep2Done ? 'Ready to Generate' : 'Locked'
    },
    {
      id: 4,
      tab: 'campaigns',
      title: 'Step 4: Launch Outreach',
      desc: isStep4Ready 
        ? 'Ready to dispatch to phones' 
        : 'Locked until Steps 1-3 complete',
      icon: Rocket,
      isDone: campaigns.some(c => c.status === 'running' || c.status === 'completed'),
      isUnlocked: isStep3Done,
      badge: isStep4Ready ? 'Unlocked & Ready' : 'Locked'
    }
  ];

  const handleStepClick = (step) => {
    if (!step.isUnlocked) {
      if (!isStep1Done) {
        alert('🔒 Step Locked: Please complete Step 1 (Link your WhatsApp) first.');
        onNavigate('whatsapp');
      } else if (!isStep2Done) {
        alert('🔒 Step Locked: Please complete Step 2 (Upload Excel Contacts) first.');
        onNavigate('upload');
      } else if (!isStep3Done) {
        alert('🔒 Step Locked: Please complete Step 3 (Generate & Approve AI Copy) first.');
        onNavigate('ai-generator');
      }
      return;
    }
    onNavigate(step.tab);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs mb-6">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Automated Campaign Setup Workflow
          </h3>
        </div>
        <span className="text-[11px] font-semibold text-slate-500">
          Progress: {isStep4Ready ? '4 of 4 Steps Complete 🎉' : `${(isStep1Done ? 1 : 0) + (isStep2Done ? 1 : 0) + (isStep3Done ? 1 : 0)} of 4 Steps Complete`}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isCurrentTab = currentTab === step.tab;

          let cardStyle = '';
          if (step.isDone) {
            cardStyle = 'bg-emerald-50/70 border-emerald-300 text-emerald-950 hover:bg-emerald-100/70';
          } else if (step.isUnlocked) {
            cardStyle = 'bg-white border-brand-500 text-slate-900 shadow-sm ring-2 ring-brand-100 hover:bg-slate-50';
          } else {
            cardStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed';
          }

          if (isCurrentTab) {
            cardStyle += ' ring-2 ring-emerald-600';
          }

          return (
            <div
              key={step.id}
              onClick={() => handleStepClick(step)}
              className={`p-3 rounded-xl border transition-all cursor-pointer relative flex flex-col justify-between ${cardStyle}`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    step.isDone 
                      ? 'bg-emerald-600 text-white' 
                      : step.isUnlocked 
                      ? 'bg-brand-50 text-brand-600' 
                      : 'bg-slate-200 text-slate-500'
                  }`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold leading-tight line-clamp-1">{step.title}</h4>
                    <p className="text-[11px] text-slate-500 leading-tight mt-0.5 line-clamp-1">{step.desc}</p>
                  </div>
                </div>

                {step.isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : !step.isUnlocked ? (
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                )}
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-100/80">
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                  step.isDone 
                    ? 'bg-emerald-100 text-emerald-800' 
                    : step.isUnlocked 
                    ? 'bg-brand-50 text-brand-700 font-semibold' 
                    : 'bg-slate-200 text-slate-600'
                }`}>
                  {step.badge}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">0{step.id}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

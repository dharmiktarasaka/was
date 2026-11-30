import React, { useState, useEffect } from 'react';
import { MessageSquare, Send, CheckCheck, Clock, User, Tag } from 'lucide-react';
import api from '../services/api';

export default function InboxTab() {
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      const res = await api.get('/conversations');
      if (res.data.success) {
        setConversations(res.data.conversations || []);
        if (res.data.conversations.length > 0 && !selectedConv) {
          selectConversation(res.data.conversations[0]);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const selectConversation = async (conv) => {
    setSelectedConv(conv);
    try {
      const res = await api.get(`/conversations/${conv._id}`);
      if (res.data.success) {
        setMessages(res.data.messages || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedConv) return;

    setSending(true);
    try {
      const res = await api.post(`/conversations/${selectedConv._id}/reply`, {
        text: replyText
      });
      if (res.data.success) {
        setMessages([...messages, res.data.message]);
        setReplyText('');
        loadConversations();
      }
    } catch (e) {
      alert(e.response?.data?.message || 'Error sending reply');
    } finally {
      setSending(false);
    }
  };

  const updateCategory = async (category) => {
    if (!selectedConv) return;
    try {
      await api.patch(`/conversations/${selectedConv._id}/category`, { category });
      setSelectedConv({ ...selectedConv, replyCategory: category });
      loadConversations();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="h-[calc(100vh-140px)] flex bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Left Conversations Sidebar */}
      <div className="w-80 border-r border-slate-200 flex flex-col shrink-0">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-800 text-sm">Customer Inquiries</h3>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">
            {conversations.length} Threads
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {conversations.length > 0 ? (
            conversations.map(conv => (
              <div
                key={conv._id}
                onClick={() => selectConversation(conv)}
                className={`p-3.5 cursor-pointer transition-all ${
                  selectedConv?._id === conv._id ? 'bg-brand-50/70 border-l-4 border-brand-wa' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-xs text-slate-900 truncate">
                    {conv.contactName || conv.contactPhone}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(conv.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">{conv.lastMessageText || 'No message'}</p>
                {conv.replyCategory && conv.replyCategory !== 'none' && (
                  <span className="inline-block mt-1 text-[10px] font-semibold text-brand-700 bg-brand-100/60 px-1.5 py-0.2 rounded">
                    {conv.replyCategory}
                  </span>
                )}
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-xs text-slate-400">
              No incoming messages yet. Customer replies via WhatsApp Webhook will appear here.
            </div>
          )}
        </div>
      </div>

      {/* Right Chat Panel */}
      {selectedConv ? (
        <div className="flex-1 flex flex-col bg-slate-50/50">
          {/* Header */}
          <div className="p-4 border-b border-slate-200 bg-white flex items-center justify-between">
            <div>
              <h4 className="font-bold text-xs text-slate-800">{selectedConv.contactName || 'Lead'}</h4>
              <p className="text-[11px] font-mono text-slate-500">{selectedConv.contactPhone}</p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Category:</span>
              <select
                value={selectedConv.replyCategory || 'none'}
                onChange={(e) => updateCategory(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-1.5 font-semibold text-slate-700"
              >
                <option value="none">None</option>
                <option value="Interested">Interested</option>
                <option value="Not Interested">Not Interested</option>
                <option value="Need More Information">Need More Information</option>
                <option value="Follow-Up Required">Follow-Up Required</option>
                <option value="Converted">Converted</option>
                <option value="Do Not Contact">Do Not Contact</option>
              </select>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map(m => {
              const isOut = m.direction === 'outbound';
              return (
                <div key={m._id} className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-md rounded-2xl p-3 text-xs shadow-xs ${
                    isOut ? 'bg-brand-50 text-slate-900 border border-emerald-100' : 'bg-white text-slate-900 border border-slate-200'
                  }`}>
                    <p className="whitespace-pre-line">{m.content}</p>
                    <div className="mt-1 text-[10px] text-slate-400 text-right flex items-center justify-end gap-1">
                      <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {isOut && <CheckCheck className="w-3 h-3 text-emerald-600" />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Reply Form */}
          <form onSubmit={handleSendReply} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Type your official WhatsApp reply..."
              className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button
              type="submit"
              disabled={sending || !replyText.trim()}
              className="px-4 py-2.5 rounded-xl bg-brand-wa hover:bg-brand-wadark text-white font-semibold text-xs shadow-sm flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
          Select an inquiry thread to view conversation.
        </div>
      )}
    </div>
  );
}

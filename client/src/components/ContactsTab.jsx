import React, { useState, useEffect } from 'react';
import { Users, Search, Trash2, UserPlus, Filter, ShieldAlert } from 'lucide-react';
import api from '../services/api';

export default function ContactsTab({ campaigns }) {
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCampaign, setSelectedCampaign] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newContact, setNewContact] = useState({ name: '', phone: '', company: '', city: '', email: '' });

  useEffect(() => {
    loadContacts();
  }, [search, selectedCampaign]);

  const loadContacts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/contacts', {
        params: { search, campaignId: selectedCampaign || undefined }
      });
      if (res.data.success) {
        setContacts(res.data.contacts);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/contacts', newContact);
      if (res.data.success) {
        setShowAddModal(false);
        setNewContact({ name: '', phone: '', company: '', city: '', email: '' });
        loadContacts();
      }
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to add contact');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this contact?')) return;
    try {
      await api.delete(`/contacts/${id}`);
      loadContacts();
    } catch (e) {
      alert('Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Contact Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Isolated tenant contact directory with consent verification, opt-out suppression and engagement tracking.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 rounded-xl bg-brand-wa hover:bg-brand-wadark text-white font-semibold text-xs shadow-sm flex items-center gap-1.5"
        >
          <UserPlus className="w-4 h-4" /> Add Single Contact
        </button>
      </div>

      {/* Filter and search bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center gap-3 justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone or company..."
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5"
          />
        </div>

        <select
          value={selectedCampaign}
          onChange={(e) => setSelectedCampaign(e.target.value)}
          className="w-full sm:w-auto text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700"
        >
          <option value="">All Campaigns</option>
          {campaigns.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
      </div>

      {/* Contacts Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
              <tr>
                <th className="p-3.5 font-semibold">Name</th>
                <th className="p-3.5 font-semibold">Phone Number</th>
                <th className="p-3.5 font-semibold">Company & City</th>
                <th className="p-3.5 font-semibold">Consent Status</th>
                <th className="p-3.5 font-semibold">Reply Category</th>
                <th className="p-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contacts.length > 0 ? (
                contacts.map(c => (
                  <tr key={c._id} className="hover:bg-slate-50">
                    <td className="p-3.5 font-semibold text-slate-900">{c.name}</td>
                    <td className="p-3.5 font-mono text-brand-700">{c.phone}</td>
                    <td className="p-3.5 text-slate-600">
                      {c.company ? `${c.company} ` : ''}{c.city ? `• ${c.city}` : ''}
                    </td>
                    <td className="p-3.5">
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                        c.isSuppressed || c.consentStatus === 'opted_out'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {c.isSuppressed ? 'Opted Out / Suppressed' : 'Opted-In'}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span className="text-[11px] text-slate-600 font-medium">
                        {c.replyCategory !== 'none' ? c.replyCategory : '—'}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => handleDelete(c._id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-slate-400 text-xs">
                    {loading ? 'Loading contacts...' : 'No contacts found. Upload an Excel list to get started.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add single contact modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Add Single Contact</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={newContact.name}
                  onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Phone Number *</label>
                <input
                  type="text"
                  required
                  value={newContact.phone}
                  onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                  placeholder="e.g. 9876543210 or +919876543210"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2 font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Company</label>
                <input
                  type="text"
                  value={newContact.company}
                  onChange={(e) => setNewContact({ ...newContact, company: e.target.value })}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">City</label>
                <input
                  type="text"
                  value={newContact.city}
                  onChange={(e) => setNewContact({ ...newContact, city: e.target.value })}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-wa text-white text-xs font-semibold shadow-xs"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { Notice } from '@/types/erp.types';
import { BellRing, Plus, Calendar, User, AlertCircle, X, Loader2 } from 'lucide-react';

export const NoticesView: React.FC = () => {
  const { currentInstitution, currentUser, refreshInstitution } = useAuth();
  const [notices, setNotices] = useState<Notice[]>(erpStore.getNotices(currentInstitution.id));
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [target, setTarget] = useState<'ALL' | 'STUDENTS' | 'PARENTS' | 'STAFF'>('ALL');
  const [priority, setPriority] = useState<'LOW' | 'NORMAL' | 'URGENT'>('NORMAL');

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !title || !content) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/notices', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          title,
          content,
          date: new Date().toISOString().split('T')[0],
          target,
          priority,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not publish notice.');
        return;
      }

      await refreshInstitution();
      setNotices(erpStore.getNotices(currentInstitution.id));
      setShowModal(false);
      setTitle('');
      setContent('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl font-bold font-headline text-slate-900">Notice Board & Academic Announcements</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Broadcast emergency alerts, fee deadlines, date sheets and circulars to students, parents and staff
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-600 transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>+ Publish New Notice</span>
        </button>
      </div>

      <div className="space-y-4">
        {notices.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-10 text-center text-xs text-slate-400">
            No notices published yet for {currentInstitution.name}. Click <strong>+ Publish New Notice</strong> above to post an announcement.
          </div>
        ) : (
          notices.map((n) => (
          <div key={n.id} className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs text-xs space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  n.priority === 'URGENT' ? 'bg-red-100 text-red-800' :
                  n.priority === 'NORMAL' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'
                }`}>
                  {n.priority}
                </span>
                <h3 className="font-bold text-slate-900 text-sm">{n.title}</h3>
              </div>
              <span className="text-slate-400 text-[11px] flex items-center gap-1 font-mono">
                <Calendar className="w-3 h-3" /> {n.date}
              </span>
            </div>

            <p className="text-slate-700 leading-relaxed text-xs pt-1">{n.content}</p>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
              <span>Published by: <strong className="text-slate-600">{n.author}</strong></span>
              <span className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-slate-600 font-semibold">
                Target: {n.target}
              </span>
            </div>
          </div>
        ))
        )}
      </div>

      {/* Publish Notice Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm font-headline">Publish New Notice</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateNotice} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notice Headline *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sports Day Schedule / Fee Deadline"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notice Body *</label>
                <textarea
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write complete notice description..."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Audience</label>
                  <select
                    value={target}
                    onChange={(e) => setTarget(e.target.value as any)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="ALL">Entire Institution</option>
                    <option value="STUDENTS">Students Only</option>
                    <option value="PARENTS">Parents Only</option>
                    <option value="STAFF">Staff & Faculty</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="URGENT">Urgent Alert</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-blue-700 hover:bg-blue-600 rounded-lg shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Publishing...' : 'Publish Notice'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

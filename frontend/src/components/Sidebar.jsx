import React from 'react';
import { Plus, Trash2, Clock3, Sparkles, MessageSquareText } from 'lucide-react';
import { motion } from 'framer-motion';

const PERIODS = ['Today', 'Yesterday', 'Last 7 Days', 'Older'];

export default function Sidebar({ sessions, activeSessionId, onSelectSession, onNewChat, onDeleteSession }) {
  const sortedSessions = [...sessions].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const groupSessions = (items) => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - 7);

    return PERIODS.reduce((acc, period) => {
      acc[period] = [];
      return acc;
    }, {});
  };

  const groupedSessions = groupSessions(sortedSessions);

  sortedSessions.forEach((session) => {
    const createdAt = new Date(session.createdAt);
    const now = new Date();
    const sameDay = createdAt.toDateString() === now.toDateString();
    const yesterday = createdAt.toDateString() === new Date(now.getTime() - 86400000).toDateString();
    const withinWeek = createdAt >= new Date(now.getTime() - 7 * 86400000);

    if (sameDay) groupedSessions.Today.push(session);
    else if (yesterday) groupedSessions.Yesterday.push(session);
    else if (withinWeek) groupedSessions['Last 7 Days'].push(session);
    else groupedSessions.Older.push(session);
  });

  return (
    <div className="flex h-screen w-72 flex-col border-r border-white/10 bg-slate-950/80">
      <div className="border-b border-white/10 p-5">
        <div className="mb-4 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.35em] text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
          Conversation History
        </div>
        <button
          onClick={onNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-500/90 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-500/20 transition-all hover:bg-cyan-400"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        {sessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.03] p-6 text-center text-sm text-slate-500">
            No conversations yet. Start a new one whenever you are ready.
          </div>
        ) : (
          PERIODS.map((period) => {
            const items = groupedSessions[period];
            if (!items?.length) return null;

            return (
              <div key={period} className="mb-4">
                <div className="mb-2 flex items-center gap-2 px-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-slate-500">
                  <Clock3 className="h-3 w-3" />
                  {period}
                </div>
                <div className="space-y-2">
                  {items.map((session) => {
                    const isActive = activeSessionId === session.id;
                    return (
                      <motion.div key={session.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="group relative">
                        <button
                          onClick={() => onSelectSession(session.id)}
                          className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-all ${
                            isActive
                              ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200'
                              : 'border-transparent bg-white/[0.03] text-slate-400 hover:border-white/10 hover:bg-white/[0.05] hover:text-slate-200'
                          }`}
                        >
                          <div className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${isActive ? 'bg-cyan-400' : 'bg-slate-600'}`} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
                              <p className="truncate text-sm font-semibold">{session.title || 'New Conversation'}</p>
                            </div>
                            <p className="mt-1 truncate text-[11px] text-slate-500">
                              {session.lastMessage || 'Continue the conversation'}
                            </p>
                            <p className="mt-2 text-[10px] uppercase tracking-[0.2em] text-slate-600">
                              {new Date(session.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm('Permanently delete this chat history?')) {
                              onDeleteSession(session.id);
                            }
                          }}
                          className="absolute right-2 top-2 rounded-full p-1.5 text-slate-600 opacity-0 transition-all group-hover:opacity-100 hover:bg-white/10 hover:text-rose-300"
                          title="Delete Session"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-white/10 bg-slate-900/80 p-4">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 text-[10px] font-bold uppercase text-white">
            JD
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-200">Demo Account</p>
            <p className="truncate text-[11px] text-slate-500">Memory persistence enabled</p>
          </div>
        </div>
      </div>
    </div>
  );
}

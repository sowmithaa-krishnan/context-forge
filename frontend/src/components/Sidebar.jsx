import React from 'react';
import { Plus, MessageSquare, Trash2, Clock, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Sidebar({ sessions, activeSessionId, onSelectSession, onNewChat, onDeleteSession }) {
  return (
    <div className="w-64 border-r border-white/5 h-screen bg-black/20 flex flex-col">
      {/* Branding / New Chat */}
      <div className="p-6 border-b border-white/5">
        <div className="flex items-center gap-2 mb-6 opacity-40">
           <Sparkles className="w-4 h-4" />
           <span className="text-[10px] font-bold uppercase tracking-widest">History Management</span>
        </div>
        <button
          onClick={onNewChat}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition-all shadow-lg shadow-blue-500/20 group"
        >
          <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
          New Chat
        </button>
      </div>

      {/* Session List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scroll">
        <div className="flex items-center gap-2 px-2 pb-2 text-[10px] font-bold text-gray-500 uppercase tracking-widest">
          <Clock className="w-3 h-3" />
          Recent Sessions
        </div>
        
        {sessions.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-xs text-gray-600 italic">No history found</p>
          </div>
        ) : (
          sessions.map((session) => (
            <motion.div
              key={session.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="group relative"
            >
              <button
                onClick={() => onSelectSession(session.id)}
                className={`w-full text-left p-3 rounded-lg flex items-center gap-3 transition-all ${
                  activeSessionId === session.id 
                    ? 'bg-blue-600/10 border border-blue-500/30 text-blue-400' 
                    : 'hover:bg-white/5 border border-transparent text-gray-400 hover:text-gray-200'
                }`}
              >
                <div className={`w-2 h-2 rounded-full ${activeSessionId === session.id ? 'bg-blue-500' : 'bg-gray-700'}`}></div>
                <div className="flex-1 min-w-0">
                    <p className="truncate text-xs font-semibold">{session.title || "New Conversation"}</p>
                    <p className="text-[8px] opacity-40 font-mono">{new Date(session.createdAt).toLocaleDateString()}</p>
                </div>
              </button>
              
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if(confirm("Permanently delete this chat history?")) {
                    onDeleteSession(session.id);
                  }
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                title="Delete Session"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))
        )}
      </div>

      {/* User Footer */}
      <div className="p-4 border-t border-white/5 bg-black/40">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-blue-500 flex items-center justify-center text-[10px] font-bold text-white uppercase border border-white/10 shadow-lg">
            JD
          </div>
          <div className="overflow-hidden">
            <p className="text-xs font-bold text-gray-300 truncate">Demo Account</p>
            <p className="text-[10px] text-gray-500 truncate lowercase font-medium">Memory Persistence: ON</p>
          </div>
        </div>
      </div>
    </div>
  );
}

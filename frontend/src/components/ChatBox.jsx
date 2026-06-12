import React, { useState, useRef, useEffect } from 'react';
import { Send, User, Bot, Loader2 } from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';

export default function ChatBox({ activeSessionId, onMessageProcess, activeFile, onSessionUpdated }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef(null);

  // Load history when session changes OR component mounts
  useEffect(() => {
    if (activeSessionId) {
      loadHistory();
    }
  }, [activeSessionId]);

  const loadHistory = async () => {
    try {
      const response = await axios.get(`/api/history/${activeSessionId}`);
      setMessages(response.data);
    } catch (err) {
      console.error("Failed to load history:", err);
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading || !activeSessionId) return;

    const currentInput = input;
    const userMsg = { role: 'user', content: currentInput, timestamp: new Date().toISOString() };
    
    // Optimistic Update
    const updatedWithUser = [...messages, userMsg];
    setMessages(updatedWithUser);
    setInput('');
    setIsLoading(true);

    try {
      const response = await axios.post('/api/chat', { 
        message: currentInput,
        sessionId: activeSessionId,
        activeFile: activeFile
      });
      
      const { answer, pipeline } = response.data;
      
      const assistantMsg = { role: 'assistant', content: answer, timestamp: new Date().toISOString() };
      setMessages([...updatedWithUser, assistantMsg]);
      onMessageProcess(pipeline);

      // If it was the first message, refresh sidebar sessions to get generated title
      if (messages.length === 0) {
        onSessionUpdated();
      }
    } catch (error) {
      console.error('Chat error:', error);
      const errorMsg = { role: 'assistant', content: 'Pipeline interruption. Please verify Weaviate/Groq connectivity.', timestamp: new Date().toISOString() };
      setMessages([...updatedWithUser, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="glass-card flex flex-col h-[600px] overflow-hidden shadow-2xl">
      {/* Header Info */}
      <div className="px-6 py-3 border-b border-white/5 bg-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Active Session: {activeSessionId?.slice(0,8)}...</span>
        </div>
        {activeFile && (
          <div className="flex items-center gap-2 px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded text-[9px] text-blue-400 font-bold uppercase">
            Context: {activeFile}
          </div>
        )}
      </div>

      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-6 custom-scroll"
      >
        <AnimatePresence initial={false}>
          {messages.length === 0 && !isLoading && (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-20 py-20">
              <Bot className="w-12 h-12 mb-4" />
              <p className="text-sm font-medium">Session initialized. Memory is empty.</p>
            </div>
          )}
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 shadow-lg ${msg.role === 'user' ? 'bg-blue-600' : 'bg-purple-600'}`}>
                  {msg.role === 'user' ? <User className="w-5 h-5 text-white" /> : <Bot className="w-5 h-5 text-white" />}
                </div>
                <div className={`p-4 rounded-2xl text-sm leading-relaxed shadow-sm ${msg.role === 'user' ? 'bg-blue-600 text-white border border-blue-500/30' : 'bg-white/5 text-gray-200 border border-white/10'}`}>
                  {msg.content}
                  <div className={`text-[8px] mt-2 opacity-50 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white/5 p-4 rounded-2xl border border-white/10 flex items-center gap-3">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Processing Context...</span>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-white/5 bg-black/40">
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={activeSessionId ? "Ask a question..." : "Select a session to start..."}
            disabled={!activeSessionId || isLoading}
            className="w-full bg-white/5 border border-white/10 rounded-xl py-4 pl-5 pr-14 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all shadow-inner"
          />
          <button
            onClick={handleSend}
            disabled={isLoading || !input.trim() || !activeSessionId}
            className="absolute right-2 top-2 bottom-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:opacity-50 rounded-lg text-white transition-all shadow-lg shadow-blue-500/20 active:scale-95"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        <div className="flex items-center justify-center gap-2 mt-2">
            <div className="h-[1px] w-4 bg-white/10"></div>
            <p className="text-[9px] text-gray-600 font-bold uppercase tracking-[0.2em]">
              Production Memory: Sliding Window (20 Messages)
            </p>
            <div className="h-[1px] w-4 bg-white/10"></div>
        </div>
      </div>
    </div>
  );
}

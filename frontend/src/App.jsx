import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import UploadZone from './components/UploadZone';
import ChatBox from './components/ChatBox';
import AnalyticsDashboard from './components/AnalyticsDashboard';
import { getOrCreateUserId } from './utils/userId';
import { Sparkles, Database, Code2, MessageSquare, Plus } from 'lucide-react';

function App() {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [pipelineData, setPipelineData] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [dbStatus, setDbStatus] = useState('Checking...');
  const [activeFile, setActiveFile] = useState(null);
  const [userId] = useState(() => getOrCreateUserId());
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      // 1. Check health
      const health = await fetch('/api/health');
      const healthData = await health.json();
      setDbStatus(healthData.status === 'ok' ? 'Connected' : 'Error');

      // 2. Fetch Sessions
      const r = await fetch(`/api/sessions?userId=${encodeURIComponent(userId)}`);
      const data = await r.json();
      setSessions(data);

      // 3. Persistent Session Logic
      const savedId = localStorage.getItem('context_forge_active_session');
      
      if (savedId && data.find(s => s.id === savedId)) {
        // Restore existing
        setActiveSessionId(savedId);
      } else if (data.length > 0) {
        // Pick latest
        setActiveSessionId(data[0].id);
        localStorage.setItem('context_forge_active_session', data[0].id);
      } else {
        // AUTO-CREATE FIRST SESSION (Requirement)
        await handleNewChat();
      }
    } catch (e) {
      console.error("Initialization failed", e);
    } finally {
      setIsInitializing(false);
    }
  };

  const handleNewChat = async () => {
    try {
      const r = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
      const newSession = await r.json();
      
      setSessions(prev => [newSession, ...prev]);
      setActiveSessionId(newSession.id);
      localStorage.setItem('context_forge_active_session', newSession.id);
      setPipelineData(null);
      setLastResult(null);
      return newSession.id;
    } catch (e) {
      console.error("Failed to create session", e);
    }
  };

  const handleSelectSession = (id) => {
    setActiveSessionId(id);
    localStorage.setItem('context_forge_active_session', id);
    setPipelineData(null);
    setLastResult(null);
  };

  const handleDeleteSession = async (id) => {
    try {
      await fetch(`/api/session/${id}`, { method: 'DELETE' });
      const remaining = sessions.filter(s => s.id !== id);
      setSessions(remaining);
      
      if (activeSessionId === id) {
        if (remaining.length > 0) {
          handleSelectSession(remaining[0].id);
        } else {
          setActiveSessionId(null);
          localStorage.removeItem('context_forge_active_session');
          // Auto-recreate if empty? Optional, but keeps app alive.
          handleNewChat();
        }
      }
    } catch (e) {
      console.error("Failed to delete session", e);
    }
  };

  if (isInitializing) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 bg-blue-600 rounded-2xl animate-pulse glow-blue"></div>
          <p className="text-gray-500 font-mono text-sm uppercase tracking-tighter">Initializing ContextForge...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex bg-background text-foreground h-screen overflow-hidden">
      <Sidebar 
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
      />

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto custom-scroll selection:bg-accent-primary/30">
        {/* Navbar */}
        <nav className="border-b border-white/5 bg-black/40 backdrop-blur-xl sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center glow-blue">
                <Sparkles className="text-white w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">Context<span className="text-blue-500">Forge</span></h1>
                <p className="text-[10px] text-gray-500 font-mono uppercase tracking-widest">Persistent Conversational RAG</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <button 
                onClick={async () => {
                  if(confirm("Wipe all document data? This won't affect chat sessions.")) {
                    await fetch('/api/clear', { method: 'DELETE' });
                    setPipelineData(null);
      setLastResult(null);
                  }
                }}
                className="text-[10px] font-bold uppercase py-1 px-3 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors"
              >
                Clear Docs
              </button>
              <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10">
                <Database className={`w-3 h-3 ${dbStatus === 'Connected' ? 'text-green-500' : 'text-red-500'}`} />
                <span className="text-[10px] font-bold uppercase text-gray-400">Weaviate: {dbStatus}</span>
              </div>
            </div>
          </div>
        </nav>

        <main className="max-w-7xl mx-auto px-6 pt-12 w-full pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 flex flex-col gap-8">
              <UploadZone
                activeFile={activeFile}
                onUploadComplete={(data) => setActiveFile(data.fileName)}
                userId={userId}
              />
              <ChatBox
                activeSessionId={activeSessionId}
                onMessageProcess={setPipelineData}
                onResult={setLastResult}
                activeFile={activeFile}
                userId={userId}
                onSessionUpdated={() => initializeApp()}
              />
            </div>

            <div className="lg:col-span-4 h-[calc(100vh-140px)]">
              <div className="sticky top-28 h-full bg-black/20 backdrop-blur-sm border border-white/5 rounded-2xl p-6 overflow-hidden">
                <AnalyticsDashboard
                  pipelineData={pipelineData}
                  sessionId={activeSessionId}
                  lastResult={lastResult}
                />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;

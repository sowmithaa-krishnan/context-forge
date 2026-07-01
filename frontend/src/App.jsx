import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import UploadZone from './components/UploadZone';
import ChatBox from './components/ChatBox';
import PipelineDashboard from './components/PipelineDashboard';
import { getOrCreateUserId } from './utils/userId';
import { Sparkles, Database, Brain, ShieldCheck, RefreshCw } from 'lucide-react';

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
      let healthOk = false;
      try {
        const health = await fetch('/api/health');
        if (health.ok) {
          const healthData = await health.json();
          healthOk = healthData.status === 'ok';
        }
      } catch (err) {
        console.warn('Health check failed to parse or connect', err);
      }
      setDbStatus(healthOk ? 'Connected' : 'Error');

      const r = await fetch(`/api/sessions?userId=${encodeURIComponent(userId)}`);
      if (!r.ok) throw new Error(`Sessions fetch failed: ${r.status}`);
      const data = await r.json();
      setSessions(data);

      const savedId = localStorage.getItem('context_forge_active_session');

      if (savedId && data.find((s) => s.id === savedId)) {
        setActiveSessionId(savedId);
      } else if (data.length > 0) {
        setActiveSessionId(data[0].id);
        localStorage.setItem('context_forge_active_session', data[0].id);
      } else {
        await handleNewChat();
      }
    } catch (e) {
      console.error('Initialization failed', e);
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

      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(newSession.id);
      localStorage.setItem('context_forge_active_session', newSession.id);
      setPipelineData(null);
      setLastResult(null);
      return newSession.id;
    } catch (e) {
      console.error('Failed to create session', e);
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
      const remaining = sessions.filter((s) => s.id !== id);
      setSessions(remaining);

      if (activeSessionId === id) {
        if (remaining.length > 0) {
          handleSelectSession(remaining[0].id);
        } else {
          setActiveSessionId(null);
          localStorage.removeItem('context_forge_active_session');
          handleNewChat();
        }
      }
    } catch (e) {
      console.error('Failed to delete session', e);
    }
  };

  if (isInitializing) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-white/10 bg-slate-900/70 px-8 py-8 shadow-2xl shadow-black/30">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-violet-500 shadow-lg shadow-cyan-500/20">
            <Brain className="h-7 w-7 text-white" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white">Initializing your AI workspace</p>
            <p className="mt-1 text-xs uppercase tracking-[0.35em] text-slate-500">Persistent Conversational AI</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <nav className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 via-sky-500 to-violet-500 shadow-lg shadow-cyan-500/20">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-white">Persistent Conversational AI</h1>
                <p className="text-[11px] text-slate-400">AI Assistant with Persistent Memory</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={async () => {
                  if (confirm('Reset the attached knowledge without affecting your chat history?')) {
                    await fetch('/api/clear', { method: 'DELETE' });
                    setPipelineData(null);
                    setLastResult(null);
                  }
                }}
                className="rounded-full border border-slate-700/80 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.25em] text-slate-300 transition-all hover:border-amber-400/40 hover:text-amber-200"
              >
                Reset Knowledge
              </button>
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
                <Database className={`h-3.5 w-3.5 ${dbStatus === 'Connected' ? 'text-emerald-400' : 'text-rose-400'}`} />
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">Weaviate: {dbStatus}</span>
              </div>
            </div>
          </div>
        </nav>

        <main className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-4">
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

            <aside className="lg:sticky lg:top-4 lg:h-[calc(100vh-120px)]">
              <div className="h-full rounded-[28px] border border-white/10 bg-slate-900/70 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl">
                <PipelineDashboard
                  pipelineData={pipelineData}
                  sessionId={activeSessionId}
                  lastResult={lastResult}
                />
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;

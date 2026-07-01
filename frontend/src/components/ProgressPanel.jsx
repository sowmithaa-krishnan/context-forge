import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function ProgressPanel({ sessionId }) {
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let interval;
    const fetchProgress = async () => {
      if (!sessionId) return;
      try {
        const res = await axios.get(`/api/workflow/${sessionId}`);
        setProgress(res.data);
      } catch (err) {
        console.error('Progress fetch failed:', err);
        setProgress(null);
      } finally {
        setLoading(false);
      }
    };

    fetchProgress();
    interval = setInterval(fetchProgress, 2500);
    return () => clearInterval(interval);
  }, [sessionId]);

  if (!sessionId) {
    return <div className="p-4 text-gray-400">Select a session to view workflow progress.</div>;
  }

  if (loading) {
    return <div className="p-4 text-gray-400">Loading workflow progress...</div>;
  }

  if (!progress) {
    return <div className="p-4 text-gray-400">No workflow progress available yet.</div>;
  }

  const { currentAgent, currentStep, completedSteps, remainingSteps, durationMs, status } = progress;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 shadow-xl">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-blue-400 font-semibold">Workflow Status</p>
            <h3 className="mt-2 text-lg font-bold text-white">{status === 'running' ? 'In Progress' : status === 'completed' ? 'Completed' : 'Idle'}</h3>
          </div>
          <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-gray-300">
            {durationMs} ms
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-white/5 p-3 border border-white/5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-gray-500">Current Agent</p>
            <p className="mt-2 text-sm font-semibold text-white">{currentAgent || 'LangGraph'}</p>
          </div>
          <div className="rounded-2xl bg-white/5 p-3 border border-white/5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-gray-500">Current Step</p>
            <p className="mt-2 text-sm font-semibold text-white">{currentStep || 'Waiting for input'}</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5">
        <p className="text-xs uppercase tracking-[0.24em] text-gray-500 font-semibold mb-3">Progress</p>
        <div className="space-y-3">
          {completedSteps.map((step) => (
            <div key={step} className="flex items-center gap-3 text-sm text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>{step}</span>
            </div>
          ))}
          {currentStep && !completedSteps.includes(currentStep) && (
            <div className="flex items-center gap-3 text-sm text-blue-300">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              <span>{currentStep}</span>
            </div>
          )}
          {remainingSteps.map((step) => (
            <div key={step} className="flex items-center gap-3 text-sm text-gray-400">
              <span className="w-2 h-2 rounded-full bg-gray-500" />
              <span>{step}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

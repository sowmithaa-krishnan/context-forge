import React, { useState, useEffect } from 'react';
import axios from 'axios';

const ExplainabilityTimeline = ({ sessionId }) => {
  const [trace, setTrace] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axios.get(`http://localhost:3001/api/trace/${sessionId}`);
        setTrace(res.data);
      } catch (err) {
        console.error('Failed to fetch trace:', err);
      } finally {
        setLoading(false);
      }
    };
    if (sessionId) fetchData();
  }, [sessionId]);

  if (loading) return <div className="p-4 text-gray-400">Loading trace...</div>;
  if (!trace) return <div className="p-4 text-gray-400">No reasoning trace available.</div>;

  return (
    <div className="bg-[#0b0f19] rounded-2xl border border-[#1e293b] p-8 shadow-2xl">
      <div className="flex items-center gap-4 mb-10 pb-6 border-b border-white/5">
        <div className="bg-purple-500/10 p-3 rounded-lg border border-purple-500/20">
          <svg className="w-6 h-6 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <div>
          <h2 className="text-xl font-bold text-white uppercase tracking-widest">Reasoning Pipeline</h2>
          <p className="text-xs text-gray-500 font-mono mt-1">Trace ID: {trace.traceId}</p>
        </div>
      </div>

      <div className="space-y-12 relative">
        {/* Connection Line */}
        <div className="absolute left-6 top-2 bottom-2 w-px bg-white/5" />

        {trace.steps.map((step, i) => (
          <div key={i} className="relative pl-12 group">
            {/* Timeline Dot */}
            <div className={`absolute left-0 top-0 w-12 h-12 rounded-xl flex items-center justify-center border transition-all duration-300 ${
              step.status === 'completed' 
                ? 'bg-[#1e293b] border-white/10 group-hover:border-purple-500/40' 
                : 'bg-red-500/10 border-red-500/20'
            }`}>
              <span className="text-xs font-bold text-gray-400">{i + 1}</span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-white uppercase tracking-wider">{step.stage}</span>
                {step.durationMs && (
                  <span className="text-[10px] font-mono text-purple-400 font-bold px-2 py-0.5 bg-purple-500/5 rounded border border-purple-500/10">
                    {step.durationMs}ms
                  </span>
                )}
              </div>
              
              <div className="text-xs text-gray-400 leading-relaxed max-w-2xl bg-white/5 p-4 rounded-xl border border-white/5 group-hover:bg-white/[0.07] transition-all">
                {step.data?.reason || step.data?.output || JSON.stringify(step.data)}
              </div>
            </div>
          </div>
        ))}
      </div>

      {trace.summary && (
        <div className="mt-12 p-6 bg-purple-500/5 rounded-2xl border border-purple-500/10">
          <h3 className="text-xs font-bold text-purple-400 uppercase tracking-widest mb-4">Pipeline Summary</h3>
          <div className="grid grid-cols-3 gap-6 text-xs">
            <div>
              <div className="text-gray-500 mb-1 uppercase tracking-tighter">Intent</div>
              <div className="text-white font-bold">{trace.summary.routerDecision?.intent || 'DOCUMENT_QUESTION'}</div>
            </div>
            <div>
              <div className="text-gray-500 mb-1 uppercase tracking-tighter">Confidence</div>
              <div className="text-white font-bold">{(trace.summary.confidence * 100).toFixed(1)}%</div>
            </div>
            <div>
              <div className="text-gray-500 mb-1 uppercase tracking-tighter">Total Time</div>
              <div className="text-white font-bold">{trace.durationMs}ms</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExplainabilityTimeline;

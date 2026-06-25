import React, { useState } from 'react';
import { GitBranch, Clock } from 'lucide-react';

export default function TraceTimeline({ sessionId, trace }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(trace || null);
  const [error, setError] = useState(null);

  const fetchTrace = async () => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`/api/trace/${sessionId}`);
      if (!r.ok) throw new Error((await r.json()).error || 'No trace');
      setData(await r.json());
    } catch (e) {
      setError(e.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (sessionId) fetchTrace();
  }, [sessionId]);

  const steps = data?.steps || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Explainability Trace</h3>
        </div>
        <button
          onClick={fetchTrace}
          disabled={loading || !sessionId}
          className="text-[10px] text-blue-400 hover:text-blue-300 disabled:opacity-40"
        >
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {data?.summary && (
        <div className="p-3 rounded-lg bg-white/5 border border-white/10 text-[10px] space-y-1">
          <div><span className="text-gray-500">Query:</span> {data.summary.query?.slice(0, 80)}</div>
          {data.summary.rewrite && <div><span className="text-gray-500">Rewrite:</span> {data.summary.rewrite?.slice(0, 80)}</div>}
          {data.summary.confidence != null && (
            <div><span className="text-gray-500">Confidence:</span> {(data.summary.confidence * 100).toFixed(0)}% ({data.summary.confidenceLevel})</div>
          )}
        </div>
      )}

      <div className="relative pl-4 border-l border-white/10 space-y-3 max-h-72 overflow-y-auto custom-scroll">
        {steps.length === 0 && !loading && (
          <p className="text-xs text-gray-600">No trace steps recorded yet.</p>
        )}
        {steps.map((step, i) => (
          <div key={i} className="relative">
            <div className="absolute -left-[21px] w-2 h-2 rounded-full bg-blue-500 mt-1" />
            <div className="text-xs font-semibold text-gray-200">{step.stage}</div>
            <div className="flex items-center gap-2 text-[10px] text-gray-500">
              <Clock className="w-3 h-3" />
              {step.durationMs != null ? `${step.durationMs}ms` : step.status}
            </div>
          </div>
        ))}
      </div>

      {data?.durationMs != null && (
        <div className="text-[10px] text-gray-500 text-right">Total trace: {data.durationMs}ms</div>
      )}
    </div>
  );
}

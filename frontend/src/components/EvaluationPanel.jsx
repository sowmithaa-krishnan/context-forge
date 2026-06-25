import React, { useState } from 'react';
import { BarChart3, Play, Loader2 } from 'lucide-react';

export default function EvaluationPanel() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const runEvaluation = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ k: 5, retrievalMode: 'hybrid', topK: 15 })
      });
      if (!r.ok) throw new Error((await r.json()).error || 'Evaluation failed');
      setReport(await r.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const loadLastReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch('/api/evaluation/report');
      if (!r.ok) throw new Error((await r.json()).error || 'No report');
      setReport(await r.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const summary = report?.summary;
  const perQuery = report?.perQuery || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-green-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Retrieval Evaluation</h3>
        </div>
        <div className="flex gap-2">
          <button onClick={loadLastReport} disabled={loading} className="text-[10px] text-gray-400 hover:text-white">Last</button>
          <button
            onClick={runEvaluation}
            disabled={loading}
            className="flex items-center gap-1 text-[10px] bg-green-600/20 text-green-400 px-2 py-1 rounded border border-green-500/30"
          >
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
            Run
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {summary && (
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(summary).map(([k, v]) => (
            <div key={k} className="p-2 rounded-lg bg-white/5 border border-white/10">
              <div className="text-[9px] text-gray-500 uppercase">{k}</div>
              <div className="text-sm font-bold text-white">{v}</div>
            </div>
          ))}
        </div>
      )}

      {perQuery.length > 0 && (
        <div className="space-y-2 max-h-48 overflow-y-auto custom-scroll">
          {perQuery.map((q, i) => (
            <div key={i} className="p-2 rounded bg-white/5 text-[10px] border border-white/5">
              <div className="text-gray-300 truncate">{q.query}</div>
              <div className="flex gap-3 mt-1 text-gray-500 font-mono">
                <span>MRR {q.mrr}</span>
                <span>NDCG {q.ndcg}</span>
                <span>P {q.precision}</span>
                <span>R {q.recall}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {!report && !loading && (
        <p className="text-xs text-gray-600 text-center py-4">Run batch evaluation against benchmark dataset.</p>
      )}
    </div>
  );
}

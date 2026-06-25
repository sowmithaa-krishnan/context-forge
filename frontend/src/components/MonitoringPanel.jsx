import React, { useState, useEffect } from 'react';
import { Activity, RefreshCw } from 'lucide-react';

export default function MonitoringPanel() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/metrics?recent=10');
      setMetrics(await r.json());
    } catch (e) {
      console.error('Metrics fetch failed', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const id = setInterval(fetchMetrics, 30000);
    return () => clearInterval(id);
  }, []);

  const agg = metrics?.aggregate;
  const recent = metrics?.recent || [];

  const lat = (key) => agg?.latency?.[key];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-orange-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Monitoring</h3>
        </div>
        <button onClick={fetchMetrics} disabled={loading} className="text-gray-500 hover:text-white">
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {agg && (
        <>
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <div className="text-gray-500">Requests</div>
              <div className="text-lg font-bold text-white">{agg.totalRequests}</div>
            </div>
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <div className="text-gray-500">Error Rate</div>
              <div className="text-lg font-bold text-white">{(agg.errorRate * 100).toFixed(1)}%</div>
            </div>
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <div className="text-gray-500">Avg Confidence</div>
              <div className="text-lg font-bold text-emerald-400">{((agg.confidence?.average ?? 0) * 100).toFixed(0)}%</div>
            </div>
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <div className="text-gray-500">Uptime</div>
              <div className="text-sm font-bold text-white">{agg.uptimeHuman}</div>
            </div>
          </div>

          <div className="space-y-1 text-[10px]">
            <div className="text-gray-500 uppercase tracking-wider mb-1">Latency p50 (ms)</div>
            {['total', 'retrieval', 'reranking', 'groq'].map(k => (
              <div key={k} className="flex justify-between">
                <span className="text-gray-400 capitalize">{k}</span>
                <span className="text-gray-200 font-mono">{lat(k)?.p50 ?? '—'}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {recent.length > 0 && (
        <div className="space-y-1 max-h-32 overflow-y-auto custom-scroll">
          <div className="text-[10px] text-gray-500 uppercase">Recent</div>
          {recent.slice(0, 5).map((r, i) => (
            <div key={i} className="flex justify-between text-[10px] text-gray-500">
              <span>{r.intent}</span>
              <span>{r.totalTime}ms · {r.confidenceLevel}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

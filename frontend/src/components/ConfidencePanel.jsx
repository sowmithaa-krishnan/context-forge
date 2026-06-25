import React from 'react';
import { Shield, TrendingUp } from 'lucide-react';

export default function ConfidencePanel({ confidenceScore, confidenceLevel, breakdown, verifiedConfidence }) {
  if (!confidenceScore && !confidenceLevel && !verifiedConfidence) {
    return (
      <div className="text-center py-8 text-gray-600 text-xs">
        Send a chat message to see confidence scoring.
      </div>
    );
  }

  const score = confidenceScore ?? 0;
  const pct = Math.round(score * 100);
  const level = confidenceLevel || (pct >= 65 ? 'High' : pct >= 40 ? 'Medium' : 'Low');
  const levelColor = level === 'High' ? 'text-emerald-400' : level === 'Medium' ? 'text-yellow-400' : 'text-red-400';
  const barColor = level === 'High' ? 'bg-emerald-500' : level === 'Medium' ? 'bg-yellow-500' : 'bg-red-500';

  const signals = breakdown ? [
    { label: 'Retrieval', value: breakdown.retrievalScore, weight: breakdown.weights?.retrievalScore },
    { label: 'Reranker', value: breakdown.rerankerScore, weight: breakdown.weights?.rerankerScore },
    { label: 'Memory', value: breakdown.memoryScore, weight: breakdown.weights?.memoryScore },
    { label: 'Rewrite', value: breakdown.rewriteConfidence, weight: breakdown.weights?.rewriteConfidence },
    { label: 'Verified', value: breakdown.verifiedConfidence, weight: breakdown.weights?.verifiedConfidence }
  ] : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Shield className="w-4 h-4 text-blue-400" />
        <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Confidence Scoring</h3>
      </div>

      <div className="p-4 rounded-xl bg-white/5 border border-white/10">
        <div className="flex items-end justify-between mb-2">
          <span className={`text-3xl font-bold ${levelColor}`}>{pct}%</span>
          <span className={`text-sm font-bold uppercase ${levelColor}`}>{level}</span>
        </div>
        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
          <div className={`h-full ${barColor} transition-all duration-500`} style={{ width: `${pct}%` }} />
        </div>
        {verifiedConfidence != null && (
          <p className="text-[10px] text-gray-500 mt-2">Evaluator verified: {verifiedConfidence}%</p>
        )}
      </div>

      {signals.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1 text-[10px] text-gray-500 uppercase tracking-wider">
            <TrendingUp className="w-3 h-3" /> Signal Breakdown
          </div>
          {signals.map(s => (
            <div key={s.label} className="flex items-center justify-between text-xs">
              <span className="text-gray-400">{s.label}</span>
              <span className="text-gray-200 font-mono">{(s.value ?? 0).toFixed(3)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

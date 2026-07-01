import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

const EvaluationDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axios.get('http://localhost:3001/api/evaluation/report');
        setData(res.data);
      } catch (err) {
        console.error('Failed to fetch evaluation data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="p-4 text-gray-400">Loading evaluation metrics...</div>;
  if (!data) return <div className="p-4 text-gray-400">No evaluation report found.</div>;

  const summary = data.metrics;
  const history = data.history || [];

  const MetricBox = ({ label, value, color }) => (
    <div className={`bg-slate-800/80 p-4 rounded-xl border-l-4 ${color} border-white/5`}>
      <div className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{label}</div>
      <div className="text-2xl font-bold mt-1">{(value * 100).toFixed(1)}%</div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <MetricBox label="MRR" value={summary.mrr} color="border-purple-500" />
        <MetricBox label="NDCG@K" value={summary.ndcgAtK} color="border-blue-500" />
        <MetricBox label="Precision@K" value={summary.precisionAtK} color="border-emerald-500" />
        <MetricBox label="Recall@K" value={summary.recallAtK} color="border-amber-500" />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-slate-900/50 p-6 rounded-xl border border-white/5">
          <h3 className="text-sm font-semibold text-gray-400 uppercase mb-6">Retrieval Performance History</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="colorMrr" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                <XAxis dataKey="timestamp" hide />
                <YAxis domain={[0, 1]} stroke="#64748b" fontSize={10} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b' }}
                  itemStyle={{ color: '#8b5cf6' }}
                />
                <Area type="monotone" dataKey="mrr" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorMrr)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-900/50 p-6 rounded-xl border border-white/5">
          <h3 className="text-sm font-semibold text-gray-400 uppercase mb-6">Evaluation Details</h3>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
            {data.details.map((q, i) => (
              <div key={i} className="text-xs p-3 bg-slate-800/50 rounded border border-white/5 flex justify-between items-center">
                <span className="text-gray-300 truncate max-w-[70%]">{q.query}</span>
                <span className={`px-2 py-0.5 rounded ${q.matchFound ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                  {q.matchFound ? `Rank ${q.firstRelevantRank}` : 'Miss'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EvaluationDashboard;

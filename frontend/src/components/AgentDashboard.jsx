import React, { useState, useEffect } from 'react';
import axios from 'axios';

const AgentDashboard = ({ sessionId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axios.get(`http://localhost:3001/api/agents/${sessionId}`);
        setData(res.data);
      } catch (err) {
        console.error('Failed to fetch agent data:', err);
      } finally {
        setLoading(false);
      }
    };

    if (sessionId) fetchData();
  }, [sessionId]);

  if (loading) return <div className="p-4 text-gray-400">Loading agents...</div>;
  if (!data) return <div className="p-4 text-gray-400">No agent data for this session.</div>;

  return (
    <div className="bg-slate-900/50 rounded-xl border border-blue-500/20 p-6 backdrop-blur-sm">
      <h2 className="text-xl font-bold text-blue-400 mb-6 flex items-center gap-2">
        <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
        Agent Execution Control
      </h2>

      <div className="grid gap-4">
        {data.agents.map((agent, i) => (
          <div key={i} className="bg-slate-800/80 rounded-lg p-4 border border-white/5 hover:border-blue-500/30 transition-all group">
            <div className="flex justify-between items-center mb-2">
              <span className="text-blue-200 font-semibold text-lg">{agent.agent}</span>
              <span className="text-xs font-mono px-2 py-1 bg-blue-500/10 text-blue-400 rounded border border-blue-500/20">
                {agent.durationMs} ms
              </span>
            </div>
            
            <div className="grid grid-cols-3 gap-2 text-xs text-gray-500 mb-3">
              <div>Tokens: <span className="text-gray-300">{(agent.tokens?.total || 0)}</span></div>
              <div>Status: <span className="text-green-400">Success</span></div>
              <div>Nodes: <span className="text-gray-300">{(agent.steps || []).length}</span></div>
            </div>

            <div className="text-sm text-gray-300 bg-black/30 p-2 rounded italic border-l-2 border-blue-500/50">
              {agent.summary || "Agent completed tasks within the specialized subgraph."}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 pt-6 border-t border-white/5">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Inter-Agent Communication</h3>
        <div className="space-y-2">
          {data.communications.map((msg, i) => (
            <div key={i} className="text-xs flex items-center gap-2">
              <span className="text-blue-400 font-mono">[{msg.sender} → {msg.receiver}]</span>
              <span className="text-gray-500">{msg.payload}</span>
            </div>
          ))}
          {!data.communications.length && <div className="text-xs text-gray-600">No inter-agent messages recorded.</div>}
        </div>
      </div>
    </div>
  );
};

export default AgentDashboard;

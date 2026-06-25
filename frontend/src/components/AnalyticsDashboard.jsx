import React, { useState } from 'react';
import PipelineDashboard from './PipelineDashboard';
import ConfidencePanel from './ConfidencePanel';
import SourceAttributionPanel from './SourceAttributionPanel';
import TraceTimeline from './TraceTimeline';
import EvaluationPanel from './EvaluationPanel';
import MonitoringPanel from './MonitoringPanel';
import { Layers, Shield, FileText, GitBranch, BarChart3, Activity } from 'lucide-react';

const TABS = [
  { id: 'pipeline', label: 'Pipeline', icon: Layers },
  { id: 'confidence', label: 'Confidence', icon: Shield },
  { id: 'sources', label: 'Sources', icon: FileText },
  { id: 'trace', label: 'Trace', icon: GitBranch },
  { id: 'eval', label: 'Eval', icon: BarChart3 },
  { id: 'monitor', label: 'Monitor', icon: Activity }
];

export default function AnalyticsDashboard({
  pipelineData,
  sessionId,
  lastResult
}) {
  const [tab, setTab] = useState('pipeline');

  const confidence = {
    confidenceScore: lastResult?.confidenceScore ?? pipelineData?.confidenceScore,
    confidenceLevel: lastResult?.confidence ?? pipelineData?.confidence,
    breakdown: lastResult?.confidenceBreakdown ?? pipelineData?.confidenceBreakdown,
    verifiedConfidence: lastResult?.verifiedConfidence ?? pipelineData?.answerVerification?.verifiedConfidence
  };

  const sources = lastResult?.sourceAttribution ?? pipelineData?.sourceAttribution;

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap gap-1 mb-4 pb-3 border-b border-white/5">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-colors ${
              tab === id
                ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40'
                : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
            }`}
          >
            <Icon className="w-3 h-3" />
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll min-h-0">
        {tab === 'pipeline' && <PipelineDashboard pipelineData={pipelineData} />}
        {tab === 'confidence' && <ConfidencePanel {...confidence} />}
        {tab === 'sources' && (
          <SourceAttributionPanel
            sources={sources}
            sourceSummary={lastResult?.sourceSummary}
          />
        )}
        {tab === 'trace' && <TraceTimeline sessionId={sessionId} />}
        {tab === 'eval' && <EvaluationPanel />}
        {tab === 'monitor' && <MonitoringPanel />}
      </div>
    </div>
  );
}

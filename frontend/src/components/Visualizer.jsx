import React from 'react';
import { Search, Layers, Cpu, FileJson, MessageSquare, ArrowRight, History, RefreshCw, Zap } from 'lucide-react';
import { motion } from 'framer-motion';

const Step = ({ icon: Icon, title, content, delay, isActive }) => (
  <motion.div
    initial={{ opacity: 0, x: 20 }}
    animate={{ opacity: 1, x: 0 }}
    transition={{ delay }}
    className={`p-4 rounded-xl border transition-all duration-500 ${isActive ? 'bg-blue-500/10 border-blue-500/50 glow-blue' : 'bg-white/5 border-white/5'}`}
  >
    <div className="flex items-center gap-3 mb-3">
      <div className={`p-2 rounded-lg ${isActive ? 'bg-blue-500 text-white' : 'bg-white/10 text-gray-400'}`}>
        <Icon className="w-4 h-4" />
      </div>
      <h3 className={`text-xs font-bold uppercase tracking-wider ${isActive ? 'text-blue-400' : 'text-gray-500'}`}>
        {title}
      </h3>
    </div>
    <div className="text-[11px] font-mono text-gray-300 break-words whitespace-pre-wrap max-h-32 overflow-y-auto custom-scroll">
      {content || 'Awaiting query...'}
    </div>
  </motion.div>
);

export default function Visualizer({ pipelineData }) {
  const steps = [
    {
      id: 0,
      icon: History,
      title: 'Step 0: Memory Decay',
      content: pipelineData 
        ? `Before: ${pipelineData.memoryBeforeDecay?.length || 0} msgs\nAfter: ${pipelineData.memoryAfterDecay?.length || 0} msgs`
        : 'Pruning conversational history...',
    },
    {
      id: 1,
      icon: RefreshCw,
      title: 'Step 1: Query Rewrite',
      content: pipelineData?.rewrittenQuery || 'Translating context + query...',
    },
    {
      id: 2,
      icon: Search,
      title: 'Step 2: Retrieval',
      content: pipelineData?.rewrittenQuery 
        ? `Searching Weaviate for:\n"${pipelineData.rewrittenQuery}"`
        : 'Querying vector database...',
    },
    {
      id: 3,
      icon: Layers,
      title: 'Step 3: Candidate Chunks',
      content: pipelineData?.candidateChunks?.length > 0 
        ? pipelineData.candidateChunks.map((c, i) => `[Node ${i+1}]: ${c.slice(0, 70)}...`).join('\n\n')
        : 'Fetching semantic matches (Top 10)...',
    },
    {
      id: 4,
      icon: Zap,
      title: 'Step 4: Re-Ranking',
      content: pipelineData?.rerankedChunks?.length > 0 
        ? pipelineData.rerankedChunks.map((c, i) => `[Ranked ${i+1}]: ${c.slice(0, 80)}...`).join('\n\n')
        : 'Scoring chunks by keyword relevance...',
    },
    {
      id: 5,
      icon: Layers,
      title: 'Step 5: Context Compression',
      content: pipelineData?.compressedContext || 'Extracting essential sentences...',
    },
    {
      id: 6,
      icon: FileJson,
      title: 'Step 6: Prompt Construction',
      content: pipelineData?.finalPrompt || 'Injecting knowledge into system prompt...',
    },
    {
      id: 7,
      icon: MessageSquare,
      title: 'Step 7: Response Generation',
      content: pipelineData ? 'AI is generating answer using Groq Llama 3.3...' : 'Synthesizing final response...',
    }
  ];


  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-6 px-2">
        <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-[0.2em]">Context Architecture</h2>
      </div>

      <div className="relative space-y-4">
        {steps.map((step, idx) => (
          <React.Fragment key={step.id}>
            <Step 
              icon={step.icon}
              title={step.title}
              content={step.content}
              delay={idx * 0.1}
              isActive={!!pipelineData}
            />
            {idx < steps.length - 1 && (
              <div className="flex justify-center py-1">
                <ArrowRight className="w-3 h-3 text-gray-800 rotate-90" />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}



import React, { useState, useRef, useEffect } from 'react';
import { Send, User, Bot, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ChatBox({ activeSessionId, onMessageProcess, onResult, activeFile, userId, onSessionUpdated }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeStage, setActiveStage] = useState(null);
  const scrollRef = useRef(null);

  // Load history when session changes OR component mounts
  useEffect(() => {
    if (activeSessionId) {
      loadHistory();
    }
  }, [activeSessionId]);

  const loadHistory = async () => {
    try {
      const response = await fetch(`/api/history/${activeSessionId}`);
      const data = await response.json();
      setMessages(data);
    } catch (err) {
      console.error("Failed to load history:", err);
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const mapStageToStateKey = (stage) => {
    switch (stage) {
      case 'Intent Classification': return 'intentClassification';
      case 'Query Rewrite': return 'queryRewrite';
      case 'Memory Retrieval': return 'memoryRetrieval';
      case 'Hybrid Retrieval': return 'retrieval';
      case 'Reranking': return 'reranking';
      case 'Compression': return 'compression';
      case 'Token Budgeting': return 'tokenBudget';
      case 'Prompt Building': return 'promptBuilder';
      case 'LLM Generation': return 'llmGeneration';
      case 'Memory Update': return 'memoryUpdate';
      case 'Decision Engine': return 'retrievalPlan';
      case 'Confidence Scoring': return 'confidenceScoring';
      case 'Answer Verification': return 'answerVerification';
      case 'Parallel Retrieval': return 'parallelRetrieval';
      default: return null;
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading || !activeSessionId) return;

    const currentInput = input;
    const userMsg = { role: 'user', content: currentInput, timestamp: new Date().toISOString() };
    
    // Optimistic Update
    const updatedWithUser = [...messages, userMsg];
    setMessages(updatedWithUser);
    setInput('');
    setIsLoading(true);
    setActiveStage('Initializing Pipeline');
    onMessageProcess(null); // Clear previous pipeline data

    try {
      const response = await fetch('/api/chat', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: currentInput,
          sessionId: activeSessionId,
          userId,
          activeFile: activeFile
        })
      });

      if (!response.ok) {
        throw new Error('Pipeline request failed');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let assistantAnswer = '';
      let currentPipeline = {};

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // Keep partial line in buffer

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine || !trimmedLine.startsWith('data: ')) continue;

          const dataStr = trimmedLine.slice(6);
          if (dataStr === '[DONE]') continue;

          try {
            const event = JSON.parse(dataStr);

            if (event.type === 'chunk') {
              // Live streaming assistant answer
              assistantAnswer += event.content;
              setActiveStage('Generating Answer');
              
              setMessages(prev => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.role === 'assistant') {
                  return [...updated.slice(0, -1), { ...last, content: assistantAnswer }];
                } else {
                  return [...updated, { role: 'assistant', content: assistantAnswer, timestamp: new Date().toISOString() }];
                }
              });
            } else if (event.type === 'result') {
              const {
                answer, evaluation, pipeline, sources, confidence,
                confidenceScore, confidenceBreakdown, sourceAttribution, sourceSummary, verifiedConfidence
              } = event.data;

              onResult?.({
                confidenceScore,
                confidence,
                confidenceBreakdown,
                sourceAttribution,
                sourceSummary,
                verifiedConfidence
              });
              
              setMessages(prev => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                const meta = {
                  sources,
                  confidence,
                  confidenceScore,
                  confidenceBreakdown,
                  sourceAttribution,
                  verifiedConfidence
                };
                if (last && last.role === 'assistant') {
                  return [...updated.slice(0, -1), { ...last, content: answer, ...meta }];
                } else {
                  return [...updated, { role: 'assistant', content: answer, timestamp: new Date().toISOString(), ...meta }];
                }
              });

              onMessageProcess({
                ...currentPipeline,
                ...pipeline,
                evaluation,
                confidenceScore,
                confidenceBreakdown,
                sourceAttribution
              });
              
              // If it was the first message, refresh sidebar sessions to get generated title
              if (messages.length === 0) {
                onSessionUpdated();
              }
            } else {
              // Pipeline stage event
              const { stage, status, startTime, endTime, duration } = event;
              
              if (status === 'running') {
                setActiveStage(stage);
              }

              const stateKey = mapStageToStateKey(stage);
              if (stateKey) {
                currentPipeline = {
                  ...currentPipeline,
                  [stateKey]: { status, startTime, endTime, duration, ...event }
                };
                onMessageProcess(currentPipeline);
              }
            }
          } catch (jsonErr) {
            console.error('Failed to parse SSE event JSON:', jsonErr, dataStr);
          }
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
      const errorMsg = { role: 'assistant', content: 'Pipeline interruption. Please verify Weaviate/Groq connectivity.', timestamp: new Date().toISOString() };
      setMessages([...updatedWithUser, errorMsg]);
    } finally {
      setIsLoading(false);
      setActiveStage(null);
    }
  };

  return (
    <div className="glass-card flex flex-col h-[600px] overflow-hidden shadow-2xl">
      {/* Header Info */}
      <div className="px-6 py-3 border-b border-white/5 bg-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Active Session: {activeSessionId?.slice(0,8)}...</span>
        </div>
        {activeFile && (
          <div className="flex items-center gap-2 px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded text-[9px] text-blue-400 font-bold uppercase">
            Context: {activeFile}
          </div>
        )}
      </div>

      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-6 custom-scroll"
      >
        <AnimatePresence initial={false}>
          {messages.length === 0 && !isLoading && (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-20 py-20">
              <Bot className="w-12 h-12 mb-4" />
              <p className="text-sm font-medium">Session initialized. Memory is empty.</p>
            </div>
          )}
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 shadow-lg ${msg.role === 'user' ? 'bg-blue-600' : 'bg-purple-600'}`}>
                  {msg.role === 'user' ? <User className="w-5 h-5 text-white" /> : <Bot className="w-5 h-5 text-white" />}
                </div>
                <div className={`p-4 rounded-2xl text-sm leading-relaxed shadow-sm ${msg.role === 'user' ? 'bg-blue-600 text-white border border-blue-500/30' : 'bg-white/5 text-gray-200 border border-white/10'}`}>
                  {msg.content}
                  
                  {/* Sources & Confidence Rendering */}
                  {msg.role === 'assistant' && (msg.sources?.length > 0 || msg.confidence || msg.confidenceScore != null) && (() => {
                    const hasMemory = msg.sources?.some(s => s === 'Memory' || s === 'Chat History' || s === 'Summary Memory') || false;
                    const hasDocument = msg.sources?.some(s => !['Memory', 'Chat History', 'Summary Memory'].includes(s)) || false;
                    const attrs = msg.sourceAttribution || [];
                    return (
                      <div className="mt-3 pt-3 border-t border-white/10 text-xs text-gray-400 space-y-2">
                        {msg.sources?.length > 0 && (
                          <div>
                            <div className="font-semibold text-gray-300 mb-1 text-[10px] uppercase tracking-wider">Sources Used:</div>
                            {hasMemory && <div className="text-[11px] text-gray-400 font-medium">✓ Memory</div>}
                            {hasDocument && <div className="text-[11px] text-gray-400 font-medium">✓ Document</div>}
                          </div>
                        )}
                        {attrs.length > 0 && (
                          <div>
                            <div className="font-semibold text-gray-300 mb-1 text-[10px] uppercase tracking-wider">Attributed Chunks:</div>
                            {attrs.slice(0, 3).map((a, j) => (
                              <div key={j} className="text-[10px] text-gray-500 truncate">
                                {a.documentName} · score {(a.retrievalScore ?? 0).toFixed(2)}
                              </div>
                            ))}
                          </div>
                        )}
                        {(msg.confidence || msg.confidenceScore != null) && (
                          <div className="mt-2">
                            <div className="font-semibold text-gray-300 mb-0.5 text-[10px] uppercase tracking-wider">Confidence:</div>
                            <div className={`text-[11px] font-bold tracking-wider ${
                              (msg.confidence || '').toLowerCase() === 'high' ? 'text-emerald-400' :
                              (msg.confidence || '').toLowerCase() === 'medium' ? 'text-yellow-400' :
                              'text-red-400'
                            }`}>
                              {(msg.confidence || 'Low').toUpperCase()}
                              {msg.confidenceScore != null && (
                                <span className="text-gray-500 font-normal ml-2">({Math.round(msg.confidenceScore * 100)}%)</span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <div className={`text-[8px] mt-2 opacity-50 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white/5 p-4 rounded-2xl border border-white/10 flex items-center gap-3">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                {activeStage ? `Running: ${activeStage}...` : 'Processing Context...'}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-white/5 bg-black/40">
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={activeSessionId ? "Ask a question..." : "Select a session to start..."}
            disabled={!activeSessionId || isLoading}
            className="w-full bg-white/5 border border-white/10 rounded-xl py-4 pl-5 pr-14 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all shadow-inner"
          />
          <button
            onClick={handleSend}
            disabled={isLoading || !input.trim() || !activeSessionId}
            className="absolute right-2 top-2 bottom-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:opacity-50 rounded-lg text-white transition-all shadow-lg shadow-blue-500/20 active:scale-95"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        <div className="flex items-center justify-center gap-2 mt-2">
            <div className="h-[1px] w-4 bg-white/10"></div>
            <p className="text-[9px] text-gray-600 font-bold uppercase tracking-[0.2em]">
              Production Memory: Priority-Decay Hybrid System
            </p>
            <div className="h-[1px] w-4 bg-white/10"></div>
        </div>
      </div>
    </div>
  );
}

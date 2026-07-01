import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Circle, AlertCircle, Loader2, ChevronDown, ChevronUp } from 'lucide-react';

const PipelineStage = ({ title, status, children, icon: Icon, lcComponent }) => {
  const [isOpen, setIsOpen] = useState(false);

  const getStatusIcon = () => {
    switch (status) {
      case 'completed': return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'running': return <Loader2 className="w-4 h-4 text-yellow-500 animate-spin" />;
      case 'failed': return <AlertCircle className="w-4 h-4 text-red-500" />;
      default: return <Circle className="w-4 h-4 text-gray-700" />;
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'completed': return 'border-emerald-500/30 bg-emerald-500/5';
      case 'running': return 'border-yellow-500/30 bg-yellow-500/5 shadow-[0_0_15px_rgba(234,179,8,0.1)]';
      case 'failed': return 'border-red-500/30 bg-red-500/5';
      default: return 'border-white/5 bg-white/2';
    }
  };

  return (
    <div className={`rounded-xl border transition-all duration-300 ${getStatusColor()}`}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-4 focus:outline-none"
      >
        <div className="flex items-center gap-3">
          {getStatusIcon()}
          <div className={`p-2 rounded-lg bg-white/5 text-gray-400`}>
            <Icon className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-300">{title}</h3>
            {lcComponent && (
              <span className="bg-orange-500/10 text-orange-400 border border-orange-500/20 text-[8px] px-1.5 py-0.5 rounded font-mono uppercase tracking-tighter">
                LC: {lcComponent}
              </span>
            )}
          </div>
        </div>
        {isOpen ? <ChevronUp className="w-4 h-4 text-gray-600" /> : <ChevronDown className="w-4 h-4 text-gray-600" />}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-11 pb-4 text-[11px] font-mono text-gray-400 leading-relaxed border-t border-white/5 pt-4">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PipelineStage;

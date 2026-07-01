import React, { useState } from 'react';
import { Upload, FileText, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';

export default function UploadZone({ onUploadComplete, userId }) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const sessionId = localStorage.getItem('context_forge_active_session');
    if (!sessionId) {
      alert('No active session found. Please refresh or create a new chat.');
      return;
    }

    setIsUploading(true);
    setUploadResult(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('sessionId', sessionId);
    formData.append('userId', userId || localStorage.getItem('context_forge_user_id') || 'default-user');

    try {
      const response = await axios.post('/api/upload', formData);
      setUploadResult(response.data);
      onUploadComplete(response.data);
    } catch (error) {
      console.error('Upload failed:', error);
      alert('Upload failed. Make sure the backend is running and Weaviate is connected.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-[24px] border border-white/10 bg-slate-900/70 p-4 shadow-sm shadow-black/20 backdrop-blur-xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10">
            <Upload className="h-4 w-4 text-cyan-300" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Attach Knowledge</h2>
            <p className="text-sm text-slate-400">Upload PDFs or text files when you want grounded answers.</p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-200 transition-all hover:border-cyan-500/20 hover:bg-cyan-500/10">
          {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          {isUploading ? 'Processing...' : 'Add PDF/TXT'}
          <input type="file" className="hidden" onChange={handleFileUpload} disabled={isUploading} accept=".pdf,.txt" />
        </label>
      </div>

      <AnimatePresence>
        {uploadResult && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-400" />
              <div>
                <p className="text-sm font-semibold text-white">{uploadResult.fileName}</p>
                <p className="mt-1 text-sm text-slate-400">Stored successfully and ready to ground future responses.</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

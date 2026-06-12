import React, { useState } from 'react';
import { Upload, FileText, CheckCircle, Loader2 } from 'lucide-react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';

export default function UploadZone({ onUploadComplete }) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsUploading(true);
    setUploadResult(null);

    const formData = new FormData();
    formData.append('file', file);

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
    <div className="glass-card p-6 mb-8 relative overflow-hidden">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-400" />
            Knowledge Base
          </h2>
          <p className="text-sm text-gray-400">Upload documents to prime the context engine.</p>
        </div>

        <label className="relative cursor-pointer bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-full font-medium transition-all transform hover:scale-105 active:scale-95 flex items-center gap-2">
          {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
          {isUploading ? 'Processing...' : 'Upload PDF/TXT'}
          <input type="file" className="hidden" onChange={handleFileUpload} disabled={isUploading} accept=".pdf,.txt" />
        </label>
      </div>

      <AnimatePresence>
        {uploadResult && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-4"
          >
            <div className="flex items-center gap-3 bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl">
              <CheckCircle className="w-6 h-6 text-green-400" />
              <div>
                <p className="text-sm font-semibold text-white">{uploadResult.fileName}</p>
                <p className="text-xs text-gray-400">Successfully chunked into {uploadResult.totalChunks} pieces and stored in Weaviate.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {uploadResult?.chunks?.map((chunk, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-white/5 p-3 rounded-lg border border-white/5 text-[10px] text-gray-400 italic"
                >
                  <p className="line-clamp-3 mb-2">"{chunk.content}"</p>
                  <div className="flex flex-wrap gap-1">
                    {chunk?.vector?.map((v, idx) => (
                      <span key={idx} className="px-1 bg-blue-500/20 text-blue-300 rounded-[2px]">{v.toFixed(3)}</span>
                    ))}
                    <span>...</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

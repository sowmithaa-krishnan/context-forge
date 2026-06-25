import React from 'react';
import { FileText, Hash } from 'lucide-react';

export default function SourceAttributionPanel({ sources, sourceSummary }) {
  const list = sources?.sources || sources || [];

  if (!list.length) {
    return (
      <div className="text-center py-8 text-gray-600 text-xs">
        No source attribution yet. Ask a document question after uploading a file.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <FileText className="w-4 h-4 text-purple-400" />
        <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Source Attribution</h3>
      </div>

      {sourceSummary && (
        <div className="grid grid-cols-2 gap-2 text-[10px]">
          <div className="p-2 rounded-lg bg-white/5 border border-white/10">
            <div className="text-gray-500">Documents</div>
            <div className="text-white font-bold">{sourceSummary.uniqueDocuments?.length ?? 0}</div>
          </div>
          <div className="p-2 rounded-lg bg-white/5 border border-white/10">
            <div className="text-gray-500">Chunks</div>
            <div className="text-white font-bold">{sourceSummary.totalChunks ?? list.length}</div>
          </div>
        </div>
      )}

      <div className="space-y-2 max-h-64 overflow-y-auto custom-scroll">
        {list.map((src, i) => (
          <div key={i} className="p-3 rounded-lg bg-white/5 border border-white/10 text-xs">
            <div className="font-semibold text-gray-200 truncate">{src.documentName}</div>
            <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-500">
              <Hash className="w-3 h-3" />
              <span>{src.chunkId || `chunk_${src.chunkIndex}`}</span>
              {src.pageNumber != null && <span>· p.{src.pageNumber}</span>}
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-blue-400">{src.retrievalMethod}</span>
              <span className="text-emerald-400 font-mono">{(src.retrievalScore ?? 0).toFixed(3)}</span>
            </div>
            {src.content_preview && (
              <p className="mt-2 text-gray-500 text-[10px] line-clamp-2">{src.content_preview}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

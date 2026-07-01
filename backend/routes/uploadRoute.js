const multer = require('multer');
const pdf = require('pdf-parse');
const { generateEmbedding } = require('../embedding');
const COLLECTIONS = require('../config/collections');
const { invalidateBm25Cache } = require('../retrieval/bm25RetrieverAdapter');

const upload = multer({ storage: multer.memoryStorage() });

function chunkText(text, size = 500, overlap = 50) {
  const chunks = [];
  let i = 0;
  while (i < text.length) {
    chunks.push(text.slice(i, i + size));
    i += size - overlap;
  }
  return chunks;
}

/**
 * Upload PDF/TXT → page-aware chunking → embed → store in Documents.
 */
function createUploadRouter(client) {
  const router = require('express').Router();

  router.post('/', upload.single('file'), async (req, res) => {
    try {
      const { sessionId, userId = 'default-user' } = req.body;
      if (!sessionId) return res.status(400).json({ error: 'Missing sessionId' });
      if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

      const fileName = req.file.originalname;
      const documentId = Date.now().toString();
      let totalChunks = 0;

      if (req.file.mimetype === 'application/pdf') {
        // PER-PAGE PDF PROCESSING (Phase 6 / Task 4)
        const data = await pdf(req.file.buffer);
        
        let pages = [];
        let cumulativeText = '';
        
        await pdf(req.file.buffer, {
          pagerender: (pageData) => {
            return pageData.getTextContent().then((textContent) => {
              let text = textContent.items.map(i => i.str).join(' ');
              const start = cumulativeText.length;
              cumulativeText += text + ' ';
              const end = cumulativeText.length;
              pages.push({ page: pageData.pageIndex + 1, text, start, end });
              return text;
            });
          }
        });

        for (const p of pages) {
          const pageChunks = chunkText(p.text);
          for (let i = 0; i < pageChunks.length; i++) {
            await insertChunk(client, {
              content: pageChunks[i],
              fileName,
              sessionId,
              documentId,
              chunkIndex: totalChunks,
              pageNumber: p.page,
              pageStartChar: p.start,
              pageEndChar: p.end,
              uploadedAt: new Date().toISOString()
            });
            totalChunks++;
          }
        }
      } else {
        // TXT OR OTHER
        const text = req.file.buffer.toString('utf8');
        const chunks = chunkText(text);
        for (let i = 0; i < chunks.length; i++) {
          await insertChunk(client, {
            content: chunks[i],
            fileName,
            sessionId,
            documentId,
            chunkIndex: i,
            pageNumber: 1, // Fallback for non-paged docs
            uploadedAt: new Date().toISOString()
          });
          totalChunks++;
        }
      }

      console.log(`✅ Upload: ${fileName} → ${totalChunks} chunks → Documents (Page Tracking Active)`);
      invalidateBm25Cache(sessionId);

      res.json({
        success: true,
        fileName,
        totalChunks
      });
    } catch (err) {
      console.error('❌ Upload error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  async function insertChunk(client, props) {
    let vector = await generateEmbedding(props.content);
    if (vector instanceof Float32Array) vector = Array.from(vector);

    // Primary Documents collection
    await client.collections.get(COLLECTIONS.DOCUMENTS).data.insert({
      properties: props,
      vectors: vector
    });

    // Legacy compat
    await client.collections.get(COLLECTIONS.LEGACY_DOCUMENTS).data.insert({
      properties: props,
      vectors: vector
    });
  }

  return router;
}

module.exports = { createUploadRouter, chunkText };

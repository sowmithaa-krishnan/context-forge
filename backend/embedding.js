const { pipeline } = require('@xenova/transformers');

let model;

async function generateEmbedding(text) {
    if (!model) {
        model = await pipeline(
            'feature-extraction',
            'Xenova/all-MiniLM-L6-v2'
        );
    }

    const result = await model(text, {
        pooling: 'mean',
        normalize: true
    });

    const vector = Array.from(result.data);
    
    // Explicitly nullify large objects to hint GC
    if (global.gc) global.gc(); 
    
    return vector;
}

module.exports = { generateEmbedding };
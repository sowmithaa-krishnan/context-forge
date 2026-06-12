const { generateEmbedding } = require('./backend/embedding');

async function test() {
    try {
        console.log('Testing embedding...');
        const vec = await generateEmbedding('Hello world');
        console.log('Embedding size:', vec.length);
        console.log('First 5:', vec.slice(0, 5));
    } catch (e) {
        console.error('Embedding failed:', e);
    }
}

test();

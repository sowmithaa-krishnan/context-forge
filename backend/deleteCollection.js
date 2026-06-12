const weaviate = require('weaviate-client');

async function deleteCollection() {
    const client = await weaviate.connectToLocal();

    await client.collections.delete('Documents');

    console.log('Documents collection deleted');
}

deleteCollection();
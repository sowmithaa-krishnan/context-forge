async function testRetrieval() {
  try {
    const response = await fetch('http://localhost:3001/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'medicine delivery app features' })
    });
    
    const text = await response.text();
    console.log('Response Status:', response.status);
    try {
        const data = JSON.parse(text);
        console.log('Chunks Found:', data.debug ? data.debug.chunksFound : 'N/A');
    } catch (e) {
        console.log('Raw Output:', text);
    }
  } catch (error) {
    console.error('Error during retrieval test:', error.message);
  }
}

testRetrieval();


const fs = require('fs');
const path = require('path');

// Mock content loading
const dataPath = path.join(__dirname, 'textbook_data.json');
const allChunks = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

function searchPages(query, chunks, topK = 5) {
    // Clean query: remove punctuation, lowercase
    const cleanQuery = query.toLowerCase().replace(/[^\w\s]/g, '');
    const stopWords = new Set(['what', 'where', 'when', 'how', 'which', 'that', 'this', 'with', 'from', 'about']);
    const keywords = cleanQuery.split(/\s+/).filter(w => w.length > 3 && !stopWords.has(w));
    console.log(`Keywords: ${keywords.join(', ')}`);

    const scored = chunks.map(chunk => {
        const text = chunk.text.toLowerCase();
        let score = 0;

        keywords.forEach(keyword => {
            // Word boundary match to avoid partial matches if possible, or just simpler match
            // Using word boundary for better precision
            const regex = new RegExp(`\\b${keyword}\\b`, 'g');
            const matches = (text.match(regex) || []).length;
            score += matches * 10; // Increase weight
        });

        return { chunk, score };
    });

    return scored
        .filter(s => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
}

// Test Query
const query = "What is a satellite?";
console.log(`\nQuery: "${query}"`);
const results = searchPages(query, allChunks);

console.log('\nTop Results:');
results.forEach((r, i) => {
    console.log(`${i + 1}. Page ${r.chunk.page} (Score: ${r.score})`);
    // Show snippet around keyword
    const text = r.chunk.text.replace(/\n/g, ' ');
    const idx = text.toLowerCase().indexOf('satellite');
    if (idx !== -1) {
        console.log(`   Snippet: ...${text.substring(Math.max(0, idx - 30), idx + 80)}...`);
    }
});

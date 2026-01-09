import fs from 'fs';
import path from 'path';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
const PDFParser = require('pdf2json');

dotenv.config();

const DOCUMENTS_DIR = path.join(__dirname, 'documents');

interface PageChunk {
    id: string;
    text: string;
    pageNumber: number;
    chunkIndex: number;
}

let KNOWLEDGE_BASE: PageChunk[] = [];

async function extractPDFWithPages(filePath: string): Promise<PageChunk[]> {
    return new Promise((resolve, reject) => {
        const pdfParser = new PDFParser();

        pdfParser.on('pdfParser_dataError', (errData: any) => reject(errData.parserError));
        pdfParser.on('pdfParser_dataReady', (pdfData: any) => {
            const chunks: PageChunk[] = [];
            let chunkId = 0;

            if (pdfData.Pages) {
                pdfData.Pages.forEach((page: any, pageIndex: number) => {
                    const pageNumber = pageIndex + 1;
                    let pageText = '';

                    if (page.Texts) {
                        page.Texts.forEach((textItem: any) => {
                            if (textItem.R && textItem.R[0] && textItem.R[0].T) {
                                const decodedText = decodeURIComponent(textItem.R[0].T);
                                pageText += decodedText + ' ';
                            }
                        });
                    }

                    // Chunk by sentences (approx 300 words)
                    const words = pageText.trim().split(/\s+/);
                    const chunkSize = 300;

                    for (let i = 0; i < words.length; i += chunkSize) {
                        const chunkWords = words.slice(i, i + chunkSize);
                        const chunkText = chunkWords.join(' ');

                        if (chunkText.length > 50) {
                            chunks.push({
                                id: `chunk_${chunkId++}`,
                                text: chunkText,
                                pageNumber: pageNumber,
                                chunkIndex: Math.floor(i / chunkSize)
                            });
                        }
                    }
                });
            }

            resolve(chunks);
        });

        pdfParser.loadPDF(filePath);
    });
}

// Simple keyword-based retrieval (no embeddings needed for prototype)
function simpleRetrieval(query: string, chunks: PageChunk[], topK: number = 5): PageChunk[] {
    const queryWords = query.toLowerCase().split(/\s+/);

    const scored = chunks.map(chunk => {
        const chunkLower = chunk.text.toLowerCase();
        let score = 0;

        // Count keyword matches
        queryWords.forEach(word => {
            if (word.length > 3) { // Skip short words
                const matches = (chunkLower.match(new RegExp(word, 'g')) || []).length;
                score += matches;
            }
        });

        return { chunk, score };
    });

    return scored
        .filter(s => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, topK)
        .map(s => s.chunk);
}

async function answerQuestion(question: string, groq: Groq): Promise<void> {
    console.log(`\n❓ Question: "${question}"`);

    // Retrieve relevant chunks
    const relevantChunks = simpleRetrieval(question, KNOWLEDGE_BASE, 3);

    if (relevantChunks.length === 0) {
        console.log('❌ No relevant content found in the textbook.\n');
        return;
    }

    console.log(`\n📖 Found ${relevantChunks.length} relevant sections:\n`);
    relevantChunks.forEach((chunk, idx) => {
        console.log(`   ${idx + 1}. Page ${chunk.pageNumber}: "${chunk.text.substring(0, 100)}..."`);
    });

    // Build context
    const context = relevantChunks.map(c =>
        `[Page ${c.pageNumber}]: ${c.text}`
    ).join('\n\n');

    const pages = [...new Set(relevantChunks.map(c => c.pageNumber))];

    // Generate answer
    console.log('\n🤖 Generating answer...\n');

    const completion = await groq.chat.completions.create({
        messages: [
            {
                role: 'system',
                content: `You are a TNPSC exam assistant. Answer questions ONLY using the provided textbook context. 
Always cite the page number in your answer like this: (Page X).
If the answer is not in the context, say "Not found in this textbook."`
            },
            {
                role: 'user',
                content: `Textbook Context:\n${context}\n\nQuestion: ${question}\n\nProvide a clear, concise answer with page citation.`
            }
        ],
        model: 'llama-3.3-70b-versatile',
        temperature: 0.2
    });

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📝 ANSWER:');
    console.log(completion.choices[0]?.message?.content);
    console.log('\n📌 SOURCE PAGES:', pages.join(', '));
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

async function main() {
    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
        console.error('❌ Missing GROQ_API_KEY');
        return;
    }

    const groq = new Groq({ apiKey: groqApiKey });

    console.log('📚 PHASE 2: RAG Pipeline (Simplified)\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Find PDF
    const files = fs.readdirSync(DOCUMENTS_DIR).filter(f => f.toLowerCase().endsWith('.pdf'));
    if (files.length === 0) {
        console.error('❌ No PDF found');
        return;
    }

    const targetFile = files[0];
    const filePath = path.join(DOCUMENTS_DIR, targetFile);
    console.log(`📄 Loading: ${targetFile}\n`);

    try {
        // Extract and index
        console.log('⚙️  Extracting text with page numbers...');
        KNOWLEDGE_BASE = await extractPDFWithPages(filePath);
        const totalPages = Math.max(...KNOWLEDGE_BASE.map(c => c.pageNumber));
        console.log(`✅ Indexed ${KNOWLEDGE_BASE.length} chunks from ${totalPages} pages\n`);

        // Test with sample questions
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🧪 TESTING WITH SAMPLE QUESTIONS');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

        const testQuestions = [
            "What is history?",
            "What are the sources of history?",
            "What is archaeology?"
        ];

        for (const question of testQuestions) {
            await answerQuestion(question, groq);
            await new Promise(resolve => setTimeout(resolve, 1000)); // Rate limit
        }

        console.log('✅ PHASE 2 COMPLETE!\n');
        console.log('📊 Key Achievement: Questions answered with page citations');
        console.log('📌 Next: Validate citation accuracy with manual verification\n');

    } catch (error) {
        console.error('❌ Error:', error);
    }
}

main();

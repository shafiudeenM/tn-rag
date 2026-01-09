import fs from 'fs';
import path from 'path';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
import { ChromaClient } from 'chromadb';
import { v4 as uuidv4 } from 'uuid';
const PDFParser = require('pdf2json');

dotenv.config();

const DOCUMENTS_DIR = path.join(__dirname, 'documents');
const COLLECTION_NAME = 'tnpsc_textbook';

interface PageChunk {
    text: string;
    pageNumber: number;
    chunkIndex: number;
}

async function extractPDFWithPages(filePath: string): Promise<PageChunk[]> {
    return new Promise((resolve, reject) => {
        const pdfParser = new PDFParser();

        pdfParser.on('pdfParser_dataError', (errData: any) => reject(errData.parserError));
        pdfParser.on('pdfParser_dataReady', (pdfData: any) => {
            const chunks: PageChunk[] = [];

            // Extract text page by page
            if (pdfData.Pages) {
                pdfData.Pages.forEach((page: any, pageIndex: number) => {
                    const pageNumber = pageIndex + 1;
                    let pageText = '';

                    // Extract text from page
                    if (page.Texts) {
                        page.Texts.forEach((textItem: any) => {
                            if (textItem.R && textItem.R[0] && textItem.R[0].T) {
                                const decodedText = decodeURIComponent(textItem.R[0].T);
                                pageText += decodedText + ' ';
                            }
                        });
                    }

                    // Chunk the page text (max 500 words per chunk)
                    const words = pageText.trim().split(/\s+/);
                    const chunkSize = 500;

                    for (let i = 0; i < words.length; i += chunkSize) {
                        const chunkWords = words.slice(i, i + chunkSize);
                        const chunkText = chunkWords.join(' ');

                        if (chunkText.length > 50) { // Only keep meaningful chunks
                            chunks.push({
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

async function createEmbeddings(chunks: PageChunk[], groq: Groq) {
    console.log('🔮 Creating embeddings for', chunks.length, 'chunks...');

    // Note: Groq doesn't have embedding models yet, so we'll use a simple approach
    // In production, you'd use OpenAI embeddings or similar
    // For now, we'll store the text and use semantic search via LLM

    return chunks.map(chunk => ({
        id: uuidv4(),
        text: chunk.text,
        pageNumber: chunk.pageNumber,
        chunkIndex: chunk.chunkIndex
    }));
}

async function main() {
    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
        console.error('❌ Missing GROQ_API_KEY');
        return;
    }

    const groq = new Groq({ apiKey: groqApiKey });
    const chromaClient = new ChromaClient();

    console.log('📚 PHASE 2: Building RAG Pipeline\n');

    // Find PDF
    const files = fs.readdirSync(DOCUMENTS_DIR).filter(f => f.toLowerCase().endsWith('.pdf'));
    if (files.length === 0) {
        console.error('❌ No PDF found');
        return;
    }

    const targetFile = files[0];
    const filePath = path.join(DOCUMENTS_DIR, targetFile);
    console.log(`📄 Processing: ${targetFile}\n`);

    try {
        // Step 1: Extract with page numbers
        console.log('⚙️  Step 1: Extracting text with page metadata...');
        const chunks = await extractPDFWithPages(filePath);
        console.log(`✅ Created ${chunks.length} chunks from ${Math.max(...chunks.map(c => c.pageNumber))} pages\n`);

        // Step 2: Store in ChromaDB
        console.log('⚙️  Step 2: Storing in ChromaDB...');

        // Delete existing collection if it exists
        try {
            await chromaClient.deleteCollection({ name: COLLECTION_NAME });
        } catch (e) {
            // Collection doesn't exist, that's fine
        }

        const collection = await chromaClient.createCollection({
            name: COLLECTION_NAME,
            metadata: { description: 'TNPSC Textbook with page citations' }
        });

        // Add documents in batches
        const batchSize = 100;
        for (let i = 0; i < chunks.length; i += batchSize) {
            const batch = chunks.slice(i, i + batchSize);

            await collection.add({
                ids: batch.map((_, idx) => `chunk_${i + idx}`),
                documents: batch.map(c => c.text),
                metadatas: batch.map(c => ({
                    page: c.pageNumber,
                    chunk_index: c.chunkIndex
                }))
            });

            process.stdout.write(`\r   Progress: ${Math.min(i + batchSize, chunks.length)}/${chunks.length} chunks`);
        }

        console.log('\n✅ All chunks stored in ChromaDB\n');

        // Step 3: Test retrieval
        console.log('⚙️  Step 3: Testing retrieval with sample question...\n');

        const testQuestion = "What is history?";
        console.log(`❓ Question: "${testQuestion}"\n`);

        const results = await collection.query({
            queryTexts: [testQuestion],
            nResults: 3
        });

        console.log('📖 Top 3 Retrieved Chunks:\n');

        if (results.documents && results.documents[0] && results.metadatas && results.metadatas[0]) {
            results.documents[0].forEach((doc, idx) => {
                const metadata = results.metadatas![0][idx] as { page: number; chunk_index: number };
                console.log(`${idx + 1}. [Page ${metadata.page}]`);
                console.log(`   "${doc?.substring(0, 150)}..."\n`);
            });
        }

        // Step 4: Generate answer with citation
        console.log('⚙️  Step 4: Generating answer with Groq...\n');

        const context = results.documents![0].slice(0, 3).join('\n\n');
        const pages = results.metadatas![0].slice(0, 3).map((m: any) => m.page);

        const completion = await groq.chat.completions.create({
            messages: [
                {
                    role: 'system',
                    content: 'You are a helpful assistant that answers questions based ONLY on the provided context. Always cite the page number.'
                },
                {
                    role: 'user',
                    content: `Context from textbook:\n${context}\n\nQuestion: ${testQuestion}\n\nAnswer the question and cite the page number.`
                }
            ],
            model: 'llama-3.3-70b-versatile',
            temperature: 0.2
        });

        console.log('--- ANSWER WITH CITATION ---');
        console.log(completion.choices[0]?.message?.content);
        console.log('\n--- SOURCE PAGES ---');
        console.log(`Pages: ${[...new Set(pages)].join(', ')}`);
        console.log('----------------------------\n');

        console.log('✅ PHASE 2 COMPLETE: RAG Pipeline Working!\n');
        console.log('📊 Next: Test with 20 TNPSC questions for accuracy validation');

    } catch (error) {
        console.error('❌ Error:', error);
    }
}

main();

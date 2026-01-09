import fs from 'fs';
import path from 'path';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
const PDFParser = require('pdf2json');

dotenv.config();

const DOCUMENTS_DIR = path.join(__dirname, 'documents');

interface PageChunk {
    text: string;
    pageNumber: number;
}

let KNOWLEDGE_BASE: PageChunk[] = [];

async function extractPDFByPages(filePath: string): Promise<PageChunk[]> {
    return new Promise((resolve, reject) => {
        const pdfParser = new PDFParser();

        pdfParser.on('pdfParser_dataError', (errData: any) => reject(errData.parserError));
        pdfParser.on('pdfParser_dataReady', (pdfData: any) => {
            const chunks: PageChunk[] = [];

            if (pdfData.Pages) {
                pdfData.Pages.forEach((page: any, idx: number) => {
                    let pageText = '';

                    if (page.Texts) {
                        page.Texts.forEach((textItem: any) => {
                            if (textItem.R && textItem.R[0] && textItem.R[0].T) {
                                pageText += decodeURIComponent(textItem.R[0].T) + ' ';
                            }
                        });
                    }

                    if (pageText.trim().length > 30) {
                        chunks.push({
                            text: pageText.trim(),
                            pageNumber: idx + 1
                        });
                    }
                });
            }

            resolve(chunks);
        });

        pdfParser.loadPDF(filePath);
    });
}

function searchPages(query: string, chunks: PageChunk[], topK: number = 3): PageChunk[] {
    const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);

    const scored = chunks.map(chunk => {
        const text = chunk.text.toLowerCase();
        let score = 0;

        keywords.forEach(keyword => {
            const matches = (text.match(new RegExp(keyword, 'g')) || []).length;
            score += matches * 2;
        });

        return { chunk, score };
    });

    return scored
        .filter(s => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, topK)
        .map(s => s.chunk);
}

async function askQuestion(question: string, groq: Groq) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`❓ QUESTION: ${question}`);
    console.log('='.repeat(60));

    const relevant = searchPages(question, KNOWLEDGE_BASE, 3);

    if (relevant.length === 0) {
        console.log('❌ No relevant pages found.\n');
        return;
    }

    console.log(`\n📖 Retrieved ${relevant.length} pages:\n`);
    relevant.forEach((page, i) => {
        console.log(`   ${i + 1}. Page ${page.pageNumber} - "${page.text.substring(0, 80)}..."`);
    });

    const context = relevant.map(p => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
    const pages = relevant.map(p => p.pageNumber);

    console.log('\n🤖 Generating answer with Groq...\n');

    const response = await groq.chat.completions.create({
        messages: [
            {
                role: 'system',
                content: 'You are a TNPSC textbook assistant. Answer ONLY from the provided context. Always mention the page number in format (Page X). If not in context, say "Not found in textbook."'
            },
            {
                role: 'user',
                content: `Context:\n${context}\n\nQuestion: ${question}\n\nAnswer with page citation:`
            }
        ],
        model: 'llama-3.3-70b-versatile',
        temperature: 0.1
    });

    console.log('┌' + '─'.repeat(58) + '┐');
    console.log('│ ANSWER' + ' '.repeat(51) + '│');
    console.log('├' + '─'.repeat(58) + '┤');
    const answer = response.choices[0]?.message?.content || 'No response';
    answer.split('\n').forEach(line => {
        console.log('│ ' + line.padEnd(57) + '│');
    });
    console.log('├' + '─'.repeat(58) + '┤');
    console.log(`│ 📌 SOURCE PAGES: ${pages.join(', ')}` + ' '.repeat(57 - `│ 📌 SOURCE PAGES: ${pages.join(', ')}`.length) + '│');
    console.log('└' + '─'.repeat(58) + '┘\n');
}

async function main() {
    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
        console.error('❌ GROQ_API_KEY missing');
        return;
    }

    const groq = new Groq({ apiKey: groqApiKey });

    console.log('\n' + '='.repeat(60));
    console.log('  📚 TNPSC TEXTBOOK Q&A SYSTEM (Phase 2 Demo)');
    console.log('='.repeat(60) + '\n');

    const files = fs.readdirSync(DOCUMENTS_DIR).filter(f => f.endsWith('.pdf'));
    if (files.length === 0) {
        console.error('❌ No PDF found');
        return;
    }

    const filePath = path.join(DOCUMENTS_DIR, files[0]);
    console.log(`📄 Loading: ${files[0]}\n`);

    try {
        console.log('⚙️  Extracting pages with metadata...');
        KNOWLEDGE_BASE = await extractPDFByPages(filePath);
        console.log(`✅ Loaded ${KNOWLEDGE_BASE.length} pages into memory\n`);

        // Test questions
        const questions = [
            "What is history?",
            "What are the sources of history?",
            "Define archaeology"
        ];

        for (const q of questions) {
            await askQuestion(q, groq);
            await new Promise(r => setTimeout(r, 1500)); // Rate limit
        }

        console.log('='.repeat(60));
        console.log('✅ PHASE 2 COMPLETE: Page-Level Citations Working!');
        console.log('='.repeat(60) + '\n');

    } catch (error) {
        console.error('❌ Error:', error);
    }
}

main();

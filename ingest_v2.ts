import fs from 'fs';
import path from 'path';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
const PDFParser = require('pdf2json');

dotenv.config();

const DOCUMENTS_DIR = path.join(__dirname, 'documents');

async function extractPDFText(filePath: string): Promise<{ text: string; pages: number }> {
    return new Promise((resolve, reject) => {
        const pdfParser = new PDFParser();

        pdfParser.on('pdfParser_dataError', (errData: any) => reject(errData.parserError));
        pdfParser.on('pdfParser_dataReady', (pdfData: any) => {
            const text = pdfParser.getRawTextContent();
            const pages = pdfData.Pages ? pdfData.Pages.length : 0;
            resolve({ text, pages });
        });

        pdfParser.loadPDF(filePath);
    });
}

async function main() {
    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
        console.error('❌ Missing GROQ_API_KEY in .env file');
        return;
    }

    const groq = new Groq({ apiKey: groqApiKey });

    console.log('🔍 Scanning for PDFs in:', DOCUMENTS_DIR);

    const files = fs.readdirSync(DOCUMENTS_DIR).filter(f => f.toLowerCase().endsWith('.pdf'));

    if (files.length === 0) {
        console.error('❌ No PDF files found.');
        return;
    }

    const targetFile = files[0];
    const filePath = path.join(DOCUMENTS_DIR, targetFile);
    console.log(`📄 Processing: ${targetFile}`);

    try {
        // Extract text using pdf2json
        const { text, pages } = await extractPDFText(filePath);

        console.log(`✅ Extracted ${pages} pages`);
        console.log(`📝 Total text length: ${text.length} characters`);

        const textSample = text.substring(0, 3000);

        // Check for Tamil
        const tamilRegex = /[\u0B80-\u0BFF]/;
        const hasTamil = tamilRegex.test(textSample);

        console.log(`\n🔤 Tamil detected: ${hasTamil ? 'YES ✅' : 'NO'}`);

        // Send to Groq for analysis
        console.log('\n🤖 Sending to Groq (Llama-3-8b) for analysis...\n');

        const chatCompletion = await groq.chat.completions.create({
            messages: [
                {
                    role: 'user',
                    content: `You are analyzing a textbook PDF. Based on this sample:

1. What subject is this? (History/Geography/Science/etc)
2. What grade/class level does it appear to be?
3. Is this suitable for TNPSC exam preparation?
4. List 3 sample topics you can identify.

TEXT SAMPLE:
${textSample}

Respond in a structured format.`
                }
            ],
            model: 'llama-3.3-70b-versatile',
            temperature: 0.3
        });

        console.log('--- GROQ ANALYSIS ---');
        console.log(chatCompletion.choices[0]?.message?.content || 'No response');
        console.log('--------------------\n');

        console.log('✅ Phase 1 Complete: Text extraction verified!');
        console.log('📊 Next Step: Build RAG pipeline with page-level citations');

    } catch (error) {
        console.error('❌ Error:', error);
    }
}

main();

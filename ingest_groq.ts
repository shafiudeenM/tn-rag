
import fs from 'fs';
import path from 'path';
const pdf = require('pdf-parse');
import Groq from 'groq-sdk';
import dotenv from 'dotenv';

dotenv.config();

const DOCUMENTS_DIR = path.join(__dirname, 'documents');

async function main() {
    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
        console.error('❌ Missing GROQ_API_KEY in .env file');
        return;
    }

    const groq = new Groq({ apiKey: groqApiKey });

    console.log('🔍 Scanning for PDFs in:', DOCUMENTS_DIR);
    if (!fs.existsSync(DOCUMENTS_DIR)) {
        console.error('❌ Documents directory not found!');
        return;
    }

    const files = fs.readdirSync(DOCUMENTS_DIR).filter(f => f.toLowerCase().endsWith('.pdf'));

    if (files.length === 0) {
        console.error('❌ No PDF files found.');
        return;
    }

    const targetFile = files[0];
    const filePath = path.join(DOCUMENTS_DIR, targetFile);
    console.log(`📄 Processing: ${targetFile}`);

    const dataBuffer = fs.readFileSync(filePath);

    try {
        // 1. Extract Text
        const data = await pdf(dataBuffer);
        const textSample = data.text.substring(0, 2000); // First 2000 chars

        console.log(`✅ Extracted Text (Length: ${data.text.length})`);

        // 2. Validate with Groq
        console.log('🤖 Sending sample to Groq (Llama-3-8b)...');

        const chatCompletion = await groq.chat.completions.create({
            messages: [
                {
                    role: 'user',
                    content: `Analyze this text from a PDF. 1. Identify the subject (e.g. History, Science). 2. Is there any Tamil text? 3. Does it look like a textbook? \n\n TEXT SAMPLE:\n${textSample}`
                }
            ],
            model: 'llama3-8b-8192',
        });

        console.log('\n--- Groq Analysis ---');
        console.log(chatCompletion.choices[0]?.message?.content || 'No response');
        console.log('---------------------');

    } catch (error) {
        console.error('❌ Error:', error);
    }
}

main();

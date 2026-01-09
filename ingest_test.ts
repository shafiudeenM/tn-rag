
import fs from 'fs';
import path from 'path';
import pdf from 'pdf-parse';

const DOCUMENTS_DIR = path.join(__dirname, 'documents');

async function main() {
  console.log('🔍 Scanning for PDFs in:', DOCUMENTS_DIR);

  if (!fs.existsSync(DOCUMENTS_DIR)) {
    console.error('❌ Documents directory not found!');
    return;
  }

  const files = fs.readdirSync(DOCUMENTS_DIR).filter(f => f.toLowerCase().endsWith('.pdf'));

  if (files.length === 0) {
    console.error('❌ No PDF files found in "documents" folder.');
    console.log('👉 Please put your "10th_Std_Social_Science.pdf" in the documents folder.');
    return;
  }

  const targetFile = files[0];
  const filePath = path.join(DOCUMENTS_DIR, targetFile);
  console.log(`📄 Processing: ${targetFile}`);

  const dataBuffer = fs.readFileSync(filePath);

  try {
    const data = await pdf(dataBuffer, {
      max: 20 // Only read first 20 pages for the test
    });

    console.log(`✅ Success! Read ${data.numpages} pages.`);
    console.log('--- Metadata ---');
    console.log(data.info);
    console.log('----------------');

    // Text analysis
    const fullText = data.text;
    const tamilRegex = /[\u0B80-\u0BFF]/;
    const hasTamil = tamilRegex.test(fullText);

    console.log(`📝 Text Extraction Preview (First 500 chars):`);
    console.log(fullText.substring(0, 500));
    console.log('----------------');

    if (hasTamil) {
      console.log('✅ Tamil characters detected.');
    } else {
      console.log('⚠️ No Tamil characters detected in the text layer. This might be an image-only PDF or English-only.');
    }

    // Page-level check (pdf-parse is not great at separating pages perfectly in 'text', but 'numpages' confirms structure)
    // For specific page geometry we will need Gemini Vision in the next step.
    console.log('\n🏁 Phase 1 (Text Check) Complete.');

  } catch (error) {
    console.error('❌ Error parsing PDF:', error);
  }
}

main();

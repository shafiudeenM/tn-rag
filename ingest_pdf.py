import pdfplumber
import json
import os
import glob
import sys

# Windows console encoding fix
sys.stdout.reconfigure(encoding='utf-8')

DOCUMENTS_DIR = 'documents'
OUTPUT_FILE = 'textbook_data.json'

def find_pdf():
    files = glob.glob(os.path.join(DOCUMENTS_DIR, '*.pdf'))
    if not files:
        print("❌ No PDF files found in 'documents' folder.")
        return None
    return files[0]

def extract_text(pdf_path):
    print(f"📄 Processing: {pdf_path}")
    chunks = []
    
    try:
        with pdfplumber.open(pdf_path) as pdf:
            total_pages = len(pdf.pages)
            print(f"📚 Found {total_pages} pages. Extracting...")
            
            for i, page in enumerate(pdf.pages):
                text = page.extract_text()
                page_num = i + 1
                
                if text and len(text.strip()) > 20:  # Skip empty pages
                    # Minimal cleaning
                    cleaned_text = text.strip()
                    
                    chunks.append({
                        'page': page_num,
                        'text': cleaned_text
                    })
                    
                # Progress bar
                if page_num % 10 == 0:
                    print(f"   Processed {page_num}/{total_pages} pages...")
                    
    except Exception as e:
        print(f"❌ Error reading PDF: {e}")
        return []
        
    return chunks

def main():
    if not os.path.exists(DOCUMENTS_DIR):
        print(f"❌ Directory '{DOCUMENTS_DIR}' not found.")
        return

    pdf_path = find_pdf()
    if not pdf_path:
        return

    data = extract_text(pdf_path)
    
    if data:
        with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            
        print(f"\n✅ Success! Extracted {len(data)} pages.")
        print(f"💾 Saved to: {OUTPUT_FILE}")
        
        # Preview first page
        print("\n--- Preview (Page 1) ---")
        if len(data) > 0:
            print(data[0]['text'][:300] + "...")
        print("------------------------")
    else:
        print("⚠️ No text extracted. PDF might be scanned/image-only.")

if __name__ == "__main__":
    main()

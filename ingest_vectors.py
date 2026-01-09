import json
import chromadb
from chromadb.utils import embedding_functions

# Configuration
INPUT_FILE = 'textbook_data.json'
COLLECTION_NAME = 'tnpsc_social_science_6'

def main():
    print("🚀 Starting Vector Ingestion...")
    
    # 1. Load Data
    try:
        with open(INPUT_FILE, 'r', encoding='utf-8') as f:
            data = json.load(f)
        print(f"✅ Loaded {len(data)} pages from {INPUT_FILE}")
    except FileNotFoundError:
        print(f"❌ Error: {INPUT_FILE} not found. converting PDF first...")
        return

    # 2. Setup ChromaDB (Local Persisted)
    print("⚙️  Initializing ChromaDB...")
    client = chromadb.PersistentClient(path="./chroma_db")
    
    # Use generic SentenceTransformer (free, runs locally)
    # This downloads the model (~80MB) on first run
    ef = embedding_functions.SentenceTransformerEmbeddingFunction(
        model_name="all-MiniLM-L6-v2"
    )

    # Dictionary/Collection
    try:
        client.delete_collection(name=COLLECTION_NAME)
        print("   Deleted existing collection.")
    except:
        pass

    collection = client.create_collection(
        name=COLLECTION_NAME,
        embedding_function=ef,
        metadata={"description": "Class 6 Social Science Textbook"}
    )

    # 3. Add Documents in Batches
    BATCH_SIZE = 50
    total_docs = len(data)
    
    print(f"📥 Indexing {total_docs} documents into Vector DB...")
    
    ids = []
    documents = []
    metadatas = []
    
    for item in data:
        page_num = item['page']
        text = item['text']
        
        # We assume 1 page = 1 chunk for now (simple)
        # For better accuracy, we could split large pages
        ids.append(f"page_{page_num}")
        documents.append(text)
        metadatas.append({"page": page_num})
        
        # Flush batch
        if len(ids) >= BATCH_SIZE:
            collection.add(ids=ids, documents=documents, metadatas=metadatas)
            print(f"   Indexed batch ending at page {page_num}...")
            ids = []
            documents = []
            metadatas = []
            
    # Final batch
    if ids:
        collection.add(ids=ids, documents=documents, metadatas=metadatas)
        print(f"   Indexed final batch.")

    print(f"\n✅ Success! {total_docs} pages indexed in '{COLLECTION_NAME}'.")
    
    # 4. Test Query
    print("\n🧪 Testing Search: 'What is a satellite?'")
    results = collection.query(
        query_texts=["What is a satellite?"],
        n_results=2
    )
    
    print("\n--- Search Results ---")
    for i, doc in enumerate(results['documents'][0]):
        page = results['metadatas'][0][i]['page']
        print(f"[{i+1}] Page {page}: {doc[:100]}...")
    print("----------------------")

if __name__ == "__main__":
    main()

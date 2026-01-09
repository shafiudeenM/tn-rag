import chromadb
from chromadb.utils import embedding_functions
import sys

# Windows encoding fix
sys.stdout.reconfigure(encoding='utf-8')

COLLECTION_NAME = 'tnpsc_social_science_6'

def main():
    print("🚀 Automated Vector Search Test")
    print("-----------------------------")
    
    client = chromadb.PersistentClient(path="./chroma_db")
    ef = embedding_functions.SentenceTransformerEmbeddingFunction(
        model_name="all-MiniLM-L6-v2"
    )
    
    collection = client.get_collection(
        name=COLLECTION_NAME,
        embedding_function=ef
    )
    
    questions = [
        "What is a satellite?",
        "What are shooting stars?",
        "Who founded the Mauryan Empire?", 
        "What is history?"
    ]
    
    for q in questions:
        print(f"\n❓ Question: {q}")
        results = collection.query(
            query_texts=[q],
            n_results=2
        )
        
        for i, doc in enumerate(results['documents'][0]):
            page = results['metadatas'][0][i]['page']
            dist = results['distances'][0][i]
            # Print first 100 chars
            preview = doc[:100].replace('\n', ' ')
            print(f"   [{i+1}] Page {page} (Dist: {dist:.4f}): {preview}...")

if __name__ == "__main__":
    main()

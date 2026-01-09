import chromadb
from chromadb.utils import embedding_functions

COLLECTION_NAME = 'tnpsc_social_science_6'

def main():
    print("🔍 Interactive Textbook Search")
    print("----------------------------")
    
    client = chromadb.PersistentClient(path="./chroma_db")
    ef = embedding_functions.SentenceTransformerEmbeddingFunction(
        model_name="all-MiniLM-L6-v2"
    )
    
    collection = client.get_collection(
        name=COLLECTION_NAME,
        embedding_function=ef
    )
    
    while True:
        query = input("\nEnter question (or 'q' to quit): ")
        if query.lower() == 'q':
            break
            
        results = collection.query(
            query_texts=[query],
            n_results=3
        )
        
        print("\n--- Results ---")
        for i, doc in enumerate(results['documents'][0]):
            page = results['metadatas'][0][i]['page']
            dist = results['distances'][0][i]
            print(f"[{i+1}] Page {page} (Dist: {dist:.4f}):\n{doc[:200]}...\n")

if __name__ == "__main__":
    main()

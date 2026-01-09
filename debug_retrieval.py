
import chromadb
from chromadb.utils import embedding_functions
import os
from dotenv import load_dotenv

load_dotenv()

CHROMA_PATH = "./chroma_db"
COLLECTION_NAME = "tnpsc_social_science_6"

client = chromadb.PersistentClient(path=CHROMA_PATH)
ef = embedding_functions.SentenceTransformerEmbeddingFunction(model_name="all-MiniLM-L6-v2")
collection = client.get_collection(name=COLLECTION_NAME, embedding_function=ef)

query = "What is a satellite?"
print(f"Query: {query}")

results = collection.query(
    query_texts=[query],
    n_results=10
)

print("\n--- Results ---")
for i in range(len(results['ids'][0])):
    doc = results['documents'][0][i]
    meta = results['metadatas'][0][i]
    dist = results['distances'][0][i]
    print(f"{i+1}. Page {meta.get('page')} (Dist: {dist:.4f})")
    print(f"   Snippet: {doc[:150]}...")
    print("-" * 50)

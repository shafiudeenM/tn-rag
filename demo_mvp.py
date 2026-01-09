import os
import chromadb
from chromadb.utils import embedding_functions
from groq import Groq
from dotenv import load_dotenv

# Load params
load_dotenv()
COLLECTION_NAME = 'tnpsc_social_science_6'
GROQ_API_KEY = os.getenv('GROQ_API_KEY')

if not GROQ_API_KEY:
    print("❌ Error: GROQ_API_KEY not found in .env")
    exit(1)

def main():
    print("\n" + "="*60)
    print("  🎓 TNPSC Textbook Assistant - MVP Demo")
    print("     (Real Vectors + Real Groq AI)")
    print("="*60 + "\n")

    # 1. Setup Vector DB
    print("⚙️  Loading Vector Database...")
    client = chromadb.PersistentClient(path="./chroma_db")
    ef = embedding_functions.SentenceTransformerEmbeddingFunction(
        model_name="all-MiniLM-L6-v2"
    )
    collection = client.get_collection(name=COLLECTION_NAME, embedding_function=ef)

    # 2. Setup Groq
    groq_client = Groq(api_key=GROQ_API_KEY)

    while True:
        question = input("\n📝 Ask a question (or 'q' to quit): ").strip()
        if question.lower() in ['q', 'quit', 'exit']:
            break
        if not question:
            continue

        print("\n🔍 Searching textbook...")
        
        # 3. Retrieval
        results = collection.query(
            query_texts=[question],
            n_results=3
        )

        # Build Context
        context_parts = []
        sources = []
        
        print("\n📖 Retrieved Context:")
        for i, doc in enumerate(results['documents'][0]):
            page = results['metadatas'][0][i]['page']
            dist = results['distances'][0][i]
            
            # Simple relevance filter (tune this threshold)
            if dist < 1.5: 
                context_parts.append(f"[Page {page}]: {doc}")
                sources.append(page)
                print(f"   ✓ Page {page} (Relevance: {1-dist:.2f})")
            else:
                print(f"   x Page {page} (Low relevance, skipped)")

        if not context_parts:
            print("❌ No relevant info found in textbook.")
            continue

        context_str = "\n\n".join(context_parts)

        # 4. Generation
        print("\n🤖 Generating answer with Groq...")
        
        system_prompt = (
            "You are a helpful TNPSC exam tutor. "
            "Answer the question STRICTLY using the provided textbook context. "
            "ALWAYS cite the page number for every fact you mention, e.g., 'Fact (Page X)'. "
            "If the answer is not in the context, say 'I cannot find this in the textbook.' "
            "Be concise and clear."
        )

        chat_completion = groq_client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Context:\n{context_str}\n\nQuestion: {question}"}
            ],
            model="llama-3.3-70b-versatile",
            temperature=0.1,
        )

        answer = chat_completion.choices[0].message.content

        print("\n" + "-"*60)
        print("💡 ANSWER:")
        print("-"*60)
        print(answer)
        print("-"*60)
        print(f"📌 Sources Verified: Pages {sorted(list(set(sources)))}")
        print("-"*60)

if __name__ == "__main__":
    main()

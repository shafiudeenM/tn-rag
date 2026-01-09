from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os
import chromadb
from chromadb.utils import embedding_functions
from groq import Groq
from dotenv import load_dotenv

# Load params
load_dotenv(dotenv_path="../.env") # Load env from root
COLLECTION_NAME = 'tnpsc_social_science_6'
GROQ_API_KEY = os.getenv('GROQ_API_KEY')
CHROMA_DB_PATH = "../chroma_db" # Path relative to backend/ directory

if not GROQ_API_KEY:
    print("❌ Error: GROQ_API_KEY not found")

app = FastAPI(title="TNPSC Assistant API")

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all for MVP
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Clients
print("⚙️  Loading resources...")
try:
    client = chromadb.PersistentClient(path=CHROMA_DB_PATH)
    ef = embedding_functions.SentenceTransformerEmbeddingFunction(
        model_name="all-MiniLM-L6-v2"
    )
    collection = client.get_collection(name=COLLECTION_NAME, embedding_function=ef)
    groq_client = Groq(api_key=GROQ_API_KEY)
    print("✅ Logic init successful")
except Exception as e:
    print(f"❌ Error initializing components: {e}")

# Data Models
class QuestionRequest(BaseModel):
    question: str
    book: str = "class6-ss"

class AnswerResponse(BaseModel):
    answer: str
    pages: list[int]
    sources: list[str]

@app.get("/")
def read_root():
    return {"status": "online", "message": "TNPSC Assistant API is running"}

@app.post("/ask", response_model=AnswerResponse)
async def ask_question(request: QuestionRequest):
    question = request.question
    
    # 1. Retrieval
    results = collection.query(
        query_texts=[question],
        n_results=5
    )
    
    context_parts = []
    page_numbers = []
    
    for i, doc in enumerate(results['documents'][0]):
        page = results['metadatas'][0][i]['page']
        dist = results['distances'][0][i]
        
        # Threshold similar to demo
        if dist < 1.5: 
            context_parts.append(f"[Page {page}]: {doc}")
            page_numbers.append(page)
    
    # Deduplicate pages
    page_numbers = sorted(list(set(page_numbers)))
    
    if not context_parts:
        return AnswerResponse(
            answer="I couldn't find any relevant information in the textbook provided.",
            pages=[],
            sources=[]
        )
        
    context_str = "\n\n".join(context_parts)
    
    # 2. Generation
    system_prompt = (
        "You are a helpful TNPSC exam tutor. "
        "Answer the question STRICTLY using the provided textbook context. "
        "ALWAYS cite the page number for every fact you mention, e.g., 'Fact (Page X)'. "
        "If the answer is not in the context, say 'I cannot find this in the textbook.' "
        "Be concise and clear."
    )
    
    try:
        chat_completion = groq_client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Context:\n{context_str}\n\nQuestion: {question}"}
            ],
            model="llama-3.3-70b-versatile",
            temperature=0.1,
        )
        
        answer = chat_completion.choices[0].message.content
        
        return AnswerResponse(
            answer=answer,
            pages=page_numbers,
            sources=[f"Page {p}" for p in page_numbers]
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

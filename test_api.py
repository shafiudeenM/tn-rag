import requests
import json
import sys

# Windows console encoding fix
sys.stdout.reconfigure(encoding='utf-8')

API_URL = "http://localhost:8000/ask"

def test_question(q):
    print(f"\n❓ Asking: '{q}'")
    try:
        response = requests.post(
            API_URL, 
            json={"question": q, "book": "class6-ss"}
        )
        
        if response.status_code == 200:
            data = response.json()
            print("✅ Status: 200 OK")
            print(f"💡 Answer: {data['answer'][:100]}...")
            print(f"📌 Pages: {data['pages']}")
            print(f"🔗 Sources: {data['sources']}")
        else:
            print(f"❌ Error {response.status_code}: {response.text}")
            
    except Exception as e:
        print(f"❌ Connection Error: {e}")

if __name__ == "__main__":
    print("🚀 Testing TNPSC Assistant API...")
    test_question("What is a satellite?")
    test_question("What is a meteor?")

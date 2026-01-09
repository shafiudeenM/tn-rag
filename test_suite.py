
import requests
import json
import time

url = "http://localhost:8000/ask"

test_questions = [
    "What is history?",
    "What is a satellite?",
    "What is the speed of light?",
    "Who are the Dravidians?",
    "What is a galaxy?",
    "Define motion.",
    "What are the types of motion?",
    "What is a leap year?",
    "Name the planets in the solar system.",
    "What is the universe?"
]

print(f"Running Test Suite with {len(test_questions)} questions...\n")

pass_count = 0
results = []

for q in test_questions:
    print(f"Question: {q}")
    start = time.time()
    try:
        response = requests.post(url, json={"question": q})
        data = response.json()
        duration = time.time() - start
        
        has_citation = "Page" in data.get('answer', '')
        status = "✅ PASS" if has_citation else "❌ FAIL (No Citation)"
        if has_citation: pass_count += 1
        
        print(f"  Answer: {data.get('answer')[:100]}...")
        print(f"  Pages: {data.get('pages')}")
        print(f"  Time: {duration:.2f}s")
        print(f"  Status: {status}\n")
        
        results.append({
            "question": q,
            "answer": data.get('answer'),
            "pages": data.get('pages'),
            "status": status
        })
        
    except Exception as e:
        print(f"  Error: {e}\n")

print(f"Completed. Score: {pass_count}/{len(test_questions)}")


import requests
import json

url = "http://localhost:8000/ask"
payload = {"question": "What is a satellite?"}

try:
    response = requests.post(url, json=payload)
    print(f"Status: {response.status_code}")
    data = response.json()
    print("Answer:", data.get('answer'))
    print("Pages:", data.get('pages'))
    print("Sources:", data.get('sources'))
except Exception as e:
    print(f"Error: {e}")

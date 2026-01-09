// API Configuration
const API_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8000/ask'
    : 'https://tnpsc-rag-backend.onrender.com/ask'; // Placeholder for your future Render URL;

// DOM Elements
const questionInput = document.getElementById('questionInput');
const askButton = document.getElementById('askButton');
const answerSection = document.getElementById('answerSection');
const loadingState = document.getElementById('loadingState');
const answerQuestion = document.getElementById('answerQuestion');
const answerText = document.getElementById('answerText');
const citationPages = document.getElementById('citationPages');

// Handle question submission
async function handleAskQuestion() {
    const question = questionInput.value.trim();

    if (!question) {
        alert('Please enter a question');
        return;
    }

    // Show loading
    answerSection.style.display = 'none';
    loadingState.style.display = 'block';
    askButton.disabled = true;

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                question: question,
                book: 'class6-ss'
            })
        });

        if (!response.ok) {
            throw new Error(`API Error: ${response.status}`);
        }

        const data = await response.json();

        // Display answer
        answerQuestion.textContent = question;
        answerText.textContent = data.answer;

        // Format citations
        if (data.pages && data.pages.length > 0) {
            const pagesStr = data.pages.join(', ');
            citationPages.textContent = data.pages.length === 1
                ? `Page ${pagesStr}`
                : `Pages ${pagesStr}`;

            // Highlight citation badge
            citationPages.parentElement.style.display = 'flex';
        } else {
            citationPages.parentElement.style.display = 'none';
        }

        // Hide loading, show answer
        loadingState.style.display = 'none';
        answerSection.style.display = 'block';

    } catch (error) {
        console.error('Error:', error);
        loadingState.style.display = 'none';
        alert('Failed to get answer. Is the backend server running?');
    } finally {
        askButton.disabled = false;
    }

    // Scroll to answer
    answerSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Event listeners
askButton.addEventListener('click', handleAskQuestion);

questionInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleAskQuestion();
    }
});

// Sample question chips
document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
        const question = chip.getAttribute('data-question');
        questionInput.value = question;
        handleAskQuestion();
    });
});

// Add welcome message on load
window.addEventListener('load', () => {
    console.log('🚀 TNPSC Textbook Assistant loaded');
    console.log('⚡ Connected to Real Backend at ' + API_URL);
});

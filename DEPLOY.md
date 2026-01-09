# 🚀 Deployment Guide: TNPSC RAG App

Since I am an AI agent, I cannot push code to your GitHub or create accounts for you.
Please follow these steps to take the app live!

## Prerequisites
*   A **GitHub** account.
*   A **Render.com** account (Free).
*   A **Netlify** account (Free).

---

## Step 1: Push Code to GitHub
1.  Initialize git in this folder (`d:/Anti Gravity/t9`) if not already done:
    ```bash
    git init
    # Create a .gitignore to exclude unnecessary files
    echo "node_modules/" > .gitignore
    echo "__pycache__/" >> .gitignore
    echo ".env" >> .gitignore  # NEVER commit keys!
    ```
2.  Commit the code:
    ```bash
    git add .
    git commit -m "Initial RAG App commit"
    ```
3.  Create a **New Repository** on GitHub (e.g., `tnpsc-rag-mvp`).
4.  Push:
    ```bash
    git remote add origin https://github.com/YOUR_USERNAME/tnpsc-rag-mvp.git
    git push -u origin main
    ```
    *(Note: Ensure `chroma_db` folder IS committed. It contains the vectorized textbook. It is small enough (~4MB) for git.)*

---

## Step 2: Deploy Backend (Render)
1.  Log in to **[Render.com](https://render.com)**.
2.  Click **New +** -> **Web Service**.
3.  Connect your GitHub repository `tnpsc-rag-mvp`.
4.  **Configure Settings**:
    *   **Name**: `tnpsc-rag-backend`
    *   **Region**: Singapore or Frankfurt (closest to India usually).
    *   **Root Directory**: `.` (Leave empty) or `backend` (if you want, but easier to leave empty and use commands below).
    *   **Runtime**: **Python 3**
    *   **Build Command**: `pip install -r backend/requirements.txt`
    *   **Start Command**: `ui unicorn backend.main:app --host 0.0.0.0 --port $PORT`
       *(Note: verify path: if `main.py` is in `backend/`, python module path is `backend.main`)*
       **BETTER COMMAND**: `cd backend && uvicorn main:app --host 0.0.0.0 --port $PORT`
    *   **Instance Type**: Free
5.  **Environment Variables**:
    *   Key: `GROQ_API_KEY`
    *   Value: `gsk_...` (Copy from your `.env` file)
6.  Click **Create Web Service**.
7.  **Wait**: It will take 2-3 minutes. Once live, copy the URL (e.g., `https://tnpsc-rag-backend.onrender.com`).

---

## Step 3: Deploy Frontend (Netlify)
1.  Log in to **[Netlify](https://www.netlify.com)**.
2.  Click **Add new site** -> **Import from an existing project**.
3.  Choose **GitHub** and select `tnpsc-rag-mvp`.
4.  **Configure Settings**:
    *   **Base directory**: `web`
    *   **Build command**: (Leave empty, it's plain HTML/JS)
    *   **Publish directory**: `web` (or just leave default if Base directory is set).
    *   **Actually**: Just set **Publish directory** to `web`.
5.  Click **Deploy**.
6.  **Update API URL**:
    *   Once deployed, the frontend might still try to hit `localhost`.
    *   Wait, we updated `app.js` to look for `https://tnpsc-rag-backend.onrender.com`.
    *   **CRITICAL**: If your Render URL is different, you must update `web/app.js`, commit, and push again.
    *   *Alternatively*: I can make the frontend configurable. But for now, update line 4 of `web/app.js` with your REAL Render URL once you have it.

---

## Step 4: Verify
1.  Open the Netlify URL.
2.  Ask "What is a satellite?".
3.  You should see the answer with citations!

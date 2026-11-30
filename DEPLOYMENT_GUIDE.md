# Deployment Guide: Frontend on Vercel & Backend on Render

This guide walks you through deploying your **AutomateWA** SaaS platform with:
- **Frontend (`client`)** $\rightarrow$ [Vercel](https://vercel.com)
- **Backend (`server`)** $\rightarrow$ [Render](https://render.com)

---

## Part 1: Deploy Backend to Render (Do This First)

### 1. Create a New Web Service on Render
1. Go to your [Render Dashboard](https://dashboard.render.com/) and click **New + > Web Service**.
2. Connect your Git repository (GitHub/GitLab).
3. Fill in the service configuration:
   * **Name:** `automate-wa-api` (or your choice)
   * **Root Directory:** `server`
   * **Environment:** `Node`
   * **Region:** Any close to your users (e.g., Singapore, Frankfurt, Ohio)
   * **Branch:** `main`
   * **Build Command:** `npm install`
   * **Start Command:** `node src/server.js`

### 2. Add Environment Variables on Render
Under the **Environment** tab in your Render service, add the following variables:

| Variable Name | Value | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Production mode |
| `PORT` | `5005` | (Render also provides its own port) |
| `MONGODB_URI` | *(Copy value from your `server/.env`)* | Your MongoDB Atlas primary cluster connection string |
| `JWT_SECRET` | *(Copy value from your `server/.env`)* | Session encryption key |
| `JWT_REFRESH_SECRET` | *(Copy value from your `server/.env`)* | Refresh token encryption key |
| `TOKEN_ENCRYPTION_KEY`| *(Copy value from your `server/.env`)* | 32-byte AES-256 token encryption key |
| `GEMINI_API_KEY` | *(Copy value from your `server/.env`)* | Google Gemini AI key |
| `GEMINI_MODEL` | `gemini-1.5-flash` | AI model name |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | *(Copy value from your `server/.env`)* | Webhook verification token |
| `WHATSAPP_API_VERSION` | `v19.0` | Meta API version |
| `FRONTEND_URL` | `https://your-frontend-app.vercel.app` | (Update after deploying Vercel in Part 2) |

### 3. Deploy
* Click **Create Web Service**.
* Render will install dependencies and start the service.
* Once deployed, copy your Render URL: e.g. `https://automate-wa-api.onrender.com`.

---

## Part 2: Deploy Frontend to Vercel

### 1. Import Project on Vercel
1. Go to your [Vercel Dashboard](https://vercel.com/dashboard) and click **Add New... > Project**.
2. Select your repository.
3. Configure the project settings:
   * **Framework Preset:** `Vite`
   * **Root Directory:** Click Edit and select `client`
   * **Build Command:** `npm run build`
   * **Output Directory:** `dist`
   * **Install Command:** `npm install`

### 2. Add Environment Variables on Vercel
Expand the **Environment Variables** section and add:

| Variable Name | Value |
| :--- | :--- |
| `VITE_BACKEND_URL` | Your Render URL from Part 1 (e.g. `https://automate-wa-api.onrender.com` without trailing slash) |

### 3. Deploy
* Click **Deploy**.
* Vercel will build and assign your domain: `https://your-app.vercel.app`.

---

## Part 3: Final 1-Minute Connection Step
1. Copy your Vercel URL (e.g. `https://your-app.vercel.app`).
2. Go back to your Render service $\rightarrow$ **Environment Variables**.
3. Set `FRONTEND_URL` = `https://your-app.vercel.app`.
4. Click **Save Changes** (Render will auto-reload with the exact frontend origin).

# Deployment Guide

This guide deploys:
- Frontend to Vercel
- Backend to Render

## 1) Deploy Backend on Render

### Option A: Blueprint (recommended)

1. Push repository to GitHub.
2. In Render, click New and then Blueprint.
3. Select the repository.
4. Render will detect [render.yaml](render.yaml).
5. Set required environment variables before first deploy:

- ALLOWED_ORIGINS: your Vercel app URL (for example https://your-app.vercel.app)
- MONGO_URI: your MongoDB connection string
- MONGO_DATABASE: deepfake_detector (or custom)
- MONGO_COLLECTION: detection_history (or custom)

6. Deploy.

### Option B: Manual service

1. In Render, create a new Web Service.
2. Set:
- Root Directory: backend
- Build Command: pip install -r requirements.txt
- Start Command: uvicorn app.main:app --host 0.0.0.0 --port $PORT
- Health Check Path: /api/v1/health

3. Add environment variables:
- APP_ENV=production
- APP_DEBUG=false
- API_V1_PREFIX=/api/v1
- MAX_FILE_SIZE_MB=50
- ALLOWED_ORIGINS=https://your-app.vercel.app
- MONGO_URI=<your-mongodb-uri>
- MONGO_DATABASE=deepfake_detector
- MONGO_COLLECTION=detection_history

4. Deploy and note your backend URL:
- https://your-backend.onrender.com

## 2) Deploy Frontend on Vercel

1. Import the same GitHub repository in Vercel.
2. Set project root directory to frontend.
3. Framework preset: Vite.
4. Build settings (auto-detected):
- Build Command: npm run build
- Output Directory: dist

5. Add environment variable in Vercel project settings:
- VITE_API_BASE_URL=https://your-backend.onrender.com

6. Deploy.

Vercel configuration is already included in [frontend/vercel.json](frontend/vercel.json), including SPA rewrite for routes like /history.

## 3) CORS and Environment Sync

After Vercel deploy, update Render backend environment variable:
- ALLOWED_ORIGINS=https://your-actual-vercel-domain.vercel.app

If you use a custom domain, include that domain in ALLOWED_ORIGINS instead.

## 4) Production Build Optimization Included

Frontend optimizations configured in [frontend/vite.config.js](frontend/vite.config.js):
- Production chunk splitting for React-related dependencies
- CSS code splitting
- Source maps disabled for smaller production bundle
- Modern target build (es2018)

## 5) Smoke Test Checklist

1. Open frontend home page.
2. Upload image/video and run detection.
3. Confirm result, confidence, and explainability images load.
4. Open /history page and confirm records appear.
5. Verify backend health endpoint:
- https://your-backend.onrender.com/api/v1/health

## 6) Common Issues

1. CORS error in browser:
- Fix ALLOWED_ORIGINS on Render to exact Vercel domain.

2. Frontend cannot call backend:
- Verify VITE_API_BASE_URL in Vercel project env vars.

3. History not saving:
- Check MONGO_URI and database network access rules.

4. Slow cold starts on Render free tier:
- First request may be slower after idle period.

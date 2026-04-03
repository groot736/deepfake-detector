# 🧠 AI Deepfake Detection Web App

<p align="center">
  <img src="https://img.shields.io/badge/AI-Deepfake%20Detection-blue" />
  <img src="https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB" />
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688" />
  <img src="https://img.shields.io/badge/Status-Production%20Ready-success" />
</p>

A **production-ready full-stack Deepfake Detection platform** that analyzes images/videos and predicts whether they are **Real or Fake** with **confidence scores and explainability (heatmaps)**.

---

# 🚀 Live Demo

* 🌐 Frontend: https://frontend-nine-phi-85.vercel.app


---

# 📸 Screenshots

<p align="center">
     <img src="assets/demo.png" alt="Deepfake Detector Demo" width="100%" />
</p>

---

# 🏗️ Architecture

```
User (Browser)
     ↓
React Frontend (Vite + Tailwind)
     ↓
FastAPI Backend (REST API)
     ↓
AI Model (CNN / TensorFlow)
     ↓
Prediction + Heatmap + Confidence
```

---

# ⚡ Features

## 🔍 Core Detection

* Upload **image/video**
* Detect **Real / Fake**
* Confidence score (0–1)

## 🎥 Video Processing

* Frame extraction (OpenCV)
* Multi-frame inference
* Aggregated prediction

## 🧠 Explainable AI

* Grad-CAM heatmaps
* Highlight manipulated regions
* Human-readable explanation

## 📊 History Dashboard

* Search + filter
* Date range filtering
* Analytics summary
* CSV export

## 📷 Real-Time Webcam

* Live frame detection
* Optimized performance pipeline

---

# 🛠️ Local Setup

## 1️⃣ Backend (FastAPI)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## 2️⃣ Frontend (React)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

---

# 🔌 API Endpoints

| Method | Endpoint                   | Description            |
| ------ | -------------------------- | ---------------------- |
| POST   | /api/v1/detect             | Image/Video detection  |
| POST   | /api/v1/detect/live        | Webcam frame detection |
| GET    | /api/v1/history            | Detection history      |
| GET    | /api/v1/history/summary    | Analytics              |
| GET    | /api/v1/history/export.csv | Export CSV             |

---

# 🗄️ Environment Variables

## Backend (.env)

```
MONGO_URI=
MONGO_DATABASE=
MONGO_COLLECTION=
MODEL_PATH=backend/artifacts/model.keras
```

## Frontend (.env)

```
VITE_API_URL=http://localhost:8000
```

---

# 🤖 Model Training

Dataset format:

```
dataset/
├── real/
└── fake/
```

Run training:

```bash
python -m ml.train_eval_dummy --dataset-dir /path/to/dataset
```

---

# 🐳 Docker Setup

```bash
docker compose up --build
```

---

# ☁️ Deployment

### Frontend

* Deploy on **Vercel**

### Backend

* Deploy on **Render**

---

# 🔥 Advanced Features

* Grad-CAM explainability
* Real-time webcam detection
* Video deepfake analysis
* Analytics dashboard

---

# 🧩 Future Scope

* 🎤 Audio deepfake detection
* 🌐 Browser extension
* 🔗 Blockchain media verification
* ⚡ Model optimization (ONNX / TensorRT)

---

# 🧪 Testing

```bash
cd backend
pytest -q
```

---

# 🤝 Contributing

Contributions are welcome!

1. Fork the repo
2. Create a new branch
3. Commit changes
4. Open PR

---

# 🏆 Resume Line

> Built an AI-powered Deepfake Detection system using React, FastAPI, and CNN models with real-time detection and explainable AI.

---

# 💀 Author

**Subhadeep Mondal**

---

# ⭐ Support

If you like this project:
👉 Star ⭐ the repo
👉 Share with others

---

# 🚀 Final Note

This project showcases **AI + Full Stack + Real-world impact**, making it a strong portfolio project for internships and placements.

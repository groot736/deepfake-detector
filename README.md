# Deepfake Detector · Media analysis prototype

**[Open the interactive demo ↗](https://groot736.github.io/groot736/frames/)**

Inspect local images and video frames with an adjustable edge overlay and brightness histogram. This tool cannot establish authenticity.

A React and FastAPI project for uploading media, sampling video frames, displaying visual overlays and exploring analysis history.

**Model status** — The current [inference service](backend/app/services/detector.py) scores frames using brightness. Its overlay highlights intensity gradients. The displayed labels and confidence values are demonstration outputs and cannot establish whether media is authentic.

![Media analysis interface](assets/demo.png)

## How a request moves through the app

1. [The client](frontend/src/api/client.js) submits a file or webcam frame as multipart data.
2. [FastAPI](backend/app/api/v1/endpoints/detection.py) sends images and videos to the analysis service. Pillow handles images and OpenCV samples video frames.
3. The service averages frame scores for videos and produces a visual overlay for a representative frame.
4. [The history service](backend/app/services/history.py) stores file names, results, scores and timestamps in MongoDB. The dashboard supports filtering, summary statistics and CSV export.

Use non-sensitive sample media for local testing. The API receives the files you select.

## Run the API and client

Use Python 3.11, Node.js with npm and a local MongoDB instance. The API can run without the separate TensorFlow training package.

```sh
git clone https://github.com/groot736/deepfake-detector.git
cd deepfake-detector/backend
python3 -m venv .venv
source .venv/bin/activate
grep -v '^tensorflow==' requirements.txt > .venv/runtime.txt
python -m pip install -r .venv/runtime.txt
cp -n .env.example .env
```

Check `MONGO_URI`, `MONGO_DATABASE`, `MONGO_COLLECTION` and `ALLOWED_ORIGINS` in `.env` against [the API settings](backend/app/core/config.py). Use `http://localhost:5173` as the local frontend origin.

```sh
python -m uvicorn app.main:app --reload --port 8000
```

In a second terminal, from the repository root, run the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Open [the interface](http://localhost:5173) or [interactive API docs](http://localhost:8000/docs). For a different API origin, set `VITE_API_BASE_URL` before starting Vite.

## API and tests

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/v1/detect` | Process an image or video |
| POST | `/api/v1/detect/live` | Process an individual webcam frame |
| GET | `/api/v1/history` | List and filter past results |
| GET | `/api/v1/history/summary` | Summarize stored results |
| GET | `/api/v1/history/export.csv` | Download a history report |

Run `python -m pytest -q` in the activated backend environment. [The tests](backend/tests) cover API behavior. They do not measure detection accuracy.

## Training work

[The CNN definition](backend/ml/deepfake_cnn.py) and [training script](backend/ml/train_eval_dummy.py) are separate from the running service. To evaluate a real model, use a dedicated training environment, connect trained weights to frame scoring, and report results on held-out data. The current overlay visualizes image gradients.

[Subhadeep Mondal](https://github.com/groot736)

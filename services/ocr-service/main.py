import io
import os
from contextlib import asynccontextmanager

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, UploadFile

rapid_engine = None
paddle_engine = None
OCR_MIN_CONFIDENCE = float(os.getenv("OCR_MIN_CONFIDENCE", "0.50"))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global rapid_engine
    # RapidOCR is the stable primary path. PaddleOCR is intentionally lazy
    # loaded only if RapidOCR cannot produce usable text, so a native Paddle
    # runtime failure cannot prevent the OCR service from starting.
    from rapidocr_onnxruntime import RapidOCR
    # Bound each model's CPU pool to avoid oversubscription and OCR timeouts.
    rapid_engine = RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1)
    yield


app = FastAPI(title="LexDraft OCR", lifespan=lifespan)


@app.get("/health")
async def health():
    return {"status": "ok", "primary": "rapidocr", "loaded": rapid_engine is not None}


@app.post("/ocr")
async def ocr(page: int = Form(...), file: UploadFile = File(...)):
    if rapid_engine is None:
        return {"page": page, "runs": [], "manualMappingRequired": True}
    image_bytes = await file.read()
    image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        return {"page": page, "runs": [], "manualMappingRequired": True, "engine": "none"}

    rapid_runs = _run_rapid(image)
    if rapid_runs:
        return {"page": page, "runs": rapid_runs, "manualMappingRequired": False, "engine": "rapidocr"}

    paddle_runs = _run_paddle(image)
    if paddle_runs:
        return {"page": page, "runs": paddle_runs, "manualMappingRequired": False, "engine": "paddleocr"}
    return {"page": page, "runs": [], "manualMappingRequired": True, "engine": "none"}


def _usable(text: object, score: object, bbox: object):
    text_value = str(text or "").strip()
    confidence = float(score or 0)
    if not text_value or confidence < OCR_MIN_CONFIDENCE:
        return None
    points = np.asarray(bbox).reshape(-1, 2)
    x0, y0 = points.min(axis=0)
    x1, y1 = points.max(axis=0)
    return {"text": text_value, "bbox": [float(x0), float(y0), float(x1 - x0), float(y1 - y0)], "confidence": confidence}


def _run_rapid(image):
    try:
        result, _ = rapid_engine(image)
        return [item for item in (_usable(text, score, box) for box, text, score in (result or [])) if item]
    except Exception:
        return []


def _run_paddle(image):
    global paddle_engine
    try:
        if paddle_engine is None:
            # Keep the native fallback from entering the OneDNN fused-conv
            # path that can abort the process on some CPU/container builds.
            os.environ.setdefault("FLAGS_use_mkldnn", "0")
            os.environ.setdefault("FLAGS_use_onednn", "0")
            from paddleocr import PaddleOCR
            paddle_engine = PaddleOCR(lang=os.getenv("PADDLEOCR_LANG", "en"))
        if hasattr(paddle_engine, "predict"):
            results = paddle_engine.predict(input=image)
            runs = []
            for result in results:
                data = result.json.get("res", result.json)
                for text, score, box in zip(data.get("rec_texts", []), data.get("rec_scores", []), data.get("rec_boxes", [])):
                    item = _usable(text, score, box)
                    if item:
                        runs.append(item)
            return runs
        legacy = paddle_engine.ocr(image, cls=True) or []
        return [item for line in legacy for box, (text, score) in line if (item := _usable(text, score, box))]
    except Exception:
        # Native Paddle failures are contained; the caller fails safely to
        # manual mapping instead of fabricating OCR output.
        return []

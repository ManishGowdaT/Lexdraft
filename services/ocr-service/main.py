import asyncio
import contextvars
import json
import time
import uuid
from contextlib import contextmanager
from functools import wraps
import hmac
import os
import threading
import warnings
from io import BytesIO
from contextlib import asynccontextmanager

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from starlette.types import ASGIApp, Receive, Scope, Send

_trace_id = contextvars.ContextVar("ocr_trace_id", default=None)


def _process_peak_rss_bytes():
    try:
        import resource
        # Linux getrusage is KiB; macOS reports bytes. Windows omits this field.
        import sys
        value = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        return value if sys.platform == "darwin" else value * 1024
    except (ImportError, OSError):
        return None


def _telemetry_enabled():
    return os.getenv("OCR_TELEMETRY_ENABLED", "false") == "true"


@contextmanager
def _timing(stage, http_status=None):
    if not _telemetry_enabled():
        yield
        return
    start, cpu = time.perf_counter(), time.process_time()
    outcome = "success"
    try:
        yield
    except BaseException:
        outcome = "error"
        raise
    finally:
        try:
            # Fixed fields only. No image bytes, text, filenames or error messages.
            print(json.dumps({"event": "ocr_performance", "traceId": _trace_id.get(),
                "stage": stage, "outcome": ("error" if http_status and http_status[0] >= 400 else outcome),
                **({"status": http_status[0]} if http_status else {}),
                "durationMs": round((time.perf_counter() - start) * 1000, 2),
                "processCpuMs": round((time.process_time() - cpu) * 1000, 2),
                "processPeakRssBytes": _process_peak_rss_bytes()}), flush=True)
        except Exception:
            pass


def _timed(stage):
    def decorate(fn):
        @wraps(fn)
        def run(*args, **kwargs):
            with _timing(stage):
                return fn(*args, **kwargs)
        return run
    return decorate


rapid_engine = None
paddle_engine = None
OCR_MIN_CONFIDENCE = float(os.getenv("OCR_MIN_CONFIDENCE", "0.50"))
OCR_SERVICE_TOKEN = os.getenv("OCR_SERVICE_TOKEN", "")
MAX_REQUEST_BYTES = int(os.getenv("OCR_MAX_REQUEST_BYTES", str(13 * 1024 * 1024)))
MAX_FILE_BYTES = int(os.getenv("OCR_MAX_FILE_BYTES", str(12 * 1024 * 1024)))
MAX_IMAGE_PIXELS = int(os.getenv("OCR_MAX_IMAGE_PIXELS", str(40_000_000)))
MAX_IMAGE_DIMENSION = int(os.getenv("OCR_MAX_IMAGE_DIMENSION", "12000"))
OCR_PROCESS_TIMEOUT_SECONDS = float(os.getenv("OCR_PROCESS_TIMEOUT_SECONDS", "40"))
OCR_MAX_CONCURRENT = max(1, int(os.getenv("OCR_MAX_CONCURRENT", "1")))
_ocr_slots = threading.BoundedSemaphore(OCR_MAX_CONCURRENT)

if os.getenv("NODE_ENV", "development").lower() == "production" and len(OCR_SERVICE_TOKEN) < 32:
    raise RuntimeError("OCR_SERVICE_TOKEN must be configured with at least 32 characters in production")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global rapid_engine
    # RapidOCR is the stable primary path. PaddleOCR is intentionally lazy
    # loaded only if RapidOCR cannot produce usable text, so a native Paddle
    # runtime failure cannot prevent the OCR service from starting.
    with _timing("rapid_import"):
        from rapidocr_onnxruntime import RapidOCR
    # Bound each model's CPU pool to avoid oversubscription and OCR timeouts.
    with _timing("rapid_initialization"):
        rapid_engine = RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1)
    yield


app = FastAPI(title="LexDraft OCR", lifespan=lifespan)


class OCRRequestGuard:
    """Authenticate before multipart parsing and cap the complete incoming request body."""

    def __init__(self, application: ASGIApp):
        self.application = application

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] != "http" or scope.get("path") != "/ocr":
            return await self.application(scope, receive, send)

        headers = {key.lower(): value for key, value in scope.get("headers", [])}
        supplied = headers.get(b"x-lexdraft-ocr-token", b"").decode("utf-8", errors="ignore")
        client_host = (scope.get("client") or ("", 0))[0]
        loopback_dev = (
            not OCR_SERVICE_TOKEN
            and os.getenv("NODE_ENV", "development").lower() != "production"
            and client_host in {"127.0.0.1", "::1", "localhost"}
        )
        if not loopback_dev and (
            not OCR_SERVICE_TOKEN
            or not hmac.compare_digest(supplied.encode("utf-8"), OCR_SERVICE_TOKEN.encode("utf-8"))
        ):
            return await _json_error(send, 401, "Authentication required")

        declared = headers.get(b"content-length")
        if declared:
            try:
                if int(declared) > MAX_REQUEST_BYTES:
                    return await _json_error(send, 413, "OCR request exceeds the upload limit")
            except ValueError:
                return await _json_error(send, 400, "Invalid Content-Length")

        received = 0

        async def limited_receive():
            nonlocal received
            message = await receive()
            if message.get("type") == "http.request":
                received += len(message.get("body", b""))
                if received > MAX_REQUEST_BYTES:
                    raise _RequestTooLarge()
            return message

        response_started = False

        async def tracked_send(message):
            nonlocal response_started
            if message.get("type") == "http.response.start":
                response_started = True
            await send(message)

        try:
            await self.application(scope, limited_receive, tracked_send)
        except _RequestTooLarge:
            if not response_started:
                await _json_error(send, 413, "OCR request exceeds the upload limit")


class _RequestTooLarge(Exception):
    pass


async def _json_error(send: Send, status: int, message: str):
    body = (f'{{"detail":"{message}"}}').encode("utf-8")
    await send({"type": "http.response.start", "status": status, "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
    await send({"type": "http.response.body", "body": body})


app.add_middleware(OCRRequestGuard)


class OCRTelemetryMiddleware:
    def __init__(self, application):
        self.application = application

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope.get("path") != "/ocr" or not _telemetry_enabled():
            return await self.application(scope, receive, send)
        headers = dict(scope.get("headers", []))
        try:
            trace = str(uuid.UUID(headers.get(b"x-lexdraft-ocr-trace", b"").decode("ascii")))
        except (ValueError, UnicodeError):
            trace = str(uuid.uuid4())
        token = _trace_id.set(trace)
        try:
            status = [500]
            async def measured_send(message):
                if message.get("type") == "http.response.start":
                    status[0] = message["status"]
                await send(message)
            with _timing("ocr_request", status):
                await self.application(scope, receive, measured_send)
        finally:
            _trace_id.reset(token)


app.add_middleware(OCRTelemetryMiddleware)


@app.get("/health")
async def health():
    return {"status": "ok", "primary": "rapidocr", "loaded": rapid_engine is not None}


@app.post("/ocr")
async def ocr(page: int = Form(...), file: UploadFile = File(...)):
    if rapid_engine is None:
        return {"page": page, "runs": [], "manualMappingRequired": True}
    image_bytes = await file.read(MAX_FILE_BYTES + 1)
    if len(image_bytes) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="OCR file exceeds the upload limit")
    try:
        with _timing("image_validation"):
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                with Image.open(BytesIO(image_bytes)) as inspected:
                    width, height = inspected.size
                    if width <= 0 or height <= 0 or width > MAX_IMAGE_DIMENSION or height > MAX_IMAGE_DIMENSION or width * height > MAX_IMAGE_PIXELS:
                        raise HTTPException(status_code=413, detail="Image dimensions exceed the OCR processing limit")
                    inspected.verify()
    except HTTPException:
        raise
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise HTTPException(status_code=413, detail="Image dimensions exceed the OCR processing limit")
    except (UnidentifiedImageError, OSError, ValueError):
        return {"page": page, "runs": [], "manualMappingRequired": True, "engine": "none"}

    with _timing("image_decode"):
        image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        return {"page": page, "runs": [], "manualMappingRequired": True, "engine": "none"}

    try:
        runs, engine = await asyncio.wait_for(asyncio.to_thread(_process_image, image), timeout=OCR_PROCESS_TIMEOUT_SECONDS)
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail="OCR processing timed out")
    except _OCRCapacityFull:
        raise HTTPException(status_code=503, detail="OCR service is busy; retry shortly", headers={"Retry-After": "2"})
    if runs:
        return {"page": page, "runs": runs, "manualMappingRequired": False, "engine": engine}
    return {"page": page, "runs": [], "manualMappingRequired": True, "engine": "none"}


class _OCRCapacityFull(Exception):
    pass


@_timed("inference_dispatch")
def _process_image(image):
    if not _ocr_slots.acquire(blocking=False):
        raise _OCRCapacityFull()
    try:
        rapid_runs = _run_rapid(image)
        if rapid_runs:
            return rapid_runs, "rapidocr"
        paddle_runs = _run_paddle(image)
        if paddle_runs:
            return paddle_runs, "paddleocr"
        return [], "none"
    finally:
        _ocr_slots.release()


def _usable(text: object, score: object, bbox: object):
    text_value = str(text or "").strip()
    confidence = float(score or 0)
    if not text_value or confidence < OCR_MIN_CONFIDENCE:
        return None
    points = np.asarray(bbox).reshape(-1, 2)
    x0, y0 = points.min(axis=0)
    x1, y1 = points.max(axis=0)
    return {"text": text_value, "bbox": [float(x0), float(y0), float(x1 - x0), float(y1 - y0)], "confidence": confidence}


@_timed("rapid_inference")
def _run_rapid(image):
    try:
        result, _ = rapid_engine(image)
        return [item for item in (_usable(text, score, box) for box, text, score in (result or [])) if item]
    except Exception:
        return []


@_timed("paddle_fallback")
def _run_paddle(image):
    global paddle_engine
    try:
        if paddle_engine is None:
            # Keep the native fallback from entering the OneDNN fused-conv
            # path that can abort the process on some CPU/container builds.
            os.environ.setdefault("FLAGS_use_mkldnn", "0")
            os.environ.setdefault("FLAGS_use_onednn", "0")
            from paddleocr import PaddleOCR
            with _timing("paddle_initialization"):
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

import asyncio
import sys
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import cv2
import numpy as np
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import main


class OCRSecurityTests(unittest.TestCase):
    def setUp(self):
        self.previous = {
            "token": main.OCR_SERVICE_TOKEN,
            "request_bytes": main.MAX_REQUEST_BYTES,
            "file_bytes": main.MAX_FILE_BYTES,
            "pixels": main.MAX_IMAGE_PIXELS,
            "dimension": main.MAX_IMAGE_DIMENSION,
            "timeout": main.OCR_PROCESS_TIMEOUT_SECONDS,
            "engine": main.rapid_engine,
        }
        main.OCR_SERVICE_TOKEN = "t" * 48
        main.rapid_engine = object()
        self.client = TestClient(main.app)

    def tearDown(self):
        main.OCR_SERVICE_TOKEN = self.previous["token"]
        main.MAX_REQUEST_BYTES = self.previous["request_bytes"]
        main.MAX_FILE_BYTES = self.previous["file_bytes"]
        main.MAX_IMAGE_PIXELS = self.previous["pixels"]
        main.MAX_IMAGE_DIMENSION = self.previous["dimension"]
        main.OCR_PROCESS_TIMEOUT_SECONDS = self.previous["timeout"]
        main.rapid_engine = self.previous["engine"]

    def headers(self):
        return {"X-LexDraft-OCR-Token": main.OCR_SERVICE_TOKEN}

    def png(self, width=2, height=2):
        ok, encoded = cv2.imencode(".png", np.zeros((height, width, 3), dtype=np.uint8))
        self.assertTrue(ok)
        return encoded.tobytes()

    def test_external_ocr_request_without_token_is_rejected_before_multipart_processing(self):
        response = self.client.post("/ocr", data={"page": "1"}, files={"file": ("page.png", b"", "image/png")})
        self.assertEqual(response.status_code, 401)

    def test_health_check_remains_available_without_the_ocr_token(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)

    def test_authenticated_ocr_preserves_successful_rapidocr_response_contract(self):
        detected = [{"text": "Full name: Alice Example", "bbox": [1.0, 2.0, 10.0, 3.0], "confidence": 0.98}]
        with patch.object(main, "_run_rapid", return_value=detected):
            response = self.client.post("/ocr", headers=self.headers(), data={"page": "2"}, files={"file": ("page.png", self.png(), "image/png")})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"page": 2, "runs": detected, "manualMappingRequired": False, "engine": "rapidocr"})

    def test_external_ocr_request_with_wrong_token_is_rejected(self):
        response = self.client.post("/ocr", headers={"X-LexDraft-OCR-Token": "wrong"}, data={"page": "1"})
        self.assertEqual(response.status_code, 401)

    def test_declared_request_body_over_limit_is_rejected(self):
        main.MAX_REQUEST_BYTES = 256
        response = self.client.post("/ocr", headers={**self.headers(), "content-type": "application/octet-stream"}, content=b"x" * 1024)
        self.assertEqual(response.status_code, 413)

    def test_streaming_request_limit_applies_when_content_length_is_missing(self):
        main.MAX_REQUEST_BYTES = 256
        chunks = [b"x" * 128, b"x" * 128, b"x" * 64]
        scope = {
            "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
            "method": "POST", "scheme": "http", "path": "/ocr", "raw_path": b"/ocr",
            "query_string": b"", "root_path": "", "client": ("203.0.113.7", 43000),
            "server": ("testserver", 80),
            "headers": [(b"x-lexdraft-ocr-token", main.OCR_SERVICE_TOKEN.encode()), (b"content-type", b"application/octet-stream")],
        }
        messages = iter([
            {"type": "http.request", "body": chunks[0], "more_body": True},
            {"type": "http.request", "body": chunks[1], "more_body": True},
            {"type": "http.request", "body": chunks[2], "more_body": False},
        ])
        sent = []

        async def receive():
            return next(messages)

        async def send(message):
            sent.append(message)

        async def downstream(_scope, downstream_receive, downstream_send):
            while (await downstream_receive()).get("more_body"):
                pass
            await downstream_send({"type": "http.response.start", "status": 200, "headers": []})
            await downstream_send({"type": "http.response.body", "body": b"ok"})

        asyncio.run(main.OCRRequestGuard(downstream)(scope, receive, send))
        self.assertEqual(sent[0]["status"], 413)

    def test_file_byte_limit_is_enforced(self):
        main.MAX_FILE_BYTES = 16
        response = self.client.post("/ocr", headers=self.headers(), data={"page": "1"}, files={"file": ("page.png", self.png(), "image/png")})
        self.assertEqual(response.status_code, 413)

    def test_decoded_image_pixel_limit_is_enforced_before_opencv_decode(self):
        main.MAX_IMAGE_PIXELS = 16
        response = self.client.post("/ocr", headers=self.headers(), data={"page": "1"}, files={"file": ("page.png", self.png(5, 5), "image/png")})
        self.assertEqual(response.status_code, 413)

    def test_concurrent_ocr_work_is_bounded(self):
        self.assertTrue(main._ocr_slots.acquire(blocking=False))
        try:
            response = self.client.post("/ocr", headers=self.headers(), data={"page": "1"}, files={"file": ("page.png", self.png(), "image/png")})
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.headers.get("retry-after"), "2")
        finally:
            main._ocr_slots.release()

    def test_ocr_processing_timeout_is_bounded(self):
        main.OCR_PROCESS_TIMEOUT_SECONDS = 0.01
        with patch.object(main, "_process_image", side_effect=lambda _image: time.sleep(0.1)):
            response = self.client.post("/ocr", headers=self.headers(), data={"page": "1"}, files={"file": ("page.png", self.png(), "image/png")})
        self.assertEqual(response.status_code, 504)


if __name__ == "__main__":
    unittest.main()

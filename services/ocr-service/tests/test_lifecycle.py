import asyncio
import os
import sys
import threading
import unittest
from pathlib import Path
from unittest.mock import patch
import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import main


class OCRLifecycleTests(unittest.TestCase):
    def test_native_inference_keeps_its_slot_after_http_timeout(self):
        release = threading.Event()
        runs = [{'text': 'Synthetic Example', 'bbox': [1, 1, 4, 4], 'confidence': 0.98}]
        def slow_inference(_image):
            release.wait(2)
            return runs

        async def scenario():
            _, image = main.cv2.imencode('.png', main.np.zeros((2, 2, 3), dtype=main.np.uint8))
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url='http://127.0.0.1') as client:
                options = {'headers': {'X-LexDraft-OCR-Token': 's' * 48}, 'data': {'page': '1'}, 'files': {'file': ('synthetic.png', image.tobytes(), 'image/png')}}
                try:
                    first = await client.post('/ocr', **options)
                    self.assertEqual(first.status_code, 504)
                    second = await client.post('/ocr', **options)
                    self.assertEqual(second.status_code, 503)
                finally:
                    release.set()
                for _ in range(100):
                    if main._ocr_slots.acquire(blocking=False):
                        main._ocr_slots.release()
                        return
                    await asyncio.sleep(.01)
                self.fail('Native inference slot was not released after completion')

        with patch.dict(os.environ, {'OCR_TELEMETRY_ENABLED': 'false'}), patch.object(main, 'OCR_SERVICE_TOKEN', 's' * 48), patch.object(main, 'rapid_engine', object()), patch.object(main, 'OCR_PROCESS_TIMEOUT_SECONDS', .02), patch.object(main, '_run_rapid', side_effect=slow_inference):
            asyncio.run(scenario())


if __name__ == '__main__':
    unittest.main()

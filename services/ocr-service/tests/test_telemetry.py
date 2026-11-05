import io
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import main


class TelemetryTests(unittest.TestCase):
    def test_enabled_inference_preserves_payload_and_correlates_thread_logs(self):
        trace = '8e3b34ec-7c31-4a45-a3c7-ef5379d7ceea'
        runs = [{'text': 'private-extracted-answer', 'bbox': [1, 2, 3, 4], 'confidence': 0.98}]
        _, image = main.cv2.imencode('.png', main.np.zeros((2, 2, 3), dtype=main.np.uint8))
        with patch.dict('os.environ', {'OCR_TELEMETRY_ENABLED': 'true'}), patch.object(main, 'OCR_SERVICE_TOKEN', 'x' * 48), patch.object(main, 'rapid_engine', object()), patch.object(main, '_run_rapid', return_value=runs), patch('sys.stdout', new_callable=io.StringIO) as output:
            response = TestClient(main.app).post('/ocr', headers={'x-lexdraft-ocr-token': 'x' * 48, 'x-lexdraft-ocr-trace': trace}, data={'page': '1'}, files={'file': ('private-filename.png', image.tobytes(), 'image/png')})
            self.assertEqual(response.json()['runs'], runs)
            self.assertNotIn('private-', output.getvalue())
            self.assertNotIn('x' * 48, output.getvalue())
            records = [json.loads(line) for line in output.getvalue().splitlines()]
            self.assertTrue(any(r['stage'] == 'inference_dispatch' for r in records))
            self.assertTrue(all(r['traceId'] == trace for r in records))

    def test_disabled_is_silent_and_preserves_errors(self):
        with patch.dict('os.environ', {'OCR_TELEMETRY_ENABLED': 'false'}), patch('sys.stdout', new_callable=io.StringIO) as output:
            with self.assertRaisesRegex(ValueError, 'sensitive-data'):
                with main._timing('image_decode'):
                    raise ValueError('sensitive-data')
            self.assertEqual(output.getvalue(), '')

    def test_error_logs_have_no_error_text(self):
        with patch.dict('os.environ', {'OCR_TELEMETRY_ENABLED': 'true'}), patch('sys.stdout', new_callable=io.StringIO) as output:
            with self.assertRaises(ValueError):
                with main._timing('image_decode'):
                    raise ValueError('private-document-token')
            record = json.loads(output.getvalue())
            self.assertEqual(record['outcome'], 'error')
            self.assertNotIn('private-document-token', output.getvalue())

    def test_unauthorized_status_is_error_and_untrusted_trace_is_not_logged(self):
        with patch.dict('os.environ', {'OCR_TELEMETRY_ENABLED': 'true'}), patch.object(main, 'OCR_SERVICE_TOKEN', 'x' * 48), patch('sys.stdout', new_callable=io.StringIO) as output:
            response = TestClient(main.app).post('/ocr', headers={'x-lexdraft-ocr-trace': 'private-document-token'})
            self.assertEqual(response.status_code, 401)
            record = json.loads(output.getvalue())
            self.assertEqual(record['status'], 401)
            self.assertEqual(record['outcome'], 'error')
            self.assertNotIn('private-document-token', output.getvalue())
            self.assertIsNone(main._trace_id.get())


if __name__ == '__main__':
    unittest.main()

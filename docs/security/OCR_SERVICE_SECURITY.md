# OCR service security configuration

The OCR endpoint is called only by the LexDraft backend. The backend sends a shared secret in `X-LexDraft-OCR-Token`; the FastAPI service checks it with a constant-time comparison before reading multipart content. The token is server-side only and is never included in browser responses or frontend build variables. `/health` remains unauthenticated for the Render health check and does not accept or process documents.

## Render

`render.yaml` defines the `lexdraft-ocr-service-auth` environment group with a generated `OCR_SERVICE_TOKEN` and attaches that group only to the backend and OCR services. On an existing Render Blueprint, sync the Blueprint and confirm the same environment group is attached to both services, then redeploy both services. If the services are not managed by this Blueprint, create one secret of at least 32 characters and set the same `OCR_SERVICE_TOKEN` on the backend and OCR services in the Render Dashboard. Do not put it in the frontend service, a `VITE_*` variable, source control, or build arguments.

OCR request defaults: 13 MiB total request, 12 MiB file, 40 million decoded pixels, 12,000 pixels per dimension, one OCR operation at a time, and a 40-second OCR processing timeout. Render values are explicitly set in `render.yaml`. The backend OCR client retains its existing request timeout.

## Local development

The local OCR service permits unauthenticated requests only from loopback when `NODE_ENV` is not `production` and no token is configured. To test authenticated service-to-service behavior locally, set the same `OCR_SERVICE_TOKEN` in the backend and OCR process environments. Production mode refuses to start without a token of at least 32 characters.

## Checks after deployment

Confirm that a direct external `POST /ocr` without the header returns `401`, a request with the shared token reaches OCR, and `GET /health` remains healthy. Confirm the backend service has the token and the frontend does not. Keep the OCR processing limits at or below the documented values unless memory and concurrency capacity have been reviewed.

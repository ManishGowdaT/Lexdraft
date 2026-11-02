# Document autofill

The shared upload/review interface is `src/components/document-autofill/DocumentAutofillUploadReview.tsx`. Client intake and staff agreement forms reuse it through their own authorized integration components.

## Processing and review

1. Select an eligible party entry and upload a supported file.
2. The backend validates the upload and extracts text. Readable PDF, DOCX and TXT use text extraction; images and scanned PDF pages use the configured OCR service.
3. Registered metadata maps supported information to the selected party's fields.
4. The user reviews and selects suggestions before applying. Existing answers require explicit replacement confirmation.

The supported upload extensions are PDF, DOCX, PNG, JPG/JPEG, WEBP and TXT, with a 12 MB limit. Legacy DOC and macro-enabled DOCM files are unsupported. Extraction accuracy depends on source quality; ambiguous or unsupported information requires manual entry.

## Extending agreements

Use `shared/documentAutofill/registry.ts` and its types for party/field registration. Preserve stable field identifiers, repeating-entry identity and the existing state adapters. Do not infer a mapping solely from a display label or apply one party's extracted values to another party.

Backend processing is in `server/src/services/document-autofill/`, with OCR transport in `server/src/services/pdf-extraction/ocrClient.service.ts`. The Python service is in `services/ocr-service/`.

## Operations

Set backend `OCR_SERVICE_URL` to the configured service. Its `/health` endpoint reports engine readiness. A reachable API alone does not prove the OCR model loaded successfully. Readable-text files can succeed without calling OCR.

Keep uploaded contents and extracted identity values out of diagnostic logs. Provider retention and handling must be assessed separately from the application's in-memory upload processing.

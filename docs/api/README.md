# API organization

server/src/app.ts mounts routes in server/src/routes/. Validation schemas are in server/src/schemas/, controllers in server/src/controllers/, and workflows in server/src/services/. Consult these files for exact methods, payloads and authorization.

Major areas include auth/session refresh, templates, clients/matters/tasks, documents/review, client requests/intake, signatures, notifications and payment/delivery integrations. This index does not replace a generated API specification.

VITE_API_URL configures the frontend API base (default http://localhost:5001/api). OCR exposes GET /health and POST /ocr for backend use; browsers use authorized document-extraction API routes.

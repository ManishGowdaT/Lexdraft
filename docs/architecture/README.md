# Architecture

The React application in src/ calls the Express API in server/src/ through src/services/api.ts. Prisma accesses PostgreSQL using server/prisma/schema.prisma and the migration history. Shared contracts in shared/ keep field identifiers, intake configurations and party mappings consistent.

The workflow is catalogue selection → versioned client intake → partner review/assignment → handler drafting → review/approval → signing → payment/delivery where eligible. Authorization and state transitions belong to the API.

DOCX/TXT and readable PDF text are extracted in the backend. Images and scanned PDF pages call the OCR service. A shared party registry limits suggestions to the selected party/entry. Users review before applying; replacing existing values requires confirmation.

Redis/BullMQ supports template processing. Storage supports local, persistent-disk, database and S3 drivers. Generation depends on runtime fonts/master assets, native rendering libraries and LibreOffice for manual DOCX conversion. Preserve these paths and migrations.

FROM node:20-bookworm-slim

# Manual DOCX generation uses LibreOffice to preserve the source document's
# pagination and formatting when converting the generated DOCX to PDF.
RUN apt-get update \
  && apt-get install -y --no-install-recommends libreoffice \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app/server

COPY server/package*.json ./
RUN npm ci

COPY server/ ./
COPY shared/ /app/shared/
RUN npx prisma generate && npm run build

EXPOSE 10000
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]

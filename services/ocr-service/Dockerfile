FROM python:3.11-slim

# OpenCV requires this native X11 library even in headless OCR containers.
RUN apt-get update \
  && apt-get install -y --no-install-recommends libxcb1 libgl1 libglib2.0-0 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY main.py .

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

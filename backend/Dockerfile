# Alternative to the Render native Python runtime (render.yaml).
# Build:  docker build -t fittrack-ai-api backend
# Run:    docker run -e PORT=8000 -p 8000:8000 fittrack-ai-api
# Reference data ships inside app/data/, so the backend directory alone
# is a complete build context.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_ENV=production

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]

FROM ghcr.io/home-assistant/base:latest

RUN apk add --no-cache python3

COPY app /app
COPY www /www

ENV PYTHONUNBUFFERED=1
CMD ["python3", "/app/serveur.py"]

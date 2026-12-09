FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PORT=8000 DATA_DIR=/data
WORKDIR /app
COPY server.py /app/server.py
COPY ios-pwa /app/ios-pwa
RUN mkdir -p /data
EXPOSE 8000
CMD ["python", "server.py"]

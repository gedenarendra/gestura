FROM python:3.11-slim

WORKDIR /app

COPY requirements.docker.txt ./
RUN pip install --no-cache-dir -r requirements.docker.txt

COPY . .

EXPOSE 8765

CMD ["python3", "-u", "main.py"]

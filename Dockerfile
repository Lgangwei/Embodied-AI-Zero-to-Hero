FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /workspace

COPY tools/requirements/core.txt tools/requirements/
RUN python -m pip install --upgrade pip \
    && python -m pip install -r tools/requirements/core.txt

COPY . .

CMD ["python", "scripts/run_pipeline.py", "--list"]

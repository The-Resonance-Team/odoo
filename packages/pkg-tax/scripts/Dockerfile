# Disposable Odoo 20 runtime for the pkg-tax differential capture.
# Odoo source is bind-mounted read-only at /odoo (not copied). The base image is pinned by digest.
# Build context: this directory plus requirements.txt copied from the odoo-old checkout (see capture.sh).
FROM python:3.12-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential libpq-dev libldap2-dev libsasl2-dev libssl-dev libxml2-dev libxslt1-dev \
    libjpeg-dev zlib1g-dev libmagic1 libffi-dev git ca-certificates postgresql-client \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt
# `account` lists no other external dependency; phonenumbers and google-auth are not needed here.
WORKDIR /odoo

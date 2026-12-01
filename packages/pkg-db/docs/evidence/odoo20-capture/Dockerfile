# Disposable Odoo 20 runtime. Source is bind-mounted read-only at /odoo (not copied).
FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential libpq-dev libldap2-dev libsasl2-dev libssl-dev libxml2-dev libxslt1-dev \
    libjpeg-dev zlib1g-dev libmagic1 libffi-dev git ca-certificates postgresql-client \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt
WORKDIR /odoo
RUN pip install --no-cache-dir phonenumbers google-auth

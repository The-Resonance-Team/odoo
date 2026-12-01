# Disposable Odoo 20 runtime for the pkg-tax differential capture.
# Odoo source is bind-mounted read-only at /odoo (not copied). Inputs that fix the image content:
#   - base image pinned by digest (the same value is in capture.sh);
#   - apt reads a dated snapshot.debian.org archive (the date the base image itself was built against)
#     and every top-level package is pinned to the version used for the recorded vectors;
#   - pip installs requirements.txt (copied from the odoo-old checkout, see capture.sh) under
#     pip-constraints.txt, the `pip freeze` of the image used for the recorded vectors.
# Not pinned: package hashes (no --require-hashes) and the snapshot service staying available.
# Build context: this directory plus requirements.txt copied from the odoo-old checkout.
FROM python:3.12-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64
ARG SNAPSHOT=20261123T000000Z
RUN printf '%s\n' \
      'Types: deb' \
      "URIs: http://snapshot.debian.org/archive/debian/${SNAPSHOT}" \
      'Suites: bookworm bookworm-updates' \
      'Components: main' \
      'Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg' \
      '' \
      'Types: deb' \
      "URIs: http://snapshot.debian.org/archive/debian-security/${SNAPSHOT}" \
      'Suites: bookworm-security' \
      'Components: main' \
      'Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg' \
      > /etc/apt/sources.list.d/debian.sources \
    && apt-get -o Acquire::Check-Valid-Until=false update \
    && apt-get install -y --no-install-recommends \
      build-essential=12.9 \
      ca-certificates=20250419~deb12u2 \
      git=1:2.39.5-0+deb12u3 \
      libffi-dev=3.4.4-1 \
      libjpeg-dev=1:2.1.5-2 \
      libldap2-dev=2.5.13+dfsg-5 \
      libmagic1=1:5.44-3 \
      libpq-dev=15.20-0+deb12u1 \
      libsasl2-dev=2.1.28+dfsg-10+deb12u1 \
      libssl-dev=3.0.22-1~deb12u2 \
      libxml2-dev=2.9.14+dfsg-1.3~deb12u6 \
      libxslt1-dev=1.1.35-1+deb12u4 \
      postgresql-client=15+248+deb12u2 \
      zlib1g-dev=1:1.2.13.dfsg-1 \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt pip-constraints.txt /tmp/
RUN pip install --no-cache-dir -r /tmp/requirements.txt -c /tmp/pip-constraints.txt
# `account` lists no other external dependency; phonenumbers and google-auth are not needed here.
WORKDIR /odoo

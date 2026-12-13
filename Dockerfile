FROM node:22-bookworm-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ENV NEXT_TELEMETRY_DISABLED=1 FORMLET_STANDALONE=1
RUN npm run build

FROM python:3.12-slim-bookworm
WORKDIR /srv
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 gosu \
    && rm -rf /var/lib/apt/lists/* && useradd --create-home formlet
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=web /usr/local/bin/node /usr/local/bin/node
COPY --from=web --chown=formlet:formlet /web/.next/standalone/ ./web/
COPY --from=web --chown=formlet:formlet /web/.next/static/ ./web/.next/static/
COPY backend/app/ ./app/
COPY serve.sh .
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 ENVIRONMENT=production \
    DATABASE_URL=sqlite:////data/formlet.db PORT=3000
EXPOSE 3000
CMD ["bash", "serve.sh"]

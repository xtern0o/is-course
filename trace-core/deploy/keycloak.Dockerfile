FROM node:24-alpine AS realm
WORKDIR /app
COPY infra/keycloak/trace-realm.json deploy/production-realm.mjs ./
ARG TRACE_DOMAIN
RUN node production-realm.mjs "https://${TRACE_DOMAIN}"

FROM quay.io/keycloak/keycloak:26.3.3
COPY --from=realm /app/trace-realm.production.json /opt/keycloak/data/import/trace-realm.json

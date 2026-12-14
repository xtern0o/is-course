FROM node:24-alpine AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ARG TRACE_DOMAIN
ARG KEYCLOAK_DOMAIN
RUN VITE_API_URL="https://${TRACE_DOMAIN}" \
    VITE_KEYCLOAK_URL="https://${KEYCLOAK_DOMAIN}" \
    VITE_KEYCLOAK_REALM=trace VITE_KEYCLOAK_CLIENT_ID=trace-web npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist/ /srv/trace/

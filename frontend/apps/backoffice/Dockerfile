FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/ packages/
COPY apps/storefront/package.json apps/storefront/
COPY apps/backoffice/package.json apps/backoffice/
RUN npm ci --no-audit --no-fund
COPY public/ public/
COPY apps/backoffice/ apps/backoffice/
ARG VITE_STOREFRONT_URL=https://veloaxis.liems.io.vn
RUN npm run build:backoffice

FROM nginx:stable-alpine
COPY apps/backoffice/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/backoffice/dist/ /usr/share/nginx/html/
ENV PORT=8080 NGINX_ENVSUBST_FILTER="^(API_UPSTREAM|PORT)$"
EXPOSE 8080

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/ packages/
COPY apps/storefront/package.json apps/storefront/
COPY apps/backoffice/package.json apps/backoffice/
RUN npm ci --no-audit --no-fund
COPY public/ public/
COPY apps/storefront/ apps/storefront/
RUN npm run build:storefront

FROM nginx:stable-alpine
COPY apps/storefront/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/storefront/dist/ /usr/share/nginx/html/
ENV PORT=8080 NGINX_ENVSUBST_FILTER="^(API_UPSTREAM|PORT)$"
EXPOSE 8080

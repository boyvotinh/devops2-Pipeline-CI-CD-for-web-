# Stage 1: Build static bundle with Node.js + Vite
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_APP_VERSION=1.0.0
ARG VITE_GIT_SHA=local-dev
ARG VITE_BUILD_TIME=local
ARG VITE_ENVIRONMENT=production
ARG VITE_GITHUB_REPO=""

ENV VITE_APP_VERSION=$VITE_APP_VERSION
ENV VITE_GIT_SHA=$VITE_GIT_SHA
ENV VITE_BUILD_TIME=$VITE_BUILD_TIME
ENV VITE_ENVIRONMENT=$VITE_ENVIRONMENT
ENV VITE_GITHUB_REPO=$VITE_GITHUB_REPO

RUN npm run build && \
  printf '{"version":"%s","gitSha":"%s","buildTime":"%s","environment":"%s","githubRepo":"%s"}\n' \
    "$VITE_APP_VERSION" "$VITE_GIT_SHA" "$VITE_BUILD_TIME" "$VITE_ENVIRONMENT" "$VITE_GITHUB_REPO" > /app/dist/api-info.json

# Stage 2: Serve production assets with Nginx
FROM nginx:1.27-alpine AS runner
RUN apk update && apk upgrade --no-cache
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]

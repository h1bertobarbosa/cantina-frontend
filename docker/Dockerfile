# syntax=docker/dockerfile:1

# Etapa 1: compilar Vue
# Build (a partir de cantina-frontend/):
#   docker build -f docker/Dockerfile --build-arg VUE_APP_BACKEND_BASE_URL=<url> -t cantina-frontend .
FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# Só o que o build usa: mudar testes ou documentação não o refaz
COPY babel.config.js jsconfig.json vue.config.js .eslintrc.js ./
COPY public ./public
COPY src ./src

# Vue CLI/webpack só expõe ao bundle variáveis com prefixo VUE_APP_
# (lida em src/helper/api.js)
ARG VUE_APP_BACKEND_BASE_URL
ENV VUE_APP_BACKEND_BASE_URL=${VUE_APP_BACKEND_BASE_URL}

# Tag exibida no rodapé (sem ela, aparece "dev")
ARG VUE_APP_VERSION
ENV VUE_APP_VERSION=${VUE_APP_VERSION}

RUN npm run build

# Servido pelo nginx em /healthcheck
RUN printf '{"status":"UP","version":"%s"}' "${VUE_APP_VERSION:-dev}" > dist/healthcheck.json

# Etapa 2: servir os arquivos compilados
FROM nginxinc/nginx-unprivileged:stable-alpine

# O contexto de build é a raiz de cantina-frontend/, os caminhos partem dela
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --start-interval=1s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthcheck"]

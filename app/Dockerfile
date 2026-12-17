FROM node:22-bookworm-slim AS build

WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN npm ci

COPY app/ ./
RUN VITE_API_BASE_URL=/api npm run build

FROM nginx:stable-alpine

COPY app/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

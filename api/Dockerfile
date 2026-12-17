FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production

COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev

COPY api/index.js ./
COPY api/src ./src

USER node
EXPOSE 3000
CMD ["node", "index.js"]

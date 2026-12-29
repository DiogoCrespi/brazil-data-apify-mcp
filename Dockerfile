FROM node:22-slim AS builder

WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm install --audit=false
COPY src ./src
RUN npm run build

FROM node:22-slim

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --audit=false && npm cache clean --force
COPY --from=builder /app/dist ./dist

ENTRYPOINT ["node", "dist/index.js"]

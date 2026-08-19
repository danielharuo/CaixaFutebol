# Contexto: raiz do repositório
FROM node:20-alpine AS build

RUN apk add --no-cache python3 make g++ sqlite

WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json* ./
COPY backend/prisma ./prisma/
RUN npm install
RUN npx prisma generate

WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install

WORKDIR /app
COPY backend ./backend
COPY frontend ./frontend

WORKDIR /app/frontend
RUN npm run build

WORKDIR /app/backend
RUN npm run build

FROM node:20-alpine
WORKDIR /app

RUN apk add --no-cache sqlite openssl

COPY --from=build /app/backend/node_modules ./backend/node_modules
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/prisma ./backend/prisma
COPY --from=build /app/backend/package.json ./backend/package.json
COPY --from=build /app/frontend/dist ./frontend/dist

RUN mkdir -p /data && chmod 755 /data

ENV NODE_ENV=production
ENV PORT=3001
ENV HOST=0.0.0.0
ENV DATABASE_URL=file:/data/dev.db
ENV FRONTEND_DIST=/app/frontend/dist

WORKDIR /app/backend
EXPOSE 3001

CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]

#
# Build stage
#
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npx prisma generate && npm run build

#
# Production stage
#
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# Prisma's engines need OpenSSL
RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm ci --omit=dev && mkdir uploads && chown node:node uploads

# dist includes the generated Prisma client (see build:copy-prisma)
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/database/prisma ./src/database/prisma

USER node
EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/server.js"]

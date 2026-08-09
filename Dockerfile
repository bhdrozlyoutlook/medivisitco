FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

FROM dependencies AS development
COPY . .
CMD ["sh", "-c", "npm run db:deploy && npm run db:seed && npm run start:dev"]

FROM dependencies AS build
COPY . .
RUN npm run build

FROM node:22-alpine AS production-dependencies
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY --from=dependencies /app/node_modules/.prisma ./node_modules/.prisma

FROM node:22-alpine AS production
ENV NODE_ENV=production
WORKDIR /app
USER node
COPY --chown=node:node --from=production-dependencies /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/dist ./dist
COPY --chown=node:node prisma ./prisma
COPY --chown=node:node package.json ./package.json
EXPOSE 8080
CMD ["node", "dist/main.js"]

FROM node:22-bookworm-slim

# Next.js type-checks the shared API contracts with the server's dependencies.
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev

WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci

COPY server/src/contracts.ts ../server/src/
COPY server/src/modules/types.ts ../server/src/modules/
COPY web/ ./
ENV API_ORIGIN=http://api:4000
RUN npm run build

USER node
EXPOSE 3000
CMD ["npm", "start", "--", "--hostname", "0.0.0.0"]

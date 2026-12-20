# Notunayon production image: Node 24 serves the API and the built frontend from one process.
FROM node:24-slim

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0
ENV DATABASE_PATH=/data/notunayon.db
ENV UPLOADS_DIR=/data/uploads

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Persist the SQLite database and uploaded images outside the container filesystem.
VOLUME ["/data"]
EXPOSE 4000

CMD ["node", "server/index.js"]

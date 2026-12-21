# Notunayon production image: Node 24 serves the API and the built frontend from one process.
FROM node:24-slim

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0
ENV DATABASE_PATH=/data/notunayon.db
ENV UPLOADS_DIR=/data/uploads
ENV LOG_DIR=/data/logs

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && mkdir -p /data/uploads /data/logs && chown -R node:node /data /app

# Run as the unprivileged node user.
USER node

# Persist the SQLite database, uploaded images and logs outside the container filesystem.
VOLUME ["/data"]
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]

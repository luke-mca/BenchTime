# server/Dockerfile
#
# Package files are copied and installed before the source code, so Docker can
# reuse the dependency layer when only the source code changes.

FROM node:24-alpine
# Node 24 matches the version CI tests with. bcryptjs and pg are pure JavaScript,
# so Alpine's musl libc doesn't cause native dependency problems.

ENV NODE_ENV=production

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev
# Dependencies get their own cached layer. postgrator (migrations) is a regular
# dependency, so it is still installed with --omit=dev.

COPY db ./db
COPY scripts/migrate.js ./scripts/migrate.js
# The .sql migrations and the script that applies them on startup.

COPY src ./src
# Application code goes last because it changes most often.

COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

ENV PORT=3000
EXPOSE 3000

USER node
# Run as the unprivileged "node" user from the official image. It can read the
# root-owned app files but cannot modify them.

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
# Runs server.js directly rather than "npm start", because that script uses
# --env-file=.env and the image has no .env. Secrets are supplied at runtime:
#   docker run -p 3000:3000 \
#     -e DATABASE_URL=... \
#     -e ACCESS_TOKEN_SECRET=... \
#     -e REFRESH_TOKEN_SECRET=... \
#     -e CLIENT_ORIGIN=... \
#     benchtime-server

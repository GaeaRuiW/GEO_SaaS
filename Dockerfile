FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
COPY --chown=node:node docs ./docs
COPY --chown=node:node README.md ./README.md

USER node
EXPOSE 3000

CMD ["npm", "start"]

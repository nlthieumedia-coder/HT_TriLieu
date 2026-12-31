FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
RUN mkdir /app/data && chown node:node /app/data
USER node
ENV HOST=0.0.0.0 PORT=3000 APP_MODE=production DB_PATH=/app/data/tri-lieu.sqlite
EXPOSE 3000
VOLUME ["/app/data"]
CMD ["npm", "start"]

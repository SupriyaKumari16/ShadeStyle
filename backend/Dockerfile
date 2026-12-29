


FROM node:22-bookworm-slim

WORKDIR /app

COPY backend/package*.json ./

RUN npm ci --omit=dev

COPY backend/ ./

COPY shared/ /shared/

EXPOSE 5000

CMD ["npm", "start"]



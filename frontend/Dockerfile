FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Non-critical keys baked at build time
ARG VITE_API_URL=/api
ARG VITE_PUBLIC_APP_NAME=HachiAi Management Tool
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_PUBLIC_APP_NAME=$VITE_PUBLIC_APP_NAME

RUN npm run build

# --- Production image ---
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO /dev/null http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]

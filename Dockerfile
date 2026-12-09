FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY static ./static
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "src/cli.js", "serve", "--port", "8080", "--host", "0.0.0.0"]

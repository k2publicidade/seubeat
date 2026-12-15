FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir -p /data && chown node:node /data
COPY public ./public
COPY server.js database.js storage.js auth.js ./
COPY supabase/prod-ca.crt ./supabase/prod-ca.crt
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3080 DATA_DIR=/data
USER node
EXPOSE 3080
CMD ["node", "server.js"]




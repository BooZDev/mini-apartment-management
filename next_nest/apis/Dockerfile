# Ảnh chạy API NestJS. Dùng cho docker compose ở máy (CSDL là Supabase CLI) và cho Railway.
# Biến môi trường (DATABASE_URL, JWT_SECRET...) truyền lúc chạy, không nằm trong ảnh.

FROM node:24-alpine AS base
ENV CI=true
RUN npm install -g pnpm@11.22.0
WORKDIR /app

# Cài đủ thư viện để build; kho gói đặt ở /pnpm/store để bước sau dùng lại, không tải lần hai
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --store-dir /pnpm/store --network-concurrency 8

FROM deps AS build
COPY . .
RUN pnpm build

# Chỉ thư viện cần khi chạy, lấy từ kho gói và bộ nhớ đệm thông tin gói của bước deps
FROM base AS prod-deps
COPY --from=deps /pnpm/store /pnpm/store
COPY --from=deps /root/.cache/pnpm /root/.cache/pnpm
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod --prefer-offline --store-dir /pnpm/store

FROM node:24-alpine AS runner
ENV NODE_ENV=production \
    PORT=3001
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/api/v1/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "dist/main.js"]

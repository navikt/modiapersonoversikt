FROM europe-north1-docker.pkg.dev/cgr-nav/pull-through/nav.no/node:24-dev AS builder

USER root
RUN npm install -g pnpm@12.23.0

WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml /app/
RUN --mount=type=secret,id=node_auth_token \
  env "pnpm_config_//npm.pkg.github.com/:_authToken=$(cat /run/secrets/node_auth_token)" \
  pnpm fetch

COPY . /app
RUN --mount=type=secret,id=node_auth_token \
  env "pnpm_config_//npm.pkg.github.com/:_authToken=$(cat /run/secrets/node_auth_token)" \
  pnpm install -r --prefer-offline

RUN pnpm run build

FROM europe-north1-docker.pkg.dev/nais-management-233d/personoversikt/modia-frontend:1.18

ADD proxy-config-dev.json proxy-config-dev.json
ADD proxy-config-prod.json proxy-config-prod.json
COPY --from=builder /app/build ./static

ENV STATIC_FILES_DIR=./static
ENV BASE_PATH=/

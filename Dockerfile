# syntax=docker/dockerfile:1

# Build stages run on the native build platform (BUILDPLATFORM); only the
# final Alpine stage runs under the target architecture. This keeps npm/Go
# builds native and fast, and Go is cross-compiled for the target arch.
FROM --platform=$BUILDPLATFORM node:22-alpine AS web-build
WORKDIR /web
ARG NPM_REGISTRY=https://registry.npmjs.org
COPY web/package.json web/package-lock.json ./
RUN npm config set registry "$NPM_REGISTRY" && npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

FROM --platform=$BUILDPLATFORM golang:1.22-alpine AS server-build
WORKDIR /src
ARG GOPROXY=https://proxy.golang.org,direct
ARG TARGETOS=linux
ARG TARGETARCH=amd64
ENV GOPROXY="$GOPROXY"
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/ ./
COPY --from=web-build /web/dist ./webdist
RUN set -eux; \
    GOOS="${TARGETOS:-linux}" \
    GOARCH="${TARGETARCH:-amd64}" \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/multica-console .

FROM alpine:3.20
LABEL org.opencontainers.image.source="https://github.com/i94m/multica-console" \
      org.opencontainers.image.title="Multica Console" \
      org.opencontainers.image.description="Read-only management console for self-hosted Multica"
RUN apk add --no-cache ca-certificates tzdata && adduser -D -H -u 10001 app
COPY --from=server-build /out/multica-console /usr/local/bin/multica-console
USER app
EXPOSE 8092
ENTRYPOINT ["/usr/local/bin/multica-console"]

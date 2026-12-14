# Development build from two pinned upstream commits. Neither is a PGSTY release.
# Keep the official entrypoint and verify all source checksums before compilation.
FROM golang:1.27.5-alpine@sha256:116c17d8c68fa18fe4d06e6701246279c4640780f2b45d91282fa33b3bc8e3b1 AS compiler
WORKDIR /build
ENV GOMAXPROCS=3
COPY build-source.sh ./
RUN sh build-source.sh silo fetch && sh build-source.sh mcli fetch
RUN --network=none sh build-source.sh silo build && sh build-source.sh mcli build

FROM pgsty/silo@sha256:03a0c8c46c8d171499b7a7765aaea4e868b1efa6c2706b792f863ceffcf3a293 AS upstream
FROM alpine:3.25.0@sha256:69447917796609cfd4bc55d0e4989e311549510ca3c5ee4eb768e25dce5f78bc

LABEL org.opencontainers.image.title="SOC-2 development locker (PGSTY Silo)" \
      org.opencontainers.image.source="https://github.com/pgsty/silo" \
      org.opencontainers.image.revision="d4f764d56922cc62f2a935cb04328dc46e34d162" \
      org.opencontainers.image.version="DEVELOPMENT.2026-12-09T12-05-07Z" \
      io.pgsty.mcli.revision="b63e7db00f9becd4e998cdc9ba2c7ba4431e57c8" \
      org.opencontainers.image.licenses="AGPL-3.0-or-later"

ENV MINIO_ACCESS_KEY_FILE=access_key \
    MINIO_SECRET_KEY_FILE=secret_key \
    MINIO_ROOT_USER_FILE=access_key \
    MINIO_ROOT_PASSWORD_FILE=secret_key \
    MINIO_KMS_SECRET_KEY_FILE=kms_master_key \
    MINIO_CONFIG_ENV_FILE=config.env \
    HOME=/tmp \
    MC_CONFIG_DIR=/tmp/.mc

# Alpine provides the CA bundle. The local locker uses mc and needs no curl.
COPY --from=compiler /build/out/licenses/ /licenses/
COPY --from=compiler /build/out/bin/ /usr/bin/
COPY --from=upstream /usr/bin/docker-entrypoint.sh /usr/bin/
RUN --network=none ln -s mcli /usr/bin/mc

EXPOSE 9000
VOLUME ["/data"]
ENTRYPOINT ["/usr/bin/docker-entrypoint.sh"]
CMD ["silo"]

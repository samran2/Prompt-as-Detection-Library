FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:675c532423b908f9e56f9d60a4e62309b63cd2a3175acb90a46b96f7ee68e121 AS node-runtime
FROM gcr.io/distroless/base-nossl-debian13:nonroot@sha256:4006ac92504be607b70de01d1f64f38288c69fcd8faa820f6d3aed266ea32ac5

LABEL org.opencontainers.image.title="Prompt-as-Detection Research API" \
      org.opencontainers.image.description="Read-only reference API for pinned public research data" \
      org.opencontainers.image.source="https://github.com/samran2/Prompt-as-Detection-Library" \
      org.opencontainers.image.licenses="MIT"

ENV NODE_ENV=production \
    PAD_API_HOST=0.0.0.0 \
    PORT=8781
WORKDIR /srv/prompt-as-detection

# Node ships its own crypto and compression code. Keep only its ELF runtime
# dependencies beyond glibc, with their Debian package metadata for scanning.
COPY --from=node-runtime /nodejs/LICENSE /nodejs/LICENSE
COPY --from=node-runtime /nodejs/bin/node /nodejs/bin/node
COPY --from=node-runtime /usr/lib/*-linux-gnu/libgcc_s.so.1 /usr/lib/libgcc_s.so.1
COPY --from=node-runtime /usr/lib/*-linux-gnu/libstdc++.so.6.* /usr/lib/libstdc++.so.6
COPY --from=node-runtime /var/lib/dpkg/status.d/gcc-14-base /var/lib/dpkg/status.d/libgcc-s1 /var/lib/dpkg/status.d/libstdc++6 /var/lib/dpkg/status.d/

COPY --chown=65532:65532 apps/research-api ./apps/research-api
COPY --chown=65532:65532 packages/core ./packages/core
COPY --chown=65532:65532 demo/catalog.js ./demo/catalog.js
COPY --chown=65532:65532 library/prompts ./library/prompts
COPY --chown=65532:65532 content/prompts/index.json ./content/prompts/index.json
COPY --chown=65532:65532 content/atlas/catalog.json ./content/atlas/catalog.json
COPY --chown=65532:65532 content/atlas/index.json ./content/atlas/index.json
COPY --chown=65532:65532 content/atlas/coverage.json ./content/atlas/coverage.json
COPY --chown=65532:65532 content/atlas/prompts ./content/atlas/prompts
COPY --chown=65532:65532 sources/attack-19.2/manifest.json ./sources/attack-19.2/manifest.json
COPY --chown=65532:65532 sources/attack-19.2/raw/LICENSE.txt ./licenses/ATTACK-DATA-LICENSE.txt
COPY --chown=65532:65532 sources/atlas-2026.08/manifest.json ./sources/atlas-2026.08/manifest.json
COPY --chown=65532:65532 sources/atlas-2026.08/raw/LICENSE.txt ./licenses/ATLAS-DATA-LICENSE.txt
COPY --chown=65532:65532 sources/atlas-2026.08/raw/APACHE-2.0.txt ./licenses/ATLAS-APACHE-2.0.txt
COPY --chown=65532:65532 LICENSE ./licenses/PROJECT-LICENSE.txt
COPY --chown=65532:65532 package.json ./package.json

USER 65532:65532
EXPOSE 8781
STOPSIGNAL SIGTERM
ENTRYPOINT ["/nodejs/bin/node"]
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:8781/v1/versions?pageSize=1').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]
CMD ["apps/research-api/src/server.mjs"]

FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe AS node-runtime
FROM gcr.io/distroless/base-nossl-debian13:nonroot@sha256:a6d287ece9070d33e24682f426e24c95f3ee30ca5a5ffc0826d6be87aba0441b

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

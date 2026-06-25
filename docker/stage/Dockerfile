FROM node:22-alpine

RUN apk add --no-cache bash

WORKDIR /workspace

COPY . /workspace

RUN corepack enable \
    && pnpm install --frozen-lockfile

CMD ["bash"]

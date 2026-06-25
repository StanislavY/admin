SHELL := bash
.DEFAULT_GOAL := help
.RECIPEPREFIX := >

COMPOSE := docker compose -f docker-compose.yml
PLAYWRIGHT_IMAGE ?= mcr.microsoft.com/playwright:v1.58.2-jammy
REGISTRY ?= gitea.dev.webkamorka.ru/stanislavtravi
IMAGE_TAG ?= stage
ADMIN_WEB_IMAGE_REPO ?= $(REGISTRY)/admin-web
ADMIN_WEB_IMAGE ?= $(ADMIN_WEB_IMAGE_REPO):$(IMAGE_TAG)

.PHONY: help copy-env install lint typecheck test build quality up down down-v restart logs ps config check-incident-reporter e2e-install e2e e2e-visual image-build-stage image-push-stage

help:
>echo "admin-web make targets:"
>echo "  make copy-env           # create .env from .env.example if missing"
>echo "  make install            # install workspace dependencies"
>echo "  make lint               # run ESLint across admin-web workspace"
>echo "  make typecheck          # run workspace type checks"
>echo "  make test               # run workspace unit tests"
>echo "  make build              # build workspace packages"
>echo "  make quality            # lint + typecheck + test + build"
>echo "  make up                 # start admin-web container"
>echo "  make down               # stop containers"
>echo "  make down-v             # stop containers and remove volumes"
>echo "  make restart            # restart container"
>echo "  make logs               # follow logs"
>echo "  make ps                 # list services"
>echo "  make config             # render compose config"
>echo "  make check-incident-reporter # verify service-incident reporter integration"
>echo "  make e2e-install        # install Chromium for Playwright in docker"
>echo "  make e2e                # run full Playwright suite in docker"
>echo "  make e2e-visual         # run visual dashboard Playwright scenario in docker"
>echo "  make image-build-stage  # build stage image from docker/stage/Dockerfile"
>echo "  make image-push-stage   # build and push stage image to registry"

copy-env:
>if [[ ! -f .env && -f .env.example ]]; then cp .env.example .env; fi

install:
>corepack pnpm install --frozen-lockfile

lint:
>corepack pnpm lint

typecheck:
>corepack pnpm typecheck

test:
>corepack pnpm test

build:
>corepack pnpm build

quality: lint typecheck test build

up: copy-env
>$(COMPOSE) up -d

down:
>$(COMPOSE) down

down-v:
>$(COMPOSE) down -v

restart: down up

logs:
>$(COMPOSE) logs -f

ps:
>$(COMPOSE) ps

config:
>$(COMPOSE) config

check-incident-reporter:
>bash ./scripts/check_service_incident_reporter.sh

e2e-install:
>docker run --rm --ipc=host -u $$(id -u):$$(id -g) -v "$$(pwd)":/workspace -w /workspace $(PLAYWRIGHT_IMAGE) bash -lc "corepack pnpm install --frozen-lockfile && corepack pnpm e2e:install"

e2e:
>docker run --rm --ipc=host -u $$(id -u):$$(id -g) -v "$$(pwd)":/workspace -w /workspace $(PLAYWRIGHT_IMAGE) bash -lc "corepack pnpm install --frozen-lockfile && corepack pnpm e2e"

e2e-visual:
>docker run --rm --ipc=host -u $$(id -u):$$(id -g) -v "$$(pwd)":/workspace -w /workspace $(PLAYWRIGHT_IMAGE) bash -lc "corepack pnpm install --frozen-lockfile && corepack pnpm e2e:visual"

image-build-stage:
>docker build -t "$(ADMIN_WEB_IMAGE)" -f docker/stage/Dockerfile .
>echo "built $(ADMIN_WEB_IMAGE)"

image-push-stage: image-build-stage
>docker push "$(ADMIN_WEB_IMAGE)"
>echo "pushed $(ADMIN_WEB_IMAGE)"

.DEFAULT_GOAL := help
.PHONY: help install dev build preview test test-watch cov lint fix types check deploy clean

help: ## Muestra esta ayuda
	@awk 'BEGIN {FS = ":.*## "} /^[a-z-]+:.*## / {printf "  make %-11s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Instala las dependencias
	npm ci

dev: ## Arranca el servidor de desarrollo
	npm run dev

build: ## Comprueba tipos y genera dist/
	npm run build

preview: ## Sirve dist/ en local
	npm run preview

test: ## Ejecuta los tests una vez
	npx vitest run

test-watch: ## Tests en modo vigilancia
	npm test

cov: ## Tests con informe de cobertura
	npm run test:coverage

lint: ## Revisa el código con ESLint
	npm run lint

fix: ## Corrige lo que ESLint pueda arreglar solo
	npm run lint:fix

types: ## Comprueba los tipos con vue-tsc
	npx vue-tsc -b

check: types lint test ## Tipos + lint + tests (antes de commitear)

deploy: ## Publica dist/ en gh-pages
	npm run deploy

clean: ## Borra dist/ y coverage/
	rm -rf dist coverage

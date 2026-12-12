# Project commands. Run `make` or `make help` to list them.
# Every new target goes into .PHONY and gets a line in `help`.

.DEFAULT_GOAL := help
.PHONY: help install check test fetch svg site preview

help:
	@echo "Usage: make TARGET"
	@echo ""
	@echo "  install   install the exact dependency versions from package-lock.json"
	@echo "  check     type-check the sources and the browser code (no files are written)"
	@echo "  test      run the unit tests with the Node test runner"
	@echo "  fetch     download contribution data into data/data.json (needs LOGIN=name and GITHUB_TOKEN)"
	@echo "  svg       build dist/readme.svg, the image for a profile README, from data/data.json"
	@echo "  site      build dist/index.html, the interactive page, from data/data.json"
	@echo "  preview   build the page, then dist/preview.html: it in phone and tablet frames, light and dark"

install:
	npm ci

check:
	npx tsc --noEmit
	npx tsc --noEmit -p src/site

test:
	node --test "test/**/*.test.ts"

fetch:
	node src/cli.ts fetch $(LOGIN)

svg:
	node src/cli.ts svg

site:
	node src/cli.ts site

preview: site
	node src/cli.ts preview

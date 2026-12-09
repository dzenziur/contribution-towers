# Project commands. Run `make` or `make help` to list them.
# Every new target goes into .PHONY and gets a line in `help`.

.DEFAULT_GOAL := help
.PHONY: help install check test fetch

help:
	@echo "Usage: make TARGET"
	@echo ""
	@echo "  install   install the exact dependency versions from package-lock.json"
	@echo "  check     type-check the TypeScript sources (no files are written)"
	@echo "  test      run the unit tests with the Node test runner"
	@echo "  fetch     download contribution data into data/data.json (needs LOGIN=name and GITHUB_TOKEN)"

install:
	npm ci

check:
	npx tsc --noEmit

test:
	node --test "test/**/*.test.ts"

fetch:
	node src/cli.ts fetch $(LOGIN)

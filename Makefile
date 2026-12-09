# Project commands. Run `make` or `make help` to list them.
# Every new target goes into .PHONY and gets a line in `help`.

.DEFAULT_GOAL := help
.PHONY: help install check test

help:
	@echo "Usage: make TARGET"
	@echo ""
	@echo "  install   install the exact dependency versions from package-lock.json"
	@echo "  check     type-check the TypeScript sources (no files are written)"
	@echo "  test      run the unit tests with the Node test runner"

install:
	npm ci

check:
	npx tsc --noEmit

test:
	node --test

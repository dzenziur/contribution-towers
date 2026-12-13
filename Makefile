# Project commands. Run `make` or `make help` to list them.
# Every new target goes into .PHONY and gets a line in `help`.

.DEFAULT_GOAL := help
.PHONY: help install check test fetch svg site preview demo image-preview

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
	@echo "  image-preview  build dist/image-preview.html: the README image with a Replay button, light and dark"
	@echo "  demo      make a fictional year (data/demo.json) and build the demo page, image and previews in dist/ (no token)"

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

image-preview: svg
	node src/cli.ts image-preview

# A fictional year of activity, for trying the page and the image without a token and without real data. It never touches
# data/data.json; everything is written to data/demo.json and to files named demo-* in dist/.
demo:
	node src/cli.ts demo
	node src/cli.ts svg --data data/demo.json --out dist/demo.svg
	node src/cli.ts site --data data/demo.json --out dist/demo.html
	node src/cli.ts image-preview --svg dist/demo.svg --out dist/demo-image.html
	node src/cli.ts preview --page dist/demo.html --out dist/demo-preview.html

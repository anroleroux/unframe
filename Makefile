# This repository's own Makefile: it proves the pieces work, by making a
# new app and a new site the way anyone would and building both. The
# result, dist/, is what GitHub Pages shows.

.PHONY: demo serve test clean

demo:
	@rm -rf build dist && mkdir -p build dist
	@./new.sh app build/app && $(MAKE) --no-print-directory -C build/app dev BASE=$(BASE)app/
	@./new.sh site build/site && $(MAKE) --no-print-directory -C build/site dev
	@mv build/app/ui/dist dist/app && mv build/site/ui/dist dist/site
	@cp demo/index.html dist/
	@# one 404 for the whole Pages site: the app's, so its deep links work
	@cp dist/app/404.html dist/404.html

BASE ?= /

serve: demo
	@python3 make/serve.py dist $(BASE)

test:
	@sh test/run.sh

clean:
	rm -rf build dist

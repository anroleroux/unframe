# This repository's own Makefile: it proves the pieces work, by making one
# of each starter the way anyone would and building them. The
# result, dist/, is what GitHub Pages shows.

.PHONY: demo serve test clean

demo:
	@rm -rf build dist && mkdir -p build dist
	@./new.sh app build/app && $(MAKE) --no-print-directory -C build/app dev BASE=$(BASE)app/
	@./new.sh shop build/shop && $(MAKE) --no-print-directory -C build/shop dev BASE=$(BASE)shop/
	@./new.sh catalogue build/catalogue && $(MAKE) --no-print-directory -C build/catalogue dev BASE=$(BASE)catalogue/
	@./new.sh site build/site && $(MAKE) --no-print-directory -C build/site dev
	@mv build/app/ui/dist dist/app && mv build/shop/ui/dist dist/shop && mv build/catalogue/ui/dist dist/catalogue && mv build/site/ui/dist dist/site
	@cp demo/index.html dist/
	@sed 's#{{base}}#$(BASE)#' demo/404.html > dist/404.html

BASE ?= /

serve: demo
	@python3 make/serve.py dist $(BASE)

test:
	@sh test/run.sh

clean:
	rm -rf build dist

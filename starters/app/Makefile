# ============================================================
#  Builds ui/ into one static page, ui/dist/index.html, with make, awk
#  and sed. The same source gives three builds:
#
#    dev  local: runs in the browser alone. Online blocks deleted, data in
#         localStorage, demo seed. Open ui/dist/index.html, or make serve.
#         DEMO=no leaves the demo out, for an app that is used this way.
#    stg  online, rows stamped env 0, kept out of search engines.
#    prd  online, env 1, indexable.
#
#  stg and prd need SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
#  BASE is the path it is served from: / or /my-app/.
#  DOMAIN, when given, is written to CNAME.
# ============================================================

DIST   := ui/dist
MAP    := make/web.map
BASE   ?= /
DEMO   ?= yes
DOMAIN ?=
SUPABASE_URL ?=
SUPABASE_PUBLISHABLE_KEY ?=

include make/tpl.mk

.PHONY: dev stg prd serve clean

## dev: the local build (DEMO=no: without the demo data)
dev:
	$(call start)
	$(if $(filter no,$(DEMO)),$(call nodemo),$(call compose,ui/layout.js,$(MAP),$(DIST)/layout.js))
	@sed -i '/\/\/online-start/,/\/\/online-end/d; /\/\/online$$/d' $(DIST)/layout.js
	$(call finish)
	@echo "dev: offline build in $(DIST)"

## stg: the online build for staging
stg:
	$(call start)
	$(call online)
	@sed -i 's/^var DB_ENV = 1;/var DB_ENV = 0;/' $(DIST)/layout.js
	@grep -q '^ *var DB_ENV = 0;' $(DIST)/layout.js || { echo "DB_ENV was not set to 0" >&2; exit 1; }
	$(call finish)
	@sed -i 's#<title>#<meta name="robots" content="noindex, nofollow">\n    <title>#' $(DIST)/index.html $(DIST)/404.html
	@printf 'User-agent: *\nDisallow: /\n' > $(DIST)/robots.txt
	@echo "stg: online build, env 0, in $(DIST)"

## prd: the online build for production
prd:
	$(call start)
	$(call online)
	$(call finish)
	@printf 'User-agent: *\nAllow: /\n' > $(DIST)/robots.txt
	@echo "prd: online build, env 1, in $(DIST)"

define start
	@rm -rf $(DIST) && mkdir -p $(DIST)
	$(call compose,ui/layout.css,$(MAP),$(DIST)/layout.css)
endef

define nodemo
	@sed 's#^{{demo-js}}:.*#{{demo-js}}:/dev/null#' $(MAP) > $(DIST)/nodemo.map
	$(call compose,ui/layout.js,$(DIST)/nodemo.map,$(DIST)/layout.js)
endef

# The online script: no demo seed, and the project's address filled in.
define online
	@[ -n "$(SUPABASE_URL)" ] && [ -n "$(SUPABASE_PUBLISHABLE_KEY)" ] || { echo "SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set" >&2; exit 1; }
	$(call nodemo)
	@sed -i 's|__SUPABASE_URL__|$(SUPABASE_URL)|; s|__SUPABASE_PUBLISHABLE_KEY__|$(SUPABASE_PUBLISHABLE_KEY)|' $(DIST)/layout.js
endef

# Everything into index.html, and again as 404.html: GitHub Pages serves
# that for paths it has no file for, and the router reads the path.
define finish
	@! grep -n '</script' $(DIST)/layout.js || { echo "'</script' inside the script would end it early" >&2; exit 1; }
	$(call compose,ui/layout.html,$(MAP),$(DIST)/index.html)
	@sed -i 's#{{base}}#$(BASE)#' $(DIST)/index.html
	@! grep -n '{{[a-z0-9-]*}}' $(DIST)/index.html || { echo "a token has no line in $(MAP)" >&2; exit 1; }
	@rm -f $(DIST)/layout.css $(DIST)/layout.js $(DIST)/nodemo.map
	@cp $(DIST)/index.html $(DIST)/404.html
	@cp -r ui/img ui/models $(DIST)/
	@[ -z "$(DOMAIN)" ] || echo "$(DOMAIN)" > $(DIST)/CNAME
endef

## serve: look at the last build on http://localhost:8000
serve:
	@python3 make/serve.py $(DIST) $(BASE)

clean:
	rm -rf $(DIST)

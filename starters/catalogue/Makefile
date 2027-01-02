# ============================================================
#  Builds ui/ into a one-page app in which every public page is also a
#  file of its own, with make, awk, sed, and node for make/pages.js.
#  The same source gives three builds:
#
#    dev  local: online blocks deleted, data in localStorage, demo rows.
#         Look at it with make serve. Kept out of search engines.
#    stg  online, env 0, kept out of search engines.
#    prd  online, env 1, with a sitemap.
#
#  stg and prd read the database, so build again when it changes
#  (supabase/db/009_rebuild.sql does that). They need SUPABASE_URL and
#  SUPABASE_PUBLISHABLE_KEY, and DOMAIN or SITE_URL.
#  BASE is the path it is served from: / or /my-app/.
#  DOMAIN, when given, is written to CNAME.
#  EMPTY=yes allows a build while the database has no public rows yet.
# ============================================================

DIST   := ui/dist
MAP    := make/web.map
BASE   ?= /
DOMAIN ?=
EMPTY  ?=
SITE_URL ?= $(if $(DOMAIN),https://$(DOMAIN)$(BASE))
SUPABASE_URL ?=
SUPABASE_PUBLISHABLE_KEY ?=

include make/tpl.mk

.PHONY: dev stg prd serve clean

## dev: the local build
dev: SITE_URL := $(or $(SITE_URL),http://localhost:8000$(BASE))
dev:
	$(call start)
	$(call compose,ui/layout.js,$(MAP),$(DIST)/app.js)
	@$(strip_online) $(DIST)/app.js
	@cp $(DIST)/app.js $(DIST)/render.js
	$(call finish,NOINDEX=yes)
	@echo "dev: offline build in $(DIST)"

## stg: the online build for staging
stg:
	$(call start)
	$(call online)
	@sed -i 's/^var DB_ENV = 1;/var DB_ENV = 0;/' $(DIST)/app.js
	@grep -q '^ *var DB_ENV = 0;' $(DIST)/app.js || { echo "DB_ENV was not set to 0" >&2; exit 1; }
	$(call finish,$(database) DB_ENV=0 NOINDEX=yes)
	@echo "stg: online build, env 0, in $(DIST)"

## prd: the online build for production
prd:
	$(call start)
	$(call online)
	$(call finish,$(database) DB_ENV=1)
	@echo "prd: online build, env 1, in $(DIST)"

strip_online = sed -i '/\/\/online-start/,/\/\/online-end/d; /\/\/online$$/d'
database = SUPABASE_URL="$(SUPABASE_URL)" SUPABASE_PUBLISHABLE_KEY="$(SUPABASE_PUBLISHABLE_KEY)" EMPTY="$(EMPTY)"

define start
	@rm -rf $(DIST) && mkdir -p $(DIST)
	$(call compose,ui/layout.css,$(MAP),$(DIST)/app.css)
endef

# The online script without the demo, and a copy for make/pages.js to run.
define online
	@[ -n "$(SUPABASE_URL)" ] && [ -n "$(SUPABASE_PUBLISHABLE_KEY)" ] || { echo "SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set" >&2; exit 1; }
	@[ -n "$(SITE_URL)" ] || { echo "DOMAIN or SITE_URL must be set" >&2; exit 1; }
	@sed 's#^{{demo-js}}:.*#{{demo-js}}:/dev/null#' $(MAP) > $(DIST)/nodemo.map
	$(call compose,ui/layout.js,$(DIST)/nodemo.map,$(DIST)/app.js)
	@cp $(DIST)/app.js $(DIST)/render.js && $(strip_online) $(DIST)/render.js
	@sed -i 's|__SUPABASE_URL__|$(SUPABASE_URL)|; s|__SUPABASE_PUBLISHABLE_KEY__|$(SUPABASE_PUBLISHABLE_KEY)|' $(DIST)/app.js
endef

define finish
	@sed -i 's|__SITE_URL__"|$(SITE_URL)"|' $(DIST)/app.js $(DIST)/render.js
	$(call compose,ui/layout.html,$(MAP),$(DIST)/index.html)
	@sed -i 's#{{base}}#$(BASE)#' $(DIST)/index.html
	@! grep -n '{{[a-z0-9-]*}}' $(DIST)/index.html $(DIST)/app.js $(DIST)/app.css || { echo "a token has no line in $(MAP)" >&2; exit 1; }
	@cp -r ui/img $(DIST)/
	@SITE_URL="$(SITE_URL)" $(1) node make/pages.js $(DIST) $(DIST)/render.js
	@rm -f $(DIST)/render.js $(DIST)/nodemo.map
	@[ -z "$(DOMAIN)" ] || echo "$(DOMAIN)" > $(DIST)/CNAME
endef

## serve: look at the last build on http://localhost:8000
serve:
	@python3 make/serve.py $(DIST) $(BASE)

clean:
	rm -rf $(DIST)

# ============================================================
#  Builds the pages in ui/ into ui/dist, with make, awk and sed. Every
#  page shares index.css and index.js, and takes its head, nav and footer
#  from the partials make/web.map names.
#
#    dev  offline: online blocks deleted. Kept out of search engines.
#    stg  online, rows stamped env 0. Kept out of search engines.
#    prd  online, env 1, with a sitemap.
#
#  ONLINE=no builds stg and prd without a back end, for a site that has
#  none. Otherwise both need SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
#  DOMAIN, when given, is written to CNAME.
# ============================================================

DIST   := ui/dist
MAP    := make/web.map
PAGES  := ui/home.html ui/contact.html $(wildcard ui/articles/*.html)
ONLINE ?= yes
DOMAIN ?=
SUPABASE_URL ?=
SUPABASE_PUBLISHABLE_KEY ?=

include make/tpl.mk

.PHONY: dev stg prd serve clean

dev:
	$(call pages)
	$(call offline)
	$(call hidden)
	@echo "dev: offline build in $(DIST)"

stg:
	$(call pages)
	$(call script)
	@sed -i 's/^var DB_ENV = 1;/var DB_ENV = 0;/' $(DIST)/index.js
	@! grep -q '^var DB_ENV = 1;' $(DIST)/index.js || { echo "DB_ENV was not set to 0" >&2; exit 1; }
	$(call hidden)
	@echo "stg: staging build in $(DIST)"

prd:
	$(call pages)
	$(call script)
	@sh make/gen-sitemap.sh $(DIST) $(PAGES)
	@site=$$(sed -n 's/.*rel="canonical" href="\([^"]*\)".*/\1/p' ui/home.html | head -n 1); \
	 printf 'User-agent: *\nAllow: /\nSitemap: %ssitemap.xml\n' "$$site" > $(DIST)/robots.txt
	@echo "prd: production build in $(DIST)"

# The first page is index.html; the rest keep their names, side by side.
# Links to our own css and js carry the commit, so a new page never meets
# an old cached file.
define pages
	@rm -rf $(DIST) && mkdir -p $(DIST)
	$(call compose,ui/root.css,$(MAP),$(DIST)/index.css)
	$(call compose,ui/index.js,$(MAP),$(DIST)/index.js)
	$(foreach page,$(PAGES),$(call compose,$(page),$(MAP),$(DIST)/$(notdir $(page)))
	)
	@mv $(DIST)/$(notdir $(firstword $(PAGES))) $(DIST)/index.html
	@v=$$(git rev-parse --short HEAD 2>/dev/null || date +%s); \
	 sed -i "s#\"index\.\(css\|js\)\"#\"index.\1?v=$$v\"#" $(DIST)/*.html
	@! grep -n '{{[a-z0-9-]*}}' $(DIST)/*.html $(DIST)/index.js || { echo "a token has no line in $(MAP)" >&2; exit 1; }
	@cp ui/favicon.svg $(DIST)/
	@[ -z "$(DOMAIN)" ] || echo "$(DOMAIN)" > $(DIST)/CNAME
endef

define offline
	@sed -i '/\/\/online-start/,/\/\/online-end/d; /\/\/online$$/d' $(DIST)/index.js $(DIST)/*.html
endef

ifeq ($(ONLINE),no)
script = $(offline)
else
define script
	@[ -n "$(SUPABASE_URL)" ] && [ -n "$(SUPABASE_PUBLISHABLE_KEY)" ] || { echo "SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set (or ONLINE=no)" >&2; exit 1; }
	@sed -i 's|__SUPABASE_URL__|$(SUPABASE_URL)|; s|__SUPABASE_PUBLISHABLE_KEY__|$(SUPABASE_PUBLISHABLE_KEY)|' $(DIST)/index.js
endef
endif

define hidden
	@sed -i 's#<title>#<meta name="robots" content="noindex, nofollow">\n  <title>#' $(DIST)/*.html
	@printf 'User-agent: *\nDisallow: /\n' > $(DIST)/robots.txt
endef

## serve: look at the last build on http://localhost:8000
serve:
	@python3 make/serve.py $(DIST)

clean:
	rm -rf $(DIST)

# Gobi Bear — coming soon

A small, responsive pre-release website for gobibear.xyz. The page introduces the planned product using generic product-information and business-analytics language. No provider names, navigation, signup form, tracking, or pricing.

## Preview

No installation or build step is needed. Serve `dist/` with any static web server, for example:

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

## Hosting

Deploy `dist/` as the static output directory. The repository includes `vercel.json` for a zero-build static deployment. Point `gobibear.xyz` at your chosen hosting provider after deployment; domain metadata does not configure DNS.

A separate owner-private Sites preview is managed independently. The main website has no external resources, fonts, JavaScript, or runtime dependencies. All artwork is original SVG.

# RokomariPromoCode - Trial site

Static site for affiliate book cards. Built for GitHub Pages (Jekyll).

## Files
- `data.json`: JSON array of items (title,img,desc,full_desc,link)
- `app.js`: client-side app (lazy load, search, mobile menu)
- `_includes/`: header, footer, wa
- `_layouts/default.html`: page layout
- `assets/styles.css`: styles

## Deploy
Push to `main` branch. In GitHub repo Settings → Pages, set Source: `main` / Root. Visit:
`https://<username>.github.io/trial/`

## Notes
- Replace `data.json` with your scraper's JSON.
- Update WhatsApp number in `_includes/wa.html`.

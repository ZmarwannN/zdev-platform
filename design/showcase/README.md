# Showcase mockups (concept, sample data)

Advertisement-style images for the portfolio pages of Kalesa GOpro and NatWin.
They are **concept mockups**: every name and number is invented sample data, and each
image says so in its corner. They are not screenshots of a live system.

Regenerate (fonts come from the built site, so run `npm run build` first):

```bash
cd design/showcase
mkdir -p media out && cp ../../.next/static/media/*.woff2 media/
grep -ho "@font-face{[^}]*}" ../../.next/static/chunks/*.css | sort -u | sed 's#url(../media/#url(media/#g' > fonts.css
python3 -m http.server 8811 &
node render.mjs 1.5 out jpeg   # 2400×1500 JPEGs in out/
```

Edit the copy or the sample data in `mock.html` (the `shots` object at the bottom).

# BT-Tech website

Plain HTML, CSS and JavaScript. Open `index.html` in a browser, or upload this whole folder (without `src`, `package.json` and this file) to any web host.

- **Contact details:** `assets/js/config.js`. WhatsApp, phone, email, address and social links appear across the site once filled in.
- **Photos:** `assets/js/photos.js`, with instructions at the top.
- **Text:** directly in `index.html` and `installations.html`.
- **3D hero:** source is `src/scene.js`. After changing it, run `npm install` once, then `npm run build`.
- **Powered by Cornelprime:** the badge at the end of the footer in both pages. If the company site moves, change its address there.
- **Link previews:** once you have a domain, change `og:image` in both pages to the full address, e.g. `https://yourdomain/assets/img/share.jpg`.

```
cd /Users/cornelprime/Study/Work/BT-Tech/website
python3 -m http.server 8036
```

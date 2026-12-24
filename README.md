# ARCHIWOOD — أركيوود

Demo site built for Donia Essam's wall-art studio (Cairo). Static HTML/CSS/JS, no build step.

## Run it

Open `index.html` in a browser, or serve the folder:

    python3 -m http.server 8080

Everything is relative, so it works from any host or subfolder.

## Structure

    index.html
    assets/css/style.css
    assets/js/main.js
    assets/img/        work photos (from the studio's own public posts)
    fonts/             self-hosted woff2 (Aref Ruqaa, IBM Plex Sans Arabic, Cormorant Garamond)

## What is on the page

1. Hero with a framed piece, dimension annotation and a slow light sweep.
2. Works gallery (salon-wall layout) with a detail modal; each piece opens with its size, materials and a WhatsApp order link.
3. "على الحيطة" wall preview: pick a piece, pick a wall tone, drag the width. Renders an elevation drawing with a sofa for scale and live dimension lines, then builds a WhatsApp message with the selection.
4. Materials, about, how to order, contact.

## Content and sources

- Name, city, brand, phone (01043016016) and shipping scope are from the studio's public Instagram profile and post captions.
- Sizes, materials and the quoted line in the about section come from the studio's own post captions.
- Images are the studio's own work photos, cropped only to remove the burned-in marketing text from the posts.
- No prices, delivery times, testimonials, awards or founding dates are stated anywhere, because none are published.

## Notes for whoever deploys it

- Phone number in the code: `201043016016` (WhatsApp links, international format without the +).
- Fonts are Google Fonts (SIL Open Font License), self-hosted so the page has no third-party requests.
- Motion respects `prefers-reduced-motion`.

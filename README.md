# Boschung Coaching website

Static deployment bundle for GitHub and Cloudflare Pages.

## Publish

Deploy this folder as the site root. The homepage is `index.html`; styles, scripts, and local images are included. Some editorial photos and web fonts load from their original external providers.

## Typography

The approved homepage remains unchanged. Inner pages use `typography.css` for the shared Manrope type scale, colors, and responsive styles. For a new page, add `inner-page` to the body class and load `typography.css` after page styles. Use the shared `--type-*` variables for any new text roles.

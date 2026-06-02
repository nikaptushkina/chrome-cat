# Chrome Cat

Chrome Cat is a Manifest V3 browser extension that adds a small grey tabby cat companion to webpages. The cat slowly walks around, meows, purrs when you click to pet it, occasionally follows your cursor, sometimes curls up for a nap, and can be dragged out of the way.

## Features

- A pure inline-SVG/CSS grey tabby injected by a content script; no remote assets required.
- Slow natural walking with subtle paw, body, and tail animation instead of fast bouncing.
- Occasional speech bubbles for meows, purrs, and sleepy moments.
- Click or keyboard activation to pet the cat and wake it from a nap.
- Drag the cat anywhere in the viewport if it is covering something.
- Cursor-following behavior that kicks in sometimes for a playful companion feel.

## Load the extension locally

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this repository folder.
5. Refresh any webpages that were already open, then wait for Chrome Cat to appear.

Chrome extensions can draw over webpages inside the browser tab. They cannot place a pet over the entire operating-system desktop without using a different native app approach.

## If the extension icon looks grey or the cat only appears on some pages

The toolbar icon can look grey because Chrome Cat does not need a popup; it still runs through its content script. Content scripts cannot run on Chrome internal pages such as `chrome://extensions`, the Chrome Web Store, or some restricted browser pages. For normal `http://` and `https://` sites, refresh the tab after loading or updating the unpacked extension so Chrome can inject the latest content script.

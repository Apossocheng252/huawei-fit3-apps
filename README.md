# Huawei FIT 3 Apps

Four small apps for the Huawei FIT 3 lite wearable (408×480, JS FA model),
built around what the device actually supports: no drag gestures, no native
video component, and crown input only through a few components such as
lists, sliders and swipers.

## Apps

### `watch-video` — frame-sequence video player

Lite Wearable has no native video component and audio is whitelist-gated,
so this is a silent JPEG frame-sequence player. A companion website
extracts a video into frames in the browser; the watch fetches the list,
shows one card per page in a swiper, and plays frames with next-frame
preloading. Tap to play or pause; a hidden slider lets the crown scrub
progress. A 24-frame offline sample is bundled.

### `watch-book` — novel reader

A companion website accepts TXT uploads and splits chapters automatically.
The watch shows a swiper bookshelf with covers and progress, fetches at
most 1,600 characters at a time, paginates locally, and syncs reading
progress back. Tap for the next page, use the crown through a hidden
slider, or use the large on-screen buttons. Directory, three font sizes,
and an offline sample are included.

### `watch-viewer` — image viewer

One-card-per-page carousel, swipe-to-pan (drag gestures are not supported
on Lite Wearable), and direction-based crown zoom from 1.0× to 3.0×.
Bundled photos are replaced with generated placeholders in this public
copy — drop in your own images under `common/`.

### `turtle-soup` — lateral-thinking puzzles

Offline puzzle collection with a swiper picker and a minimal native list
for crown scrolling, after several fancier approaches failed on the real
device.

## Configuration

The two networked apps ship with placeholders at the top of
`entry/src/main/js/MainAbility/pages/index/index.js`:

```js
var API_BASE = 'https://example.com/api';
var USER = 'example-user';
var WATCH_Q = '&key=YOUR_WATCH_KEY';
```

Point `API_BASE` at your own backend, set your user id, and use a
least-privilege device key (read content and save progress only — uploads
and deletes should require a separate login). Never commit a real key:
a packaged app can be unpacked.

Package names are `com.example.*` and signing configurations are empty.
Bring your own DevEco Studio signing setup and debug profile.

## Honest status

These are personal projects. Some interactions were confirmed on a real
FIT 3 (for example, that drag gestures do not exist and which list layout
scrolls with the crown), while networked playback, crown paging and other
flows are still being verified device by device. A sandbox or simulator
pass is never real-device proof.

## Layout

Each folder is a self-contained DevEco Studio project (FA model,
liteWearable). Open one folder at a time, configure signing, and build.

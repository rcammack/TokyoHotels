# TokyoHotels

A quiet, mobile-friendly family map of Tokyo. Static files only: no build step,
API key, account, or paid map service required.

## Accommodation details

Edit **`accommodations.yaml`**. Duplicate an entry under `stays` for each option
and give it a unique `id`. The fields are:

```yaml
stays:
  - id: shinjuku-01
    title: "Our Shinjuku apartment"
    address: "Paste the full listing address here"
    type: "Airbnb"
    beds: "2 queen beds + 2 single beds"
    rooms: 2
    cost: "JPY 240,000 total"
    station_distance: "8-minute walk to Shinjuku Station"
    url: "https://www.airbnb.com/..."
    link_label: "View listing"
    notes: "Anything else you want the family to know."
```

Only `id` and `address` are required. Rooms, beds, and cost accept numbers or text.
Station distance is displayed exactly as you write it. Prices and distances
are not automatically calculated. `title` is the card and map popup heading;
the address is only used to locate the pin, not displayed.
Price sorting uses the leading amount in `cost`, ignoring any rate breakdown
in parentheses. Use the same currency for comparable prices.

**The address places the pin automatically when the page loads. No coordinates
or lookup button are needed.** Paste the full street address, ideally in Japanese,
for the best match. Japanese addresses use Japan's Geospatial Information
Authority (GSI) address search. Romanized addresses with a Japanese postcode and
block numbers (including macrons such as `chōme`) are converted using zipcloud's
Japan Post locality data, then looked up with GSI. Other English addresses fall
back to OpenStreetMap Nominatim.
Results are cached by address in each browser, so changing an address automatically
triggers a new lookup. Failed lookups show an error and a Retry button, not a
made-up location. Approximate matches are labeled on the card.

Lookups are queued one at a time, at least 1.1 seconds apart, and limited to the
Tokyo region. This is for a small family shortlist, not bulk geocoding or a
high-traffic site. Addresses are sent to the relevant external lookup service;
postcode conversion sends only the postcode to zipcloud.
Nominatim's [usage policy](https://operations.osmfoundation.org/policies/nominatim/)
requires attribution, caching, and a maximum of one request per second across
the application; keep usage small and don't run mass address imports.

Everything in this public repository and website is public. Do not add booking
references, access codes, guest names, or other private information.

## Preview and publish

From this directory, run:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>. Opening `index.html` directly as a file won't load
the YAML because browsers restrict local-file requests.

GitHub Pages should serve the repository's root from your configured branch.
After you commit and push the files yourself, the site should be available at
<https://rcammack.github.io/TokyoHotels/> (unless you have a custom Pages domain).
No build workflow is needed. `.nojekyll` keeps the YAML file available as-is.

## Map notes and credits

- Seven approximate neighborhood highlights, not administrative boundaries.
- Only Yamanote and Ginza are shown by default among the rail lines. Use the
  independent toggles to show Marunouchi or Yurakucho.
- All 30 Yamanote stations, connected in order with straight segments for
  orientation. This is not exact track geometry or a route planner.
- The orange Ginza Line connects all 19 stations from Shibuya to Asakusa,
  including Ginza and Ueno. It has a separate toggle and uses the same
  station-to-station reference style, not exact track geometry.
- The red Marunouchi Line has its own toggle, with 25 main-line stations from
  Ogikubo through Shinjuku, Ginza, and Tokyo to Ikebukuro, plus the three-station
  Honancho branch from Nakano-sakaue. The branch is drawn separately; no extra
  connection is implied. It uses straight reference segments like the other lines.
- The gold Yurakucho Line connects all 24 stations from Wakoshi to Shin-kiba,
  including Ikebukuro, Iidabashi, Yurakucho, and Ginza-itchome.
- These additional lines use approximate station-to-station segments and do not
  expand the default Tokyo overview to include their outlying stations.
- Gora Station (Hakone) and Narita Airport have reference markers, but never
  expand the default Tokyo overview. Off-screen edge arrows point toward them;
  click an arrow to visit its marker, or pan/zoom out to find it. "Show all"
  returns to Tokyo. These are direction cues, not routes. Edit these reference
  locations in `tokyo-data.js`.
- Map: [Leaflet](https://leafletjs.com/) with
  [MapLibre GL JS](https://maplibre.org/) and its Leaflet adapter.
- Basemap: [OpenFreeMap](https://openfreemap.org/), using its Positron style with
  all label/icon layers removed. Credits:
  [OpenMapTiles](https://www.openmaptiles.org/) and
  [OpenStreetMap](https://www.openstreetmap.org/copyright).
- Address lookup: [GSI](https://maps.gsi.go.jp/) and
  [Nominatim](https://operations.osmfoundation.org/policies/nominatim/).
- Postcode lookup: [zipcloud](https://zipcloud.ibsnet.co.jp/doc/api).
- YAML parsing: [js-yaml](https://github.com/nodeca/js-yaml).

Internet access is needed for the map tiles, CDN libraries, optional fonts, and
address lookups. These are shared external services subject to their own
availability and usage policies; this setup is for a small personal trip map,
not a high-traffic commercial service.
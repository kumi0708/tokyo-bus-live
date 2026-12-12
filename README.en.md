# Tokyo Bus Live

**[Open the live map on GitHub Pages](https://kumi0708.github.io/tokyo-bus-live/)** | [日本語 README](README.md)

An unofficial map showing measured locations of Toei buses from the operator's public GTFS Realtime feed. No simulated positions, account or API key. The interface is in Japanese and works on desktop and mobile.

<img src="docs/images/eva-desktop.webp" width="930" alt="Desktop live bus map with feed status and route/destination list.">

- Search by route, destination, or vehicle ID, then fit the map to the matching buses.
- Select a marker or a bus in the list to see its measured timestamp and position. Route, destination, and stop names require a match in the schedule index.
- The app checks for a new feed every 30 seconds while visible. Stale or untimed positions use dashed markers. Positions more than ten minutes old are hidden. Feed time and vehicle measurement time are shown separately.
- Only published Toei bus positions are included. Coverage is not universal; the app makes no predictions for arrivals or delays.

<img src="docs/images/eva-mobile.webp" width="340" alt="Mobile view of feed status, search controls and live bus markers.">

## Data and local development

[GTFS Realtime vehicle positions](https://ckan.odpt.org/dataset/b_bus_gtfs_rt-toei) and [GTFS Schedule](https://ckan.odpt.org/dataset/b_bus_gtfs_jp-toei): Bureau of Transportation, Tokyo Metropolitan Government and Association for Open Data of Public Transportation, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Positions are decoded for map display and matched against an extracted label index. Basemap: [GSI Japan Pale Map](https://maps.gsi.go.jp/development/ichiran.html). Leaflet's license is included in `vendor/leaflet/`. Console layout references [evangelion-console-design](https://github.com/TakuroFukamizu/anime-design-skills), without official logos or footage.

    git clone https://github.com/kumi0708/tokyo-bus-live.git
    cd tokyo-bus-live
    python3 -m http.server 8000

Open `http://localhost:8000/`. Run `python3 scripts/build_routes.py` to refresh route labels and `node --test` to test the decoder and measurement age rules. No location history or user position is collected.

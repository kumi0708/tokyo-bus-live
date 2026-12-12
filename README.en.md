# Tokyo Bus Live

**[Open the live map on GitHub Pages](https://kumi0708.github.io/tokyo-bus-live/)** | [日本語 README](README.md)

An unofficial map showing measured locations of Toei buses from the operator's public GTFS Realtime feed. No simulated positions, account or API key. The interface is in Japanese and works on desktop and mobile.

<img src="docs/images/eva-location-desktop.webp" width="930" alt="Desktop live bus map with numbered clusters, feed status, and route/destination list.">

- Nearby vehicles are grouped into numbered clusters. Select a cluster to zoom in, or switch between Standard and Pale map tiles.
- Select 現在地 (My location) to ask your browser for a one-time fix. A blue dot marks the position and a dashed circle shows the reported accuracy. The app does not store your coordinates or send them to the bus data provider. Map tiles are requested for the visible area.
- Search by route, destination, or vehicle ID, then fit the map to the matching buses.
- Select a marker or a bus in the list to see its measured timestamp and position. Route, destination, and stop names require a match in the schedule index.
- The app checks for a new feed every 30 seconds while visible. Stale or untimed positions use dashed markers. Positions more than ten minutes old are hidden. Feed time and vehicle measurement time are shown separately.
- Only published Toei bus positions are included. Coverage is not universal; the app makes no predictions for arrivals or delays.

<img src="docs/images/eva-location-mobile.webp" width="340" alt="Mobile view with the current-location indicator at a test position near Tokyo Station.">

## Data and local development

[GTFS Realtime vehicle positions](https://ckan.odpt.org/dataset/b_bus_gtfs_rt-toei) and [GTFS Schedule](https://ckan.odpt.org/dataset/b_bus_gtfs_jp-toei): Bureau of Transportation, Tokyo Metropolitan Government and Association for Open Data of Public Transportation, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Positions are decoded for map display and matched against an extracted label index. Basemap: [GSI Japan Standard and Pale maps](https://maps.gsi.go.jp/development/ichiran.html). Leaflet and Leaflet.markercluster licenses are included in `vendor/`. Console layout references [evangelion-console-design](https://github.com/TakuroFukamizu/anime-design-skills), without official logos or footage.

    git clone https://github.com/kumi0708/tokyo-bus-live.git
    cd tokyo-bus-live
    python3 -m http.server 8000

Open `http://localhost:8000/`. Run `python3 scripts/build_routes.py` to refresh route labels and `node --test` to test the decoder and measurement age rules. No vehicle or user location history is stored.

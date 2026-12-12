"""Extract a compact route/trip label index from official Toei GTFS Schedule."""
import argparse, csv, gzip, io, json, pathlib, urllib.request, zipfile
URL = 'https://api-public.odpt.org/api/v4/files/Toei/data/ToeiBus-GTFS.zip'
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--zip', type=pathlib.Path)
p.add_argument('--out', type=pathlib.Path, default=pathlib.Path(__file__).resolve().parents[1] / 'data' / 'toei-labels.json.gz')
a = p.parse_args()
content = a.zip.read_bytes() if a.zip else urllib.request.urlopen(URL, timeout=45).read()
with zipfile.ZipFile(io.BytesIO(content)) as z:
    def read(path):
        with z.open(path) as f:
            yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig', newline=''))
    info = next(read('feed_info.txt'))
    routes = {r['route_id']: r['route_short_name'] or r['route_long_name'] or r['route_id'] for r in read('routes.txt')}
    trips = {r['trip_id']: [r['route_id'], r['trip_headsign']] for r in read('trips.txt') if r['route_id'] in routes}
    stops = {r['stop_id']: r['stop_name'] for r in read('stops.txt') if r['stop_name']}
    assert routes and trips and stops
    result = {'version': info['feed_version'], 'routes': routes, 'trips': trips, 'stops': stops}
a.out.parent.mkdir(parents=True, exist_ok=True)
a.out.write_bytes(gzip.compress(json.dumps(result,ensure_ascii=False,separators=(',', ':')).encode(),mtime=0))
print(len(routes), 'routes,', len(trips), 'trips,', len(stops), 'stops; GTFS version',info['feed_version'])

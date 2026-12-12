# 都営バス現在地

**[リアルタイム地図を開く（GitHub Pages）](https://kumi0708.github.io/tokyo-bus-live/)** ｜ [English README](README.en.md)

都営バスの車両位置を、東京都交通局が配信するGTFSリアルタイムデータから表示する非公式Webアプリです。時刻表からの推定やダミーの車両は使いません。ログイン・APIキー不要。PC・スマホ対応です。

<img src="docs/images/eva-desktop.webp" width="930" alt="PC版の実画面。都営バスの位置、受信時刻、系統や行先を表示した一覧。">

## 検索と時刻の見方

1. 検索欄に系統（例：`都01`）、行先（例：`渋谷`）、車両IDを入力します。「対象を地図に表示」を押すと一致した車両に地図が移動します。
2. 地図のピンか一覧を選ぶと、系統・行先、配信に含まれる停留所、実際の測位時刻、座標を確認できます。名前は静的GTFSと照合できた場合に表示します。
3. ページを開いている間は30秒ごとに新しいデータを確認します。配信時刻と各車両の測位時刻は別です。古い車両は破線のピンで表示し、10分を超えた位置は表示しません。取得失敗・データなし・配信の遅れは別々に表示します。

<img src="docs/images/eva-mobile.webp" width="340" alt="スマホ版の実画面。フィードの状況、車両数、検索欄と地図。">

対象は**都営バスのうち車両位置が配信される便**です。新発田や他社のバス、到着予定・遅延の予測には対応していません。配信がない時間帯や未配信の便は地図に出ません。

## 出典と仕組み

- [車両位置 GTFS-RT](https://ckan.odpt.org/dataset/b_bus_gtfs_rt-toei) と [系統等の静的GTFS](https://ckan.odpt.org/dataset/b_bus_gtfs_jp-toei)：東京都交通局・公共交通オープンデータ協議会、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)。車両位置を地図表示向けに抽出し、系統・行先・停留所などの表示用索引を作成しています。
- 地図は[国土地理院の淡色地図](https://maps.gsi.go.jp/development/ichiran.html)。Leafletのライセンスは `vendor/leaflet/` に同梱。画面デザインは [evangelion-console-design](https://github.com/TakuroFukamizu/anime-design-skills) を参考にしています。公式ロゴ・映像素材は使用していません。
- ブラウザが公開フィードを直接取得します。車両位置を保存したり、利用者の位置情報を取得したりしません。静的索引の版は圧縮JSONに記録。

## ローカル起動とデータ更新

    git clone https://github.com/kumi0708/tokyo-bus-live.git
    cd tokyo-bus-live
    python3 -m http.server 8000

`http://localhost:8000/` を開きます。静的GTFSから系統・行先の索引を更新するには `python3 scripts/build_routes.py`、パーサーと時刻判定の検証は `node --test`。

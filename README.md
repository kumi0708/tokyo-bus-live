# 都営バス現在地

**[リアルタイム地図を開く（GitHub Pages）](https://kumi0708.github.io/tokyo-bus-live/)** ｜ [English README](README.en.md)

都営バスの車両位置を、東京都交通局が配信するGTFSリアルタイムデータから表示する非公式Webアプリです。時刻表からの推定やダミーの車両は使いません。ログイン・APIキー不要。PC・スマホ対応です。

<img src="docs/images/eva-location-desktop.webp" width="930" alt="PC版の実画面。重なるバスを台数でまとめた標準地図、受信時刻、系統や行先の一覧。">

## 地図と現在地

- 数字の丸は近くにいる車両の台数です。押すと拡大して個別の車両を探せます。「背景」で標準地図・淡色地図を切り替えられます。
- 「現在地」を押してブラウザで許可すると、地図が自分の位置へ移動します。青い点が現在地、点線の円が端末の測位精度の目安です。検索で絞っている場合はその条件を維持します。
- 現在地はボタンを押した時点の1回だけ使います。アプリは座標を保存せず、運行データの配信元にも送信しません。地図タイルは表示範囲に応じて読み込みます。

## 検索と時刻の見方

1. 検索欄に系統（例：`都01`）、行先（例：`渋谷`）、車両IDを入力します。「対象を地図に表示」を押すと一致した車両に地図が移動します。
2. 地図のピンか一覧を選ぶと、系統・行先、配信に含まれる停留所、実際の測位時刻、座標を確認できます。名前は静的GTFSと照合できた場合に表示します。
3. ページを開いている間は30秒ごとに新しいデータを確認します。配信時刻と各車両の測位時刻は別です。古い車両は破線のピンで表示し、10分を超えた位置は表示しません。取得失敗・データなし・配信の遅れは別々に表示します。

<img src="docs/images/eva-location-mobile.webp" width="340" alt="スマホ版の実画面。東京駅のテスト位置を青い点と精度の円で表示。">

対象は**都営バスのうち車両位置が配信される便**です。新発田や他社のバス、到着予定・遅延の予測には対応していません。配信がない時間帯や未配信の便は地図に出ません。

## 出典と仕組み

- [車両位置 GTFS-RT](https://ckan.odpt.org/dataset/b_bus_gtfs_rt-toei) と [系統等の静的GTFS](https://ckan.odpt.org/dataset/b_bus_gtfs_jp-toei)：東京都交通局・公共交通オープンデータ協議会、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)。車両位置を地図表示向けに抽出し、系統・行先・停留所などの表示用索引を作成しています。
- 地図は[国土地理院の標準地図・淡色地図](https://maps.gsi.go.jp/development/ichiran.html)。Leaflet、Leaflet.markerclusterのライセンスは `vendor/` に同梱。画面デザインは [evangelion-console-design](https://github.com/TakuroFukamizu/anime-design-skills) を参考にしています。公式ロゴ・映像素材は使用していません。
- ブラウザが公開フィードを直接取得します。車両位置の履歴は保存しません。静的索引の版は圧縮JSONに記録。

## ローカル起動とデータ更新

    git clone https://github.com/kumi0708/tokyo-bus-live.git
    cd tokyo-bus-live
    python3 -m http.server 8000

`http://localhost:8000/` を開きます。静的GTFSから系統・行先の索引を更新するには `python3 scripts/build_routes.py`、パーサーと時刻判定の検証は `node --test`。

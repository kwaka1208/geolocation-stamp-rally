# 位置情報スタンプラリー

チェックポイントの近くまで行くとスタンプが押される、ブラウザで動くスタンプラリーです。

本『スタンプラリー制作ではじめる 位置情報Webアプリ』で使うテンプレートです。画面・地図・保存の土台はできあがっています。本に沿って位置情報の処理（`geo.js`）を書き込み、`checkpoints.json` を書き換えると、自分の町のスタンプラリーができあがります。

## 使い方

1. このページの **Use this template** → **Create a new repository** で、自分のリポジトリを作る（**Fork** でも進められる）
2. 作ったリポジトリを手元に clone し、VS Code で開く
3. 拡張機能「Live Server」で `index.html` を開く
   - `checkpoints.json` を読み込むため、ファイルを直接開く（`file:///`）とうまく動かない
   - 位置情報は https か localhost のページでしか使えない
4. 本に沿って `geo.js` を書き進める
5. `checkpoints.json` を書き換えて自分の町のスタンプラリーにし、GitHub Pages で公開する

URL の末尾に `?demo` を付けると、地図をクリックした場所を現在地として扱えます（外に出ずに試せる）。完成版は `finish/index.html` で開けます。

## ファイル

| ファイル | 内容 |
|---|---|
| `index.html` | 画面の骨組み |
| `style.css` | 見た目（スマートフォンの縦画面が基準） |
| `app.js` | 画面・地図・スタンプの保存。土台として用意済みなので、書き換えなくても進められる |
| `geo.js` | 位置情報の処理。**本に沿って書いていくファイル** |
| `checkpoints.json` | スタンプラリーの名前とチェックポイント |
| `finish/` | 完成版。`geo.js` まで書き終えた状態 |

## 位置情報の扱い

- 位置情報は、画面の表示とスタンプの判定にだけ使い、どこにも送信しません（ただし地図の画像は、表示している範囲のぶんを地理院タイルのサーバーから読み込みます）
- 保存するのは、どのスタンプをいつ押したかだけです（ブラウザの localStorage）
- サンプルのチェックポイント（上野公園）の座標は目安です

## ライセンス

このテンプレートは [MIT License](LICENSE) で公開しています。

© [crossroads inc.](https://crssrds.jp/)

- 改変して、自分の町のスタンプラリーとして自由に公開できます
- 公開するときも、`LICENSE` ファイルは削除せずに残してください
- `checkpoints.json` の内容や、自分で書き足したコードは、書いた人のものです

### 使っているもの

このテンプレートは、次のものを使っています。それぞれの利用条件に従ってください。

| 名前 | 用途 | 利用条件 |
|---|---|---|
| [Leaflet](https://leafletjs.com/) 1.9.4 | 地図の表示 | [BSD 2-Clause License](https://github.com/Leaflet/Leaflet/blob/main/LICENSE)。unpkg から読み込んでいる |
| [地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)（標準地図） | 地図の画像 | [国土地理院コンテンツ利用規約](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html)。地図の右下に出典を表示している |

地図の右下に表示される「Leaflet」「地理院タイル」の表示は、出典の表示です。公開するときも消さないでください。

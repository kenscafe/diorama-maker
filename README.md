# diorama-maker

写真と地図から、指で回せて中を歩ける3Dジオラマを作る、Claude用のスキルです。できあがりは1つのHTMLファイルで、スマホのブラウザで動きます。

![見本の架空の街「みどり町」。全景、夜、店の正面、1階、2階、地下](docs/preview.jpg)

## できること

- 全景を回す、歩く、決めた道を自動でめぐる
- 昼と夜、地下の表示を切りかえる
- 地下・1階・2階が重なった建物を、階段で行き来する
- 高架と電車、通行人、看板、灯りなどの部品を使う
- OpenStreetMapの画面写真から、建物の外形と道路を取り込む
- 壁や段差に引っかからないかを自動で調べる

## 入れ方

**Claudeアプリ**: [diorama-maker.skill](diorama-maker.skill) をダウンロードし、スキルの設定画面から追加します。

**Claude Code**:

```bash
git clone https://github.com/kenscafe/diorama-maker.git
mkdir -p ~/.claude/skills
cp -r diorama-maker/diorama-maker ~/.claude/skills/
```

## 使い方

写真を添えて、チャットで頼みます。

> この商店街のジオラマを作って。角の喫茶店は中に入れるようにして。

## 見本だけを動かす

Python 3 があれば、Claudeなしでも組み立てられます。

```bash
cd diorama-maker
mkdir town && cp assets/* town/
python3 scripts/build.py town
```

`town/dist/index.html` をブラウザで開きます。3Dの表示に使う three.js r159 はCDNから読み込むので、通信が必要です。

点検用の `check.py` と `shot.py` には、playwright、pillow、Chrome、npm が必要です。地図を取り込む `osm_vec.py` には、opencv-python、numpy、shapely が必要です。

## 注意

- OpenStreetMapの地図を使ったら、画面に「© OpenStreetMap contributors」と出典を入れてください。
- 建物の高さや店内は、写真で確かめられない限り推定になります。設計や避難の用途には使えません。
- 実在の店名やロゴの扱いは、公開する人が確かめてください。

## ライセンス

[MIT License](LICENSE)

# k6 負荷テスト演習（学習者用）

この演習では、Raspberry Pi 上で動いているタスク管理アプリ（テスト対象システム）に対して、
自分のPCから k6 で負荷をかけるテストコードを作ります。

- テスト対象システムは **講師が Raspberry Pi 上で起動・管理** します。
- **学習者のPCに Docker は不要** です。対象システムのソースコードやイメージも配布しません。
- 手がかりは `docs/` の仕様書と問題文だけです。

---

## 1. 必要なもの

| ツール | 用途 | インストール（Mac） | インストール（Windows） |
|---|---|---|---|
| k6 | 負荷テストの実行 | `brew install k6` | `winget install k6 --source winget` |
| git | このリポジトリの取得 | `xcode-select --install` | `winget install Git.Git` |
| エディタ | コードの作成 | VS Code など | VS Code など |

ほかに、**有線LANにつなぐ手段**（LANポート、または USB-LAN アダプタ）が必要です。

インストールの確認:

```bash
k6 version
git --version
```

> 有線LANに切り替えるとインターネットは使えません。インストールと `git clone` は事前に済ませてください。

---

## 2. リポジトリの取得（Wi-Fi 接続中に行う）

```bash
cd ~/Desktop                      # 作業したい場所へ
git clone [学習者用リポジトリURL]
cd [リポジトリ名]
```

以降のコマンドは、すべてこのフォルダで実行します。

---

## 3. フォルダ構成

```
[リポジトリ名]/
├── README.md
├── docs/                     読む資料（書き換えない）
│   ├── manual_k6.md            k6 マニュアル
│   ├── spec_stage1.md          第1段階の仕様書（性能目標 SLA 付き）
│   ├── scenario_stage1.md      第1段階の問題文
│   ├── spec_stage2.md          第2段階の仕様書
│   └── scenario_stage2.md      第2段階の問題文（合図があるまで開かない）
├── loadtest/                 ここにコードを書く
│   ├── dummy.png               添付アップロードに使う画像
│   ├── ping.js                 接続確認用（自分で作る）
│   ├── stage1.js               第1段階のコード（自分で作る）
│   └── stage2.js               第2段階のコード（自分で作る）
└── submit/                   提出するコードのコピーを置く
```

> `docs/manual_k6.md` のサンプルコードは `http://localhost:8080` と書かれていますが、
> この演習では対象システムは Raspberry Pi 上にあります。接続先は「6. 必ず守るルール」のとおり
> `__ENV.BASE_URL` で受け取ってください。

---

## 4. Raspberry Pi への接続

1. PC とスイッチを LAN ケーブルでつなぎ、**Wi-Fi をオフ** にする。
2. ネットワーク設定で、有線LANの IPv4 を「手動」にする。
   - IPアドレス: `192.168.10.[配布番号]`（一人ずつ違う番号を配布します）
   - サブネットマスク: `255.255.255.0`
3. 疎通を確認する。

```bash
ping -c 3 192.168.10.2                       # Windows は ping 192.168.10.2
curl http://192.168.10.2:8080/api/ping       # {"ok":true} が返れば OK
```

### 負荷が届くかの確認

`loadtest/ping.js` を作って実行します。

```javascript
import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export const options = { vus: 5, duration: '10s' };

export default function () {
  const res = http.get(`${BASE_URL}/api/ping`);
  check(res, { 'status 200': (r) => r.status === 200 });
}
```

```bash
k6 run -e BASE_URL=http://192.168.10.2:8080 loadtest/ping.js
```

`checks` が 100%、`http_reqs` が 0 でなければ、Raspberry Pi に負荷が届いています。

---

## 5. 課題の進め方

### 第1段階（30分）

1. `docs/spec_stage1.md` と `docs/scenario_stage1.md` を読む。
2. `loadtest/stage1.js` を書く。
3. 実行する。

   ```bash
   k6 run -e BASE_URL=http://192.168.10.2:8080 loadtest/stage1.js
   ```

4. **初めて実行したら、すぐにその時点のコードを保存する（1回だけ）。**

   ```bash
   cp loadtest/stage1.js submit/stage1_first.js
   ```

5. 結果を読み、コードを直して何度でも実行してよい。

### 第2段階（30分）

合図があったら `docs/spec_stage2.md` と `docs/scenario_stage2.md` を読み、
`loadtest/stage2.js` で同じ手順を行います。初めて実行したら `submit/stage2_first.js` にコピーします。

> 対象システムのデータの初期化は講師が行います。学習者は Raspberry Pi に直接ログインしません。

---

## 6. 必ず守るルール

| ルール | 正しい書き方 | 守らないと |
|---|---|---|
| 接続先を直書きしない | `const BASE_URL = __ENV.BASE_URL \|\| 'http://localhost:8080';` | Raspberry Pi に届かない |
| `open()` は関数の外（ファイル先頭）で呼ぶ | `const img = open('./dummy.png', 'b');` | エラーになり、アップロードが1件も送られない |
| `options` に `scenarios` を書いたら、`k6 run` に `--vus` / `--duration` を付けない | `k6 run -e BASE_URL=... loadtest/stage1.js` | scenarios が丸ごと上書きされる |

`process.env` は Node.js の書き方で、k6 では使えません。

**負荷をかけてよいのは、講師が指定した Raspberry Pi だけです。**

---

## 7. 結果の見方

| 項目 | 見るところ |
|---|---|
| `THRESHOLDS` | 各行が ✓ なら目標達成、✗ なら未達 |
| `checks` | check が通った割合 |
| `http_req_duration` | 応答時間（avg と p(95)） |
| `http_req_failed` | 失敗したリクエストの割合 |
| `http_reqs` | 送ったリクエストの総数。**0 なら計測できていない** |

終了コード（`echo $?`、PowerShell は `echo $LASTEXITCODE`）は、すべての thresholds を満たせば 0、
満たさないものがあれば 99 です。`p(95)=0s` の行は、そのリクエストが1件も送られていないことを表します。

---

## 8. 提出

最終版をコピーして、`submit/` に4つのファイルがそろっていることを確認します。

```bash
cp loadtest/stage1.js submit/stage1_final.js
cp loadtest/stage2.js submit/stage2_final.js
ls submit/
```

| ファイル | 中身 |
|---|---|
| `stage1_first.js` | 第1段階で初めて実行したときのコード |
| `stage1_final.js` | 第1段階の最終版 |
| `stage2_first.js` | 第2段階で初めて実行したときのコード |
| `stage2_final.js` | 第2段階の最終版 |

`submit/` の4ファイルを [提出先] に提出してください。提出は1回だけです。

---

## 9. よくあるエラー

| エラー | 原因 | 対処 |
|---|---|---|
| `dial tcp …: i/o timeout` | 有線LANにつながっていない | Wi-Fi オフ・IP設定・ping を確認 |
| `dial tcp …: connection refused` | 接続先のIPかポートの誤り | `-e BASE_URL=` の値を curl で確認 |
| `function 'default' not found in exports` | `--vus` / `--duration` が scenarios を上書き | それらのオプションを外す |
| `"open()" function is only available in the init stage` | `open()` を関数の中で呼んだ | ファイル先頭へ移す |
| `ReferenceError: process is not defined` | Node.js の書き方を使った | `__ENV.BASE_URL` を使う |
| `open …dummy.png: no such file or directory` | 画像が `loadtest/` にない | スクリプトと同じフォルダに置く |

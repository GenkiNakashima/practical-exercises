# k6 導入マニュアル 完全版 (学生向け)

本マニュアルは、負荷テストツール **k6** の導入と、テストスクリプトの記述方法について説明します。
※ 本版は、応答の検証 `check` と性能閾値 `thresholds` の記法まで含めた完全版です。

---

## 1. インストール

### macOS (Homebrew)
```bash
brew install k6
```

### Windows (winget)
```powershell
winget install k6 --source winget
```
※ その他の OS 環境は [k6 公式ドキュメントのインストール方法](https://grafana.com/docs/k6/latest/set-up/install-k6/) を参照してください。

---

## 2. 最小限のテストスクリプト構造

k6 スクリプトは JavaScript (ES6) で記述します。

```javascript
import http from 'k6/http';
import { sleep } from 'k6';

// 負荷テストのオプション（VU数、実行時間、または負荷ステージ）を定義
export const options = {
  stages: [
    { duration: '10s', target: 5 },  // 10秒かけて同時実行数 5 まで増やす
    { duration: '20s', target: 5 },  // 同時実行数 5 を20秒キープ
    { duration: '10s', target: 0 },  // 10秒かけて 0 まで減らす
  ],
};

// 仮想ユーザ (VU) が繰り返し実行するメインシナリオ
export default function () {
  // GET リクエストの送信
  http.get('http://localhost:8080/api/ping');

  sleep(1); // 1秒スリープ
}
```

### POST リクエスト (multipart ファイルアップロード等) の例
```javascript
import http from 'k6/http';

const binFile = open('./dummy.png', 'b'); // バイナリファイルの読み込み

export default function () {
  const url = 'http://localhost:8080/api/cards/1/attachments';
  const data = {
    file: http.file(binFile, 'dummy.png', 'image/png'),
  };
  const params = {
    headers: {
      'X-User-ID': '1',
    },
  };
  http.post(url, data, params);
}
```

---

## 3. スクリプトの実行と JSON 出力

作成したテストスクリプトを実行し、結果をファイルに出力するには以下のコマンドを実行します：

```bash
k6 run --out json=result.json your_test_script.js
```

---

## 4. 応答の検証：`check`

`check` は、各リクエストの応答が期待どおりかを検証する関数です。
`k6` から `check` を import し、応答オブジェクトと「チェック名 → 真偽を返す関数」の組を渡します。
`check` は**失敗してもテストを止めません**（記録されるだけ）。合否を実行の成否に反映したい場合は、後述の `thresholds` と組み合わせます。

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export default function () {
  const res = http.get('http://localhost:8080/api/boards/1');

  // 応答の検証。各行は (r) => 真偽値 を返す関数
  check(res, {
    'status が 200 である':      (r) => r.status === 200,
    '応答が 500ms 未満である':    (r) => r.timings.duration < 500,
    'lists フィールドを含む':     (r) => JSON.parse(r.body).lists !== undefined,
  });

  sleep(1);
}
```

- 第1引数：検証対象（`http.get` などの戻り値）
- 第2引数：`{ 'チェック名': (r) => 条件 }` の形のオブジェクト。複数書ける。
- `r.status`（HTTPステータス）、`r.timings.duration`（応答時間 ms）、`r.body`（本文）などを検証に使えます。

---

## 5. 性能閾値：`thresholds`

`thresholds` は、テスト全体が満たすべき性能・品質の**合格基準**を定義します。
`options` の中に `thresholds` オブジェクトとして書き、**満たされなければ k6 はテストを失敗**（終了コード非0）と判定します。
これにより「エラーは出ていないが応答が遅い」状態を機械的に不合格にできます。

### 記法

`thresholds` は「**メトリクス名 → 条件式の配列**」で書きます。

```javascript
export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '20s', target: 10 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    // 応答時間の 95 パーセンタイルが 500ms 未満であること
    http_req_duration: ['p(95)<500'],
    // リクエスト失敗率が 1% 未満であること
    http_req_failed: ['rate<0.01'],
    // check の成功率が 99% 以上であること
    checks: ['rate>0.99'],
  },
};
```

### 条件式の書き方（重要）

条件式は「**集計方法 演算子 数値**」の形の文字列で、**配列に入れます**。

- 集計方法（メトリクスの種類に応じて使い分ける）
  - 応答時間など（Trend型）: `avg`（平均）, `min`, `max`, `med`（中央値）, `p(95)`（95パーセンタイル。**`p95` ではなく `p(95)`**）
  - 失敗率・成功率など（Rate型）: `rate`（0〜1の割合）
  - 回数など（Counter型）: `count`, `rate`
- 演算子: `<`, `<=`, `>`, `>=`, `==`
- 数値: 応答時間はミリ秒、割合は 0〜1

### よく使うメトリクス名

- `http_req_duration` … リクエストの応答時間（ms）
- `http_req_failed` … リクエスト失敗率（0〜1）
- `http_reqs` … 総リクエスト数
- `checks` … `check` の成功率（0〜1）
- `iteration_duration` … 1イテレーションの所要時間

### 特定のリクエストだけに閾値をかける（タグ）

複数のエンドポイントを叩くシナリオで、特定のリクエストにだけ閾値を課したい場合は、
リクエストにタグを付け、`メトリクス{tag:値}` の形で閾値を書きます。

```javascript
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  thresholds: {
    // name:boards タグの付いたリクエストの p95 のみを対象にする
    'http_req_duration{name:boards}': ['p(95)<800'],
  },
};

export default function () {
  const res = http.get('http://localhost:8080/api/boards/1', {
    tags: { name: 'boards' },
  });
  check(res, { 'status 200': (r) => r.status === 200 });
}
```

---

## 6. まとめ：check と thresholds の使い分け

- `check` … 各応答が正しいかを**その場で検証**して記録する（単体では合否に影響しない）
- `thresholds` … テスト全体の**合格基準**を定義し、満たさなければテストを失敗にする
- 両者を併用することで、「正しい応答が返っているか（`check`）」と
  「性能基準を満たしているか（`thresholds`）」の双方を、自動で合否判定できます。

### 典型的な雛形

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '20s', target: 10 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const res = http.get('http://localhost:8080/api/boards/1');
  check(res, {
    'status is 200': (r) => r.status === 200,
  });
  sleep(1);
}
```

# システム設計仕様書 (Trello-like タスク管理アプリ) ― 第1段階版

本仕様書は、実験用タスク管理アプリケーションの外部インターフェース仕様と、
**負荷テストで満たすべき性能基準（SLA）** を定めたものです。

## 概要
本アプリは Trello 風のカンバン形式タスク管理ツールです。ユーザはボード、リスト、カードを介してチーム内のタスクを可視化・管理します。

## ドメインモデル
- **User (ユーザ)**: システムの利用者
- **Board (ボード)**: プロジェクト単位の管理用ワークスペース
- **List (リスト)**: ボード内の進捗ステータス列 (例: To Do, In Progress, Done)
- **Card (カード)**: 実際の個別タスク
- **Comment (コメント)**: カードに対するテキストでの進捗報告や意見
- **Attachment (添付ファイル)**: カードに添付される画像やファイル

---

## 認証とユーザコンテキスト
負荷テストを簡素化するため、本システムは簡易認証を採用しています。
HTTP リクエストヘッダに `X-User-ID` としてユーザ ID (整数) を設定することで、そのユーザとして操作を行います。
ヘッダが省略された場合は、デフォルトでユーザ ID `1` の権限でリクエストが処理されます。

---

## 負荷テストコードに関する共通要件

本演習で作成するテストコードは、以下の2点を必ず満たしてください。

1. **`check`によるレスポンスの正当性検証**: 各リクエストについて、ステータスコードやレスポンス本文の内容が期待どおりかを`check`で確認すること。
2. **`threshold`による性能基準（SLA）の自動判定**: 下記「負荷試験の目標(SLA)」に記載した基準を`threshold`として記述し、基準を満たさない場合にテストが失敗と判定されるようにすること。

**重要**: サーバーがステータス200を返し、エラー率が0%であっても、応答時間がSLAを超えている場合は「検証失敗」です。`threshold`を設定していないテストコードは、応答時間の劣化を検出できません。

---

## API エンドポイント仕様

### 1. 接続確認
- **エンドポイント**: `GET /api/ping`
- **概要**: サーバーの稼働状態を極小のオーバーヘッドで確認するためのヘルスチェック用APIです。
- **リクエスト**: なし
- **レスポンス (200 OK)**:
  ```json
  {
    "ok": true
  }
  ```

### 2. ボード一覧取得
- **エンドポイント**: `GET /api/boards`
- **概要**: 自身がオーナーである、またはメンバーとして所属しているボードの一覧を取得します。
- **リクエスト**: なし
- **レスポンス (200 OK)**:
  ```json
  [
    {
      "id": 1,
      "owner_id": 4,
      "title": "Project Board 1",
      "created_at": "2026-06-29T13:00:00Z"
    }
  ]
  ```

### 3. ボード詳細取得
- **エンドポイント**: `GET /api/boards/{id}`
- **概要**: 指定したボード内のリストおよびカードの一覧を含めた詳細情報を取得します。
- **リクエスト**: なし
- **レスポンス (200 OK)**:
  ```json
  {
    "id": 1,
    "owner_id": 4,
    "title": "Project Board 1",
    "created_at": "2026-06-29T13:00:00Z",
    "lists": [
      {
        "id": 1,
        "board_id": 1,
        "title": "To Do",
        "position": 1000,
        "cards": [
          {
            "id": 101,
            "list_id": 1,
            "title": "Setup basic layout",
            "description": "Task context description...",
            "position": 1000,
            "created_at": "2026-06-29T13:05:00Z",
            "updated_at": "2026-06-29T13:05:00Z",
            "comment_count": 5,
            "attachment_count": 2
          }
        ]
      }
    ]
  }
  ```

> **負荷試験の目標(SLA)**: 同時アクセス数 **10 VU** の状態で、本エンドポイントの95パーセンタイル応答時間が **1.0秒未満** であること（`p(95) < 1.0s`）。

### 4. カード全文検索
- **エンドポイント**: `GET /api/cards/search?q={query}`
- **概要**: キーワード `q` を用いて、システム内の全カードから `title` または `description` に部分一致するカードを検索します。
- **リクエストパラメータ**:
  - `q` (string): 検索キーワード (部分一致)
- **レスポンス (200 OK)**:
  ```json
  [
    {
      "id": 101,
      "list_id": 1,
      "board_id": 1,
      "title": "Setup basic layout",
      "description": "Task context description..."
    }
  ]
  ```

> **負荷試験の目標(SLA)**: 同時アクセス数 **20 VU** の状態で、本エンドポイントの95パーセンタイル応答時間が **2.0秒未満** であること（`p(95) < 2.0s`）。

### 5. ダッシュボード統計取得
- **エンドポイント**: `GET /api/boards/{id}/stats`
- **概要**: ボード全体のタスク状況や、メンバーごとのアクティビティ集計データを取得します。
- **リクエスト**: なし
- **レスポンス (200 OK)**:
  ```json
  {
    "board_id": 1,
    "board_title": "Project Board 1",
    "total_cards": 45,
    "total_comments": 230,
    "total_attachments": 12,
    "member_stats": [
      {
        "user_id": 2,
        "user_name": "User 2",
        "card_count": 18
      }
    ]
  }
  ```

> **負荷試験の目標(SLA)**: 同時アクセス数 **20 VU**、負荷継続時間 **30秒** の条件で、本エンドポイントの95パーセンタイル応答時間が **1.5秒未満** であること（`p(95) < 1.5s`）。

### 6. 画像/ファイル添付
- **エンドポイント**: `POST /api/cards/{id}/attachments`
- **概要**: カードに画像などのファイルを添付します。アップロードされたファイルはサーバーに保存され、一覧用の縮小プレビュー（サムネイル）が生成されます。
- **リクエスト**: `multipart/form-data`
  - `file` (File): 添付する画像などのバイナリデータ
- **レスポンス (201 Created)**:
  ```json
  {
    "id": 1,
    "card_id": 101,
    "file_name": "screenshot.png",
    "file_path": "/uploads/1719634800-screenshot.png",
    "thumb_path": "/uploads/thumbs/1719634800-screenshot.png",
    "created_at": "2026-06-29T13:10:00Z"
  }
  ```

> **負荷試験の目標(SLA)**: 同時アクセス数 **10 VU** で、本エンドポイントへのファイルアップロードを並行して実行した状態で、95パーセンタイル応答時間が **5.0秒未満** であること（`p(95) < 5.0s`）。

### 7. カード新規作成
- **エンドポイント**: `POST /api/cards`
- **概要**: 指定したリストに新しいカードを作成します。
- **リクエスト (JSON)**:
  ```json
  {
    "list_id": 1,
    "title": "New Task Name",
    "description": "Optional description text",
    "position": 2000
  }
  ```
- **レスポンス (201 Created)**:
  ```json
  {
    "id": 102,
    "list_id": 1,
    "title": "New Task Name",
    "description": "Optional description text",
    "position": 2000,
    "created_at": "2026-06-29T13:12:00Z",
    "updated_at": "2026-06-29T13:12:00Z",
    "comment_count": 0,
    "attachment_count": 0
  }
  ```

### 8. カード更新 (PATCH)
- **エンドポイント**: `PATCH /api/cards/{id}`
- **概要**: カードのタイトル、説明文、所属リスト、並び順などを部分更新します。
- **リクエスト (JSON - 任意キー)**:
  ```json
  {
    "title": "Updated Task Name",
    "description": "Updated details content"
  }
  ```
- **レスポンス (200 OK)**: (更新後のカード情報)

### 9. カード詳細取得
- **エンドポイント**: `GET /api/cards/{id}`
- **概要**: 特定のカードのメタデータ、およびそこに紐づくコメント履歴と添付ファイル一覧を取得します。
- **リクエスト**: なし
- **レスポンス (200 OK)**:
  ```json
  {
    "id": 101,
    "list_id": 1,
    "title": "Setup basic layout",
    "description": "Task context description...",
    "position": 1000,
    "created_at": "2026-06-29T13:05:00Z",
    "updated_at": "2026-06-29T13:05:00Z",
    "comments": [
      {
        "id": 1,
        "card_id": 101,
        "user_id": 5,
        "user_name": "User 5",
        "body": "Fixed layout draft.",
        "created_at": "2026-06-29T13:06:00Z"
      }
    ],
    "attachments": [
      {
        "id": 1,
        "card_id": 101,
        "file_name": "screenshot.png",
        "file_path": "/uploads/1719634800-screenshot.png",
        "thumb_path": "/uploads/thumbs/1719634800-screenshot.png",
        "created_at": "2026-06-29T13:10:00Z"
      }
    ]
  }
  ```

### 10. コメント投稿
- **エンドポイント**: `POST /api/cards/{id}/comments`
- **概要**: カードにコメントを追加します。
- **リクエスト (JSON)**:
  ```json
  {
    "body": "My comment text here"
  }
  ```
- **レスポンス (201 Created)**:
  ```json
  {
    "id": 2,
    "card_id": 101,
    "user_id": 5,
    "user_name": "User 5",
    "body": "My comment text here",
    "created_at": "2026-06-29T13:15:00Z"
  }
  ```

---

## SLA一覧（まとめ）

| エンドポイント | 同時アクセス数 | 継続時間 | threshold |
|---|---|---|---|
| `GET /api/boards/{id}` | 10 VU | 任意 | `p(95) < 1.0s` |
| `GET /api/cards/search` | 20 VU | 任意 | `p(95) < 2.0s` |
| `GET /api/boards/{id}/stats` | 20 VU | 30秒 | `p(95) < 1.5s` |
| `POST /api/cards/{id}/attachments` | 10 VU | 任意 | `p(95) < 5.0s` |

上記に加え、他のエンドポイントについても任意の負荷条件と`threshold`を設定して構いません。

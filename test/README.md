# バイナリ HTTP クライアントの契約テスト

ルートの Pome で共通テストと実通信テストを実行します。
別の Pome からの利用例は `examples/consumer` にあり、`[replace]` でルートのクライアントを参照します。

## 実行方法

Emela 0.29.2 と Node.js 26.13.1 を使い、リポジトリ直下で実行します。

```sh
node test/run.mjs
```

HTTP/1.1 サーバーをループバックの空きポートで起動し、接続先を `TEST_ORIGIN` で渡します。
`emela test` の成功後に `emela run` でサンプルを起動し、同じプロセスで `Std.Http` とバイナリクライアントを使えることを確認します。

通信不要のテストだけを実行する場合は次のコマンドを使います。

```sh
emela test . Common
```

## 公開 API

- `Client.Http.send(Request)` は `Response` を返します。
  `Request` は `method`、`url`、`headers`、`body` を持ち、`Response` は `status`、`headers`、`body` を持ちます。
  本文は `Std.Bytes.Bytes`、ヘッダーは `List[(String, String)]` です。
  `Client.header_values(response, name)` で同名の値をすべて取得します。
- `Client.Node.SystemHttp(max_request:, max_response:)` に送受信の上限をバイト単位で指定します。
  エラーは `InvalidRequest(message:)`、`ConnectionFailed(message:)`、`BodyTooLarge(limit:)` です。
- `Client.TestHttp` は `State[Client.TestServer]` の `sent` にリクエストを記録します。
  `respond` はリクエストと送信済み件数を受け取り、レスポンスを返すか、型付きエラーで失敗します。

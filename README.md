# http-client-emela

Emela で PNG などのバイナリデータを送受信するための HTTP クライアントです。
Emela 0.29.2 の JS ターゲットと Node.js 26.13.1 で動作を確認しています。

## 使い方

[サンプルの Pome.toml](examples/consumer/Pome.toml) に依存関係、ローカル参照、外部関数の許可設定があります。
次の例では、最大 1 MiB のレスポンスを取得します。

```emela
import Client.{Http, Request}
import Client.Node.{SystemHttp}
import Std.Bytes
import Std.Http.Request.{Get}

fn download(url: String) {
  with SystemHttp(max_request: 0, max_response: 1048576) {
    client <- Http
    client.send(Request(method: Get, url:, headers: [], body: Bytes.empty()))
  }
}
```

- リクエストとレスポンスの本文は `Std.Bytes.Bytes` です。
  テキストとして読みたいときだけ、呼び出し側で UTF-8 にデコードします。
- リダイレクトは自動で追跡せず、3xx・4xx・5xx でもステータス、ヘッダー、本文を返します。
  `Client.header_values(response, name)` はヘッダー名の大文字と小文字を区別しません。
  Node.js の `fetch` は `Set-Cookie` を個別に保持し、それ以外の同名ヘッダーは結合します。
- 送受信の上限はバイト単位で指定します。
  Node.js の `fetch` は gzip 圧縮された本文を自動で展開します。
  受信上限は展開後のバイト数に適用します。
  `Content-Encoding` と `Content-Length` は圧縮時の値のままですが、本文を再度展開する必要はありません。
  本文全体をメモリ上で扱います。
  ストリーミング API と multipart は未対応です。

## エラー

- `InvalidRequest(message:)` は不正な URL やヘッダー、本文を含む GET・HEAD、負のサイズ上限を示します。
- `ConnectionFailed(message:)` は接続失敗や受信中の切断などを示します。
- `BodyTooLarge(limit:)` は送信または受信の本文が指定した上限を超えたことを示します。

## テスト

`Client.TestHttp` に差し替えると、ネットワークに接続せずに送信内容を確認し、任意のレスポンスや通信エラーを再現できます。
[テスト手順](test/README.md) に沿って `node test/run.mjs` を実行すると、ローカルの HTTP/1.1 サーバーとの送受信と [別の Pome からの利用例](examples/consumer/src/main.emel) も検証できます。

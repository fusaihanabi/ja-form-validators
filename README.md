# ja-form-validators

[English](README.en.md) · [ライブデモ](https://fusaihanabi.github.io/ja-form-validators/) · [API](#api) · [関連ライブラリ](#関連ライブラリ) · [変更履歴](CHANGELOG.md)

日本向けフォームの入力形式を判定する、小さな TypeScript ライブラリです。

- 郵便番号
- 携帯電話番号
- 日本の電話番号っぽい形式
- 固定電話・携帯電話・IP電話・フリーダイヤルの厳密な形式（固定電話と携帯電話は `+81` 表記にも対応）
- 全角カタカナ
- 氏名欄向けのフリガナ
- 表示可能な半角 ASCII と、設定に応じた半角カタカナ・制御文字の有無

## Install

```bash
npm install ja-form-validators
```

ブラウザでは、[unpkg](https://unpkg.com/ja-form-validators/dist/index.js) または [jsDelivr](https://cdn.jsdelivr.net/npm/ja-form-validators/dist/index.js) から ES モジュールを読み込めます。[CDN の使用例](https://fusaihanabi.github.io/ja-form-validators/#cdn)

`0.9.0` から更新する場合は、電話番号判定の既定値変更を確認してください。 [変更履歴](CHANGELOG.md)

## Usage

```ts
import {
  isPostalCodeJP,
  isMobilePhoneJP,
  isPhoneNumberJP,
  isLandlinePhoneJP,
  isStrictPhoneNumberJP,
  isKatakana,
  isFurigana,
  isZenkaku,
  validateFurigana,
  validatePostalCodeJP,
  validateStrictPhoneNumberJP,
  validateZenkaku,
} from "ja-form-validators"

isPostalCodeJP("150-0001")
// true

isMobilePhoneJP("090-1234-5678")
// true

isKatakana("タナカ タロウ")
// true
```

## 問い合わせフォームでの使用例

郵便番号、電話番号、フリガナをそれぞれ判定し、欄ごとの案内文を返します。電話番号は固定電話と携帯電話を対象にし、国内表記と `+81` 表記を受け付けます。

```ts
import {
  validateFurigana,
  validatePostalCodeJP,
  validateStrictPhoneNumberJP,
  type FuriganaFailureReason,
  type PostalCodeFailureReason,
  type StrictPhoneNumberFailureReason,
  type StrictPhoneNumberOptions,
} from "ja-form-validators"

const postalCodeMessages: Record<PostalCodeFailureReason, string> = {
  empty: "郵便番号を入力してください。",
  invalid_character: "半角数字と半角ハイフンを使ってください。",
  invalid_length: "数字を7桁入力してください。",
  invalid_separator: "ハイフンを入れる場合は、3桁目の後に1つ入れてください。",
}

const phoneOptions: StrictPhoneNumberOptions = {
  kinds: ["landline", "mobile"],
  format: "either",
}
const phoneMessages: Record<StrictPhoneNumberFailureReason, string> = {
  empty: "電話番号を入力してください。",
  invalid_format: "03-1234-5678 や +81-3-1234-5678 のように入力してください。",
  kind_not_allowed: "固定電話または携帯電話の番号を入力してください。",
  format_not_allowed: "国内表記または +81 表記で入力してください。",
}

const furiganaMessages: Record<FuriganaFailureReason, string> = {
  empty: "フリガナを入力してください。",
  invalid_character: "タナカ タロウ のように、全角カタカナで入力してください。",
  missing_katakana: "全角カタカナを1文字以上入力してください。",
}

function validateInquiry(values: { postalCode: string; phone: string; furigana: string }) {
  const postalCode = validatePostalCodeJP(values.postalCode)
  const phone = validateStrictPhoneNumberJP(values.phone, phoneOptions)
  const furigana = validateFurigana(values.furigana)

  return {
    postalCode: postalCode.ok ? "" : postalCodeMessages[postalCode.reason],
    phone: phone.ok ? "" : phoneMessages[phone.reason],
    furigana: furigana.ok ? "" : furiganaMessages[furigana.reason],
  }
}

const errors = validateInquiry({
  postalCode: "150-001",
  phone: "+81-3-1234-5678",
  furigana: "ﾀﾅｶ",
})
// errors.postalCode は「数字を7桁入力してください。」
// errors.phone は空文字、errors.furigana は全角カタカナの案内
```

空文字が返った欄はそのまま進めます。送信時は空文字以外の案内をすべて表示し、最初に修正が必要な欄にフォーカスを移します。表記ゆれを許容する欄は、`validateInquiry` に値を渡す前に正規化してください。

## API

### `isPostalCodeJP(value: string): boolean`

日本の郵便番号の形式を判定します。

```ts
isPostalCodeJP("150-0001") // true
isPostalCodeJP("1500001")  // true
isPostalCodeJP("１５０-０００１") // false
```

### 理由付きの郵便番号判定 `validatePostalCodeJP`

`isPostalCodeJP` と同じ基準で、半角数字7桁の郵便番号を判定します。ハイフンを使う場合は3桁目の後に半角の `-` を1つ入れます。成功時は `{ ok: true }`、失敗時は `{ ok: false, reason }` を返します。戻り値の型は `PostalCodeResult`、理由コードの型は `PostalCodeFailureReason` です。

```ts
validatePostalCodeJP("150-0001")  // { ok: true }
validatePostalCodeJP("1500001")   // { ok: true }
validatePostalCodeJP("150-001")   // { ok: false, reason: "invalid_length" }
validatePostalCodeJP("15--00001") // { ok: false, reason: "invalid_separator" }
```

上から順に判定し、最初に該当した理由を返します。

| 理由コード | 条件 | 表示メッセージの例 |
| --- | --- | --- |
| `empty` | 空文字 | 郵便番号を入力してください。 |
| `invalid_character` | 半角数字と半角ハイフン以外の文字を含む | 半角数字と半角ハイフンを使ってください。 |
| `invalid_length` | ハイフンを除くと半角数字が7桁以外 | 数字を7桁入力してください。 |
| `invalid_separator` | 半角数字は7桁だが、ハイフンの位置または個数が不正 | ハイフンを入れる場合は、3桁目の後に1つ入れてください。 |

`isPostalCodeJP` は同じ判定結果の `ok` を返します。判定の対象は入力形式です。

#### 郵便番号の修正に必要な情報を取得する

`validatePostalCodeJP` に `includeDetails: true` を指定すると、選ばれた理由に応じて次の情報を返します。

| 理由コード | 追加情報 |
| --- | --- |
| `invalid_character` | 最初の許可されていない文字の `index` と `character` |
| `invalid_length` | ハイフンを除いた半角数字の数 `digitCount` |
| `invalid_separator` | 位置が違う、または余分な最初のハイフンの `index` と `character` |

```ts
validatePostalCodeJP("150-001", { includeDetails: true })
// { ok: false, reason: "invalid_length", digitCount: 6 }

validatePostalCodeJP("150--0001", { includeDetails: true })
// { ok: false, reason: "invalid_separator", index: 4, character: "-" }

validatePostalCodeJP("150🙂0001", { includeDetails: true })
// { ok: false, reason: "invalid_character", index: 3, character: "🙂" }
```

`index` は0始まりの UTF-16 インデックスです。入力欄では `setSelectionRange(index, index + character.length)` で該当文字を選択できます。`15-001` のように桁数と区切りの両方に問題がある場合は、先に `invalid_length` を返します。

設定型は `PostalCodeValidationOptions` です。`includeDetails: true` の戻り値は `PostalCodeResult<true>` で、`reason` に応じて追加情報を読めます。成功時の `{ ok: true }` と空文字の失敗結果は従来と同じです。省略時または `false` を指定した場合は、従来の `PostalCodeResult` を返します。

### `isMobilePhoneJP(value: string): boolean`

`060`・`070`・`080`・`090` で始まる携帯電話番号らしい国内表記を簡易判定します。`060` は直後に `1`〜`9` が続く11桁が対象です。

```ts
isMobilePhoneJP("090-1234-5678") // true
isMobilePhoneJP("08012345678")   // true
isMobilePhoneJP("060-1234-5678") // true
isMobilePhoneJP("060-0234-5678") // false
isMobilePhoneJP("03-1234-5678")  // false
```

簡易判定では、ハイフンなしのフリーダイヤル `08001234567` や、ハイフンが片方だけの `090-12345678` も通ります。携帯電話専用欄では `isStrictPhoneNumberJP` に `kinds: ["mobile"]` を指定してください。入力欄に失敗理由を表示する場合は、同じ設定で `validateStrictPhoneNumberJP` を使えます。

```ts
const mobileOnly = { kinds: ["mobile"] } as const

isMobilePhoneJP("08001234567") // true
isStrictPhoneNumberJP("08001234567", mobileOnly) // false
validateStrictPhoneNumberJP("08001234567", mobileOnly)
// { ok: false, reason: "kind_not_allowed" }

isMobilePhoneJP("090-12345678") // true
isStrictPhoneNumberJP("090-12345678", mobileOnly) // false
validateStrictPhoneNumberJP("090-12345678", mobileOnly)
// { ok: false, reason: "invalid_format" }
```

`060` の番号構成は、2024年12月20日付の電気通信番号計画の変更で施行されました。この API は番号形式を判定します。利用者への提供開始時期は事業者の案内を参照してください。 [総務省告示第441号](https://public-comment.e-gov.go.jp/pcm/download?seqNo=0000284288) · [携帯事業者5社の提供開始延期の発表](https://www.docomo.ne.jp/info/news_release/2026/07/08_00.html)

### `isPhoneNumberJP(value: string): boolean`

日本の電話番号らしい形式かを簡易判定します。番号の種類や区切り位置を確認する場合は `isStrictPhoneNumberJP` を使います。

```ts
isPhoneNumberJP("03-1234-5678")  // true
isPhoneNumberJP("090-1234-5678") // true
```

### `isLandlinePhoneJP(value: string): boolean`

国内固定電話の半角数字10桁を対象に、同梱データに基づいて番号の先頭部分と区切りを判定します。ハイフンは市外局番に合った位置に2か所とも入れるか、両方を省略できます。判定対象は番号の形式です。

```ts
isLandlinePhoneJP("03-1234-5678") // true
isLandlinePhoneJP("0312345678")   // true
isLandlinePhoneJP("031-234-5678") // false
```

### 厳密な電話番号判定 `isStrictPhoneNumberJP`

第2引数の `kinds` で、下表から受け付ける種類を指定できます。配列が空なら `false` です。種類を省略した場合は、携帯電話・IP電話・フリーダイヤルを受け付けます。

| `PhoneNumberKind` | 対応する形式 |
| --- | --- |
| `landline`（固定電話） | `03-1234-5678`、`011-234-5678` など |
| `mobile`（携帯電話） | `060-1234-5678`、`070-1234-5678`、`080-1234-5678`、`090-1234-5678` |
| `ip`（IP電話） | `050-1234-5678` |
| `tollFree`（フリーダイヤル） | `0120-123-456`、`0800-123-4567` |

```ts
isStrictPhoneNumberJP("090-1234-5678") // true
isStrictPhoneNumberJP("09012345678")   // true
isStrictPhoneNumberJP("090-12345678")  // false
isStrictPhoneNumberJP("03-1234-5678")  // false

const options = { kinds: ["landline", "mobile"] } as const
isStrictPhoneNumberJP("03-1234-5678", options)  // true
isStrictPhoneNumberJP("050-1234-5678", options) // false
```

`format` で、国内表記と `+81` 表記のどちらを受け付けるか指定できます。

| `PhoneNumberFormat` | 受け付ける表記 |
| --- | --- |
| `domestic`（既定値） | 国内表記。各番号の区切り位置にハイフンを両方入れるか、両方を省略できます。 |
| `international` | 固定電話・携帯電話の `+81` 表記。 |
| `either` | `kinds` で選んだ種類について、対応するどちらの表記も受け付けます。 |

`+81` 表記では国内用の先頭の `0` を外します。ハイフンは国番号の直後と番号の区切り位置の3か所すべてに入れるか、すべて省略できます。IP電話とフリーダイヤルは国内表記に対応しています。

```ts
const options = { kinds: ["landline", "mobile"], format: "either" } as const
isStrictPhoneNumberJP("03-1234-5678", options)     // true
isStrictPhoneNumberJP("+81-3-1234-5678", options)  // true
isStrictPhoneNumberJP("+81-60-1234-5678", options) // true
isStrictPhoneNumberJP("+819012345678", options)    // true
isStrictPhoneNumberJP("+81-03-1234-5678", options) // false
isStrictPhoneNumberJP("+813-1234-5678", options)   // false
```

### 理由付きの電話番号判定 `validateStrictPhoneNumberJP`

`isStrictPhoneNumberJP` と同じ `StrictPhoneNumberOptions` を使います。成功時は `ok: true`、番号の種類 `kind`、入力の表記 `format` が返ります。失敗時は `ok: false` と理由コード `reason` が返ります。TypeScript では `StrictPhoneNumberResult` の `ok` で結果を絞り込めます。

```ts
const options = { kinds: ["landline", "mobile"], format: "domestic" } as const

validateStrictPhoneNumberJP("03-1234-5678", options)
// { ok: true, kind: "landline", format: "domestic" }

validateStrictPhoneNumberJP("+81-3-1234-5678", options)
// { ok: false, reason: "format_not_allowed" }
```

上から順に判定し、最初に該当した理由を返します。下表は国内表記の固定電話と携帯電話を受け付けるフォームの例です。

| 理由コード | 条件 | 表示メッセージの例 |
| --- | --- | --- |
| `empty` | 空文字 | 電話番号を入力してください。 |
| `invalid_format` | 対応する電話番号形式に当てはまらない入力。空白だけの入力も含みます。 | 03-1234-5678 のように入力してください。 |
| `kind_not_allowed` | 有効な形式だが、指定した `kinds` の対象外 | 固定電話または携帯電話の番号を入力してください。 |
| `format_not_allowed` | 許可された番号の種類だが、指定した `format` の対象外 | 国内表記（03-1234-5678 など）で入力してください。 |

成功結果の `format` は `"domestic"` または `"international"` です。`isStrictPhoneNumberJP` は同じ判定結果の `ok` を返します。

#### 電話番号の形式を直す手がかりを取得する

`validateStrictPhoneNumberJP` に `includeDetails: true` を指定すると、`invalid_format` のうち修正方法を特定できる場合に `detail` が付きます。

| `detail` | 条件 |
| --- | --- |
| `domestic_trunk_prefix` | `+81` の後の国内用の `0` を1つ除くと判定を通る |
| `partial_separator` | 所定の位置の一部にだけハイフンがあり、足りないハイフンを補うと判定を通る |

```ts
const options = { kinds: ["landline", "mobile"], format: "either", includeDetails: true } as const

validateStrictPhoneNumberJP("+81-03-1234-5678", options)
// { ok: false, reason: "invalid_format", detail: "domestic_trunk_prefix" }

validateStrictPhoneNumberJP("090-12345678", options)
// { ok: false, reason: "invalid_format", detail: "partial_separator" }
```

修正候補には、同じ `kinds`・`format`・`kindMatching` を適用します。携帯専用欄の `+81-03-1234-5678` は `0` を省いても固定電話なので、一般的な形式エラーを返します。`09012-345678` のようにハイフンの位置が違う入力も同様です。国内表記・国際表記のどちらでも、所定の位置で不足しているハイフンを検出できます。

設定型は `StrictPhoneNumberValidationOptions`、詳細コードの型は `StrictPhoneNumberFormatDetail` です。`includeDetails: true` の戻り値は `StrictPhoneNumberResult<true>` で、`reason` が `invalid_format` の場合に任意の `detail` を読めます。省略時は従来の結果形式です。

#### 電話番号の修正候補を取得する

`includeSuggestion: true` を指定すると詳細コードも有効になり、`invalid_format` に対して、同じ `kinds`・`format`・`kindMatching` で通る候補が1つに定まる場合に `suggestion` を返します。候補は `+81` の後の国内用の `0` を1つ除くか、既存のハイフンを残して不足分を補った値です。`ok` は元の入力の判定結果なので、候補は利用者に提示し、選ばれた値を改めて判定できます。

```ts
import { validateStrictPhoneNumberJP } from "ja-form-validators"

const options = { kinds: ["landline", "mobile"], format: "either", includeSuggestion: true } as const

validateStrictPhoneNumberJP("+81-03-1234-5678", options)
// { ok: false, reason: "invalid_format", detail: "domestic_trunk_prefix", suggestion: "+81-3-1234-5678" }

validateStrictPhoneNumberJP("090-12345678", options)
// { ok: false, reason: "invalid_format", detail: "partial_separator", suggestion: "090-1234-5678" }

const mobileAndTollFree = { kinds: ["mobile", "tollFree"], includeSuggestion: true } as const

validateStrictPhoneNumberJP("0800123-4567", mobileAndTollFree)
// { ok: false, reason: "invalid_format", detail: "partial_separator", suggestion: "0800-123-4567" }

validateStrictPhoneNumberJP("0800123-4567", { ...mobileAndTollFree, kindMatching: "compatible" })
// { ok: false, reason: "invalid_format", detail: "partial_separator" }
```

最後の例では `080-0123-4567` と `0800-123-4567` の両方が通るため、`detail` だけを返します。複数種類の修正が同時に必要な場合も、候補は省略します。

設定型は `StrictPhoneNumberSuggestionOptions`、戻り値の型は `StrictPhoneNumberSuggestionResult` です。`ok` が `false` で `reason` が `invalid_format` の場合に、`suggestion` を `string | undefined` として読めます。`includeSuggestion` を省略するか `false` にすると、従来どおり `includeDetails` の指定に応じて詳細コードを返します。

### 番号の種類を先に確定する `kindMatching`

`validateStrictPhoneNumberJP` と `isStrictPhoneNumberJP` の両方で、`StrictPhoneNumberOptions.kindMatching` に次の値を指定できます。

| `PhoneNumberKindMatching` | 判定方法 |
| --- | --- |
| `specific`（`1.0.0` 以降の既定値） | ハイフンを除いた番号から種類を決め、その種類で使える区切りと表記を検査してから、`kinds` と `format` を適用します。 |
| `compatible` | 入力された表記に合う種類のうち、`kinds` で許可したものを選びます。`0.9.0` までの既定の方式です。 |

`1.1.0` で追加した `060` の番号帯は、どちらの方式でも携帯電話として判定します。

`08001234567` は、ハイフンを除いた状態で携帯電話とフリーダイヤルの両方に当てはまります。`specific` では、`kinds` の指定順にかかわらず、先に `tollFree` に分類します。

```ts
validateStrictPhoneNumberJP("08001234567", { kinds: ["mobile"] })
// { ok: false, reason: "kind_not_allowed" }
```

#### `0.9.0` から `1.0.0` への移行

`0.9.0` の既定の挙動を使う場合は、既存の設定に `kindMatching: "compatible"` を追加します。どちらの関数でも指定できます。

```ts
isStrictPhoneNumberJP("08001234567", { kinds: ["mobile"], kindMatching: "compatible" })
// true
```

| 入力 | 許可する種類と表記 | `1.0.0` の既定値 | `compatible` を指定 |
| --- | --- | --- | --- |
| `08001234567` | 携帯、国内表記 | `kind_not_allowed` | `mobile` として成功 |
| `080-0123-4567` | 携帯、国内表記 | `invalid_format` | `mobile` として成功 |
| `+818001234567` | 携帯、`format: "either"` | `invalid_format` | `mobile` として成功 |
| `080-1234-5678` | 携帯、国内表記 | `mobile` として成功 | `mobile` として成功 |
| `0800-123-4567` | フリーダイヤル、国内表記 | `tollFree` として成功 | `tollFree` として成功 |

`0800` で始まるフリーダイヤルにハイフンを入れる場合は `0800-123-4567` の形です。フリーダイヤルは国内表記に対応しています。

### `isKatakana(value: string): boolean`

全角カタカナ、空白、長音符、中黒で構成される空でない文字列を受け付けます。

```ts
isKatakana("タナカ") // true
isKatakana("タナカ タロウ") // true
isKatakana("たなか") // false
```

空白にはタブや改行も含まれ、空白や記号だけの入力も通ります。氏名のフリガナ欄には、カタカナを1文字以上求め、空白を半角・全角スペースに限る `isFurigana` を使ってください。失敗理由が必要な場合は `validateFurigana` を使えます。

```ts
isKatakana("タナカ\tタロウ") // true
isFurigana("タナカ\tタロウ") // false

isKatakana("　・ー") // true
isFurigana("　・ー") // false
```

### `isFurigana(value: string, options?: FuriganaOptions): boolean`

氏名欄向けに、全角カタカナを1文字以上含むことを確認します。長音符、中黒、半角・全角スペースも使えます。

```ts
isFurigana("タナカ タロウ")   // true
isFurigana("ジョー・ヤマダ") // true
isFurigana("　")            // false
isFurigana("タナカ\tタロウ") // false
isFurigana("カ\u3099", { normalization: "NFC" }) // true
```

### 理由付きのフリガナ判定 `validateFurigana`

`isFurigana` と同じ基準で氏名欄のフリガナを判定します。成功時は `{ ok: true }`、失敗時は `{ ok: false, reason }` を返します。TypeScript では `FuriganaResult` の `ok` で結果を絞り込めます。理由コードの型は `FuriganaFailureReason` です。

```ts
validateFurigana("タナカ タロウ") // { ok: true }
validateFurigana("")              // { ok: false, reason: "empty" }
validateFurigana("　・ー")        // { ok: false, reason: "missing_katakana" }
validateFurigana("ﾀﾅｶ")          // { ok: false, reason: "invalid_character" }
```

上から順に判定し、最初に該当した理由を返します。

| 理由コード | 条件 | 表示メッセージの例 |
| --- | --- | --- |
| `empty` | 空文字 | フリガナを入力してください。 |
| `invalid_character` | 許可されていない文字を含む | タナカ タロウ のように、全角カタカナで入力してください。 |
| `missing_katakana` | 許可された記号と空白だけで構成されている | 全角カタカナを1文字以上入力してください。 |

許可する文字は `ァ`〜`ヶ`、長音符 `ー`、中黒 `・`、半角・全角スペースです。`isFurigana` は同じ判定結果の `ok` を返します。

#### NFC で濁点・半濁点の表記ゆれを受け付ける

どちらの関数にも `FuriganaOptions` を渡せます。`normalization` の既定値は `"none"` です。`"NFC"` を指定すると、判定用の文字列だけを `String.prototype.normalize("NFC")` で合成し、同じ文字範囲で判定します。

```ts
validateFurigana("カ\u3099")
// { ok: false, reason: "invalid_character" }

validateFurigana("カ\u3099", { normalization: "NFC" })
// { ok: true }
```

| 入力 | `"none"` | `"NFC"` |
| --- | --- | --- |
| 合成済みの `ガ` | 成功 | 成功 |
| `カ\u3099`（カと結合濁点） | `invalid_character` | 成功 |
| `ハ\u309A`（ハと結合半濁点） | `invalid_character` | 成功 |
| `ｶﾞ`（半角カタカナ） | `invalid_character` | `invalid_character` |
| `ワ\u3099`（合成すると `ヷ`） | `invalid_character` | `invalid_character` |

### `isZenkaku(value: string, options?: ZenkakuOptions<boolean>): boolean`

空文字、または表示可能な半角 ASCII（半角スペース、英数字、記号を含む）が入った文字列に `false` を返します。`rejectHalfwidthKana: true` を指定すると半角カタカナも、`rejectControlCharacters: true` を指定するとタブや改行などの制御文字も弾きます。どちらの設定も既定値は `false` です。

```ts
isZenkaku("山田太郎") // true
isZenkaku("山田Taro") // false
isZenkaku("ﾀﾅｶ") // true
isZenkaku("ﾀﾅｶ", { rejectHalfwidthKana: true }) // false
isZenkaku("山田\t太郎", { rejectControlCharacters: true }) // false
```

両方の設定を有効にしても、絵文字や `rejectHalfwidthKana` の対象範囲（`U+FF66`〜`U+FF9F`）外の半角中黒 `･`（`U+FF65`）は通ります。入力欄で使える文字を限定する場合は、その欄で許可する文字の範囲を指定して判定してください。

```ts
const options = { rejectHalfwidthKana: true, rejectControlCharacters: true } as const

isZenkaku("🙂", options) // true
isZenkaku("･", options) // true
```

### 理由付きの判定 `validateZenkaku`

`isZenkaku` と同じ設定を使います。成功時は `{ ok: true }`、失敗時は `{ ok: false, reason }` を返します。戻り値の型は `ZenkakuResult`、理由コードの型は `ZenkakuFailureReason` です。`isZenkaku` はこの判定結果の `ok` を返します。

理由は上から順に判定します。

| 理由コード | 条件 | 表示メッセージの例 |
| --- | --- | --- |
| `empty` | 空文字 | 文字を入力してください。 |
| `printable_ascii` | 半角スペースを含む表示可能な ASCII（`U+0020`〜`U+007E`）がある | 半角英数字・記号・スペースを全角にしてください。 |
| `halfwidth_kana` | `rejectHalfwidthKana: true` で、半角カタカナ・長音符・濁点・半濁点（`U+FF66`〜`U+FF9F`）がある | カタカナを全角にしてください。 |
| `control_character` | `rejectControlCharacters: true` で、制御文字（`U+0000`〜`U+001F`、`U+007F`〜`U+009F`）がある | タブや改行などの制御文字を削除してください。 |

| 入力 | 既定の判定 | `rejectHalfwidthKana: true` |
| --- | --- | --- |
| `山田Taroﾀﾅｶ` | `printable_ascii` | `printable_ascii` |
| `ﾀﾅｶ`、`ｶﾞ`、`ｰ` | 成功 | `halfwidth_kana` |
| 全角スペース、`🙂`、半角中黒の `･` | 成功 | 成功 |

```ts
validateZenkaku("山田\n太郎", { rejectControlCharacters: true })
// { ok: false, reason: "control_character" }

validateZenkaku("山田Taro\n", { rejectControlCharacters: true })
// { ok: false, reason: "printable_ascii" }
```

型引数を省略した `ZenkakuOptions`、`ZenkakuResult`、`ZenkakuFailureReason` は、制御文字の拒否を無効にした場合の型です。有効にする設定を型注釈で指定する場合は `ZenkakuOptions<true>`、真偽値で切り替える場合は `ZenkakuOptions<boolean>` を使います。呼び出し時に設定を書くと、`validateZenkaku` はそこから戻り値の型を推論します。

#### 修正が必要な文字と位置を取得する

`validateZenkaku` に `includeInvalidCharacter: true` を指定すると、優先された理由に該当する最初の文字 `character` と、その位置 `index` を返します。`index` は入力の先頭を `0` とする UTF-16 インデックスです。成功時と空文字の失敗は、従来と同じ結果形式です。

```ts
validateZenkaku("🙂山田Taro", { includeInvalidCharacter: true })
// { ok: false, reason: "printable_ascii", index: 4, character: "T" }

function selectInvalidCharacter(input: HTMLInputElement | HTMLTextAreaElement) {
  const result = validateZenkaku(input.value, {
    includeInvalidCharacter: true,
    rejectControlCharacters: true,
  })
  if (!result.ok && result.reason !== "empty") {
    input.focus()
    input.setSelectionRange(result.index, result.index + result.character.length)
  }
}
```

位置を含める設定の型は `ZenkakuValidationOptions` です。`includeInvalidCharacter` を `true` として渡すと、文字由来の失敗では `index` と `character` をそのまま読めます。実行時に真偽値を切り替える場合は `"index" in result` で位置の有無を確認できます。設定を省略すると、従来の戻り値の型が推論されます。

## Works great with normalize-ja-input

全角数字・空白・ハイフンの表記ゆれを整える場合は、判定前に `normalize-ja-input` を使えます。フリガナの濁点・半濁点の合成には、フリガナ判定の `normalization: "NFC"` を指定できます。[正規化してから判定するデモ](https://fusaihanabi.github.io/ja-form-validators/#normalize)

```ts
import { normalizeJaInput } from "normalize-ja-input"
import { isStrictPhoneNumberJP } from "ja-form-validators"

const value = normalizeJaInput("０９０ー１２３４ー５６７８")

isStrictPhoneNumberJP(value)
// true
```

## Design policy

`ja-form-validators` は文字列の入力形式を判定します。正規化や入力中の整形には、用途に応じて関連ライブラリを組み合わせられます。

---

## Live Demo

- Demo → `https://fusaihanabi.github.io/ja-form-validators/`
- npm → `https://www.npmjs.com/package/ja-form-validators`
- GitHub → `https://github.com/fusaihanabi/ja-form-validators`
- Official → `https://dl.fusai-hanabi.com`

`npm run build` は配布用の JavaScript と型定義を生成し、デモが読み込む `docs/validators.js` と `docs/landline-metadata.js` を更新します。
ローカルでデモを確認する場合は、`docs/` を静的ファイルサーバーで配信してください。

## 関連ライブラリ

フォームでは、IME の変換が確定した値を正規化してから `ja-form-validators` で検証できます。入力補助や外部連携には、用途に応じて Fusai Hanabi OSS の各ライブラリを組み合わせられます。

| ライブラリ | 用途 | デモ |
| --- | --- | --- |
| [normalize-ja-input](https://github.com/fusaihanabi/normalize-ja-input) | 検証前に全角数字、空白、ハイフンなどの表記ゆれを正規化 | [ライブデモ](https://fusaihanabi.github.io/normalize-ja-input/) |
| [ja-ime-utils](https://github.com/fusaihanabi/ja-ime-utils) | 日本語 IME の変換状態を追跡し、確定時の Enter とフォーム送信を区別 | [ライブデモ](https://fusaihanabi.github.io/ja-ime-utils/) |
| [ja-input-mask](https://github.com/fusaihanabi/ja-input-mask) | 電話番号や郵便番号などを入力中に整形し、貼り付けやカーソル操作にも対応 | [ライブデモ](https://fusaihanabi.github.io/ja-input-mask/) |
| [ja-char-check](https://github.com/fusaihanabi/ja-char-check) | 保存や外部連携の前に、文字集合・文字コードの互換性やバイト数を検査 | [ライブデモ](https://fusaihanabi.github.io/ja-char-check/) |
| [tiny-ja-date](https://github.com/fusaihanabi/tiny-ja-date) | 日本語の日付表示や暦日・営業日の計算 | [ライブデモ](https://fusaihanabi.github.io/tiny-ja-date/) |
| [tiny-ja-money](https://github.com/fusaihanabi/tiny-ja-money) | 円単位の金額の読み取り・整形、消費税や按分の計算 | [ライブデモ](https://fusaihanabi.github.io/tiny-ja-money/) |
| [ja-zengin-utils](https://github.com/fusaihanabi/ja-zengin-utils) | 全銀カナや総合振込の120バイト固定長ファイルを処理 | [ライブデモ](https://fusaihanabi.github.io/ja-zengin-utils/) |

[Fusai Hanabi OSS 公式サイト](https://dl.fusai-hanabi.com/)

## 配布用ファイルの検証

`npm run check:package` を実行すると、ビルド後に `package.json` の `files` に指定されたものを一時的な利用側プロジェクトへ配置します。パッケージ名で判定 API を読み込み、TypeScript の型チェックと JavaScript の実行を確認します。npm 公開前の処理でもこの検証を実行します。

## 固定電話データの更新

固定電話の判定データは、[libphonenumber v9.0.43 の日本向けメタデータ](https://github.com/google/libphonenumber/blob/v9.0.43/resources/PhoneNumberMetadata.xml)（2026年11月4日版）から、固定電話の番号パターンと国内の区切り規則を抽出したものです。判定は同梱データだけで動作します。

更新する場合は、上流の対象タグから `PhoneNumberMetadata.xml` を取得し、タグ名とローカルの XML ファイルを指定して再生成します。その後、テストとビルドを実行し、生成データ、デモ用ファイル、この節の出典と版を更新します。

```sh
node scripts/update-landline-metadata.mjs v9.0.43 ./PhoneNumberMetadata.xml
npm test
npm run build
```

---

## License

ライブラリ本体は [MIT](LICENSE) です。同梱する固定電話データには [Apache License 2.0](docs/LICENSE-libphonenumber.txt) が適用されます。

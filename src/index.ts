import { landlineAreaCodeRules, landlineNumberPattern } from "./landline-metadata.js"

export type PostalCodeFailureReason =
  | "empty"
  | "invalid_character"
  | "invalid_length"
  | "invalid_separator"

export interface PostalCodeValidationOptions<IncludeDetails extends boolean = boolean> {
  includeDetails?: IncludeDetails
}

export type PostalCodeResult<IncludeDetails extends boolean = false> =
  | { ok: true }
  | (IncludeDetails extends true
    ? { ok: false; reason: "empty" }
      | { ok: false; reason: "invalid_length"; digitCount: number }
      | { ok: false; reason: "invalid_character" | "invalid_separator"; index: number; character: string }
    : { ok: false; reason: PostalCodeFailureReason })

export function validatePostalCodeJP(
  value: string,
  options: PostalCodeValidationOptions & { includeDetails: true },
): PostalCodeResult<true>
export function validatePostalCodeJP(
  value: string,
  options: PostalCodeValidationOptions<false> | undefined,
): PostalCodeResult
export function validatePostalCodeJP(
  value: string,
  options: PostalCodeValidationOptions | undefined,
): PostalCodeResult<boolean>
export function validatePostalCodeJP(value: string): PostalCodeResult
export function validatePostalCodeJP(
  value: string,
  { includeDetails = false }: PostalCodeValidationOptions = {},
): PostalCodeResult<boolean> {
  if (value === "") return { ok: false, reason: "empty" }

  const invalidCharacter = /[^0-9-]/u.exec(value)
  if (invalidCharacter) {
    return includeDetails
      ? { ok: false, reason: "invalid_character", index: invalidCharacter.index, character: invalidCharacter[0] }
      : { ok: false, reason: "invalid_character" }
  }

  if (!/^(?:-*[0-9]){7}-*$/.test(value)) {
    return includeDetails
      ? { ok: false, reason: "invalid_length", digitCount: value.replace(/-/g, "").length }
      : { ok: false, reason: "invalid_length" }
  }

  if (!/^\d{3}-?\d{4}$/.test(value)) {
    if (!includeDetails) return { ok: false, reason: "invalid_separator" }

    const firstHyphen = value.indexOf("-")
    const index = firstHyphen === 3 ? value.indexOf("-", firstHyphen + 1) : firstHyphen
    return { ok: false, reason: "invalid_separator", index, character: "-" }
  }

  return { ok: true }
}

export function isPostalCodeJP(value: string): boolean {
  return validatePostalCodeJP(value).ok
}

// MIC Notice No. 441 of 2024 excludes 060 numbers whose fourth digit is 0.
const mobilePhonePrefix = "(?:060(?=-?[1-9])|070|080|090)"
const mobilePhonePattern = new RegExp(String.raw`^${mobilePhonePrefix}-?\d{4}-?\d{4}$`)
const strictMobilePhonePattern = new RegExp(String.raw`^${mobilePhonePrefix}(-?)\d{4}\1\d{4}$`)

export function isMobilePhoneJP(value: string): boolean {
  return mobilePhonePattern.test(value)
}

export function isPhoneNumberJP(value: string): boolean {
  return /^(0\d{1,4}-?\d{1,4}-?\d{4}|0\d{9,10})$/.test(value)
}

export function isLandlinePhoneJP(value: string): boolean {
  const match = /^(0\d{1,4})(-?)(\d{1,4})\2(\d{4})$/.exec(value)
  if (!match) return false

  const [, area, separator, exchange, subscriber] = match
  const nationalNumber = area.slice(1) + exchange + subscriber
  if (!landlineNumberPattern.test(nationalNumber)) return false

  const rule = landlineAreaCodeRules.find(([leadingDigits]) => leadingDigits.test(nationalNumber))
  return rule !== undefined && (separator === "" || area.length === rule[1])
}

export type PhoneNumberKind = "landline" | "mobile" | "ip" | "tollFree"
export type PhoneNumberFormat = "domestic" | "international" | "either"
export type PhoneNumberKindMatching = "compatible" | "specific"

export interface StrictPhoneNumberOptions {
  kinds?: readonly PhoneNumberKind[]
  format?: PhoneNumberFormat
  kindMatching?: PhoneNumberKindMatching
}

export interface StrictPhoneNumberValidationOptions<IncludeDetails extends boolean = boolean>
  extends StrictPhoneNumberOptions {
  includeDetails?: IncludeDetails
}

export interface StrictPhoneNumberSuggestionOptions extends StrictPhoneNumberValidationOptions {
  includeSuggestion: boolean
}

export type StrictPhoneNumberFailureReason =
  | "empty"
  | "invalid_format"
  | "kind_not_allowed"
  | "format_not_allowed"

export type StrictPhoneNumberFormatDetail = "domestic_trunk_prefix" | "partial_separator"

export type StrictPhoneNumberResult<IncludeDetails extends boolean = false> =
  | { ok: true; kind: PhoneNumberKind; format: Exclude<PhoneNumberFormat, "either"> }
  | (true extends IncludeDetails
    ? { ok: false; reason: "invalid_format"; detail?: StrictPhoneNumberFormatDetail }
      | { ok: false; reason: Exclude<StrictPhoneNumberFailureReason, "invalid_format"> }
    : { ok: false; reason: StrictPhoneNumberFailureReason })

type StrictPhoneNumberInvalidFormat = Extract<StrictPhoneNumberResult<true>, { reason: "invalid_format" }>

export type StrictPhoneNumberSuggestionResult =
  | Exclude<StrictPhoneNumberResult<true>, StrictPhoneNumberInvalidFormat>
  | (StrictPhoneNumberInvalidFormat & { suggestion?: string })

const strictPhoneValidators: Record<PhoneNumberKind, (value: string) => boolean> = {
  landline: isLandlinePhoneJP,
  mobile: (value) => strictMobilePhonePattern.test(value),
  ip: (value) => /^050(-?)\d{4}\1\d{4}$/.test(value),
  tollFree: (value) =>
    /^0120(-?)\d{3}\1\d{3}$/.test(value) || /^0800(-?)\d{3}\1\d{4}$/.test(value),
}
// Unhyphenated 0800 numbers can match both domestic formats. Prefer the longer prefix.
const defaultPhoneNumberKinds: readonly PhoneNumberKind[] = ["tollFree", "mobile", "ip"]
const domesticPhoneNumberKinds: readonly PhoneNumberKind[] = [...defaultPhoneNumberKinds, "landline"]
const internationalPhoneNumberKinds: readonly PhoneNumberKind[] = ["mobile", "landline"]

function toDomesticPhoneNumber(value: string): string | undefined {
  // Require the same separator after +81 and between the national groups.
  const match = /^\+81(-?)([1-9]\d{0,3})\1(\d{1,4})\1(\d{4})$/.exec(value)
  if (!match) return undefined

  const [, separator, area, exchange, subscriber] = match
  return ["0" + area, exchange, subscriber].join(separator)
}

function matchingPhoneNumberKinds(
  domesticNumber: string,
  possibleKinds: readonly PhoneNumberKind[],
  kindMatching: PhoneNumberKindMatching,
): PhoneNumberKind[] {
  if (kindMatching === "specific") {
    const digits = domesticNumber.replace(/-/g, "")
    const kind = domesticPhoneNumberKinds.find((candidate) => strictPhoneValidators[candidate](digits))
    if (kind === undefined || !possibleKinds.includes(kind) || !strictPhoneValidators[kind](domesticNumber)) {
      return []
    }
    return [kind]
  }

  return possibleKinds.filter((kind) => strictPhoneValidators[kind](domesticNumber))
}

function checkStrictPhoneNumber(
  value: string,
  {
    kinds = defaultPhoneNumberKinds,
    format = "domestic",
    kindMatching = "specific",
  }: StrictPhoneNumberOptions = {},
): StrictPhoneNumberResult {
  if (value === "") return { ok: false, reason: "empty" }

  const inputFormat = value.startsWith("+") ? "international" : "domestic"
  const domesticNumber = inputFormat === "international" ? toDomesticPhoneNumber(value) : value
  if (domesticNumber === undefined) return { ok: false, reason: "invalid_format" }

  const possibleKinds =
    inputFormat === "international" ? internationalPhoneNumberKinds : domesticPhoneNumberKinds
  const matchingKinds = matchingPhoneNumberKinds(domesticNumber, possibleKinds, kindMatching)
  if (matchingKinds.length === 0) return { ok: false, reason: "invalid_format" }

  const kind = matchingKinds.find((candidate) => kinds.includes(candidate))
  if (kind === undefined) return { ok: false, reason: "kind_not_allowed" }
  if (format !== "either" && format !== inputFormat) return { ok: false, reason: "format_not_allowed" }

  return { ok: true, kind, format: inputFormat }
}

function* completePhoneSeparators(value: string, options: StrictPhoneNumberOptions): Generator<string, void> {
  if (!/^\+?\d+(?:-\d+)+$/.test(value)) return

  const international = value.startsWith("+")
  const groups = value.split("-")
  if (groups.length >= (international ? 4 : 3)) return

  const unhyphenated = groups.join("")
  if (!checkStrictPhoneNumber(unhyphenated, options).ok) return

  const existingSeparators: number[] = []
  let offset = 0
  for (const group of groups.slice(0, -1)) {
    offset += group.length
    existingSeparators.push(offset)
  }

  const countryCodeEnd = international ? "+81".length : 0
  const countryCode = international ? "+81-" : ""
  const areaLengths = international ? [1, 2, 3, 4] : [2, 3, 4, 5]
  // Try the group sizes supported by the validators, preserving every supplied hyphen.
  const subscriberLengths = international ? [4] : [3, 4]
  for (const areaLength of areaLengths) {
    const areaEnd = countryCodeEnd + areaLength
    for (const subscriberLength of subscriberLengths) {
      const exchangeEnd = unhyphenated.length - subscriberLength
      const separators = international ? [countryCodeEnd, areaEnd, exchangeEnd] : [areaEnd, exchangeEnd]
      if (!existingSeparators.every((position) => separators.includes(position))) continue

      const candidate = countryCode + [
        unhyphenated.slice(countryCodeEnd, areaEnd),
        unhyphenated.slice(areaEnd, exchangeEnd),
        unhyphenated.slice(exchangeEnd),
      ].join("-")
      if (checkStrictPhoneNumber(candidate, options).ok) yield candidate
    }
  }
}

function strictPhoneNumberCorrection(
  value: string,
  options: StrictPhoneNumberOptions,
  includeSuggestion: boolean,
): { detail: StrictPhoneNumberFormatDetail; suggestion?: string } | undefined {
  const withoutTrunkPrefix = value.replace(/^(\+81-?)0/, "$1")
  if (withoutTrunkPrefix !== value && checkStrictPhoneNumber(withoutTrunkPrefix, options).ok) {
    return includeSuggestion
      ? { detail: "domestic_trunk_prefix", suggestion: withoutTrunkPrefix }
      : { detail: "domestic_trunk_prefix" }
  }

  const candidates = completePhoneSeparators(value, options)
  const first = candidates.next()
  if (first.done) return undefined
  if (includeSuggestion && candidates.next().done) {
    return { detail: "partial_separator", suggestion: first.value }
  }
  return { detail: "partial_separator" }
}

export function validateStrictPhoneNumberJP(
  value: string,
  options: StrictPhoneNumberSuggestionOptions,
): StrictPhoneNumberSuggestionResult
export function validateStrictPhoneNumberJP<IncludeDetails extends boolean = false>(
  value: string,
  options?: StrictPhoneNumberValidationOptions<IncludeDetails>,
): StrictPhoneNumberResult<IncludeDetails>
export function validateStrictPhoneNumberJP(
  value: string,
  options?: StrictPhoneNumberOptions,
): StrictPhoneNumberResult
export function validateStrictPhoneNumberJP(
  value: string,
  options: Partial<StrictPhoneNumberSuggestionOptions> = {},
): StrictPhoneNumberSuggestionResult {
  const result = checkStrictPhoneNumber(value, options)
  const includeSuggestion = options.includeSuggestion === true
  if ((!options.includeDetails && !includeSuggestion) || result.ok || result.reason !== "invalid_format") return result

  const correction = strictPhoneNumberCorrection(value, options, includeSuggestion)
  return correction ? { ...result, ...correction } : result
}

export function isStrictPhoneNumberJP(
  value: string,
  options: StrictPhoneNumberOptions = {},
): boolean {
  return checkStrictPhoneNumber(value, options).ok
}

export function isKatakana(value: string): boolean {
  return /^[ァ-ヶー・\s　]+$/.test(value)
}

export interface FuriganaOptions {
  normalization?: "none" | "NFC"
}

export type FuriganaFailureReason = "empty" | "invalid_character" | "missing_katakana"

export type FuriganaResult =
  | { ok: true }
  | { ok: false; reason: FuriganaFailureReason }

export function validateFurigana(
  value: string,
  { normalization = "none" }: FuriganaOptions = {},
): FuriganaResult {
  const text = normalization === "NFC" ? value.normalize("NFC") : value
  if (text === "") return { ok: false, reason: "empty" }
  if (!/^[ァ-ヶー・ 　]+$/.test(text)) return { ok: false, reason: "invalid_character" }
  if (!/[ァ-ヶ]/.test(text)) return { ok: false, reason: "missing_katakana" }
  return { ok: true }
}

export function isFurigana(value: string, options?: FuriganaOptions): boolean {
  return validateFurigana(value, options).ok
}

export interface ZenkakuOptions<RejectControlCharacters extends boolean = false> {
  rejectHalfwidthKana?: boolean
  rejectControlCharacters?: RejectControlCharacters
}

export interface ZenkakuValidationOptions<RejectControlCharacters extends boolean = false>
  extends ZenkakuOptions<RejectControlCharacters> {
  includeInvalidCharacter?: boolean
}

export type ZenkakuFailureReason<RejectControlCharacters extends boolean = false> =
  | "empty"
  | "printable_ascii"
  | "halfwidth_kana"
  | (true extends RejectControlCharacters ? "control_character" : never)

export type ZenkakuResult<
  RejectControlCharacters extends boolean = false,
  IncludeInvalidCharacter extends boolean = false,
> =
  | { ok: true }
  | (IncludeInvalidCharacter extends true
    ? { ok: false; reason: "empty" }
      | {
        ok: false
        reason: Exclude<ZenkakuFailureReason<RejectControlCharacters>, "empty">
        index: number
        character: string
      }
    : { ok: false; reason: ZenkakuFailureReason<RejectControlCharacters> })

function zenkakuCharacterFailure(
  reason: Exclude<ZenkakuFailureReason<boolean>, "empty">,
  match: RegExpExecArray,
  includeInvalidCharacter: boolean,
): ZenkakuResult<boolean, boolean> {
  return includeInvalidCharacter
    ? { ok: false, reason, index: match.index, character: match[0] }
    : { ok: false, reason }
}

export function validateZenkaku<RejectControlCharacters extends boolean = false>(
  value: string,
  options: ZenkakuValidationOptions<RejectControlCharacters> & { includeInvalidCharacter: true },
): ZenkakuResult<RejectControlCharacters, true>
export function validateZenkaku<RejectControlCharacters extends boolean = false>(
  value: string,
  options?: ZenkakuValidationOptions<RejectControlCharacters> & { includeInvalidCharacter?: false },
): ZenkakuResult<RejectControlCharacters>
export function validateZenkaku<RejectControlCharacters extends boolean = false>(
  value: string,
  options?: ZenkakuValidationOptions<RejectControlCharacters>,
): ZenkakuResult<RejectControlCharacters, boolean>
// Keep the default result type for existing consumers of ReturnType<typeof validateZenkaku>.
export function validateZenkaku(value: string, options?: ZenkakuOptions): ZenkakuResult
export function validateZenkaku(
  value: string,
  {
    rejectHalfwidthKana = false,
    rejectControlCharacters = false,
    includeInvalidCharacter = false,
  }: ZenkakuValidationOptions<boolean> = {},
): ZenkakuResult<boolean, boolean> {
  if (value.length === 0) return { ok: false, reason: "empty" }
  const ascii = /[ -~]/.exec(value)
  if (ascii) return zenkakuCharacterFailure("printable_ascii", ascii, includeInvalidCharacter)

  const kana = rejectHalfwidthKana ? /[\uFF66-\uFF9F]/.exec(value) : null
  if (kana) return zenkakuCharacterFailure("halfwidth_kana", kana, includeInvalidCharacter)

  const control = rejectControlCharacters ? /[\u0000-\u001F\u007F-\u009F]/.exec(value) : null
  if (control) return zenkakuCharacterFailure("control_character", control, includeInvalidCharacter)

  return { ok: true }
}

export function isZenkaku(value: string, options?: ZenkakuOptions<boolean>): boolean {
  return validateZenkaku(value, options).ok
}

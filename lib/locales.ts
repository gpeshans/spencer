/**
 * The number and date formats a household can pick, as BCP 47 tags. Only ones
 * that Chrome, Safari and Node write the same, so that a page doesn't change once
 * the browser takes over from the server. That leaves out Macedonian, Albanian and
 * Icelandic (Chrome has no data for them) and the English of Germany or Australia.
 */
export const LOCALE_GROUPS = [
  {
    label: 'Months in English',
    locales: [
      { value: 'en-GB', label: '123,456.50 and 22 December' },
      { value: 'en-US', label: '123,456.50 and December 22' },
      { value: 'en-CA', label: '123,456.50 and December 22, or 2026-12-22' },
      { value: 'en-IN', label: '1,23,456.50 and 22 December' },
      { value: 'en-AT', label: '123.456,50 and 22 December' },
      { value: 'en-ZA', label: '123 456,50 and 22 December' },
      { value: 'en-CH', label: '123’456.50 and 22 December' },
    ],
  },
  {
    label: 'Months in another language',
    locales: [
      { value: 'id-ID', label: 'Bahasa Indonesia: 123.456,50 and 22 Desember' },
      { value: 'ms-MY', label: 'Bahasa Melayu: 123,456.50 and 22 Disember' },
      { value: 'cs-CZ', label: 'Čeština: 123 456,50 and 22. prosince' },
      { value: 'da-DK', label: 'Dansk: 123.456,50 and 22. december' },
      { value: 'de-DE', label: 'Deutsch: 123.456,50 and 22. Dezember' },
      { value: 'de-CH', label: 'Deutsch (Schweiz): 123’456.50 and 22. Dezember' },
      { value: 'et-EE', label: 'Eesti: 123 456,50 and 22. detsember' },
      { value: 'es-AR', label: 'Español (Argentina): 123.456,50 and 22 de diciembre' },
      { value: 'es-ES', label: 'Español (España): 123.456,50 and 22 de diciembre' },
      { value: 'es-MX', label: 'Español (México): 123,456.50 and 22 de diciembre' },
      { value: 'fr-FR', label: 'Français: 123 456,50 and 22 décembre' },
      { value: 'fr-CA', label: 'Français (Canada): 123 456,50 and 22 décembre' },
      { value: 'hr-HR', label: 'Hrvatski: 123.456,50 and 22. prosinca' },
      { value: 'it-IT', label: 'Italiano: 123.456,50 and 22 dicembre' },
      { value: 'lv-LV', label: 'Latviešu: 123 456,50 and 22. decembris' },
      { value: 'lt-LT', label: 'Lietuvių: 123 456,50 and gruodžio 22 d.' },
      { value: 'hu-HU', label: 'Magyar: 123 456,50 and december 22.' },
      { value: 'nl-NL', label: 'Nederlands: 123.456,50 and 22 december' },
      { value: 'nb-NO', label: 'Norsk: 123 456,50 and 22. desember' },
      { value: 'pl-PL', label: 'Polski: 123 456,50 and 22 grudnia' },
      { value: 'pt-BR', label: 'Português (Brasil): 123.456,50 and 22 de dezembro' },
      { value: 'pt-PT', label: 'Português (Portugal): 123 456,50 and 22 de dezembro' },
      { value: 'ro-RO', label: 'Română: 123.456,50 and 22 decembrie' },
      { value: 'sk-SK', label: 'Slovenčina: 123 456,50 and 22. decembra' },
      { value: 'sl-SI', label: 'Slovenščina: 123.456,50 and 22. december' },
      { value: 'sr-ME', label: 'Srpski: 123.456,50 and 22. decembar' },
      { value: 'fi-FI', label: 'Suomi: 123 456,50 and 22. joulukuuta' },
      { value: 'sv-SE', label: 'Svenska: 123 456,50 and 22 december' },
      { value: 'vi-VN', label: 'Tiếng Việt: 123.456,50 and 22 tháng 12' },
      { value: 'tr-TR', label: 'Türkçe: 123.456,50 and 22 Aralık' },
      { value: 'el-GR', label: 'Ελληνικά: 123.456,50 and 22 Δεκεμβρίου' },
      { value: 'bg-BG', label: 'Български: 123 456,50 and 22 декември' },
      { value: 'ru-RU', label: 'Русский: 123 456,50 and 22 декабря' },
      { value: 'sr-RS', label: 'Српски: 123.456,50 and 22. децембар' },
      { value: 'uk-UA', label: 'Українська: 123 456,50 and 22 грудня' },
      { value: 'hi-IN', label: 'हिन्दी: 1,23,456.50 and 22 दिसंबर' },
      { value: 'ko-KR', label: '한국어: 123,456.50 and 12월 22일' },
      { value: 'ja-JP', label: '日本語: 123,456.50 and 12月22日' },
      { value: 'zh-CN', label: '简体中文: 123,456.50 and 12月22日' },
      { value: 'zh-TW', label: '繁體中文: 123,456.50 and 12月22日' },
    ],
  },
] as const;

export const LOCALES = LOCALE_GROUPS.flatMap(({ locales }) => locales.map(({ value }): string => value));

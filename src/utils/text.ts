/**
 * Русские склонения счётчиков: 1 файл, 2 файла, 5 файлов.
 */
export function pluralize(
  count: number,
  one: string,
  few: string,
  many: string
): string {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

/**
 * HTML из редактора -> простой текст.
 *
 * Нужен для коротких превью: теги не должны попадать в аннотацию.
 * Использует DOMParser, поэтому не выполняет скрипты и не грузит ресурсы.
 */
export function htmlToPlainText(markup: string): string {
  if (!markup) return "";
  const parsed = new DOMParser().parseFromString(markup, "text/html");
  return (parsed.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

/**
 * Короткая аннотация из HTML: обрезает по границе слова и добавляет многоточие.
 */
export function htmlExcerpt(markup: string, maxLength = 320): string {
  const text = htmlToPlainText(markup);
  if (text.length <= maxLength) return text;

  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  const trimmed = lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${trimmed.replace(/[.,;:!?—-]+$/, "")}…`;
}

/** Optional privacy step: hide emails and phone numbers before analysis. */
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE = /(?<![\w])(?:\+?\d{1,3}[\s-]?)?(?:\d[\s-]?){9,11}\d(?![\w])/g;

export function maskContacts(text: string): { text: string; masked: number } {
  let masked = 0;
  const out = text
    .replace(EMAIL, () => {
      masked++;
      return "[email]";
    })
    .replace(PHONE, () => {
      masked++;
      return "[phone]";
    });
  return { text: out, masked };
}

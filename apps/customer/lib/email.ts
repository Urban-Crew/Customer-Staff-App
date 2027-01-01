// Dot-separated local parts and DNS labels, with no leading or trailing hyphens in labels.
const EMAIL_PATTERN =
  /^(?=.{1,254}$)(?=[^@]{1,64}@)(?!\.)(?!.*\.\.)(?!.*\.@)[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function isValidEmail(value: string) {
  return EMAIL_PATTERN.test(value.trim());
}

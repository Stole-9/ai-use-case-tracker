export const MIN_PASSWORD_LENGTH = 6;

export function isValidEmail(value) {
  return /^\S+@\S+\.\S+$/.test(value);
}

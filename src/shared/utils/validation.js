/**
 * Shared form validation utilities across Auth, Profiles, and CRUD forms.
 */

export const EMAIL_PATTERN =
  /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i;

export function isValidEmail(email) {
  return EMAIL_PATTERN.test(String(email || "").trim());
}

export function sanitizeTenDigitPhone(value) {
  return String(value || "").replace(/\D/g, "").slice(0, 10);
}

export function isValidTenDigitPhone(phone) {
  return /^\d{10}$/.test(String(phone || "").trim());
}

export function isValidContactPhone(phone) {
  const trimmed = String(phone || "").trim();
  return !trimmed || /^[+\d][\d\s().-]{6,19}$/.test(trimmed);
}

export function validatePassword(password, minLength = 6) {
  const value = String(password || "");
  if (!value) return "Password is required.";
  if (value.length < minLength) {
    return `Password must be at least ${minLength} characters.`;
  }
  return "";
}

export function validateTempRange(minTemp, maxTemp) {
  const min = Number(minTemp);
  const max = Number(maxTemp);
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return "Enter valid numeric minimum and maximum temperatures.";
  }
  if (min >= max) {
    return "Minimum temperature must be less than maximum temperature.";
  }
  return "";
}

export function validateFullName(name, minLength = 2) {
  const clean = String(name || "").trim();
  if (!clean || clean.length < minLength) {
    return `Full name is required (min ${minLength} characters).`;
  }
  return "";
}

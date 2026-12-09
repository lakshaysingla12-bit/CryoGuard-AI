const LEGAL_SUFFIXES = new Set([
  "co", "company", "corp", "corporation", "inc", "incorporated",
  "limited", "llc", "llp", "ltd", "pvt", "private",
]);

export function normalizeOrganizationName(name) {
  return String(name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((word) => word && !LEGAL_SUFFIXES.has(word))
    .join(" ");
}

export function getOrganizationEmailPrefix(name) {
  const words = normalizeOrganizationName(name).split(/\s+/).filter(Boolean);
  const prefix = (words.length > 1 ? words.map((word) => word[0]).join("") : (words[0] || "").slice(0, 4))
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
  return prefix;
}

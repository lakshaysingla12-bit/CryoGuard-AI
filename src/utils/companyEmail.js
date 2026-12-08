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

export function makeAccountEmail(organizationName, city) {
  const normalizedName = normalizeOrganizationName(organizationName);
  if (!normalizedName) return "";

  const words = normalizedName.split(" ");
  const acronym = (words.length > 1
    ? words.map((word) => word[0]).join("")
    : words[0].slice(0, 4)
  ).slice(0, 6);
  const cityWords = String(city || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) || [];
  const cityCode = cityWords.length > 1
    ? cityWords.map((word) => word[0]).join("").slice(0, 3)
    : (cityWords[0] || "loc").slice(0, 3);

  return `${cityCode}-${acronym}1@cryoguard.demo`;
}

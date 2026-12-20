function parseUserCount(html) {
  const source = String(html || "")
    .replace(/&nbsp;/g, " ")
    .replace(/&#44;/g, ",");
  const patterns = [
    // The store can render the count and label in separate sibling spans.
    /<span\b[^>]*>\s*(\d[\d,]*)\s*<\/span>\s*<span\b[^>]*>\s*users?\s*<\/span>/i,
    /"userCount"\s*:\s*"?(\d[\d,]*)"?/i,
    /"users"\s*:\s*"?(\d[\d,]*)"?/i,
    /(\d[\d,]*)\s+users?\b/i,
  ];

  for (const pattern of patterns) {
    const match = source.match(pattern);
    if (match) {
      const count = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(count) && count >= 0) {
        return count;
      }
    }
  }

  throw new Error("Could not find Chrome Web Store user count in page HTML.");
}

module.exports = parseUserCount;

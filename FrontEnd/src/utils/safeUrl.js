/** Returns the URL only when it is an absolute http(s) link (blocks javascript:/data:). */
export const safeHttpUrl = (value) => {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return /^https?:\/\/[^\s]+$/i.test(trimmed) ? trimmed : "";
};

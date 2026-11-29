export function getLawyerInitials(name: string): string {
  const parts = name
    .replace(/^adv\.?\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatAdvocateDisplayName(name: string): string {
  return /^adv\.?\s/i.test(name.trim()) ? name.trim() : `Adv. ${name.trim()}`;
}

export function formatTabularDate(isoOrDate: string): string {
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return isoOrDate;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

/** Performs a full document navigation after auth cookie changes so Next 16 RSC caches never serve stale shells. */
export function navigateAfterSessionChange(path: string): void {
  window.location.assign(path);
}

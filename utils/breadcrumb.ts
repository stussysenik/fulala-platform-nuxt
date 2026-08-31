// ============================================================================
// Breadcrumb builder — turns the current route into clickable segments.
// ============================================================================

export interface BreadcrumbSegment {
  label: string;
  to: string;
  isCurrent: boolean;
}

/**
 * Build breadcrumb segments from a path given a label resolver.
 * @param path  e.g. "/admin/displays/compose/tv-specials"
 * @param labelFor  function that maps a cumulative path to a display label
 */
export function buildBreadcrumbs(
  path: string,
  labelFor: (cumulativePath: string, segment: string, index: number) => string,
): BreadcrumbSegment[] {
  const parts = path.split("/").filter(Boolean);
  const segments: BreadcrumbSegment[] = [];
  let cumulative = "";

  for (let i = 0; i < parts.length; i++) {
    cumulative += "/" + parts[i];
    const isCurrent = i === parts.length - 1;
    segments.push({
      label: labelFor(cumulative, parts[i], i),
      to: cumulative,
      isCurrent,
    });
  }

  return segments;
}

/**
 * Default label resolver: strips dashes, capitalizes, handles admin prefix.
 * Routes unknown segments through i18n-style key guess.
 */
export function defaultLabelResolver(cumulativePath: string, segment: string): string {
  // First segment after /admin — try i18n key pattern
  const adminMatch = cumulativePath.match(/^\/admin(\/[^/]+)?$/);
  if (adminMatch && !adminMatch[1]) return "Admin";

  // Clean up the segment label
  if (segment.startsWith("tv-")) return segment; // keep tv- slugs as-is
  if (/^tv-/.test(segment)) return segment;

  // Generic: capitalize, replace dashes
  return segment
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Figma URL parser utility (§9.3 — `figmaFileUrl` → `figmaFileKey`).
 *
 * Figma file URLs come in several shapes:
 *   https://www.figma.com/file/abc123/My-Design
 *   https://www.figma.com/design/abc123/My-Design
 *   https://www.figma.com/file/abc123/My-Design?node-id=1:2
 *
 * The file key is always the path segment immediately after `/file/` or
 * `/design/`. This function extracts it and validates the format.
 */

/** Regex matching the file key segment in a Figma URL. */
const FIGMA_URL_RE = /figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/;

/**
 * Parse a Figma file key from a full Figma URL or a bare key.
 *
 * @param urlOrKey  A Figma URL (https://www.figma.com/file/abc123/...) or a
 *                  bare file key string.
 * @returns         The extracted file key.
 * @throws          HttpError(400) if the input is not a valid Figma URL or key.
 */
export function parseFigmaFileKey(urlOrKey: string): string {
  const input = urlOrKey.trim();
  if (!input) throw new Error('Figma URL or file key is required');

  // Bare key — alphanumeric, no slashes
  if (/^[a-zA-Z0-9]+$/.test(input)) return input;

  const match = input.match(FIGMA_URL_RE);
  if (match) return match[1]!;

  throw new Error(`Could not parse Figma file key from URL: ${urlOrKey}`);
}

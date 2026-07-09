/**
 * Typed exit-code error hierarchy for the DesignBridge CLI.
 *
 * The `run()` wrapper in index.ts catches these classes and maps
 * them to the corresponding process exit codes so that CI and
 * automation tooling can distinguish failure modes without
 * parsing stderr.
 *
 *   Exit 0 — success
 *   Exit 1 — general / unknown error (plain Error)
 *   Exit 2 — authentication required
 *   Exit 3 — Figma API error
 *   Exit 4 — rate limit hit
 *   Exit 5 — network error
 */

/**
 * Base class for CLI errors that carry a known exit code.
 * All concrete errors inherit from this.
 */
export class CliError extends Error {
  public readonly exitCode: number;

  constructor(message: string, exitCode: number) {
    super(message);
    this.name = this.constructor.name;
    this.exitCode = exitCode;
  }
}

/** Exit 2 — user is not authenticated or the token is expired. */
export class AuthError extends CliError {
  constructor(message = 'Kimlik doğrulama gerekli. `designbridge login` ile giriş yapın.') {
    super(message, 2);
  }
}

/** Exit 3 — the Figma API returned an error (non-2xx, non-429). */
export class FigmaApiError extends CliError {
  constructor(message = 'Figma API hatası') {
    super(message, 3);
  }
}

/** Exit 4 — Figma or Core API rate limit exceeded. */
export class RateLimitError extends CliError {
  constructor(message = 'Rate limit aşıldı. Lütfen daha sonra tekrar deneyin.') {
    super(message, 4);
  }
}

/** Exit 5 — network connectivity problem (DNS, TCP, timeout). */
export class NetworkError extends CliError {
  constructor(message = 'Ağ bağlantısı hatası. İnternet bağlantınızı kontrol edin.') {
    super(message, 5);
  }
}

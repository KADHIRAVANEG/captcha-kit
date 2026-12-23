# Changelog

## 0.2.0 (unreleased)

### Breaking changes

- Require atomic ChallengeStore.consume() and consume all submitted tokens once.
- Remove initialRotation from rotate client payloads.
- Reject at the exact expiry deadline and validate generation configuration at runtime.
- Support Node.js 22.12+, 24.x, and 26.x; publish coordinated exact internal dependency versions.

### Added

- Redis 6.2+ challenge storage with GETDEL, physical TTLs, and an atomic shared sliding-window limiter.
- Framework-independent browser controls for all seven implemented challenges, keyboard support, loading/error/expiry states, and a screen-reader-readable math alternative.
- A local protected-form demo with session-bound tokens, same-origin JSON endpoints, bounded requests, and validation before the protected action.
- Real Redis concurrency tests, endpoint tests, keyboard/mobile/axe browser checks, clean package installation, and release artifacts.

### Fixed

- Direct answer disclosure in rotate challenges and concurrent token replay.
- Malformed submissions throwing during validation and unbounded generation options.
- Native sharp bundling breaking ESM imports and undeclared image-package runtime dependencies.
- Inaccurate installation examples and premature behavioral/accessibility/resistance claims.

# Commercial readiness

The standard export runs without ads, analytics, trackers, accounts or payments. Search engine verification can use the two optional metadata tokens in `.env.example`. Verification tags are separate from analytics.

The guide-only `AdSlot` accepts a configured HTTPS frame URL. It reserves space and requests the frame only after the visitor allows optional ads. The visitor can revoke that choice from the same control. The frame is sandboxed, has no same-origin privileges, and receives no referrer. Converter pages do not mount the frame. Leave the URL empty for the standard build.

Provider code, publisher identities, and advertisements have yet to be configured or approved. Direct AdSense integration has not been verified. An operator considering ads should verify the provider’s eligibility and placement requirements, select an appropriate consent setup, update the draft policies, and test an approved frame in a separate environment. If the frame is deliberately configured, allow only its exact origin with the host’s `frame-src` policy.

For future analytics, use consent-gated events with an allowlist of tool identifiers and event names such as opened, started, completed, failed, and downloaded. Exclude filenames, file bytes, document text, image data, size values that can identify a file, and raw error messages. Avoid injecting analytics scripts into the file-processing context. Affiliate links should be clearly identified. Premium features can remain separate from the free processing paths until there is a defined reason to add an account or payment service.

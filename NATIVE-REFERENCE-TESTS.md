# Shared behavior contract (PWA / SwiftUI)

`tests/reference-contract-v1.json` contains synthetic, portable scenarios. Do not fork expected results by platform. The JS unit tests execute the FK-71 and neutral recommendation cases; the browser suite covers both concurrent undo reproductions and fresh emergency downloads. SwiftUI must implement the same contract with its real persistence and export layer, not merely compare mock outputs. The recommendation fixture is a first invariant, not full algorithm parity; later add deterministic scored examples with frozen catalog, dates and weights. No personal data or production assets are needed.

For conflicting general undo actions, reject the complete inverse instead of overwriting newer edits. Individual listening-event undo restores the exact event ID and increments the current total once; a later rating stays authoritative. An older rating is restored only if the last deletion cleared it and the deletion revision is unchanged.

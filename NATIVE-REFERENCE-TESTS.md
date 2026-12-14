# Shared behavior contract (PWA / SwiftUI)

`tests/reference-contract-v1.json` contains synthetic, portable scenarios. Do not fork expected results by platform. The JS unit tests execute the FK-71 and neutral recommendation cases; the browser suite covers both concurrent undo reproductions and fresh emergency downloads. SwiftUI must implement the same contract with its real persistence and export layer, not merely compare mock outputs. The recommendation fixture is a first invariant, not full algorithm parity; later add deterministic scored examples with frozen catalog, dates and weights. No personal data or production assets are needed.

For conflicting general undo actions, reject the complete inverse instead of overwriting newer edits. Individual listening-event undo restores the exact event ID and increments the current total once; a later rating stays authoritative. An older rating is restored only if the last deletion cleared it and the deletion revision is unchanged.

## FK-76 and FK-77 (Audit 7.2)

Execute both lock-controlled orders from the reference contract against real persistence. With one recorded and nine undated listens, delete the recorded event, then queue restoration and explicit recording before releasing a held write lock. After both commits, reload and inspect a real downloaded JSON backup: total 11, two dated events, nine undated, unchanged rating and original event ID. The other platform must import the actual exported file and preserve the same event identities, timestamps, total, rating, and note (ignoring export-time and version metadata). Test both directions before native release. A converged held recovery field is no longer an available residual export. The browser suite exercises additional real IndexedDB overlaps. Full native execution and export/import parity remain future gates.

## FK-78 and FK-79 (Audit 7.3)

A control carries the state shown at render time. A rating gesture uses that state to distinguish setting a value from removing the active value. A stale selection must preserve a conflicting committed rating. The quick-rating reset uses the same confirmation and transactional hearing revision as the detail reset. A card opened for an unheard episode moves on without deleting newly saved activity.

Use the new view-state cases with two live screens and both commit orders. Check the original event ID, the undated count, the note, the rating, and the actual downloaded file after reopening. Capture the selected member or neighbor for list actions, the observed record for destructive removal, and the observed field for text edits. Preserve independent edits and reject a stale replacement before altering persisted data. Use the same tests against real native persistence when implementing these interactions.

## FK-13, FK-81, FK-82 and FK-80 (Audit 7.4)

Use the original synthetic FK-13 branch exports from the contract. Merge them in both orders and import the same file again. The saved and re-exported episode must have a total of 12, three distinct dated IDs and nine undated listens. Verify matching event IDs against the canonical episode and ISO instant. Reject conflicting contents for an equal ID atomically. Take the maximum undated remainder because these events have no individual identity. [Detailed merge rules](BACKUP-INTEGRITY.md)

Preserve the complete set of unresolved notes across both sources and an empty legacy backup. Confirm that selection clears those alternatives only after a successful persistence transaction and that exclusive replacement leaves the prior profile in an explicitly labelled local recovery copy.

Bind export to a committed profile snapshot and its epoch. Queue the export behind a known pending profile replacement. An obsolete view must produce no regular export or backup-reminder mutation. Test the files handed to the native sharing interface as well as downloaded files. A cancelled share leaves the reminder unchanged. For interactive writes, verify an accessible pending state, no extra write from an input during the lock, and that controls unlock after both commit and abort.

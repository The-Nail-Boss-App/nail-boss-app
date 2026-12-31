# Browser layout presets

This change is limited to Presentation Designer layouts. Full Set and Active Nail have separate records in the browser's `anitaset-layouts` IndexedDB database, in the `libraries` store. They use the existing v2 scope names. No server or saved design is involved.

## First open and retry

Open Export → Presentation Designer → Customize. On first use, the browser copies the v2 array in its original order, including IDs and settings. An empty v2 array is authoritative. Only a missing v2 key allows v1 import. Missing IDs receive new IDs once. Both localStorage arrays remain untouched. The transaction stores the source strings alongside the entries. A per-scope `.indexed` marker is written after commit and before editing is enabled. It prevents automatic reimport if the database disappears while localStorage survives.

Close other tabs, allow site storage, free space if needed, and choose **Retry layouts**. A failed write leaves the name available for another save. A failed import can be retried. If the library is still unavailable, stop and preserve the browser profile for recovery. Do not clear site data or remove the marker. Clearing all browser data or losing the profile can destroy local-only records.

## Release and rollback

Close older tabs before upgrading. Verify both libraries in the same browser profile. If rollback is necessary, pause layout edits and preserve the profile first. Older builds can see only their own localStorage layouts. They cannot read or update new saves. Returning to the current build reopens the committed database without copying legacy arrays over it.

A change to either legacy array pauses edits on detection. Close old tabs, reopen Customize and compare the current layouts with the older options. **Keep current layouts** acknowledges the reviewed snapshot without merging or deleting records. To recover an older layout, apply it before confirming, then save it with a distinct name. Repeat for additional layouts by using the old browser copy if needed. An old deletion must be repeated explicitly in the current library if wanted. Changes made during review require another review. An old tab with a stale view may still change its own legacy array. It cannot change the new store. No background synchronization or automatic reconciliation is provided.

## Local verification

Run both commands with a production client build and a separate build of #456. Set CHROMIUM_BIN to the installed Chromium executable.

```sh
python3 scripts/layout-library-browser-test.py client/build
python3 scripts/layout-library-browser-test.py client/build /path/to/456/client/build
```

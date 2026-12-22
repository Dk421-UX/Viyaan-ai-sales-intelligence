# Nova Performance Report

## Scope

This report records the performance work completed during the final production-readiness pass. It uses measured values from this local checkout only. No historical baseline measurement was available in the repository, so no before/after improvement percentage is claimed.

## Measured results

| Check | Result |
| --- | --- |
| Frontend production build | Passed |
| Frontend build wall time | 15.504 seconds in the final timed run |
| Vite output | 17 assets, 569,022 bytes in `dist/assets` |
| Backend TypeScript build | Passed |
| API test suite | 9 files, 55 tests passed |
| Audit service | Blocked by DNS resolution for `registry.npmjs.org` |

Build timing is machine- and cache-dependent and should be treated as a repeatable local reference, not a release SLO.

## Implemented optimisations

- Added a bounded 10-second in-process TTL cache for sales summary queries. Import completion invalidates workspace summary entries.
- Added indexes for workspace/import/source-row access and workspace/quality-status/date access in migration `021_intelligence_exports.sql`.
- Sales summaries and report queries now use only `valid` and `warning` imported rows. Invalid and duplicate rows remain available for audit but cannot inflate business totals.
- Removed `raw_data` from the report query projection to reduce payload size and memory pressure.
- Added a hard upper bound to report row loading and retained bounded spreadsheet parsing.
- Multiple-file uploads are parsed in one request with bounded per-file size and file count limits.
- Flexible date and number normalization avoids repeated ad hoc parsing and supports common Indian/European source formats.
- ZIP exports now omit specialized CSV files when the verified dataset does not contain the required information.
- Preserved separate booking-value and collected-revenue calculations to avoid financial double counting.

## Remaining performance work

- Reports still materialise up to 50,000 qualifying rows in the API process. A production workload with materially larger history should move aggregation and pagination into database views/RPCs.
- The summary cache is process-local. A multi-instance deployment should use a shared cache or database materialized summaries.
- No realistic-volume load test or production Supabase query-plan capture was possible without the live environment and representative data.
- The deployed Vercel preview was visually inspected but was still serving the older bundle; post-redeploy browser measurements are still required.

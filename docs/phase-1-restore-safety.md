# Restore and backup safety

Imports and desktop backup IPC share `src/data/snapshot-schema.js`. Limits are 32 MiB serialized UTF-8, 100,000 rows per table, 16,384 characters per string, eight nested levels, and 1,000 items per retired invoice. Unknown tables/fields, invalid types and reserved object keys are rejected. Optional fields in older backups remain optional. Unknown extensions are rejected explicitly instead of silently discarded.

Only `business_info` settings can be imported. Existing lock and backup-folder settings stay on the installation. Consequently, recovering onto a new installation requires configuring its password again. Ordinary register files retain the existing format.

Before full restore, a complete snapshot is committed to the separate IndexedDB database `WarehouseMS-RestoreRecovery`, store `snapshots`, key `before-restore`. It is retained after success or failure and replaced only by the next full restore. Replacement uses one IndexedDB transaction covering all register tables. A failed transaction rolls back all its writes, so no compensating partial restore is necessary. The recovery snapshot contains private business data and has the same browser-profile access boundary as the register. Clearing browser storage also clears this copy.

Desktop backup prepares all workbook and JSON outputs, writes all temporary files, and then renames each into place. Workbook generation and staging failures leave existing recovery files untouched. Latest JSON is replaced last. Renames are atomic per file, not a transaction across all files. An interruption during the rename sequence can leave files from different generations; existing recovery JSON remains usable. This phase does not claim cross-file crash atomicity or Windows ACL protection.

Validation at IPC occurs after Electron deserializes the message. It bounds accepted snapshots and pending writes, but cannot prevent the initial IPC allocation. Renderer isolation and permissions remain essential.

Run `npm test` for schema and native backup regressions. Run `python scripts/test-restore.py` from the repository root in an environment with Python Playwright and Chromium at `/usr/bin/chromium` for actual IndexedDB validation, rollback, recovery snapshot and security-setting preservation tests. Tests use synthetic records and do not print credentials or backup contents.

# Document Generator category organization

Scope: frontend template selection only. No database/category backfill, generator,
wizard, permission, intake or document-content changes.

1. Centralize the display category configuration and known agreement-ID mappings.
2. Group Agreement of Sale, Gift Deed, Lease Agreement, Release Deed,
   Residential House Rental Agreement and Simple Mortgage Deed under Real Estate.
3. Group Trust Deed and Will under Trusts & Estates. Group Special Power of
   Attorney under Power of Attorney. Recognize uploaded affidavit and power-of-
   attorney titles even when stored under General. Preserve other custom categories.
4. Normalize equivalent category spellings, retain unknown custom categories as
   accessible tabs, and use General for empty categories.
5. Sort the All list by category order, then alphabetically within each category.
   Use the same display category for badges and filters; derive the total from
   the actual card inventory. Keep every existing open action intact.
6. Check frontend compilation and inspect the scoped diff. Automated tests are
   not added or run for this request.

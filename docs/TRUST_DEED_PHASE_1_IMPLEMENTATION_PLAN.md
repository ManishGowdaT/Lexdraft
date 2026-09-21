# Trust Deed — Phase 1 Implementation Plan: Types

## Goal

Define a dedicated, strongly typed Trust Deed wizard state and blank defaults that accurately model the approved source fields. This phase establishes the data contract for later configuration, compiler, UI, persistence, and review work. It does not build those later layers.

## Reference material and constraints

- Follow the Phase 1 types in the user-provided Trust Deed implementation plan and cross-check every state field against `trust_deed_field_map.json`.
- Use the Gift Deed implementation as a structural reference: `src/types/giftDeedWizardTypes.ts` keeps the document’s state types and default state in a dedicated file, separate from the compiler and wizard UI.
- Preserve the source rule that the opening page’s trustee appointment numbering has no editable names. Trustee name values in this state are for the five final signature lines only.
- Keep author signature text derived at render time from each author’s full name; do not add signature text as stored wizard state.
- Keep one canonical execution date and one canonical office address. Later rendering may format/repeat those values at their documented occurrences.
- Accounting-period wording is a controlled source-approved choice, not a free-text input. The plan specifies `useStandardPeriod: true` by default.
- The Phase 0 field-map gap remains open: the Clause 15 Trust Name occurrence is described by the pasted plan but is not mapped in the JSON/marked PDF. Phase 1 should not invent a field or occurrence to conceal that gap; resolve it before compiler mapping relies on the field map.
- The HTML-compiler plan versus PDF-master spec discrepancy remains a later rendering architecture decision. Phase 1’s type contract should remain renderer-neutral.

## Planned change

Create `src/types/trustDeedWizardTypes.ts` with the following dedicated interfaces, using the exact semantic shape from the implementation plan:

```ts
interface TrustExecution {
  executionDate: string;
}

interface TrustAuthor {
  title: string;
  fullName: string;
  relationType: string;
  relationName: string;
  address: string;
}

interface TrustCorpus {
  amountNumeric: number;
  amountWords: string;
}

interface TrustSetup {
  name: string;
  officeAddress: string;
}

interface TrustGovernance {
  minTrustees: number;
  maxTrustees: number;
  meetingIntervalMonths: number;
  noticeDays: number;
  quorumNumber: number;
}

interface TrustAccountingPeriod {
  useStandardPeriod: boolean;
}

interface TrustTrusteeSignature {
  slot: 1 | 2 | 3 | 4 | 5;
  name: string;
}

interface TrustWitness {
  slot: 1 | 2;
  name: string;
}

interface TrustWizardState {
  execution: TrustExecution;
  author1: TrustAuthor;
  author2: TrustAuthor;
  corpus: TrustCorpus;
  trust: TrustSetup;
  governance: TrustGovernance;
  accountingPeriod: TrustAccountingPeriod;
  trusteeSignatures: TrustTrusteeSignature[];
  witnesses: TrustWitness[];
}
```

Also export `DEFAULT_TRUST_STATE`. Its string inputs should be empty, numeric placeholders zero, `accountingPeriod.useStandardPeriod` true, and it must contain no sample names, addresses, or amounts. Represent trustee signature slots as up to five fixed slot-numbered entries, with no more than the five source lines. Represent exactly two witness slots. Whether blank trustee entries are represented as five named blank slot records or as an initially empty array should be settled consistently with the plan’s “up to 5 filled entries against 5 fixed slots” semantics; avoid generating a dynamic/open-ended repeater contract.

## Field-by-field mapping checklist

| State field | Field map concept | Type/default intent |
|---|---|---|
| `execution.executionDate` | `execution.date` | string; empty default; one canonical value, used at both date locations |
| `author1.title`, `fullName`, `relationType`, `relationName`, `address` | `author_1.*` | strings; empty defaults |
| `author2.title`, `fullName`, `relationType`, `relationName`, `address` | `author_2.*` | strings; empty defaults |
| `corpus.amountNumeric` | `corpus.amount_numeric` | number; zero placeholder |
| `corpus.amountWords` | `corpus.amount_words` | string; empty default |
| `trust.name` | `trust.name` | string; empty default; Clause 15 mapping gap remains explicit |
| `trust.officeAddress` | both `trust.office_address` occurrences | string; empty default; multiline-capable in UI later |
| governance fields | `trustees.minimum_count`, `trustees.maximum_count`, `meetings.interval_months`, `meetings.notice_days`, `meetings.quorum_number` | numbers; zero placeholders |
| `accountingPeriod.useStandardPeriod` | `accounts.accounting_period` | boolean; true default for the source’s standard approved wording |
| trustee signature `slot` / `name` | `trustee_1...5.name_for_signature` | fixed slots 1–5; empty names; no opening-page appointment names |
| witness `slot` / `name` | `witness_1.name`, `witness_2.name` | exactly slots 1 and 2; empty names |
| author signature text | `author_1.signature_text`, `author_2.signature_text` | derived from `fullName`; intentionally absent from state |

## Scope boundaries

Included:

- Add the dedicated TypeScript interfaces and exported blank default state.
- Keep type names and keys aligned with the supplied Phase 1 plan.
- Add brief comments only where they preserve source constraints, such as the five fixed trustee signature lines and derived author signature text.

Excluded:

- No wizard fields, tabs, validation, compiler, preview, PDF rendering, or design changes.
- No template registration, API, database, sanitizer, editor, Vault, task routing, or review-flow changes.
- No edits to Gift Deed, Release Deed, or other agreement workflows.
- No changes to the supplied source documents or field map during this phase.

## Implementation sequence

1. Re-read the field-map entries and compare each one with the checklist above.
2. Add `src/types/trustDeedWizardTypes.ts` with the interfaces and `DEFAULT_TRUST_STATE`.
3. Check that each mapped field is represented once in state, except the documented repeated occurrences that share a canonical value.
4. Check that derived author signature text and unsupported opening-page trustee names are not represented as editable state.
5. Run the phase plan’s requested isolated TypeScript check (`npx tsc --noEmit`) and report any unrelated existing errors separately. Do not modify unrelated files to make the check pass.
6. Review the diff and confirm only the new type file changed.

## Acceptance criteria

- The dedicated type file exists and exports the complete `TrustWizardState` contract and `DEFAULT_TRUST_STATE`.
- Defaults contain no sample data, use empty strings/zero placeholders, set the standard accounting-period flag to true, and have exactly two witness slots and at most five fixed trustee signature slots.
- Names and semantic grouping cross-check against the field map and Phase 1 plan.
- There is no state field for author signature text and no editable appointment-list names.
- TypeScript check passes, or its precise blocker is reported without unrelated code changes.
- The change is limited to Phase 1 types; later phases remain unstarted.

## Stop point

After the type file, isolated type check, and diff review are complete, report the file path and findings. Stop and wait for the user's explicit `PROCEED` before beginning Phase 2.

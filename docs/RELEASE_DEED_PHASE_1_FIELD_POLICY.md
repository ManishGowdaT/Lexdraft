# Release Deed — Phase 1 Field Policy

**Status:** Implemented as a provisional policy matrix; content-owner review is still required before Kannada generation is wired.

**Source of truth:** `shared/localization/fieldMetadata.ts`

## Canonical key convention

The translation payload will flatten repeater values using:

```text
releasors__0__name
releasors__0__relativeName
releasors__1__address
```

The compiler continues to emit dot-notation markers such as `releasors.0.name`. `getFieldPolicy()` recognizes both forms and resolves them to the same metadata pattern. The nested `releasors` object and internal row ids are never submitted as independent translation values.

## Policy matrix

### Transliterate

Names and place/authority names retain semantic identity and are intended to render in the target script:

- `releasors__{index}__name`
- `releasors__{index}__relativeName`
- `releaseeName`
- `releaseeRelativeName`
- `originalOwnerName`
- `deceasedOwnerName`
- `khatadharName`
- `lifeInterestGrantee`
- `maintenanceBeneficiary`
- `executionCity`
- `scheduleCity`
- `executingAuthority`
- `subRegistrarOffice`

Important limitation: the existing runtime currently treats `transliterate` as translatable and sends it through the ordinary provider path. Phase 3 must either document that provider behavior as the accepted interim behavior or add an explicit script-conversion mode/controlled mapping. It must not silently claim that ordinary translation is true transliteration.

### Translate

Natural-language descriptions and recitals are eligible for Kannada translation:

- `releasors__{index}__address`
- `releaseeAddress`
- `releasors__{index}__secondaryRelation`
- `releasors__{index}__relationshipToReleasee`
- `familyRelationshipNote`
- `priorInstrumentChallenged`
- `exchangePropertyDescription`
- `remainderBeneficiaries`
- `lifeInterestDuration`
- `maintenanceDuration`
- `propertyDescription`
- `khataMutationBasis`

### Preserve

The following remain verbatim, compiler-formatted, or controlled until approved mappings exist:

- Dates: `executionDate`, `acquisitionDate`, `registrationDate`, `dateOfDeath`, `suitDismissalDate`
- Controlled party tokens: `releasors__{index}__salutation`, `releasors__{index}__relationPrefix`, `releaseeSalutation`, `releaseeRelationPrefix`
- Numeric party values: `releasors__{index}__age`, `releaseeAge`
- Title/registration values: `acquisitionType`, `docNumber`, `bookNumber`, `volumeNumber`, `pageNumbers`, `trialCourtName`, `suitNumber`, `appealNumber`, `appellateCourtName`, `modeOfDeath`
- Conditional controls: `hasPriorOwnershipChain`, `hasOriginalOwnerDeceased`, `hasLitigation`, `mediationReferred`, `hasPropertyExchange`, `hasMonetaryConsideration`
- Monetary values: `monetaryAmount`, `monthlyMaintenance`
- Schedule identifiers/measurements: `siteNumber`, `stageBlock`, `layoutExtension`, `eastWestMeasure`, `northSouthMeasure`, `totalBuiltUpArea`
- Boundaries: `boundaryEast`, `boundaryWest`, `boundaryNorth`, `boundarySouth`
- Workflow values: `includeStampPaper`, `requiresEsign`, `esignMethod`
- Repeater ids: `releasors__{index}__id`

Boundary text is preserved in this first matrix because it can contain legally identifying names, survey references, and measurements. Any decision to translate a boundary field requires explicit content-owner approval.

## Compiler-derived and excluded values

These are not independent translation inputs:

- formatted dates;
- conditional recital inclusion;
- fixed headings and operative clauses;
- repeated signature occurrences;
- `__content__` HTML;
- nested repeater containers;
- workflow-only internal state.

The compiler must translate an approved source value once and reuse that result at every intended occurrence. It must never send compiled HTML or fixed legal wording to the provider.

## Phase 1 gate

The metadata record and indexed-key resolver are now in place. Before Phase 2/3, approve or revise:

1. `releasors__{index}__field` as the canonical flattened repeater convention.
2. Whether names/places use a true transliteration provider mode or the current translation-provider interim behavior.
3. Whether any address or boundary field should move from the recorded policy.
4. Kannada mappings for controlled tokens such as salutations and `S/o`/`W/o`/`D/o`.
5. Court/authority proper-noun handling.


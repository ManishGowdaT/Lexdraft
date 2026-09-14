/**
 * Release Deed Compiler
 *
 * Generates a complete, self-contained HTML document matching the source DOCX:
 *   RELEASE DEED.docx  (11906×16838 twips, Bookman Old Style 12pt)
 *
 * DOCX geometry (twips → inches, 1440 twips = 1 in):
 *   Page     : 8.268in × 11.693in
 *   Margins  : top 0.793in | right 0.784in | bottom 0.805in | left 0.787in
 *   Body font: Bookman Old Style / 12pt
 *   Party indent (name row) : 1.970in  (2837 twips)
 *   Party indent (details)  : 2.008in  (2891 twips)
 *   Right margin party      : 0.703in  (1012 twips)
 *
 * Architecture mirrors AgreementOfSaleCompiler:
 *   - Returns a full <!DOCTYPE html> document with embedded DOCX-derived CSS
 *   - Uses data-release-deed-template="release-deed" marker for editor detection
 *   - All user values are HTML-escaped before insertion
 */

import type { ReleaseDeedWizardState, ReleasorMember } from '../types/releaseDeedWizardTypes';

// ─── HTML helpers ─────────────────────────────────────────────────────────────

const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const raw = (value: unknown): string => String(value ?? '').trim();

/** Render a field span; bold + blank underline when empty. */
const fld = (key: string, value: unknown): string => {
  const v = raw(value);
  if (v) return `<span data-field="${key}" class="draft-var">${esc(v)}</span>`;
  return `<span data-field="${key}" class="draft-var field-empty">&nbsp;</span>`;
};

// ─── Date helpers ─────────────────────────────────────────────────────────────

const ordinal = (day: number): string => {
  const suffix =
    day >= 11 && day <= 13
      ? 'th'
      : ({ 1: 'st', 2: 'nd', 3: 'rd' }[day % 10] || 'th');
  return `${day}${suffix}`;
};

const formatDate = (iso: string): string => {
  const v = raw(iso);
  if (!v) return '';
  const d = new Date(`${v}T00:00:00`);
  if (Number.isNaN(d.getTime())) return esc(v);
  return `${ordinal(d.getDate())} day of ${d.toLocaleString('en-IN', {
    month: 'long',
  })}, ${d.getFullYear()}`;
};

// ─── Party helpers ────────────────────────────────────────────────────────────

/**
 * Render address lines: multi-line text split into individual <p> elements,
 * all using the .party-detail indent.
 */
const addressLines = (key: string, value: string): string => {
  const lines = raw(value).split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length)
    return `<p class="party-detail"><span data-field="${key}" class="draft-var field-empty">&nbsp;</span></p>`;
  return lines
    .map(
      (line, i) =>
        `<p class="party-detail"><span data-field="${key}" class="draft-var">${esc(line)}</span></p>`,
    )
    .join('\n');
};

/**
 * Render a single Releasor block.
 *   Name row  → .party-name  (left=1.970in, bold)
 *   All other → .party-detail (left=2.008in)
 */
const releasorBlock = (member: ReleasorMember, index: number): string => {
  const prefix = raw(member.relationPrefix);
  const relative = raw(member.relativeName);
  const secondary = raw(member.secondaryRelation);

  const salutation = raw(member.salutation);
  const name = raw(member.name);
  const nameDisplay = [salutation, name].filter(Boolean).join('');

  const relationLine =
    prefix || relative
      ? `<p class="party-detail">${fld(`releasors.${index}.relationPrefix`, prefix)} ${fld(`releasors.${index}.relativeName`, relative)}</p>`
      : '';
  const secondaryLine = secondary
    ? `<p class="party-detail">${fld(`releasors.${index}.secondaryRelation`, secondary)}</p>`
    : '';

  return `
<p class="party-name">
  ${fld(`releasors.${index}.salutation`, salutation)} ${fld(`releasors.${index}.name`, name)}
</p>
${relationLine}
${secondaryLine}
<p class="party-detail">Aged about ${fld(`releasors.${index}.age`, member.age)} years</p>
${addressLines(`releasors.${index}.address`, member.address)}
`;
};

/** Render the Releasee block (same indentation pattern as releasor). */
const releaseeBlock = (state: ReleaseDeedWizardState): string => {
  const salutation = raw(state.releaseeSalutation);
  const name = raw(state.releaseeName);
  return `
<p class="party-name">
  ${fld('releaseeSalutation', salutation)} ${fld('releaseeName', name)}
</p>
<p class="party-detail">${fld('releaseeRelationPrefix', state.releaseeRelationPrefix)} ${fld('releaseeRelativeName', state.releaseeRelativeName)}</p>
<p class="party-detail">Aged about ${fld('releaseeAge', state.releaseeAge)} years</p>
${addressLines('releaseeAddress', state.releaseeAddress)}
`;
};

// ─── WHEREAS section compiler ─────────────────────────────────────────────────

const whereas = (content: string): string =>
  `<p class="whereas">${content}</p>`;

const litigationRecitals = (state: ReleaseDeedWizardState): string => {
  if (!state.hasLitigation) return '';
  const mediation = state.mediationReferred
    ? ` The matter was referred to mediation before ${fld('appellateCourtName', state.appellateCourtName)}.`
    : '';
  return [
    whereas(
      `<strong>WHEREAS</strong>, the prior instrument challenged was ${fld('priorInstrumentChallenged', state.priorInstrumentChallenged)}.`,
    ),
    whereas(
      `The dispute was before ${fld('trialCourtName', state.trialCourtName)} in ${fld('suitNumber', state.suitNumber)}, which was dismissed on ${fld('suitDismissalDate', formatDate(state.suitDismissalDate))}.`,
    ),
    whereas(
      `The appeal reference is ${fld('appealNumber', state.appealNumber)} before ${fld('appellateCourtName', state.appellateCourtName)}.${mediation}`,
    ),
  ].join('\n');
};

const compileWhereas = (state: ReleaseDeedWizardState): string => {
  const parts: string[] = [];

  // Family relationship
  const familyNote = raw(state.familyRelationshipNote);
  if (familyNote) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the Releasors are related to the Releasee as ${fld('familyRelationshipNote', familyNote)}.`,
      ),
    );
  }

  // Prior ownership chain
  if (state.hasPriorOwnershipChain) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the property was acquired by way of ${fld('acquisitionType', state.acquisitionType)} on ${fld('acquisitionDate', formatDate(state.acquisitionDate))} from ${fld('executingAuthority', state.executingAuthority)} under document number ${fld('docNumber', state.docNumber)}, Book ${fld('bookNumber', state.bookNumber)}, Volume ${fld('volumeNumber', state.volumeNumber)}, pages ${fld('pageNumbers', state.pageNumbers)}, registered on ${fld('registrationDate', formatDate(state.registrationDate))} at ${fld('subRegistrarOffice', state.subRegistrarOffice)}.`,
      ),
    );
  }

  // Death and devolution
  if (state.hasOriginalOwnerDeceased) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, ${fld('deceasedOwnerName', state.deceasedOwnerName)} died on ${fld('dateOfDeath', formatDate(state.dateOfDeath))} ${fld('modeOfDeath', state.modeOfDeath)}, and the title devolved accordingly.`,
      ),
    );
  }

  // Khata
  if (raw(state.khatadharName)) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, ${fld('khatadharName', state.khatadharName)} has the khatha ${state.hasOriginalOwnerDeceased ? `transferred in their name pursuant to the death of ${fld('deceasedOwnerName', state.deceasedOwnerName)}` : 'recorded in their name'} by way of ${fld('khataMutationBasis', state.khataMutationBasis)}.`,
      ),
    );
  }

  // Litigation
  parts.push(litigationRecitals(state));

  // Property exchange / life interest
  if (state.hasPropertyExchange) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the property/life-interest arrangement is ${fld('lifeInterestGrantee', state.lifeInterestGrantee)} for ${fld('lifeInterestDuration', state.lifeInterestDuration)}.`,
      ),
    );
    const exPropDesc = raw(state.exchangePropertyDescription);
    if (exPropDesc) {
      exPropDesc
        .split(/\n\s*\n/)
        .filter(Boolean)
        .forEach(para => parts.push(whereas(esc(para))));
    }
    const remBen = raw(state.remainderBeneficiaries);
    if (remBen) {
      remBen
        .split(/\n\s*\n/)
        .filter(Boolean)
        .forEach(para => parts.push(whereas(esc(para))));
    }
  }

  // Monetary consideration
  if (state.hasMonetaryConsideration) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the monetary consideration is ${fld('monetaryAmount', state.monetaryAmount)}, with monthly maintenance of ${fld('monthlyMaintenance', state.monthlyMaintenance)} payable to ${fld('maintenanceBeneficiary', state.maintenanceBeneficiary)} for ${fld('maintenanceDuration', state.maintenanceDuration)}.`,
      ),
    );
  }

  // Release in lieu (if either exchange or monetary)
  if (state.hasPropertyExchange || state.hasMonetaryConsideration) {
    parts.push(
      whereas(
        `<strong>WHEREAS</strong>, the release is made in consideration of the arrangement stated above.`,
      ),
    );
  }

  // Encumbrance declaration (always present)
  parts.push(
    whereas(
      `<strong>WHEREAS</strong>, the Schedule property is represented as free from encumbrances, charges, liens, claims, attachments or litigations.`,
    ),
  );

  return parts.join('\n');
};

// ─── Operative clauses (verbatim from DOCX) ──────────────────────────────────

const OPERATIVE_CLAUSES = [
  'In consideration thereof, the Releasors, out of their free will and consent, do hereby RELEASE, CONVEY, TRANSFER AND GRANT unto the Releasee, absolutely and forever their share in the Schedule property, together with all rights, easements, privileges, belonging to or appurtenant thereto, with no restrictions whatsoever from the Releasor or their agents, legal representatives or any person claiming under them. Except the releasors and releasee no one has any claim whatsoever in respect of the schedule property.',
  'The Releasors hereby relinquish all their rights, share, ownership, title and physical possession in the Schedule property in favour of the Releasee. The Releasee to hold and enjoy the same as an absolute owner.',
  'The Releasee shall hereafter has acquired the absolute ownership, title in the Schedule property and shall be entitled to deal with the Schedule property in any manner of his choice.',
  'This Deed of Release is executed by the Releasors in favour of the Releasee, the Schedule property is free from all encumbrances, charges, liens, claims, attachments or litigations thereto.',
  'The Releasors does further undertakes to perform all acts, things and execute all further documents that may become or be found necessary to the Releasee to protect and to perfect his absolute rights in relation to the Schedule property.',
  'The relasors further covenants that they have no past, present or future claim over the schedule property against the relasee herein or against any other persons in respect of the schedule property.',
  'The relasors further covenants that the releasee shall enjoy the schedule property as the absolute owner thereof at his convenience and he is entitled to, sell, mortgage, lease the schedule property at his pleasure.',
  'The Releasee has this day accepted the release of the Schedule property released in his favour by the Releasors. The releasors have delivered physical possession of the schedule property to the releasee and handed over the key of the residential house existing in the schedule property. The release is at liberty to change the katha in his name and the releasors do not have any objection for the same.',
];

// ─── Schedule Property section ────────────────────────────────────────────────

const scheduleSection = (state: ReleaseDeedWizardState): string => {
  const propDesc = raw(state.propertyDescription);
  const descHtml = propDesc
    ? propDesc
        .split(/\n\s*\n/)
        .filter(Boolean)
        .map(p => `<p class="schedule-desc">${esc(p)}</p>`)
        .join('\n')
    : `<p class="schedule-desc"><span data-field="propertyDescription" class="draft-var field-empty">&nbsp;</span></p>`;

  const measureItems = [
    state.siteNumber && `<p class="schedule-item">Site / property number: ${fld('siteNumber', state.siteNumber)}</p>`,
    state.stageBlock && `<p class="schedule-item">Stage / block: ${fld('stageBlock', state.stageBlock)}</p>`,
    state.layoutExtension && `<p class="schedule-item">Layout / extension: ${fld('layoutExtension', state.layoutExtension)}</p>`,
    state.eastWestMeasure && `<p class="schedule-item">East–West measurement: ${fld('eastWestMeasure', state.eastWestMeasure)}</p>`,
    state.northSouthMeasure && `<p class="schedule-item">North–South measurement: ${fld('northSouthMeasure', state.northSouthMeasure)}</p>`,
    state.totalBuiltUpArea && `<p class="schedule-item">Total built-up area: ${fld('totalBuiltUpArea', state.totalBuiltUpArea)}</p>`,
  ]
    .filter(Boolean)
    .join('\n');

  const boundaries = `
<p class="schedule-boundary">East by : ${fld('boundaryEast', state.boundaryEast)}</p>
<p class="schedule-boundary">West by : ${fld('boundaryWest', state.boundaryWest)}</p>
<p class="schedule-boundary">North by : ${fld('boundaryNorth', state.boundaryNorth)}</p>
<p class="schedule-boundary">South by : ${fld('boundarySouth', state.boundarySouth)}</p>
`;

  return `
<p class="schedule-title">SCHEDULE PROPERTY</p>
${descHtml}
${measureItems}
${boundaries}
`;
};

// ─── Signing / Witness section ────────────────────────────────────────────────

const signingSection = (
  state: ReleaseDeedWizardState,
  releasors: ReleasorMember[],
): string => {
  const releasorSigs = releasors
    .map(
      (member, i) =>
        `<p class="sig-name">[${fld(`releasors.${i}.name`, member.name)}]</p>`,
    )
    .join('\n');

  return `
<p class="witness-intro">IN WITNESS WHEREOF, the parties have signed this deed of release on the day, month and year first above written in the presence of the witnesses.</p>
<p class="witness-label">WITNESS:-</p>
<p class="witness-item">01. ${fld('witness1Name', state.witness1Name)}</p>
<p class="witness-item">&nbsp;&nbsp;&nbsp;&nbsp;${fld('witness1Address', state.witness1Address)}</p>
<p class="witness-item">02. ${fld('witness2Name', state.witness2Name)}</p>
<p class="witness-item">&nbsp;&nbsp;&nbsp;&nbsp;${fld('witness2Address', state.witness2Address)}</p>
<p class="sig-heading">RELEASORs</p>
${releasorSigs}
<p class="sig-heading">RELEASEE</p>
<p class="sig-name">[${fld('releaseeName', state.releaseeName)}]</p>
`;
};

// ─── Auto-scroll highlight script ────────────────────────────────────────────

const SCROLL_SCRIPT = `
<script>
(function () {
  function highlight(key) {
    document.querySelectorAll('.field-active').forEach(function (el) {
      el.classList.remove('field-active');
    });
    var targets = document.querySelectorAll('[data-field="' + key + '"]');
    targets.forEach(function (el) {
      el.classList.add('field-active');
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }
  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || data.type !== 'lexdraft-scroll-to') return;
    if (data.fieldKey) highlight(data.fieldKey);
  });
  // Report document height so the wizard can size the iframe correctly.
  function reportHeight() {
    var h = document.documentElement.scrollHeight;
    window.parent.postMessage({ type: 'lexdraft-iframe-height', height: h }, '*');
  }
  new MutationObserver(reportHeight).observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  reportHeight();
})();
</script>
`;

// ─── Full document wrapper ────────────────────────────────────────────────────

const RELEASE_DEED_CSS = `
/* ────────────────────────────────────────────────────────────────────────────
   Release Deed — DOCX-derived stylesheet
   Source: RELEASE DEED.docx
   Page  : 8.268 in × 11.693 in  (A4 – 11906 × 16838 twips)
   Margins (twips→in): top 0.793 | right 0.784 | bottom 0.805 | left 0.787
   Font  : Bookman Old Style 12pt
   Party indent (name)   : 1.970 in (2837 twips)
   Party indent (detail) : 2.008 in (2891 twips)
   Party right margin    : 0.703 in (1012 twips)
   ──────────────────────────────────────────────────────────────────────────── */
@page { size: 8.268in 11.693in; margin: 0.793in 0.784in 0.805in 0.787in; }
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

html {
  background: #d0d0d0;
  padding: 24px 0;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
body { margin: 0; background: transparent; }

/* ── A4 page shell ────────────────────────────────────────────────────────── */
.page {
  width: 8.268in;
  max-width: 8.268in;
  min-height: 11.693in;
  margin: 0 auto;
  padding: 0.793in 0.784in 0.805in 0.787in;
  background: #fff;
  box-shadow: 0 2px 18px rgba(0,0,0,.18);
  font-family: "Bookman Old Style", "Book Antiqua", Georgia, serif;
  font-size: 12pt;
  color: #000;
  line-height: 1.85;
}

/* All paragraphs: zero margin by default; control spacing explicitly */
p { margin: 0; }

/* ── Title ─────────────────────────────────────────────────────────────────── */
.doc-title {
  text-align: center;
  font-size: 12pt;
  font-weight: 700;
  text-decoration: underline;
  margin-bottom: 0.133in;
  line-height: 1.85;
}

/* ── Lead / intro paragraphs ────────────────────────────────────────────────── */
.lead {
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.85;
  margin-bottom: 0.168in;
}
.by-label {
  text-align: left;
  line-height: 1.85;
  margin-bottom: 0.164in;
}
.in-favour {
  text-align: left;
  line-height: 1.85;
  margin-bottom: 0.133in;
}

/* ── Party blocks ────────────────────────────────────────────────────────── */
/* Name line — bold, 1.970 in from content left edge */
.party-name {
  margin-left: 1.970in;
  margin-right: 0.703in;
  text-align: left;
  font-weight: 700;
  line-height: 1.85;
  margin-bottom: 2pt;
}
/* Detail lines (relation, age, address) — 2.008 in from content left edge */
.party-detail {
  margin-left: 2.008in;
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.85;
  margin-bottom: 2pt;
}

/* "Hereinafter referred to as" */
.hereinafter {
  text-align: left;
  line-height: 1.85;
  margin-top: 0.133in;
  margin-bottom: 0.133in;
}
/* "(Which term shall...)" continuation */
.hereinafter-cont {
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.817;
  margin-bottom: 0.003in;
}

/* ── WHEREAS paragraphs ──────────────────────────────────────────────────── */
.whereas {
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.80;
  margin-bottom: 6pt;
}

/* ── NOW THIS DEED heading ──────────────────────────────────────────────── */
.now-heading {
  text-align: left;
  font-weight: 700;
  margin-bottom: 0.133in;
  margin-top: 0.133in;
  line-height: 1.85;
}

/* ── Operative clauses ──────────────────────────────────────────────────── */
.clause {
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.817;
  margin-bottom: 0.003in;
}

/* ── Schedule Property ──────────────────────────────────────────────────── */
.schedule-title {
  text-align: left;
  font-weight: 700;
  text-decoration: underline;
  margin-top: 0.133in;
  margin-bottom: 4pt;
  line-height: 1.85;
}
.schedule-desc {
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.791;
  margin-bottom: 4pt;
}
.schedule-item {
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.85;
  margin-bottom: 4pt;
}
.schedule-boundary {
  text-align: justify;
  text-justify: inter-word;
  line-height: 1.85;
  margin-bottom: 0.134in;
}

/* ── Signing / Witnesses ────────────────────────────────────────────────── */
.witness-intro {
  text-align: justify;
  text-justify: inter-word;
  text-indent: 0.5in;
  line-height: 1.799;
  margin-top: 0.133in;
  margin-bottom: 0.021in;
}
.witness-label {
  text-align: left;
  line-height: 1.85;
  margin-bottom: 0.131in;
}
.witness-item {
  text-align: left;
  line-height: 1.85;
  margin-bottom: 4pt;
}
.sig-heading {
  text-align: left;
  font-weight: 700;
  line-height: 1.85;
  margin-top: 0.133in;
  margin-bottom: 4pt;
}
.sig-name {
  text-align: center;
  margin-left: 0.817in;
  line-height: 1.85;
  margin-bottom: 4pt;
}

/* ── Draft variable highlighting ────────────────────────────────────────── */
.draft-var { font-weight: 700; }
.draft-var.field-empty {
  display: inline-block;
  min-width: 0.55in;
  border-bottom: 1px solid #aaa;
  font-weight: normal;
}
.field-active {
  background: rgba(99,102,241,.15);
  outline: 2px solid rgba(99,102,241,.35);
  border-radius: 2px;
}

@media screen { .page { box-shadow: 0 2px 18px rgba(0,0,0,.18); } }
@media print {
  html, body { background: #fff; padding: 0; }
  .page { box-shadow: none; margin: 0; }
}
`;

const wrapReleaseDeed = (body: string): string =>
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Release Deed</title>
<style>${RELEASE_DEED_CSS}</style>
</head>
<body>
<div class="page" data-release-deed-template="release-deed">
${body}
</div>
${SCROLL_SCRIPT}
</body>
</html>`;

// ─── Main compiler export ─────────────────────────────────────────────────────

export function compileReleaseDeed(state: ReleaseDeedWizardState): string {
  const releasors =
    state.releasors.length > 0
      ? state.releasors
      : [
          {
            id: 'releasor-1',
            salutation: '',
            name: '',
            relationPrefix: '',
            relativeName: '',
            secondaryRelation: '',
            age: '',
            address: '',
            relationshipToReleasee: '',
          },
        ];

  // ── Title + lead para ────────────────────────────────────────────────────
  const titleBlock = `
<p class="doc-title">RELEASE DEED</p>
<p class="lead">THIS DEED OF RELEASE IS MADE AND EXECUTED ON THIS THE ${fld('executionDate', formatDate(state.executionDate))} AT ${fld('executionCity', state.executionCity)}</p>
`;

  // ── Releasors block ──────────────────────────────────────────────────────
  const releasorHtml = releasors.map((m, i) => releasorBlock(m, i)).join('\n');

  // ── Hereinafter (releasors) ──────────────────────────────────────────────
  const hereinafterReleasors = `
<p class="hereinafter">Hereinafter referred to as the <strong>&ldquo;RELEASORS&rdquo;</strong></p>
<p class="hereinafter-cont">(Which term shall unless repugnant to the context shall mean and include their heirs, legal representatives, assigns, administrators and executors) of the One part.</p>
`;

  // ── IN FAVOUR OF + Releasee block ────────────────────────────────────────
  const inFavourBlock = `
<p class="in-favour">IN FAVOUR OF</p>
${releaseeBlock(state)}
<p class="hereinafter">Hereinafter referred to as the <strong>&ldquo;RELEASEE&rdquo;</strong></p>
<p class="hereinafter-cont">(Which term shall unless repugnant to the context shall mean and include his heirs, legal representatives, assigns, administrators and executors) of the other part.</p>
`;

  // ── WHEREAS recitals ─────────────────────────────────────────────────────
  const whereasHtml = compileWhereas(state);

  // ── NOW THIS DEED heading ────────────────────────────────────────────────
  const nowHeading = `<p class="now-heading">NOW THIS DEED OF RELEASE WITNESSTH AS FOLLOWS:-</p>`;

  // ── Operative clauses ─────────────────────────────────────────────────────
  const clausesHtml = OPERATIVE_CLAUSES.map(
    (text, i) =>
      `<p class="clause" data-section="clause-${String(i + 1).padStart(2, '0')}">${esc(text)}</p>`,
  ).join('\n');

  // ── Schedule Property ────────────────────────────────────────────────────
  const scheduleHtml = scheduleSection(state);

  // ── Signing ───────────────────────────────────────────────────────────────
  const signingHtml = signingSection(state, releasors);

  const body = `
${titleBlock}
<p class="by-label">BY</p>
${releasorHtml}
${hereinafterReleasors}
${inFavourBlock}
${whereasHtml}
${nowHeading}
${clausesHtml}
${scheduleHtml}
${signingHtml}
`;

  return wrapReleaseDeed(body);
}

// ─── Helpers for the wizard save flow ────────────────────────────────────────

/** Serialise wizard state into flat string variables for document generation. */
export function wizardStateToReleaseDeedVariables(
  state: ReleaseDeedWizardState,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(state).map(([key, value]) => [
      key,
      Array.isArray(value) ||
        (value !== null && typeof value === 'object')
        ? JSON.stringify(value)
        : value,
    ]),
  );
}

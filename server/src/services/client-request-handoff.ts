type HandoffField = { id: string; label: string; sourceKey?: string };

/** Keep template-bound values machine-addressable and separate intake-only answers as Lawyer instructions. */
export function buildClientRequestTaskHandoff(fields: HandoffField[], answers: Record<string, unknown>) {
  const templateVariables = Object.fromEntries(fields
    .filter(field => field.sourceKey && answers[field.id] !== undefined)
    .map(field => [field.sourceKey!, answers[field.id]]));
  const intakeLines = fields
    .filter(field => !field.sourceKey && answers[field.id] !== undefined)
    .map(field => `${field.label}: ${String(answers[field.id])}`);
  return {
    requirements: JSON.stringify(templateVariables),
    intakeNotes: intakeLines.length ? ['Client basic intake:', ...intakeLines].join('\n') : ''
  };
}

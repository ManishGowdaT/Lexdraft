import { amountToWords } from '../../../shared/amountToWords';
import { validateSemanticInput } from '../../../shared/inputValidation';
import { wordsFieldFor } from '../../../shared/clientIntake/inputPolicy';
import type { IntakeAnswers } from '../../../shared/clientIntake/submission';
import type { IntakeFormField } from './IntakeFormFields';
import { answerObject, isIntakeFieldActive } from './intakeFormPolicy';

/** Only selected words fields are updated; deliberate edits and inactive inputs remain intact. */
export function updateIntakeAmountWords(fields: IntakeFormField[], before: IntakeAnswers, next: IntakeAnswers, root = next, row = next): IntakeAnswers {
  let result = { ...next };
  for (const field of fields) {
    if (field.condition && !isIntakeFieldActive(field.condition, root, row)) continue;
    const current = next[field.id], previous = before[field.id];
    if (field.type === 'group' && current && typeof current === 'object' && !Array.isArray(current)) result[field.id] = updateIntakeAmountWords(field.children, answerObject(previous), current, root, row);
    else if (field.type === 'repeater' && field.collection?.kind !== 'scalar' && Array.isArray(current)) result[field.id] = current.map((entry, index) => {
      const values = answerObject(entry), oldRows = Array.isArray(previous) ? previous : [];
      const old = typeof values._rowId === 'string' ? oldRows.find(r => answerObject(r)._rowId === values._rowId) : oldRows[index];
      return updateIntakeAmountWords(field.children, answerObject(old), values, root, values);
    });
    const target = wordsFieldFor(field.id);
    const targetField = fields.find(f => f.id === target);
    if (!target || !targetField || current === previous || current === null || current === undefined || String(current).trim() === '' || validateSemanticInput('amount', current)) continue;
    if (targetField.condition && !isIntakeFieldActive(targetField.condition, root, row)) continue;
    const words = next[target];
    if (words !== before[target]) continue; // The same interaction explicitly changed words.
    if (words === undefined || words === null || words === '' || words === amountToWords(typeof previous === 'number' || typeof previous === 'string' ? previous : '')) result[target] = amountToWords(typeof current === 'number' || typeof current === 'string' ? current : '');
  }
  return result;
}

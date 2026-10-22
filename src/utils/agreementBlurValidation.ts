import type { Dispatch, FocusEvent, SetStateAction } from 'react';
import type { AgreementKey } from '../../shared/clientIntake/types';
import { agreementInputErrors } from './agreementInputErrors';

/** Reuse existing field wrappers and error state. No errors are raised on each keystroke. */
export function agreementBlurValidation(agreement: AgreementKey, state: unknown, setErrors: Dispatch<SetStateAction<Record<string, string>>>) {
  return (event: FocusEvent<HTMLElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
    const wrapper = target.closest<HTMLElement>('[data-input-path], [data-trust-path], [data-will-input], [data-lease-field-path], [data-question-id], [id^="q-container-"]');
    const key = wrapper?.dataset.inputPath ?? wrapper?.dataset.trustPath ?? wrapper?.dataset.willInput ?? wrapper?.dataset.leaseFieldPath ?? wrapper?.dataset.questionId ?? wrapper?.id.replace(/^q-container-/, '');
    if (!key) return;
    const errors = agreementInputErrors(agreement, state);
    const relevant = Object.fromEntries(Object.entries(errors).filter(([path]) => path === key || path.startsWith(key + '.')));
    if (Object.keys(relevant).length) setErrors(previous => ({ ...previous, ...relevant }));
  };
}

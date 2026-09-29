import type { Dispatch, SetStateAction } from 'react';

export const createSessionScopedSetter = <T,>(
  setter: Dispatch<SetStateAction<T>>,
  sessionGeneration: number,
  sessionGenerationRef: { current: number },
) => (value: SetStateAction<T>) => {
  if (sessionGeneration === sessionGenerationRef.current) setter(value);
};

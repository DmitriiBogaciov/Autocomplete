import { useRef, useState } from "react";

export type ExperimentResult = {
  autocompleteEnabled: boolean;
  duration: number;
  keystrokes: number;
  acceptedSuggestions: number;
};

export function useExperiment() {
  const startedAt = useRef<number | null>(null);
  const keystrokes = useRef(0);
  const acceptedSuggestions = useRef(0);
  const initialMode = useRef(true);

  const [isRunning, setIsRunning] = useState(false);

  const [result, setResult] =
    useState<ExperimentResult | null>(null);

  function startExperiment(autocompleteEnabled: boolean) {
    startedAt.current = performance.now();

    keystrokes.current = 0;
    acceptedSuggestions.current = 0;
    initialMode.current = autocompleteEnabled;

    setResult(null);
    setIsRunning(true);
  }

  function recordKeystroke() {
    if (startedAt.current === null) {
      return;
    }

    keystrokes.current++;
  }

  function recordAcceptedSuggestion() {
    if (startedAt.current === null) {
      return;
    }

    acceptedSuggestions.current++;
  }

  function finishExperiment() {
    if (startedAt.current === null) {
      return;
    }

    const duration =
      performance.now() - startedAt.current;

    setResult({
      autocompleteEnabled: initialMode.current,
      duration,
      keystrokes: keystrokes.current,
      acceptedSuggestions: acceptedSuggestions.current,
    });

    startedAt.current = null;

    setIsRunning(false);
  }

  return {
    isRunning,
    result,
    startExperiment,
    finishExperiment,
    recordKeystroke,
    recordAcceptedSuggestion,
  };
}
import { describe, it, expect } from "vitest";

import { runConfigurationChecks } from "./configuration.checks";
import { runJsonInsertionChecks } from "./insertJsonSuggestion.checks";

describe("Context-aware autocomplete", () => {

  it("JSON suggestion insertion", () => {
    const result = runJsonInsertionChecks();

    expect(result.failed).toBe(0);
    expect(result.passed).toBe(21);
  });

  it("Configuration and contextual ranking", () => {
    const result = runConfigurationChecks();

    expect(result.failed).toBe(0);
    expect(result.passed).toBe(17);
  });
});
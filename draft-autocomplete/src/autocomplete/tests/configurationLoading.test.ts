import { describe, it, expect } from "vitest";

import {
  autocompleteConfig,
  configurationErrors,
  parseSuggestionGroup,
} from "../configuration";

const files = import.meta.glob<string>(
  "../configs/*.json",
  {
    eager: true,
    query: "?raw",
    import: "default",
  },
);

const expectedGroups = [
  "address",
  "api",
  "application",
  "database",
  "logging",
  "order",
  "products",
  "security",
  "server",
  "user",
];

const configurations = Object.entries(files).map(
  ([filename, source]) => ({
    filename,
    source,
  }),
);

describe("Configuration file loading", () => {
  it("Discovers all configuration files", () => {
    expect(configurations).toHaveLength(
      expectedGroups.length,
    );
  });

  it("Loads configurations without errors", () => {
    expect(configurationErrors).toEqual([]);
  });

  it("Loads all expected configuration groups", () => {
    const ids = autocompleteConfig.groups.map(
      (group) => group.id,
    );

    expect([...ids].sort()).toEqual(
      [...expectedGroups].sort(),
    );
  });

  it("Does not contain duplicate group identifiers", () => {
    const ids = autocompleteConfig.groups.map(
      (group) => group.id,
    );

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("Contains a valid group boost factor", () => {
    const factor = autocompleteConfig.groupBoostFactor;

    expect(Number.isFinite(factor)).toBe(true);
    expect(factor).toBeGreaterThanOrEqual(0);
  });

  it("Contains property suggestion rules in every group", () => {
    for (const group of autocompleteConfig.groups) {
      expect(
        group.rules.some(
          (rule) => rule.kind === "property",
        ),
        `Missing property rules in group "${group.id}"`,
      ).toBe(true);
    }
  });

  it("Contains value suggestion rules", () => {
    const rules = autocompleteConfig.groups.flatMap(
      (group) => group.rules,
    );

    expect(
      rules.some((rule) => rule.kind === "value"),
    ).toBe(true);
  });

  it("Contains conditional value suggestion rules", () => {
    const rules = autocompleteConfig.groups.flatMap(
      (group) => group.rules,
    );

    expect(
      rules.some(
        (rule) =>
          rule.kind === "value" &&
          rule.when !== undefined &&
          rule.when.length > 0,
      ),
    ).toBe(true);
  });
});

describe("Individual configuration file validation", () => {
  it.each(configurations)(
    "Validates $filename",
    ({ source }) => {
      const parsed: unknown = JSON.parse(source);

      const group = parseSuggestionGroup(parsed);

      expect(group.id.trim()).not.toBe("");
      expect(group.label.trim()).not.toBe("");
      expect(group.rules.length).toBeGreaterThan(0);
    },
  );
});
import { describe, it, expect } from "vitest";

import { parseSuggestionGroup } from "../configuration";
import type { AutocompleteConfig } from "../configuration";

import { getJsonContext } from "../getJsonContext";
import { analyzeJsonDocument } from "../analyzeJsonDocument";
import { getDocumentSuggestions } from "../getDocumentSuggestions";
import { getConfiguredSuggestions } from "../suggestions";

const apiSource = {
  id: "api",
  label: "API",
  objectPaths: [[], [null]],
  properties: [
    {
      name: "method",
      priority: 10,
      contextWeight: 3,
      values: [
        { value: "GET", priority: 10 },
        { value: "POST", priority: 5 },
      ],
    },
    {
      name: "path",
      priority: 9,
      contextWeight: 2,
    },
    {
      name: "description",
      priority: 6,
      contextWeight: 0,
      values: [
        {
          value: "Returns data.",
          when: [
            { property: "method", equals: "GET" },
          ],
        },
      ],
    },
  ],
};

const productsSource = {
  id: "products",
  label: "Products",
  objectPaths: [[], [null]],
  properties: [
    {
      name: "sku",
      priority: 10,
      contextWeight: 3,
    },
    {
      name: "price",
      priority: 9,
      contextWeight: 2,
      values: [
        { value: 100 },
        { value: "100" },
      ],
    },
    {
      name: "description",
      priority: 6,
      contextWeight: 0,
    },
  ],
};

const config: AutocompleteConfig = {
  groupBoostFactor: 10,
  groups: [
    parseSuggestionGroup(apiSource),
    parseSuggestionGroup(productsSource),
  ],
};

// Generates suggestions using the specified cursor position
// and configuration.
function suggest(
  markedText: string,
  configuration = config,
) {
  const cursor = markedText.indexOf("│");

  if (
    cursor < 0 ||
    markedText.indexOf("│", cursor + 1) !== -1
  ) {
    throw new Error("Expected exactly one cursor marker");
  }

  const text =
    markedText.slice(0, cursor) +
    markedText.slice(cursor + 1);

  const context = getJsonContext(text, cursor);
  const analysis = analyzeJsonDocument(text);

  const fromDocument = getDocumentSuggestions(
    analysis,
    context,
    cursor,
  );

  return getConfiguredSuggestions(
    context,
    configuration,
    fromDocument,
    { analysis, cursor },
  );
}

// Extracts property names from the generated suggestions.
function propertyNames(markedText: string): string[] {
  return suggest(markedText).flatMap((suggestion) =>
    suggestion.kind === "property"
      ? [suggestion.propertyName]
      : [],
  );
}

// Extracts scalar values from the generated suggestions.
function values(markedText: string) {
  return suggest(markedText).flatMap((suggestion) =>
    suggestion.kind === "value"
      ? [suggestion.value]
      : [],
  );
}

describe("Configuration parsing and validation", () => {
  it("Generates rules for every configured object path", () => {
    const group = parseSuggestionGroup(apiSource);

    const methodPaths = group.rules
      .filter(
        (rule) =>
          rule.kind === "property" &&
          rule.suggestions.some(
            (suggestion) =>
              suggestion.kind === "property" &&
              suggestion.propertyName === "method",
          ),
      )
      .map((rule) => rule.path);

    expect(methodPaths).toEqual([[], [null]]);
  });

  it("Uses default values for optional configuration fields", () => {
    const group = parseSuggestionGroup({
      id: "minimal",
      objectPaths: [[]],
      properties: [{ name: "custom" }],
    });

    expect(group.label).toBe("minimal");
    expect(group.rules).toHaveLength(1);

    const suggestion = group.rules[0].suggestions[0];

    expect(suggestion).toMatchObject({
      kind: "property",
      priority: 0,
      contextWeight: 0,
      description: "",
    });
  });

  it("Adds an index wildcard to array item value paths", () => {
    const group = parseSuggestionGroup({
      id: "errors",
      objectPaths: [[]],
      properties: [
        {
          name: "errors",
          arrayItems: true,
          values: [{ value: "Not found" }],
        },
      ],
    });

    const rule = group.rules.find(
      (item) => item.kind === "value",
    );

    expect(rule).toBeDefined();
    expect(rule?.path).toEqual(["errors", null]);
  });

  it("Rejects a non-numeric context weight", () => {
    expect(() =>
      parseSuggestionGroup({
        id: "invalid",
        objectPaths: [[]],
        properties: [
          { name: "method", contextWeight: "high" },
        ],
      }),
    ).toThrow("contextWeight");
  });

  it("Rejects a negative context weight", () => {
    expect(() =>
      parseSuggestionGroup({
        id: "invalid",
        objectPaths: [[]],
        properties: [
          { name: "method", contextWeight: -1 },
        ],
      }),
    ).toThrow("contextWeight");
  });

  it("Rejects duplicate property definitions", () => {
    expect(() =>
      parseSuggestionGroup({
        id: "invalid",
        objectPaths: [[]],
        properties: [
          { name: "method" },
          { name: "method" },
        ],
      }),
    ).toThrow("method");
  });

  it("Rejects object values in scalar configurations", () => {
    expect(() =>
      parseSuggestionGroup({
        id: "invalid",
        objectPaths: [[]],
        properties: [
          {
            name: "author",
            values: [{ value: { name: "Alice" } }],
          },
        ],
      }),
    ).toThrow("value");
  });
});

describe("Contextual suggestion ranking", () => {
  it("Includes all groups without duplicates in an empty object", () => {
    const names = propertyNames("{│}");

    expect([...names].sort()).toEqual([
      "description",
      "method",
      "path",
      "price",
      "sku",
    ]);

    expect(new Set(names).size).toBe(names.length);
  });

  it("Boosts API properties when the method property is present", () => {
    const names = propertyNames(
      '{"method": "GET", │}',
    );

    expect(names.slice(0, 2)).toEqual([
      "path",
      "description",
    ]);

    expect(names).not.toContain("method");
  });

  it("Boosts product properties when the SKU property is present", () => {
    const names = propertyNames(
      '{"sku": "ABC", │}',
    );

    expect(names.slice(0, 2)).toEqual([
      "price",
      "description",
    ]);

    expect(names).not.toContain("sku");
  });

  it("Does not activate either group through a neutral shared property", () => {
    const names = propertyNames(
      '{"description": "", │}',
    );

    expect(names).toEqual([
      "method",
      "sku",
      "path",
      "price",
    ]);
  });

  it("Does not use nested properties to boost the outer object", () => {
    const actual = propertyNames(
      '{"metadata": {"method": "GET"}, │}',
    );

    expect(actual).toEqual(propertyNames("{│}"));
  });

  it("Does not use neighboring objects to activate the current group", () => {
    const actual = propertyNames(
      '[{"method": "GET"}, {│}]',
    );

    expect(actual).toEqual(propertyNames("{│}"));
  });

  it("Applies the maximum group boost rather than summing boosts", () => {
    const names = propertyNames(
      '{"method": "GET", "sku": "ABC", │}',
    );

    expect(names).toEqual([
      "path",
      "price",
      "description",
    ]);
  });
});

describe("Configured value suggestions", () => {
  it("Selects values according to configured conditions", () => {
    expect(
      values('{"method": "GET", "description": "│"}'),
    ).toEqual(["Returns data."]);

    expect(
      values('{"method": "POST", "description": "│"}'),
    ).toEqual([]);
  });

  it("Preserves the original scalar value types", () => {
    const result = values('{"price": │}');

    expect(result).toContain(100);
    expect(result).toContain("100");
    expect(result).toHaveLength(2);
  });

  it("Does not mutate configuration or accumulate boosts across repeated queries", () => {
    const before = JSON.stringify(config);

    const first = propertyNames(
      '{"method": "GET", │}',
    );

    const second = propertyNames(
      '{"method": "GET", │}',
    );

    expect(second).toEqual(first);
    expect(JSON.stringify(config)).toBe(before);
  });
});
import { describe, it, expect } from "vitest";

import { getJsonContext } from "../getJsonContext";
import { analyzeJsonDocument } from "../analyzeJsonDocument";
import { getDocumentSuggestions } from "../getDocumentSuggestions";
import { getJsonSuggestions } from "../suggestions";

import type {
  JsonSuggestion,
  JsonSuggestionRule,
} from "../suggestions";

type Scalar = string | number | boolean | null;

function property(
  name: string,
  priority = 0,
): JsonSuggestion {
  return {
    kind: "property",
    id: `configured-property:${name}`,
    label: name,
    description: "",
    priority,
    propertyName: name,
  };
}

function value(
  item: Scalar,
  priority = 0,
): JsonSuggestion {
  return {
    kind: "value",
    id: `configured-value:${JSON.stringify(item)}`,
    label: typeof item === "string"
      ? item
      : JSON.stringify(item),
    description: "",
    priority,
    value: item,
  };
}

function p(name: string): string {
  return `property:${name}`;
}

function v(item: Scalar): string {
  return `value:${JSON.stringify(item)}`;
}

function identify(suggestion: JsonSuggestion): string {
  return suggestion.kind === "property"
    ? p(suggestion.propertyName)
    : v(suggestion.value);
}

const rootRules: JsonSuggestionRule[] = [
  {
    kind: "property",
    path: [],
    suggestions: [
      property("method"),
      property("description"),
      property("timeout"),
    ],
  },
  {
    kind: "value",
    path: ["method"],
    suggestions: [
      value("GET", 10),
      value("POST", 5),
    ],
  },
  {
    kind: "value",
    path: ["description"],
    when: [{ property: "method", equals: "GET" }],
    suggestions: [value("Returns data.", 10)],
  },
  {
    kind: "value",
    path: ["description"],
    when: [{ property: "method", equals: "POST" }],
    suggestions: [value("Creates a resource.", 10)],
  },
];

const configuredRules: JsonSuggestionRule[] = [
  ...rootRules,
  ...rootRules.map(
    (rule): JsonSuggestionRule => ({
      ...rule,
      path: [null, ...rule.path],
    }),
  ),
];

type TestCase = {
  name: string;
  input: string;
  expected: string[];
  rules?: JsonSuggestionRule[];
  checkOrder?: boolean;
};

const cases: TestCase[] = [
  {
    name: "Returns all configured properties for an empty query",
    input: "{ │ }",
    rules: configuredRules,
    expected: [
      p("method"),
      p("description"),
      p("timeout"),
    ],
  },
  {
    name: "Excludes an existing property from suggestions",
    input: '{"method": "GET", "│"}',
    rules: configuredRules,
    expected: [
      p("description"),
      p("timeout"),
    ],
  },
  {
    name: "Excludes an existing property after the cursor",
    input: '{"│", "method": "GET"}',
    rules: configuredRules,
    expected: [
      p("description"),
      p("timeout"),
    ],
  },
  {
    name: "Preserves the currently edited property in suggestions",
    input: '{"met│hod": "GET"}',
    rules: configuredRules,
    expected: [p("method")],
  },
  {
    name: "Retrieves an unconfigured property from a sibling object",
    input: '[{"timeout": 3000}, {"ti│"}]',
    expected: [p("timeout")],
  },
  {
    name: "Does not expose nested properties at the outer level",
    input: '[{"author": {"name": "Alice"}}, {│}]',
    expected: [p("author")],
  },
  {
    name: "Retrieves properties from matching nested objects",
    input:
      '[{"author": {"name": "Alice"}}, {"author": {"na│"}}]',
    expected: [p("name")],
  },
  {
    name: "Does not mix properties from different nested paths",
    input:
      '[{"company": {"name": "Acme"}}, {"author": {"na│"}}]',
    expected: [],
  },
  {
    name: "Deduplicates configured and document-derived properties",
    input: '[{"timeout": 3000}, {"time│"}]',
    rules: configuredRules,
    expected: [p("timeout")],
  },
  {
    name: "Deduplicates repeated values from multiple objects",
    input:
      '[{"name": "Alice"}, {"name": "Alice"}, {"name": "│"}]',
    expected: [v("Alice")],
  },
  {
    name: "Retrieves nested values from matching paths",
    input:
      '[{"author": {"name": "Alice"}}, {"author": {"name": "│"}}]',
    expected: [v("Alice")],
  },
  {
    name: "Does not mix values from different properties",
    input: '[{"city": "Prague"}, {"name": "│"}]',
    expected: [],
  },
  {
    name: "Distinguishes numeric and string values",
    input:
      '[{"timeout": 3000}, {"timeout": "3000"}, {"timeout": │}]',
    expected: [v(3000), v("3000")],
  },
  {
    name: "Preserves boolean and null value types",
    input:
      '[{"result": true}, {"result": null}, {"result": │}]',
    expected: [v(true), v(null)],
  },
  {
    name: "Does not suggest the currently edited value itself",
    input: '[{"name": "Al│ice"}]',
    expected: [],
  },
  {
    name: "Matches values by substring",
    input:
      '[{"error": "Missing access token"}, {"error": "token│"}]',
    expected: [v("Missing access token")],
  },
  {
    name: "Selects the retrieval description for the GET condition",
    input: '{"method": "GET", "description": "│"}',
    rules: configuredRules,
    expected: [v("Returns data.")],
  },
  {
    name: "Selects the creation description for the POST condition",
    input: '{"method": "POST", "description": "│"}',
    rules: configuredRules,
    expected: [v("Creates a resource.")],
  },
  {
    name: "Evaluates conditions using properties after the cursor",
    input: '{"description": "│", "method": "GET"}',
    rules: configuredRules,
    expected: [v("Returns data.")],
  },
  {
    name: "Ignores sibling object properties when evaluating conditions",
    input:
      '[{"method": "POST"}, {"method": "GET", "description": "│"}]',
    rules: configuredRules,
    expected: [v("Returns data.")],
  },
  {
    name: "Excludes conditional suggestions when the required property is missing",
    input: '{"description": "│"}',
    rules: configuredRules,
    expected: [],
  },
  {
    name: "Rejects ambiguous conditions caused by duplicate properties",
    input:
      '{"method": "GET", "method": "POST", "description": "│"}',
    rules: configuredRules,
    expected: [],
  },
  {
    name: "Deduplicates configured and document-derived values",
    input: '[{"method": "GET"}, {"method": "│"}]',
    rules: configuredRules,
    expected: [v("GET"), v("POST")],
  },
  {
    name: "Ranks suggestions by priority when the query is empty",
    input: '{"method": "│"}',
    rules: configuredRules,
    expected: [v("GET"), v("POST")],
    checkOrder: true,
  },
  {
    name: "Ranks prefix matches above substring matches",
    input: '{"error": "token│"}',
    rules: [
      {
        kind: "value",
        path: ["error"],
        suggestions: [
          value("Missing token", 100),
          value("Token expired", 1),
        ],
      },
    ],
    expected: [
      v("Token expired"),
      v("Missing token"),
    ],
    checkOrder: true,
  },
  {
    name: "Returns an empty suggestion list when no context is available",
    input: '{"method": "GET"│}',
    rules: configuredRules,
    expected: [],
  },
];

// Extracts the cursor position and removes its marker.
function extractCursor(input: string) {
  const cursor = input.indexOf("│");

  if (cursor === -1 || input.indexOf("│", cursor + 1) !== -1) {
    throw new Error("Expected exactly one cursor marker");
  }

  return {
    text: input.slice(0, cursor) + input.slice(cursor + 1),
    cursor,
  };
}

describe("JSON suggestion generation", () => {
  it.each(cases)("$name", (test) => {
    const { text, cursor } = extractCursor(test.input);

    const context = getJsonContext(text, cursor);

    const analysis = analyzeJsonDocument(text);

    const fromDocument = getDocumentSuggestions(
      analysis,
      context,
      cursor,
    );

    const suggestions = getJsonSuggestions(
      context,
      test.rules ?? [],
      fromDocument.existingNames,
      fromDocument.siblingNames,
      fromDocument.valueSuggestions,
      { analysis, cursor },
    );

    const actual = suggestions.map(identify);

    // Verify that the result does not contain duplicates.
    expect(new Set(actual).size).toBe(actual.length);

    // Preserve the original order in ranking tests.
    const actualForComparison = test.checkOrder
      ? actual
      : [...actual].sort();

    const expectedForComparison = test.checkOrder
      ? test.expected
      : [...test.expected].sort();

    expect(actualForComparison).toEqual(expectedForComparison);
  });
});
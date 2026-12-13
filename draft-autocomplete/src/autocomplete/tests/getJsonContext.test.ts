import { describe, it, expect } from "vitest";

import { getJsonContext } from "../getJsonContext";
import type { JsonContext } from "../getJsonContext";

type TestCase = {
  name: string;
  input: string;
  expected: JsonContext;
};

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

const cases: TestCase[] = [
  {
    name: "Detects a property context in an empty object",
    input: "{ │ }",
    expected: {
      kind: "property",
      path: [],
      query: "",
      insideString: false,
    },
  },
  {
    name: "Detects a partially typed property name",
    input: '{"met│"}',
    expected: {
      kind: "property",
      path: [],
      query: "met",
      insideString: true,
    },
  },
  {
    name: "Detects a value context after a colon",
    input: '{"method": │}',
    expected: {
      kind: "value",
      path: ["method"],
      query: "",
      insideString: false,
    },
  },
  {
    name: "Detects a partially typed string value",
    input: '{"method": "GE│"}',
    expected: {
      kind: "value",
      path: ["method"],
      query: "GE",
      insideString: true,
    },
  },
  {
    name: "Detects the cursor in the middle of a value",
    input: '{"method": "PO│ST"}',
    expected: {
      kind: "value",
      path: ["method"],
      query: "PO",
      insideString: true,
    },
  },
  {
    name: "Returns no context after a closing quotation mark",
    input: '{"method": "GET"│}',
    expected: {
      kind: "none",
    },
  },
  {
    name: "Detects a property inside a nested object",
    input: '{"author": {"na│"}}',
    expected: {
      kind: "property",
      path: ["author"],
      query: "na",
      insideString: true,
    },
  },
  {
    name: "Detects a value in the second object of an array",
    input: '[{"name": "Alice"}, {"name": "Al│"}]',
    expected: {
      kind: "value",
      path: [1, "name"],
      query: "Al",
      insideString: true,
    },
  },
  {
    name: "Detects the second element of a value array",
    input: '{"errors": ["First", "Sec│"]}',
    expected: {
      kind: "value",
      path: ["errors", 1],
      query: "Sec",
      insideString: true,
    },
  },
  {
    name: "Ignores structural characters inside strings",
    input: '{"description": "Example: {x}, [y]", "me│"}',
    expected: {
      kind: "property",
      path: [],
      query: "me",
      insideString: true,
    },
  },
  {
    name: "Handles escaped quotation marks inside a string",
    input: String.raw`{"description": "Say \"hello\"│"}`,
    expected: {
      kind: "value",
      path: ["description"],
      query: 'Say "hello"',
      insideString: true,
    },
  },
  {
    name: "Handles an unclosed string",
    input: '{"description": "Ret│',
    expected: {
      kind: "value",
      path: ["description"],
      query: "Ret",
      insideString: true,
    },
  },
  {
    name: "Returns no context for an incomplete Unicode escape",
    input: String.raw`{"description": "\u00│`,
    expected: {
      kind: "none",
    },
  },
  {
    name: "Detects a partially typed numeric value",
    input: '{"timeout": 30│}',
    expected: {
      kind: "value",
      path: ["timeout"],
      query: "30",
      insideString: false,
    },
  },
  {
    name: "Detects a partially typed boolean value",
    input: '{"enabled": tr│}',
    expected: {
      kind: "value",
      path: ["enabled"],
      query: "tr",
      insideString: false,
    },
  },
  {
    name: "Recovers from a trailing comma in an object",
    input: '[{"name": "Alice",}, {"method": "│"}]',
    expected: {
      kind: "value",
      path: [1, "method"],
      query: "",
      insideString: true,
    },
  },
  {
    name: "Recovers from a trailing comma in an array",
    input: '{"errors": ["Example",], "method": "│"}',
    expected: {
      kind: "value",
      path: ["method"],
      query: "",
      insideString: true,
    },
  },
  {
    name: "Does not treat a missing value as complete",
    input: '[{"name": }, {"method": "│"}]',
    expected: {
      kind: "none",
    },
  },
  {
    name: "Returns no context after consecutive commas",
    input: '{"method": "GET",, "pa│"}',
    expected: {
      kind: "none",
    },
  },
  {
    name: "Returns no context for mismatched closing brackets",
    input: '{"errors": [} │',
    expected: {
      kind: "none",
    },
  },
];

describe("JSON context analysis", () => {
  it.each(cases)("$name", ({ input, expected }) => {
    const { text, cursor } = extractCursor(input);

    const actual = getJsonContext(text, cursor);

    expect(actual).toEqual(expected);
  });
});
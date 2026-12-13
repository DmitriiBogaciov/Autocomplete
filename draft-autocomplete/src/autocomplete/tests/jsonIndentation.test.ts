import { describe, it, expect } from "vitest";

import {
  getIndentUnit,
  getJsonIndentation,
} from "../jsonIndentation";

import type { JsonIndentation } from "../jsonIndentation";

describe("JSON indentation unit detection", () => {
  it("Uses a tab when no indentation is available", () => {
    expect(getIndentUnit("{}")).toBe("\t");
  });

  it("Detects two-space indentation", () => {
    expect(getIndentUnit('{\n  "method": "GET"\n}'))
      .toBe("  ");
  });

  it("Detects four-space indentation", () => {
    expect(getIndentUnit('{\n    "method": "GET"\n}'))
      .toBe("    ");
  });

  it("Detects tab indentation", () => {
    expect(getIndentUnit('{\n\t"method": "GET"\n}'))
      .toBe("\t");
  });

  it("Ignores whitespace-only lines", () => {
    expect(getIndentUnit('{\n    \n  "method": "GET"\n}'))
      .toBe("  ");
  });
});

type TestCase = {
  name: string;
  input: string;
  expected: JsonIndentation | null;
};

const cases: TestCase[] = [
  {
    name: "Calculates indentation inside a root object",
    input: "{│}",
    expected: {
      indent: "\t",
      closingIndent: "",
      closingCharacter: "}",
    },
  },
  {
    name: "Calculates indentation inside a root array",
    input: "[│]",
    expected: {
      indent: "\t",
      closingIndent: "",
      closingCharacter: "]",
    },
  },
  {
    name: "Preserves two-space indentation",
    input: '{\n  "method": "GET",│\n}',
    expected: {
      indent: "  ",
      closingIndent: "",
      closingCharacter: "}",
    },
  },
  {
    name: "Preserves four-space indentation",
    input: '{\n    "method": "GET",│\n}',
    expected: {
      indent: "    ",
      closingIndent: "",
      closingCharacter: "}",
    },
  },
  {
    name: "Preserves tab indentation",
    input: '{\n\t"method": "GET",│\n}',
    expected: {
      indent: "\t",
      closingIndent: "",
      closingCharacter: "}",
    },
  },
  {
    name: "Calculates indentation inside a nested object",
    input: '{\n  "server": {│\n  }\n}',
    expected: {
      indent: "    ",
      closingIndent: "  ",
      closingCharacter: "}",
    },
  },
  {
    name: "Calculates indentation inside a nested array",
    input: '{\n  "errors": [│\n  ]\n}',
    expected: {
      indent: "    ",
      closingIndent: "  ",
      closingCharacter: "]",
    },
  },
  {
    name: "Handles multiple containers opened on the same line",
    input: '{"operations": [{│}]}',
    expected: {
      indent: "\t\t\t",
      closingIndent: "\t\t",
      closingCharacter: "}",
    },
  },
  {
    name: "Preserves indentation in an incomplete sibling object",
    input: `[
  {
    "method": "GET"
  },
  {
    "method": "POST",│
]`,
    expected: {
      indent: "    ",
      closingIndent: "  ",
      closingCharacter: "}",
    },
  },
  {
    name: "Ignores structural characters inside strings",
    input: '{"description": "{ [ ] }",│}',
    expected: {
      indent: "\t",
      closingIndent: "",
      closingCharacter: "}",
    },
  },
  {
    name: "Returns no indentation outside a completed document",
    input: '{"method": "GET"}│',
    expected: {
      indent: "",
      closingIndent: "",
      closingCharacter: null,
    },
  },
  {
    name: "Rejects indentation inside an unclosed string",
    input: '{"description": "Incomplete│',
    expected: null,
  },
  {
    name: "Rejects indentation after mismatched closing brackets",
    input: '{"errors": [}│',
    expected: null,
  },
];

describe("JSON indentation calculation", () => {
  it.each(cases)("$name", ({ input, expected }) => {
    const cursor = input.indexOf("│");

    expect(cursor).toBeGreaterThanOrEqual(0);

    const text =
      input.slice(0, cursor) +
      input.slice(cursor + 1);

    expect(
      getJsonIndentation(text, cursor),
    ).toEqual(expected);
  });

  it("Rejects a negative cursor position", () => {
    expect(getJsonIndentation("{}", -1)).toBeNull();
  });

  it("Rejects a cursor position beyond the document", () => {
    expect(getJsonIndentation("{}", 10)).toBeNull();
  });

  it("Rejects a fractional cursor position", () => {
    expect(getJsonIndentation("{}", 0.5)).toBeNull();
  });
});
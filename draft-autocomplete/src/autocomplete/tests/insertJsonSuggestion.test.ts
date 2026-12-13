import { describe, it, expect } from "vitest";

import {
  ContentState,
  EditorState,
  SelectionState,
} from "draft-js";

import { insertJsonSuggestion } from "../insertJsonSuggestion";
import { getJsonEditorInput } from "../getJsonEditorInput";
import type { JsonSuggestion } from "../suggestions";

type TestCase = {
  name: string;
  input: string;
  suggestion: JsonSuggestion;
  expected: string;
  shouldReject?: boolean;
};

function property(name: string): JsonSuggestion {
  return {
    kind: "property",
    id: `test-property:${name}`,
    label: name,
    description: "",
    priority: 0,
    propertyName: name,
  };
}

function value(
  item: string | number | boolean | null,
): JsonSuggestion {
  return {
    kind: "value",
    id: `test-value:${JSON.stringify(item)}`,
    label: String(item),
    description: "",
    priority: 0,
    value: item,
  };
}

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

// Creates a Draft.js editor state with the specified cursor position.
function createState(input: string): EditorState {
  const { text, cursor } = extractCursor(input);
  const content = ContentState.createFromText(text);

  let remaining = cursor;

  for (const block of content.getBlocksAsArray()) {
    if (remaining <= block.getLength()) {
      const selection = SelectionState
        .createEmpty(block.getKey())
        .merge({
          anchorOffset: remaining,
          focusOffset: remaining,
          hasFocus: true,
        });

      return EditorState.forceSelection(
        EditorState.createWithContent(content),
        selection,
      );
    }

    remaining -= block.getLength() + 1;
  }

  throw new Error("Unable to set the cursor position");
}

// Restores the cursor marker for comparison with the expected result.
function getMarkedText(state: EditorState): string {
  const input = getJsonEditorInput(state);

  if (!input) {
    throw new Error(
      "Editor focus was lost or the selection is not collapsed",
    );
  }

  return (
    input.text.slice(0, input.cursor) +
    "│" +
    input.text.slice(input.cursor)
  );
}

const cases: TestCase[] = [
  {
    name: "Inserts a new property",
    input: "{ │ }",
    suggestion: property("method"),
    expected: '{ "method": │ }',
  },
  {
    name: "Replaces a partially typed property name",
    input: '{"me│"}',
    suggestion: property("method"),
    expected: '{"method": │}',
  },
  {
    name: "Does not duplicate an existing colon",
    input: '{"me│": "GET"}',
    suggestion: property("method"),
    expected: '{"method": │"GET"}',
  },
  {
    name: "Inserts a string into an empty value",
    input: '{"method": │}',
    suggestion: value("GET"),
    expected: '{"method": "GET│"}',
  },
  {
    name: "Replaces the entire value when the cursor is inside it",
    input: '{"method": "PO│ST"}',
    suggestion: value("PUT"),
    expected: '{"method": "PUT│"}',
  },
  {
    name: "Preserves the neighboring property",
    input: '{"method": "PO│ST", "timeout": 3000}',
    suggestion: value("GET"),
    expected: '{"method": "GET│", "timeout": 3000}',
  },
  {
    name: "Inserts a numeric value without quotation marks",
    input: '{"timeout": 10│00}',
    suggestion: value(3000),
    expected: '{"timeout": 3000│}',
  },
  {
    name: "Preserves the string type of a numeric string",
    input: '{"timeout": │}',
    suggestion: value("3000"),
    expected: '{"timeout": "3000│"}',
  },
  {
    name: "Does not replace the following key when inserting a property",
    input: `{
  "method": "GET",
│
  "sku": "ABC"
}`,
    suggestion: property("description"),
    expected: `{
  "method": "GET",
  "description": │
  "sku": "ABC"
}`,
  },
  {
    name: "Does not consume the next line when inserting an empty value",
    input: `{
  "description": │
  "sku": "ABC"
}`,
    suggestion: value("Returns data."),
    expected: `{
  "description": "Returns data.│"
  "sku": "ABC"
}`,
  },
  {
    name: "Inserts a boolean value without quotation marks",
    input: '{"enabled": fa│lse}',
    suggestion: value(true),
    expected: '{"enabled": true│}',
  },
  {
    name: "Inserts null without quotation marks",
    input: '{"result": │}',
    suggestion: value(null),
    expected: '{"result": null│}',
  },
  {
    name: "Escapes quotation marks inside an inserted string",
    input: '{"description": "Sa│"}',
    suggestion: value('Say "hello"'),
    expected: String.raw`{"description": "Say \"hello\"│"}`,
  },
  {
    name: "Completes an unclosed string at the end of the document",
    input: '{"description": "Ret│',
    suggestion: value("Returns data."),
    expected: '{"description": "Returns data.│"',
  },
  {
    name: "Preserves the next line when completing an unclosed string",
    input: `{
  "description": "Ret│
  "method": "GET"
}`,
    suggestion: value("Returns data."),
    expected: `{
  "description": "Returns data.│"
  "method": "GET"
}`,
  },
  {
    name: "Rejects insertion when the string boundary is ambiguous",
    input: '{"description": "Ret│ something',
    suggestion: value("Returns data."),
    expected: '{"description": "Ret│ something',
    shouldReject: true,
  },
  {
    name: "Does not consume a quotation mark belonging to another key",
    input: '{"description": "Ret│  "method": "GET"}',
    suggestion: value("Returns data."),
    expected: '{"description": "Ret│  "method": "GET"}',
    shouldReject: true,
  },
  {
    name: "Does not replace an object with a string value",
    input: '{"author": │{"name": "Alice"}}',
    suggestion: value("Alice"),
    expected: '{"author": │{"name": "Alice"}}',
    shouldReject: true,
  },
  {
    name: "Rejects a property suggestion in a value context",
    input: '{"method": "GE│"}',
    suggestion: property("description"),
    expected: '{"method": "GE│"}',
    shouldReject: true,
  },
  {
    name: "Preserves the indentation of a neighboring property",
    input: `{
  "method": "GET",
│
}`,
    suggestion: property("path"),
    expected: `{
  "method": "GET",
  "path": │
}`,
  },
  {
    name: "Calculates indentation inside an empty nested object",
    input: '{\n  "author": {\n│\n  }\n}',
    suggestion: property("name"),
    expected: '{\n  "author": {\n    "name": │\n  }\n}',
  },
];

describe("JSON suggestion insertion", () => {
  it.each(cases)("$name", (test) => {
    const before = createState(test.input);

    const after = insertJsonSuggestion(
      before,
      test.suggestion,
    );

    const actual = getMarkedText(after);

    // Verify both the resulting text and the cursor position.
    expect(actual).toBe(test.expected);

    if (test.shouldReject) {
      // Rejected insertions must preserve the original editor state.
      expect(after).toBe(before);
      return;
    }

    // Successful insertions must create a new editor state.
    expect(after).not.toBe(before);

    // Verify that undo restores the original document.
    const undone = EditorState.undo(after);

    const originalText = before
      .getCurrentContent()
      .getPlainText("\n");

    const restoredText = undone
      .getCurrentContent()
      .getPlainText("\n");

    expect(restoredText).toBe(originalText);

    // Verify that redo reapplies the insertion.
    const redone = EditorState.redo(undone);

    const reappliedText = redone
      .getCurrentContent()
      .getPlainText("\n");

    const insertedText = after
      .getCurrentContent()
      .getPlainText("\n");

    expect(reappliedText).toBe(insertedText);
  });
});
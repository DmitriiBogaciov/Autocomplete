import { describe, it, expect } from "vitest";

import {
  ContentState,
  EditorState,
  SelectionState,
} from "draft-js";

import { insertJsonPastedText } from "../insertJsonPastedText";
import { getJsonEditorInput } from "../getJsonEditorInput";

function createState(
  text = "",
  anchorOffset = 0,
  focusOffset = anchorOffset,
): EditorState {
  const content = ContentState.createFromText(text);

  const selection = SelectionState
    .createEmpty(content.getFirstBlock().getKey())
    .merge({
      anchorOffset,
      focusOffset,
      hasFocus: true,
    });

  return EditorState.forceSelection(
    EditorState.createWithContent(content),
    selection,
  );
}

function getText(state: EditorState): string {
  return state.getCurrentContent().getPlainText("\n");
}

function getBlocks(state: EditorState): string[] {
  return state
    .getCurrentContent()
    .getBlocksAsArray()
    .map((block) => block.getText());
}

describe("JSON clipboard text insertion", () => {
  it("Inserts single-line text into an empty editor", () => {
    const state = createState();
    const text = '{"method": "GET"}';

    const result = insertJsonPastedText(text, state);

    expect(getText(result)).toBe(text);
  });

  it("Splits multiline text into separate Draft.js blocks", () => {
    const text = '{\n  "method": "GET"\n}';

    const result = insertJsonPastedText(
      text,
      createState(),
    );

    expect(getBlocks(result)).toEqual([
      "{",
      '  "method": "GET"',
      "}",
    ]);
  });

  it("Normalizes Windows line endings", () => {
    const result = insertJsonPastedText(
      "{\r\n}\r\n",
      createState(),
    );

    expect(getText(result)).toBe("{\n}\n");
    expect(getBlocks(result)).toEqual(["{", "}", ""]);
  });

  it("Normalizes carriage return line endings", () => {
    const result = insertJsonPastedText(
      "{\r}",
      createState(),
    );

    expect(getText(result)).toBe("{\n}");
    expect(getBlocks(result)).toEqual(["{", "}"]);
  });

  it("Normalizes mixed line endings", () => {
    const result = insertJsonPastedText(
      "{\r\n  \n\r}",
      createState(),
    );

    expect(getBlocks(result)).toEqual([
      "{",
      "  ",
      "",
      "}",
    ]);
  });

  it("Preserves two-space indentation", () => {
    const text = '{\n  "method": "GET"\n}';

    const result = insertJsonPastedText(
      text,
      createState(),
    );

    expect(getText(result)).toBe(text);
  });

  it("Preserves four-space indentation", () => {
    const text = '{\n    "method": "GET"\n}';

    const result = insertJsonPastedText(
      text,
      createState(),
    );

    expect(getText(result)).toBe(text);
  });

  it("Preserves empty lines", () => {
    const result = insertJsonPastedText(
      "{\n\n}",
      createState(),
    );

    expect(getBlocks(result)).toEqual([
      "{",
      "",
      "}",
    ]);
  });

  it("Preserves incomplete JSON documents", () => {
    const text = '[{"method": "UPDATE"}, {"method": ]';

    const result = insertJsonPastedText(
      text,
      createState(),
    );

    expect(getText(result)).toBe(text);
  });

  it("Inserts text at the current cursor position", () => {
    const state = createState("{}", 1);

    const result = insertJsonPastedText(
      '"method": "GET"',
      state,
    );

    expect(getText(result))
      .toBe('{"method": "GET"}');
  });

  it("Replaces the selected text", () => {
    const state = createState("GET", 0, 3);

    const result = insertJsonPastedText("POST", state);

    expect(getText(result)).toBe("POST");
  });

  it("Preserves text before and after the selection", () => {
    const state = createState(
      '{"method": "GET"}',
      12,
      15,
    );

    const result = insertJsonPastedText("POST", state);

    expect(getText(result))
      .toBe('{"method": "POST"}');
  });

  it("Preserves surrounding text during multiline insertion", () => {
    const state = createState("{}", 1);

    const result = insertJsonPastedText(
      '\n  "method": "GET"\n',
      state,
    );

    expect(getBlocks(result)).toEqual([
      "{",
      '  "method": "GET"',
      "}",
    ]);
  });

  it("Places the cursor after the inserted text", () => {
    const text = '{\n  "method": "GET"\n}';

    const result = insertJsonPastedText(
      text,
      createState(),
    );

    const input = getJsonEditorInput(result);

    expect(input?.cursor).toBe(text.length);
  });

  it("Preserves editor focus after insertion", () => {
    const result = insertJsonPastedText(
      "{}",
      createState(),
    );

    expect(result.getSelection().getHasFocus())
      .toBe(true);
  });

  it("Collapses the selection after insertion", () => {
    const state = createState("GET", 0, 3);

    const result = insertJsonPastedText("POST", state);

    expect(result.getSelection().isCollapsed())
      .toBe(true);
  });

  it("Restores the original document after undo", () => {
    const state = createState("{}", 1);

    const result = insertJsonPastedText(
      '\n  "method": "GET"\n',
      state,
    );

    expect(getText(EditorState.undo(result)))
      .toBe("{}");
  });

  it("Restores the inserted document after redo", () => {
    const state = createState("{}", 1);

    const result = insertJsonPastedText(
      '\n  "method": "GET"\n',
      state,
    );

    const undone = EditorState.undo(result);
    const redone = EditorState.redo(undone);

    expect(getText(redone)).toBe(getText(result));
  });

  it("Prevents embedded line breaks inside individual blocks", () => {
    const text = `[
  {
    "method": "UPDATE",
    "path": "/products",
  },
  {
    "method":
]`;

    const result = insertJsonPastedText(
      text,
      createState(),
    );

    const blocks = getBlocks(result);

    expect(blocks).toHaveLength(8);

    expect(
      blocks.every(
        (block) =>
          !block.includes("\n") &&
          !block.includes("\r"),
      ),
    ).toBe(true);

    expect(getText(result)).toBe(text);
  });
});
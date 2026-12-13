import { describe, it, expect } from "vitest";

import {
  ContentState,
  EditorState,
  SelectionState,
} from "draft-js";

import { getJsonEditorInput } from "../getJsonEditorInput";

function createState(
  text: string,
  blockIndex = 0,
  offset = 0,
): EditorState {
  const content = ContentState.createFromText(text);
  const blocks = content.getBlocksAsArray();

  const selection = SelectionState
    .createEmpty(blocks[blockIndex].getKey())
    .merge({
      anchorOffset: offset,
      focusOffset: offset,
      hasFocus: true,
    });

  return EditorState.forceSelection(
    EditorState.createWithContent(content),
    selection,
  );
}

describe("Draft.js editor input extraction", () => {
  it("Extracts an empty document", () => {
    const state = createState("");

    expect(getJsonEditorInput(state)).toMatchObject({
      text: "",
      cursor: 0,
      blockOffset: 0,
    });
  });

  it("Extracts text from a single block", () => {
    const state = createState('{"method": "GET"}');

    expect(getJsonEditorInput(state)).toMatchObject({
      text: '{"method": "GET"}',
      cursor: 0,
    });
  });

  it("Preserves line breaks between blocks", () => {
    const text = '{\n  "method": "GET"\n}';
    const state = createState(text);

    expect(getJsonEditorInput(state)?.text).toBe(text);
  });

  it("Preserves empty lines between blocks", () => {
    const text = "{\n\n}";
    const state = createState(text);

    expect(getJsonEditorInput(state)?.text).toBe(text);
  });

  it("Preserves space indentation", () => {
    const text = '{\n    "method": "GET"\n}';
    const state = createState(text);

    expect(getJsonEditorInput(state)?.text).toBe(text);
  });

  it("Preserves tab indentation", () => {
    const text = '{\n\t"method": "GET"\n}';
    const state = createState(text);

    expect(getJsonEditorInput(state)?.text).toBe(text);
  });

  it("Calculates the cursor position in the first block", () => {
    const state = createState("abcdef", 0, 3);

    expect(getJsonEditorInput(state)?.cursor).toBe(3);
  });

  it("Calculates the cursor position in a subsequent block", () => {
    const state = createState("abc\ndef", 1, 2);

    expect(getJsonEditorInput(state)).toMatchObject({
      cursor: 6,
      blockOffset: 2,
    });
  });

  it("Accounts for empty blocks when calculating the cursor position", () => {
    const state = createState("abc\n\ndef", 2, 1);

    expect(getJsonEditorInput(state)?.cursor).toBe(6);
  });

  it("Calculates the cursor position at the end of the document", () => {
    const text = "abc\ndef";
    const state = createState(text, 1, 3);

    expect(getJsonEditorInput(state)?.cursor)
      .toBe(text.length);
  });

  it("Returns the key of the selected block", () => {
    const state = createState("abc\ndef", 1, 1);

    const expectedKey = state
      .getCurrentContent()
      .getBlocksAsArray()[1]
      .getKey();

    expect(getJsonEditorInput(state)?.blockKey)
      .toBe(expectedKey);
  });
});

describe("Draft.js selection validation", () => {
  it("Returns null when the editor has no focus", () => {
    const state = createState("abcdef");

    const selection = state.getSelection().merge({
      hasFocus: false,
    });

    const nextState = EditorState.acceptSelection(
      state,
      selection,
    );

    expect(getJsonEditorInput(nextState)).toBeNull();
  });

  it("Returns null when text is selected", () => {
    const state = createState("abcdef");

    const selection = state.getSelection().merge({
      anchorOffset: 1,
      focusOffset: 4,
      hasFocus: true,
    });

    const nextState = EditorState.forceSelection(
      state,
      selection,
    );

    expect(getJsonEditorInput(nextState)).toBeNull();
  });

  it("Returns null when selection spans multiple blocks", () => {
    const state = createState("abc\ndef");

    const blocks = state
      .getCurrentContent()
      .getBlocksAsArray();

    const selection = state.getSelection().merge({
      anchorKey: blocks[0].getKey(),
      anchorOffset: 1,
      focusKey: blocks[1].getKey(),
      focusOffset: 2,
      hasFocus: true,
    });

    const nextState = EditorState.forceSelection(
      state,
      selection,
    );

    expect(getJsonEditorInput(nextState)).toBeNull();
  });

  it("Returns null during composition input", () => {
    const state = createState("abcdef");

    const nextState = EditorState.set(state, {
      inCompositionMode: true,
    });

    expect(getJsonEditorInput(nextState)).toBeNull();
  });
});
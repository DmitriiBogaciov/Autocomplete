import {
  ContentState,
  EditorState,
  Modifier,
} from "draft-js";

export function insertJsonPastedText(
  text: string,
  currentState: EditorState,
): EditorState {
  const normalizedText = text.replace(/\r\n?/g, "\n");

  const fragment = ContentState
    .createFromText(normalizedText)
    .getBlockMap();

  const nextContent = Modifier.replaceWithFragment(
    currentState.getCurrentContent(),
    currentState.getSelection(),
    fragment,
  );

  const nextState = EditorState.push(
    currentState,
    nextContent,
    "insert-fragment",
  );

  return EditorState.forceSelection(
    nextState,
    nextContent.getSelectionAfter(),
  );
}
import { Editor } from "draft-js";
import { createPortal } from "react-dom";
import "draft-js/dist/Draft.css";
import { useState } from "react";

import { useAutocomplete } from "./autocomplete/useAutocomplete";
import {
  autocompleteConfig,
  configurationErrors,
} from "./autocomplete/configuration";

function App() {
  const {
    editorState,
    mode,
    editorContainerRef,
    suggestionListRef,
    suggestions,
    suggestionPosition,
    activeIndex,
    handleEditorChange,
    handleKeyDown,
    handleSuggestionSelect,
    handleModeChange,
    handleBeforeInput,
    handlePastedText,
    autocompleteEnabled,
    handleAutocompleteChange,
    experiment,
  } = useAutocomplete(autocompleteConfig);

  const [showExperiment, setShowExperiment] = useState<boolean>(false);

  return (
    <div
      style={{
        maxWidth: 800,
        margin: "40px auto",
        fontFamily: "sans-serif",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <h1 style={{ margin: 0 }}>Draft.js — Autocomplete</h1>

        <a
          href="https://github.com/DmitriiBogaciov/Autocomplete"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 16px",
            background: "#24292f",
            color: "#fff",
            borderRadius: 6,
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 500,
            whiteSpace: "nowrap",
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.64 1.22 3.28.93.1-.73.39-1.22.71-1.5-2.5-.28-5.12-1.25-5.12-5.56 0-1.23.44-2.23 1.16-3.02-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.09 1.15a10.73 10.73 0 0 1 5.63 0c2.14-1.45 3.08-1.15 3.08-1.15.62 1.55.23 2.7.12 2.98.72.79 1.15 1.79 1.15 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.08c0 .3.2.65.78.54A11.25 11.25 0 0 0 12 .75Z" />
          </svg>
          View on GitHub
        </a>
      </header>

      <label
        style={{
          display: "block",
          marginBottom: 16,
          textAlign: "left",
        }}
      >
        Document mode:{" "}
        <select
          value={mode}
          disabled={experiment.isRunning}
          onChange={(event) => {
            const nextMode = event.target.value;

            if (nextMode === "plain" || nextMode === "json") {
              handleModeChange(nextMode);
            }
          }}
        >
          <option value="plain">Plain text</option>
          <option value="json">JSON</option>
        </select>
      </label>

      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 16,
        }}
      >
        <input
          type="checkbox"
          checked={autocompleteEnabled}
          disabled={mode !== "json" || experiment.isRunning}
          onChange={(event) => handleAutocompleteChange(event.target.checked)}
        />
        Enable autocomplete
      </label>

      <button
        type="button"
        disabled={experiment.isRunning}
        aria-expanded={showExperiment}
        onClick={() => setShowExperiment((previous) => !previous)}
        style={{
          display: "block",
          marginBottom: 16,
        }}
      >
        {showExperiment ? "Hide experiment" : "Show experiment"}
      </button>

      {showExperiment && (
        <section
          style={{
            border: "1px solid #ddd",
            borderRadius: 8,
            padding: 16,
            marginBottom: 16,
            textAlign: "left",
          }}
        >
          <h3 style={{ marginTop: 0 }}>Editing experiment</h3>

          <div
            style={{
              display: "flex",
              gap: 8,
            }}
          >
            <button
              type="button"
              disabled={experiment.isRunning || mode !== "json"}
              onClick={() => experiment.startExperiment(autocompleteEnabled)}
            >
              Start experiment
            </button>

            <button
              type="button"
              disabled={!experiment.isRunning}
              onClick={experiment.finishExperiment}
            >
              Finish experiment
            </button>
          </div>

          <p>Status: {experiment.isRunning ? "Running" : "Not running"}</p>

          {experiment.result && (
            <div>
              <p>
                Autocomplete:{" "}
                {experiment.result.autocompleteEnabled ? "Enabled" : "Disabled"}
              </p>

              <p>
                Duration: {(experiment.result.duration / 1000).toFixed(2)} s
              </p>

              <p>Keystrokes: {experiment.result.keystrokes}</p>

              <p>
                Accepted suggestions: {experiment.result.acceptedSuggestions}
              </p>
            </div>
          )}
        </section>
      )}

      {configurationErrors.length > 0 && (
        <div
          role="alert"
          style={{
            marginBottom: 16,
            padding: 12,
            background: "#fff1f0",
            color: "#9f1239",
            textAlign: "left",
          }}
        >
          <strong>Some configurations could not be loaded:</strong>

          <ul>
            {configurationErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div
        data-testid="editor-container"
        ref={editorContainerRef}
        onKeyDownCapture={handleKeyDown}
        style={{
          border: "1px solid #ccc",
          borderRadius: 8,
          padding: 16,
          minHeight: 200,
          background: "#fff",
          color: "#111",
          textAlign: "left",
          tabSize: 2,
        }}
      >
        <Editor
          editorState={editorState}
          stripPastedStyles={mode === "json"}
          onChange={handleEditorChange}
          placeholder={
            mode === "json" ? "Start typing JSON..." : "Start typing..."
          }
          handleBeforeInput={handleBeforeInput}
          handlePastedText={handlePastedText}
        />
      </div>

      {suggestions.length > 0 &&
        suggestionPosition &&
        createPortal(
          <ul
            data-testid="suggestion-list"
            ref={suggestionListRef}
            style={{
              position: "fixed",
              left: suggestionPosition.left,
              top: suggestionPosition.top,
              width: suggestionPosition.width,
              maxHeight: suggestionPosition.maxHeight,
              overflowY: "auto",
              boxSizing: "border-box",
              zIndex: 1000,
              margin: 0,
              padding: 4,
              listStyle: "none",
              background: "#fff",
              border: "1px solid #ddd",
              borderRadius: 8,
              boxShadow: "0 4px 16px rgba(0, 0, 0, 0.15)",
            }}
          >
            {suggestions.map((suggestion, index) => (
              <li key={suggestion.id}>
                <button
                  type="button"
                  data-active={index === activeIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => handleSuggestionSelect(suggestion)}
                  style={{
                    display: "block",
                    width: "100%",
                    padding: "8px 12px",
                    border: 0,
                    borderRadius: 4,
                    textAlign: "left",
                    overflowWrap: "anywhere",
                    cursor: "pointer",
                    background: index === activeIndex ? "#dbeafe" : "#fff",
                    color: "#111",
                  }}
                >
                  <strong>{suggestion.label}</strong>

                  {suggestion.description && (
                    <span
                      style={{
                        display: "block",
                        marginTop: 4,
                      }}
                    >
                      {suggestion.description}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}

export default App;

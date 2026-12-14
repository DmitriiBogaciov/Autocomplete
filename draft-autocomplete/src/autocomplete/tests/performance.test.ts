import { describe, it, expect } from "vitest";

import { getJsonContext } from "../getJsonContext";
import { analyzeJsonDocument } from "../analyzeJsonDocument";
import { getDocumentSuggestions } from "../getDocumentSuggestions";
import { getConfiguredSuggestions } from "../suggestions";
import { autocompleteConfig } from "../configuration";

const DOCUMENT_SIZES = [10, 100, 1000];

const ITERATIONS = 100;
const WARMUP_ITERATIONS = 20;

function createDocument(objectCount: number): string {
  const objects = Array.from(
    { length: objectCount - 1 },
    (_, index) => ({
      method: index % 2 === 0 ? "GET" : "POST",
      path: `/api/v1/resource/${index}`,
      statusCode: 200,
      authenticated: true,
      timeout: 5000,
    }),
  );

  const completedObjects = objects
    .map((object) => JSON.stringify(object, null, 2))
    .join(",\n");

  return `[
${completedObjects},
{
  "method": "GET",
  "pa`;
}

function generateSuggestions(text: string) {
  const cursor = text.length;

  const context = getJsonContext(text, cursor);

  const analysis = analyzeJsonDocument(text);

  const documentSuggestions = getDocumentSuggestions(
    analysis,
    context,
    cursor,
  );

  return getConfiguredSuggestions(
    context,
    autocompleteConfig,
    documentSuggestions,
    {
      analysis,
      cursor,
    },
  );
}

function calculatePercentile(
  sortedValues: number[],
  percentile: number,
): number {
  const index = Math.max(
    0,
    Math.ceil(percentile * sortedValues.length) - 1,
  );

  return sortedValues[index];
}

function calculateMedian(sortedValues: number[]): number {
  const middle = Math.floor(sortedValues.length / 2);

  if (sortedValues.length % 2 === 0) {
    return (
      sortedValues[middle - 1] + sortedValues[middle]
    ) / 2;
  }

  return sortedValues[middle];
}

describe("Autocomplete algorithm performance", () => {
  it("Measures suggestion generation for different document sizes", () => {
    const results = [];

    for (const objectCount of DOCUMENT_SIZES) {
      const text = createDocument(objectCount);

      const initialSuggestions = generateSuggestions(text);

      expect(
        initialSuggestions.some(
          (suggestion) =>
            suggestion.kind === "property" &&
            suggestion.propertyName === "path",
        ),
      ).toBe(true);

      // Warm up the JavaScript runtime.
      for (let i = 0; i < WARMUP_ITERATIONS; i++) {
        generateSuggestions(text);
      }

      const durations: number[] = [];

      // Measure the complete suggestion generation pipeline.
      for (let i = 0; i < ITERATIONS; i++) {
        const start = performance.now();

        generateSuggestions(text);

        const end = performance.now();

        durations.push(end - start);
      }

      const sorted = [...durations].sort((a, b) => a - b);

      const average =
        durations.reduce((sum, value) => sum + value, 0) /
        durations.length;

      results.push({
        Objects: objectCount,
        Characters: text.length,
        Iterations: ITERATIONS,
        "Average (ms)": average.toFixed(3),
        "Median (ms)": calculateMedian(sorted).toFixed(3),
        "P95 (ms)": calculatePercentile(sorted, 0.95).toFixed(3),
      });
    }

    console.table(results);
  }, 60000);
});
import { describe, it, expect } from "vitest";

import { analyzeJsonDocument } from "../analyzeJsonDocument";

describe("JSON document structure analysis", () => {
  it("Returns empty results for an empty document", () => {
    const result = analyzeJsonDocument("");

    expect(result.objects).toEqual([]);
    expect(result.values).toEqual([]);
  });

  it("Detects an empty root object", () => {
    const result = analyzeJsonDocument("{}");

    expect(result.objects).toEqual([
      {
        start: 0,
        end: 1,
        path: [],
        properties: [],
      },
    ]);
  });

  it("Extracts property names from the root object", () => {
    const result = analyzeJsonDocument(
      '{"method": "GET", "path": "/users"}',
    );

    const names = result.objects[0].properties.map(
      (property) => property.name,
    );

    expect(names).toEqual(["method", "path"]);
  });

  it("Detects nested object paths", () => {
    const result = analyzeJsonDocument(
      '{"server": {"database": {"driver": "postgresql"}}}',
    );

    expect(result.objects.map((object) => object.path))
      .toEqual([
        [],
        ["server"],
        ["server", "database"],
      ]);
  });

  it("Detects object paths inside a root array", () => {
    const result = analyzeJsonDocument(
      '[{"method": "GET"}, {"method": "POST"}]',
    );

    expect(result.objects.map((object) => object.path))
      .toEqual([[0], [1]]);
  });

  it("Detects object paths inside a nested array", () => {
    const result = analyzeJsonDocument(
      '{"operations": [{"method": "GET"}, {"method": "POST"}]}',
    );

    expect(result.objects.map((object) => object.path))
      .toEqual([
        [],
        ["operations", 0],
        ["operations", 1],
      ]);
  });

  it("Keeps properties associated with their own objects", () => {
    const result = analyzeJsonDocument(
      '{"name": "Alice", "address": {"city": "Prague"}}',
    );

    expect(
      result.objects[0].properties.map(
        (property) => property.name,
      ),
    ).toEqual(["name", "address"]);

    expect(
      result.objects[1].properties.map(
        (property) => property.name,
      ),
    ).toEqual(["city"]);
  });

  it("Preserves duplicate property entries for condition validation", () => {
    const result = analyzeJsonDocument(
      '{"method": "GET", "method": "POST"}',
    );

    expect(
      result.objects[0].properties.map(
        (property) => property.name,
      ),
    ).toEqual(["method", "method"]);
  });

  it("Records accurate property source positions", () => {
    const text = '{"method": "GET"}';
    const result = analyzeJsonDocument(text);

    const property = result.objects[0].properties[0];

    expect(property.start).toBe(1);
    expect(property.end).toBe(9);

    expect(
      text.slice(property.start, property.end),
    ).toBe('"method"');
  });
});

describe("JSON scalar value extraction", () => {
  it("Extracts string values with their paths", () => {
    const result = analyzeJsonDocument(
      '{"method": "GET"}',
    );

    expect(result.values).toMatchObject([
      {
        path: ["method"],
        value: "GET",
      },
    ]);
  });

  it("Preserves scalar value types", () => {
    const result = analyzeJsonDocument(
      '{"price": 100, "text": "100", "enabled": true, "result": null}',
    );

    expect(result.values.map((entry) => entry.value))
      .toEqual([100, "100", true, null]);
  });

  it("Extracts negative and decimal numbers", () => {
    const result = analyzeJsonDocument(
      '{"temperature": -10, "price": 19.99}',
    );

    expect(result.values.map((entry) => entry.value))
      .toEqual([-10, 19.99]);
  });

  it("Extracts numbers written in exponential notation", () => {
    const result = analyzeJsonDocument(
      '{"small": 1e-3, "large": 2e3}',
    );

    expect(result.values.map((entry) => entry.value))
      .toEqual([0.001, 2000]);
  });

  it("Extracts scalar values from arrays", () => {
    const result = analyzeJsonDocument(
      '{"values": ["GET", 100, false, null]}',
    );

    expect(result.values).toMatchObject([
      { path: ["values", 0], value: "GET" },
      { path: ["values", 1], value: 100 },
      { path: ["values", 2], value: false },
      { path: ["values", 3], value: null },
    ]);
  });

  it("Decodes escaped quotation marks in strings", () => {
    const result = analyzeJsonDocument(
      String.raw`{"description": "Say \"hello\""}`,
    );

    expect(result.values[0].value)
      .toBe('Say "hello"');
  });

  it("Ignores structural characters inside string values", () => {
    const result = analyzeJsonDocument(
      '{"description": "{ [ ] }", "method": "GET"}',
    );

    expect(result.objects).toHaveLength(1);

    expect(result.values.map((entry) => entry.value))
      .toEqual(["{ [ ] }", "GET"]);
  });

  it("Records accurate scalar value source positions", () => {
    const text = '{"method": "GET"}';
    const result = analyzeJsonDocument(text);

    const entry = result.values[0];

    expect(entry.start).toBe(11);
    expect(entry.end).toBe(16);

    expect(
      text.slice(entry.start, entry.end),
    ).toBe('"GET"');
  });
});

describe("Incomplete JSON document analysis", () => {
  it("Preserves complete values before an unclosed string", () => {
    const result = analyzeJsonDocument(
      '{"method": "GET", "description": "Incomplete',
    );

    expect(result.values.map((entry) => entry.value))
      .toEqual(["GET"]);
  });

  it("Preserves completed properties in an unclosed object", () => {
    const text = '{"method": "GET",';
    const result = analyzeJsonDocument(text);

    expect(result.objects).toHaveLength(1);
    expect(result.objects[0].end).toBe(text.length);

    expect(result.values).toMatchObject([
      {
        path: ["method"],
        value: "GET",
      },
    ]);
  });

  it("Preserves values from previous sibling objects when a closing brace is missing", () => {
    const result = analyzeJsonDocument(
      '[{"method": "UPDATE"}, {"method": "GET"]',
    );

    expect(result.objects.map((object) => object.path))
      .toEqual([[0], [1]]);

    expect(result.values).toMatchObject([
      {
        path: [0, "method"],
        value: "UPDATE",
      },
      {
        path: [1, "method"],
        value: "GET",
      },
    ]);
  });

  it("Preserves previously extracted data after mismatched closing brackets", () => {
    const result = analyzeJsonDocument(
      '{"method": "GET", "errors": [}',
    );

    expect(result.values.map((entry) => entry.value))
      .toEqual(["GET"]);
  });

  it("Does not extract incomplete numeric values", () => {
    const result = analyzeJsonDocument(
      '{"method": "GET", "price": 12e',
    );

    expect(result.values.map((entry) => entry.value))
      .toEqual(["GET"]);
  });

  it("Does not extract incomplete boolean values", () => {
    const result = analyzeJsonDocument(
      '{"method": "GET", "enabled": tru',
    );

    expect(result.values.map((entry) => entry.value))
      .toEqual(["GET"]);
  });

  it("Does not extract non-finite numeric values", () => {
    const result = analyzeJsonDocument(
      '{"method": "GET", "price": 1e999}',
    );

    expect(result.values.map((entry) => entry.value))
      .toEqual(["GET"]);
  });
});
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

async function pasteText(page: Page, text: string) {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);

  await page.evaluate(async (value) => {
    await navigator.clipboard.writeText(value);
  }, text);

  await page.keyboard.press("Control+V");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test.describe("Autocomplete editor integration", () => {
  test("Loads the editor successfully", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        name: "Draft.js — Autocomplete",
      }),
    ).toBeVisible();

    await expect(page.getByTestId("editor-container")).toBeVisible();
  });

  test("Uses JSON mode by default", async ({ page }) => {
    await expect(page.getByRole("combobox")).toHaveValue("json");
  });

  test("Displays property suggestions inside a JSON object", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");

    await expect(page.getByTestId("suggestion-list")).toBeVisible();
  });

  test("Filters property suggestions while typing", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");
    await editor.pressSequentially('"meth');

    const suggestions = page.getByTestId("suggestion-list");

    await expect(suggestions).toBeVisible();

    await expect(
      suggestions.getByRole("button").filter({
        has: page.getByText("method", { exact: true }),
      }),
    ).toBeVisible();

    await expect(suggestions.getByText("price", { exact: true })).toHaveCount(
      0,
    );
  });

  test("Inserts a property suggestion using the mouse", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");
    await editor.pressSequentially('"meth');

    await page
      .getByTestId("suggestion-list")
      .getByRole("button")
      .filter({
        has: page.getByText("method", { exact: true }),
      })
      .click();

    await expect(editor).toContainText('"method":');
  });

  test("Dismisses suggestions when Escape is pressed", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");

    const suggestions = page.getByTestId("suggestion-list");

    await expect(suggestions).toBeVisible();

    await editor.press("Escape");

    await expect(suggestions).not.toBeVisible();
  });

  test("Does not display JSON suggestions in plain text mode", async ({
    page,
  }) => {
    await page.getByRole("combobox").selectOption("plain");

    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");

    await expect(page.getByTestId("suggestion-list")).not.toBeVisible();
  });

  test("Navigates suggestions using keyboard shortcuts", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");

    const suggestions = page.getByTestId("suggestion-list");
    const activeItem = suggestions.locator('[data-active="true"]');

    await expect(suggestions).toBeVisible();

    await editor.press("Alt+ArrowDown");

    await expect(activeItem).toHaveCount(1);

    const firstItem = await activeItem.locator("strong").innerText();

    await editor.press("Alt+ArrowDown");

    await expect(activeItem).toHaveCount(1);
    await expect(activeItem.locator("strong")).not.toHaveText(firstItem);

    await editor.press("Alt+ArrowUp");

    await expect(activeItem.locator("strong")).toHaveText(firstItem);
  });

  test("Inserts a property using the keyboard", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");
    await editor.pressSequentially('"method');

    const suggestions = page.getByTestId("suggestion-list");

    await expect(suggestions).toBeVisible();

    await editor.press("Alt+ArrowDown");

    await expect(suggestions.locator('[data-active="true"]')).toContainText(
      "method",
    );

    await editor.press("Alt+Enter");

    await expect(editor).toContainText('"method":');
  });

  test("Displays value suggestions after property insertion", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");
    await editor.pressSequentially('"method');

    const suggestions = page.getByTestId("suggestion-list");

    await suggestions
      .getByRole("button")
      .filter({
        has: page.getByText("method", { exact: true }),
      })
      .click();

    await expect(suggestions.getByText("GET", { exact: true })).toBeVisible();

    await expect(suggestions.getByText("POST", { exact: true })).toBeVisible();
  });

  test("Displays description suggestions for the GET method", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially('{"method": "GET", "description": ');

    const suggestions = page.getByTestId("suggestion-list");

    await expect(
      suggestions.getByText("Returns a list of available resources.", {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      suggestions.getByText("Creates a new resource.", { exact: true }),
    ).toHaveCount(0);
  });

  test("Displays description suggestions for the POST method", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially('{"method": "POST", "description": ');

    const suggestions = page.getByTestId("suggestion-list");

    await expect(
      suggestions.getByText("Creates a new resource.", { exact: true }),
    ).toBeVisible();

    await expect(
      suggestions.getByText("Returns a list of available resources.", {
        exact: true,
      }),
    ).toHaveCount(0);
  });

  test("Hides conditional suggestions when the required property is missing", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially('{"description": ');

    const suggestions = page.getByTestId("suggestion-list");

    await expect(
      suggestions.getByText("Returns a list of available resources.", {
        exact: true,
      }),
    ).toHaveCount(0);

    await expect(
      suggestions.getByText("Creates a new resource.", { exact: true }),
    ).toHaveCount(0);
  });

  test("Suggests custom properties from similar objects", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially('[{"customField": "example"}, {"custom');

    await expect(
      page
        .getByTestId("suggestion-list")
        .getByText("customField", { exact: true }),
    ).toBeVisible();
  });

  test("Suggests previously used custom values", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially('[{"method": "UPDATE"}, {"method": "UP');

    const suggestions = page.getByTestId("suggestion-list");

    await expect(
      suggestions.getByText("UPDATE", { exact: true }),
    ).toBeVisible();

    await expect(
      suggestions.getByText(
        "Previously used at a similar location in this document.",
        { exact: true },
      ),
    ).toBeVisible();
  });

  test("Does not suggest duplicate properties in the current object", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially('{"method": "GET",');
    await editor.press("Enter");

    const suggestions = page.getByTestId("suggestion-list");

    await expect(suggestions).toBeVisible();

    await expect(suggestions.getByText("path", { exact: true })).toBeVisible();

    await expect(suggestions.getByText("method", { exact: true })).toHaveCount(
      0,
    );
  });

  test("Does not reuse values from unrelated document paths", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially(
      '[{"customField": "CUSTOM_VALUE"}, {"anotherField": ',
    );

    await expect(
      page
        .getByTestId("suggestion-list")
        .getByText("CUSTOM_VALUE", { exact: true }),
    ).toHaveCount(0);
  });

  test("Pastes multiline JSON into separate editor blocks", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();

    await pasteText(page, '{\n  "method": "GET",\n  "path": "/users"\n}');

    const blocks = editor.locator("[data-block]");

    await expect(blocks).toHaveCount(4);

    expect(await blocks.allTextContents()).toEqual([
      "{",
      '  "method": "GET",',
      '  "path": "/users"',
      "}",
    ]);
  });

  test("Preserves indentation when pasting JSON", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();

    await pasteText(page, '{\n    "method": "GET"\n}');

    const blocks = editor.locator("[data-block]");

    await expect(blocks).toHaveCount(3);

    expect(await blocks.allTextContents()).toEqual([
      "{",
      '    "method": "GET"',
      "}",
    ]);
  });

  test("Displays document-based suggestions after pasting JSON", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();

    await pasteText(page, '[\n  {"method": "UPDATE"},\n  {"method": "UP');

    await expect(
      page.getByTestId("suggestion-list").getByText("UPDATE", { exact: true }),
    ).toBeVisible();
  });

  test("Automatically indents a new line inside a JSON object", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");

    const blocks = editor.locator("[data-block]");

    await expect(blocks).toHaveCount(2);

    expect(await blocks.allTextContents()).toEqual(["{", "\t"]);
  });

  test("Preserves the existing four-space indentation style", async ({
    page,
  }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();

    await pasteText(page, '{\n    "method": "GET",');

    await editor.press("Enter");

    const blocks = editor.locator("[data-block]");

    await expect(blocks).toHaveCount(3);

    expect(await blocks.allTextContents()).toEqual([
      "{",
      '    "method": "GET",',
      "    ",
    ]);
  });

  test("Places closing braces on a separate line", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{}");
    await editor.press("ArrowLeft");
    await editor.press("Enter");

    const blocks = editor.locator("[data-block]");

    await expect(blocks).toHaveCount(3);

    expect(await blocks.allTextContents()).toEqual(["{", "\t", "}"]);
  });

  test("Undoes an inserted autocomplete suggestion", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");
    await editor.pressSequentially('"meth');

    const originalText = await editor.locator("[data-block]").allTextContents();

    await page
      .getByTestId("suggestion-list")
      .getByText("method", { exact: true })
      .click();

    await expect(editor).toContainText('"method":');

    await editor.press("Control+Z");

    expect(await editor.locator("[data-block]").allTextContents()).toEqual(
      originalText,
    );
  });

  test("Redoes an inserted autocomplete suggestion", async ({ page }) => {
    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");
    await editor.pressSequentially('"meth');

    await page
      .getByTestId("suggestion-list")
      .getByText("method", { exact: true })
      .click();

    await expect(editor).toContainText('"method":');

    const completedText = await editor
      .locator("[data-block]")
      .allTextContents();

    await editor.press("Control+Z");
    await expect(editor).not.toContainText('"method":');

    await editor.press("Control+Shift+Z");

    await expect(editor).toContainText('"method":');

    expect(await editor.locator("[data-block]").allTextContents()).toEqual(
      completedText,
    );
  });
  test("Disables autocomplete without changing JSON mode", async ({ page }) => {
    await page
      .getByRole("checkbox", {
        name: "Enable autocomplete",
      })
      .uncheck();

    await expect(page.getByRole("combobox")).toHaveValue("json");

    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");
    await editor.pressSequentially('"meth');

    await expect(editor).toContainText('"meth');

    await expect(page.getByTestId("suggestion-list")).not.toBeVisible();
  });

  test("Restores autocomplete after enabling it again", async ({ page }) => {
    const toggle = page.getByRole("checkbox", {
      name: "Enable autocomplete",
    });

    await toggle.uncheck();
    await toggle.check();

    const editor = page
      .getByTestId("editor-container")
      .locator('[contenteditable="true"]');

    await editor.click();
    await editor.pressSequentially("{");
    await editor.press("Enter");
    await editor.pressSequentially('"meth');

    await expect(
      page.getByTestId("suggestion-list").getByText("method", { exact: true }),
    ).toBeVisible();
  });
});

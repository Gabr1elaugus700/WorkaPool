import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StatusBadge } from "./StatusBadge";

describe("StatusBadge", () => {
  it("renders its children", () => {
    const markup = renderToStaticMarkup(
      React.createElement(StatusBadge, { tone: "success", children: "Ativo" }),
    );
    assert.match(markup, /Ativo/);
  });

  it("maps each of the four tones to a distinct semantic style", () => {
    const success = renderToStaticMarkup(
      React.createElement(StatusBadge, { tone: "success", children: "s" }),
    );
    assert.match(success, /bg-primary/);

    const warning = renderToStaticMarkup(
      React.createElement(StatusBadge, { tone: "warning", children: "w" }),
    );
    assert.match(warning, /bg-warning/);

    const danger = renderToStaticMarkup(
      React.createElement(StatusBadge, { tone: "danger", children: "d" }),
    );
    assert.match(danger, /bg-destructive/);

    const neutral = renderToStaticMarkup(
      React.createElement(StatusBadge, { tone: "neutral", children: "n" }),
    );
    assert.match(neutral, /text-muted-foreground/);
    assert.doesNotMatch(neutral, /bg-primary|bg-warning|bg-destructive/);
  });
});

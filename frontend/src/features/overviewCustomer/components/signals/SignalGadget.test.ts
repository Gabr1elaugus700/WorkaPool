import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SignalGadget } from "./SignalGadget";

describe("SignalGadget", () => {
  it("renders label, value and an optional hint", () => {
    const markup = renderToStaticMarkup(
      React.createElement(SignalGadget, {
        label: "Recência",
        value: "12 dias",
        hint: "Ciclo de 30 dias",
      }),
    );

    assert.match(markup, /Recência/);
    assert.match(markup, /12 dias/);
    assert.match(markup, /Ciclo de 30 dias/);
  });

  it("colors the value by semantic tone", () => {
    const success = renderToStaticMarkup(
      React.createElement(SignalGadget, {
        label: "A",
        value: "ok",
        tone: "success",
      }),
    );
    assert.match(success, /text-primary/);

    const warning = renderToStaticMarkup(
      React.createElement(SignalGadget, {
        label: "A",
        value: "ok",
        tone: "warning",
      }),
    );
    assert.match(warning, /text-warning/);

    const danger = renderToStaticMarkup(
      React.createElement(SignalGadget, {
        label: "A",
        value: "ok",
        tone: "danger",
      }),
    );
    assert.match(danger, /text-destructive/);
  });

  it("defaults to a neutral, non-semantic value color", () => {
    const markup = renderToStaticMarkup(
      React.createElement(SignalGadget, {
        label: "Margem",
        value: "22,5%",
      }),
    );
    assert.doesNotMatch(markup, /text-primary|text-warning|text-destructive/);
  });
});

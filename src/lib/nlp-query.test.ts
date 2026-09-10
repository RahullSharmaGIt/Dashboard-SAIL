import { describe, expect, it } from "vitest";
import { validateParsedQuery, visualizationFor } from "./nlp-query";

describe("NLP chart inference", () => {
  it.each([
    [{ intent: "comparison", groupBy: "department", visualization: "bar" }, "bar"],
    [{ intent: "comparison", groupBy: "expense_category", visualization: "pie" }, "pie"],
    [{ intent: "monthly_trend", groupBy: "month", visualization: "line" }, "line"],
  ])("maps %s to %s", (input, expected) => {
    expect(visualizationFor(validateParsedQuery(input)).type).toBe(expected);
  });
});

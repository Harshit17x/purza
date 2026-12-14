import { describe, expect, it } from "vitest";
import { maskBody } from "../live-feed";

describe("live feed masking", () => {
  it("hides handover codes and phone numbers, keeps prices and part numbers", () => {
    expect(maskBody("Your handover code: 482913. Give it to the shop.")).toBe(
      "Your handover code: ••••••. Give it to the shop.",
    );
    expect(maskBody("Call +91 98765 43210 or 9876543210")).toBe("Call ••••• ••••• or ••••• •••••");
    expect(maskBody("6205 2RS × 2, ₹420 each, 18 min")).toBe("6205 2RS × 2, ₹420 each, 18 min");
  });
});

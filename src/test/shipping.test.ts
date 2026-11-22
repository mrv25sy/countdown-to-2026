import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/store-client", () => ({ storeClient: {} }));
import { areasFor, openAreasFor, placeState, setShipping } from "@/data/shipping";

describe("shipping destinations", () => {
  setShipping([{ id: "x", name: "X", branches: { Homs: { A: [], B: [], C: [] }, Hama: { D: [] } }, states: { "Homs|B": "off", "Homs|C": "hidden", Hama: "off" } }]);
  it("faded city is shown but not choosable", () => {
    expect(areasFor("x", "Homs")).toEqual(["A", "B"]);
    expect(openAreasFor("x", "Homs")).toEqual(["A"]);
  });
  it("faded governorate makes its cities unavailable", () => {
    expect(placeState("x", "Hama")).toBe("off");
    expect(placeState("x", "Hama", "D")).toBe("off");
  });
});

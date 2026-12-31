import { beforeEach, describe, expect, it } from "vitest";
import { authHeader } from "../../src/helper/authHeader";

describe("authHeader", () => {
  beforeEach(() => localStorage.clear());

  it("envia o token quando ha sessao", () => {
    localStorage.setItem("accessToken", "abc");
    expect(authHeader()).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer abc",
    });
  });

  it("nao envia Authorization sem sessao", () => {
    expect(authHeader()).toEqual({ "Content-Type": "application/json" });
  });
});

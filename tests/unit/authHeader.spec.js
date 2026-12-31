import { beforeEach, describe, expect, it } from "vitest";
import { authHeader } from "../../src/helper/authHeader";
import { setAccessToken } from "../../src/services/session";

describe("authHeader", () => {
  beforeEach(() => setAccessToken(null));

  it("envia o token quando ha sessao", () => {
    setAccessToken("abc");
    expect(authHeader()).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer abc",
    });
  });

  it("nao envia Authorization sem sessao", () => {
    expect(authHeader()).toEqual({ "Content-Type": "application/json" });
  });
});

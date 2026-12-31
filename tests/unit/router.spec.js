import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import router from "../../src/router";

const tokenOf = (payload) => {
  const encode = (value) => btoa(JSON.stringify(value));
  return `${encode({ alg: "none" })}.${encode(payload)}.x`;
};
const inOneHour = () => Math.floor(Date.now() / 1000) + 3600;

describe("router", () => {
  const go = async (path) => {
    await router.push(path);
    return router.currentRoute.value.fullPath;
  };

  beforeEach(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    localStorage.clear();
    await router.push("/signup");
  });

  afterEach(() => {
    // Avisos do vue-router, como o de API obsoleta
    expect(console.warn).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it.each(["/dashboard", "/dashboard/billings", "/charge-history", "/docs"])(
    "%s sem login vai para a entrada",
    async (path) => {
      expect(await go(path)).toBe("/signin");
    }
  );

  it.each([
    ["expirado", () => tokenOf({ email: "ana@email.com", exp: 1 })],
    ["inválido", () => "abc"],
  ])("token %s é removido e vai para a entrada", async (name, token) => {
    localStorage.setItem("accessToken", token());

    expect(await go("/dashboard")).toBe("/signin");
    expect(localStorage.getItem("accessToken")).toBeNull();
  });

  it("com login, abre as telas do painel", async () => {
    localStorage.setItem(
      "accessToken",
      tokenOf({ email: "ana@email.com", exp: inOneHour() })
    );

    expect(await go("/docs")).toBe("/docs");
  });

  it("quem não tem acesso à auditoria volta para o painel", async () => {
    localStorage.setItem(
      "accessToken",
      tokenOf({ email: "ana@email.com", exp: inOneHour() })
    );

    expect(await go("/dashboard/audit")).toBe("/dashboard");
  });

  it("a raiz leva para a entrada e a sessão expirada chega na URL", async () => {
    expect(await go("/")).toBe("/signin");
    expect(await go({ path: "/signin", query: { expired: "1" } })).toBe(
      "/signin?expired=1"
    );
  });
});

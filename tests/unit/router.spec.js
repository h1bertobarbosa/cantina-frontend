import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import router from "../../src/router";
import { setAccessToken } from "../../src/services/session";
import { openPage } from "../../src/utils/openPage";

vi.mock("../../src/utils/openPage", () => ({ openPage: vi.fn() }));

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
    window.scrollTo = vi.fn();
    openPage.mockClear();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 401 }));
    setAccessToken(null);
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

  it("renova a sessão ao recarregar ou com o token expirado", async () => {
    for (const token of [null, tokenOf({ exp: 1 })]) {
      setAccessToken(token);
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ accessToken: tokenOf({ exp: inOneHour() }) }),
      });

      expect(await go("/docs")).toBe("/docs");
      await router.push("/signup");
    }
  });

  it("sem conexão para renovar, vai para a entrada", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetch.mockRejectedValueOnce(new Error("offline"));

    expect(await go("/dashboard")).toBe("/signin");
  });

  it("com login, abre as telas do painel", async () => {
    setAccessToken(tokenOf({ email: "ana@email.com", exp: inOneHour() }));

    expect(await go("/docs")).toBe("/docs");
  });

  it("quem não tem acesso à auditoria volta para o painel", async () => {
    setAccessToken(tokenOf({ role: "admin", exp: inOneHour() }));

    expect(await go("/dashboard/audit")).toBe("/dashboard");
  });

  it("o auditor abre a auditoria", async () => {
    setAccessToken(tokenOf({ role: "auditor", exp: inOneHour() }));

    expect(await go("/dashboard/audit")).toBe("/dashboard/audit");
  });

  it("a raiz leva para a entrada e a sessão expirada chega na URL", async () => {
    expect(await go("/")).toBe("/signin");
    expect(await go({ path: "/signin", query: { expired: "1" } })).toBe(
      "/signin?expired=1"
    );
  });

  it.each(["/nao-existe", "/dashboard/nao-existe"])(
    "%s mostra a página não encontrada, mesmo sem login",
    async (path) => {
      expect(await go(path)).toBe(path);

      const [{ components }] = router.currentRoute.value.matched;
      expect(components.default.__name).toBe("NotFoundPage");
    }
  );

  describe("rolagem", () => {
    const { scrollBehavior } = router.options;
    const signin = { path: "/signin", hash: "" };
    const docs = { path: "/docs", hash: "" };

    it("volta ao topo ao trocar de tela", () => {
      expect(scrollBehavior(docs, signin, null)).toEqual({ top: 0 });
    });

    it("restaura a posição ao voltar", () => {
      const saved = { left: 0, top: 500 };
      expect(scrollBehavior(docs, signin, saved)).toBe(saved);
    });

    it("vai até a seção do link", () => {
      expect(scrollBehavior({ ...docs, hash: "#faq" }, docs, null)).toEqual({
        el: "#faq",
        top: 32,
      });
    });

    it("não rola quando só a query muda", () => {
      expect(scrollBehavior(docs, { ...docs }, null)).toBe(false);
    });
  });

  describe("arquivo da tela não encontrado", () => {
    const missingFile = (props) => Object.assign(new Error("Falhou"), props);
    const failAt = async (target, error) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const removeRoute = target.addRoute({
        path: "/quebrada",
        component: () => Promise.reject(error),
      });
      await expect(target.push("/quebrada?a=1")).rejects.toBe(error);
      removeRoute();
    };

    it.each([
      ["JavaScript", { name: "ChunkLoadError" }],
      ["CSS", { code: "CSS_CHUNK_LOAD_FAILED" }],
    ])("%s: carrega o destino do zero", async (type, props) => {
      await failAt(router, missingFile(props));

      expect(openPage.mock.calls).toEqual([["/quebrada?a=1"]]);
    });

    it("não recarrega por outros erros", async () => {
      await failAt(router, new Error("Defeito na tela"));

      expect(openPage).not.toHaveBeenCalled();
    });

    it("não recarrega sem parar se falhar logo ao abrir", async () => {
      vi.resetModules();
      const { default: freshRouter } = await import("../../src/router");
      const { openPage: freshOpenPage } = await import(
        "../../src/utils/openPage"
      );
      freshOpenPage.mockClear();

      await failAt(freshRouter, missingFile({ name: "ChunkLoadError" }));

      expect(freshOpenPage).not.toHaveBeenCalled();
    });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiService } from "../../src/services/apiService";
import { getAccessToken, setAccessToken } from "../../src/services/session";
import router from "../../src/router";
import store from "../../src/store";

vi.mock("../../src/router", () => ({ default: { push: vi.fn() } }));

function stubFetch(status) {
  const fetchMock = vi.fn().mockResolvedValue({ status });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("apiService", () => {
  beforeEach(() => {
    router.push.mockClear();
    setAccessToken("abc");
  });

  it("get chama a URL do backend com o token", async () => {
    const fetchMock = stubFetch(200);

    await apiService.get("/clients");

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/clients");
    expect(options.method).toBe("GET");
    expect(options.headers.Authorization).toBe("Bearer abc");
  });

  it.each(["post", "put", "patch", "delete"])(
    "%s envia o corpo em JSON",
    async (verb) => {
      const fetchMock = stubFetch(200);

      await apiService[verb]("/clients", { name: "Ana" });

      const [, options] = fetchMock.mock.calls[0];
      expect(options.method).toBe(verb.toUpperCase());
      expect(options.body).toBe('{"name":"Ana"}');
    }
  );

  describe("401", () => {
    const json = (status, body) => ({
      status,
      ok: status < 400,
      json: async () => body,
    });

    it("renova a sessao uma vez e repete as requisicoes", async () => {
      const fetchMock = vi.fn(async (url, { headers }) => {
        if (url.endsWith("/auth/refresh")) {
          return json(200, { accessToken: "novo" });
        }
        return json(headers.Authorization === "Bearer novo" ? 200 : 401);
      });
      vi.stubGlobal("fetch", fetchMock);

      const responses = await Promise.all([
        apiService.get("/clients"),
        apiService.post("/sales", { id: 1 }),
      ]);

      expect(responses.map(({ status }) => status)).toEqual([200, 200]);
      const urls = fetchMock.mock.calls.map(([url]) => url);
      expect(urls.filter((url) => url.endsWith("/auth/refresh"))).toHaveLength(1);
      expect(fetchMock.mock.calls.at(-1)[1].body).toBe('{"id":1}');
      expect(router.push).not.toHaveBeenCalled();
    });

    it("volta ao login quando a sessao acabou", async () => {
      stubFetch(401);

      await apiService.get("/clients");

      expect(getAccessToken()).toBeNull();
      expect(router.push).toHaveBeenCalledWith({
        path: "/signin",
        query: { expired: "1" },
      });
    });

    it("nao encerra a sessao se a renovacao falhar por outro motivo", async () => {
      vi.stubGlobal("fetch", async (url) =>
        json(url.endsWith("/auth/refresh") ? 503 : 401)
      );

      await expect(apiService.get("/clients")).rejects.toThrow("503");
      expect(getAccessToken()).toBe("abc");
      expect(router.push).not.toHaveBeenCalled();
    });

    it("no login significa senha errada e nao redireciona", async () => {
      const fetchMock = stubFetch(401);

      await apiService.post("/signin", {});

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(router.push).not.toHaveBeenCalled();
    });
  });

  it("liga o loading durante a requisicao e desliga mesmo com falha de rede", async () => {
    let loadingDuringRequest;
    vi.stubGlobal("fetch", () => {
      loadingDuringRequest = store.getters.isLoading;
      return Promise.reject(new Error("offline"));
    });

    await expect(apiService.get("/clients")).rejects.toThrow("offline");

    expect(loadingDuringRequest).toBe(true);
    expect(store.getters.isLoading).toBe(false);
  });
});

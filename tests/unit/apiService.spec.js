import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiService } from "../../src/services/apiService";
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
    localStorage.setItem("accessToken", "abc");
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

  it("401 encerra a sessao e volta ao login", async () => {
    stubFetch(401);

    await apiService.get("/clients");

    expect(localStorage.getItem("accessToken")).toBeNull();
    expect(router.push).toHaveBeenCalledWith({
      path: "/signin",
      query: { expired: "1" },
    });
  });

  it("401 no login significa senha errada e nao redireciona", async () => {
    stubFetch(401);

    await apiService.post("/signin", {});

    expect(localStorage.getItem("accessToken")).toBe("abc");
    expect(router.push).not.toHaveBeenCalled();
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

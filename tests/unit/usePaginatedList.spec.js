import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, reactive } from "vue";
import { usePaginatedList } from "../../src/composables/usePaginatedList";
import { apiService } from "../../src/services/apiService";

vi.mock("../../src/services/apiService", () => ({
  apiService: { get: vi.fn() },
}));

const reply = (body, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});
const pageOf = (names, meta = {}) =>
  reply({
    data: names.map((name) => ({ name })),
    meta: { page: 1, perPage: 10, total: names.length, ...meta },
  });

function deferred() {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
}

describe("usePaginatedList", () => {
  let scope;
  const setup = (options) => {
    scope = effectScope();
    return scope.run(() =>
      usePaginatedList("/products", {
        sortParam: "orderBy",
        defaultSortField: "name",
        errorMessage: "Falha ao listar.",
        ...options,
      })
    );
  };
  const lastQuery = () => {
    const [url] = apiService.get.mock.calls.at(-1);
    return Object.fromEntries(new URLSearchParams(url.split("?")[1]));
  };
  const names = (list) => list.items.value.map((item) => item.name);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    apiService.get.mockReset().mockResolvedValue(pageOf(["a"]));
  });

  afterEach(() => {
    scope.stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("carrega a lista e a paginacao", async () => {
    apiService.get.mockResolvedValue(
      pageOf(["a", "b"], { page: 2, perPage: 20, total: 22 })
    );
    const list = setup();

    const loading = list.load();
    expect(list.loading.value).toBe(true);
    await loading;

    expect(names(list)).toEqual(["a", "b"]);
    expect(list.total.value).toBe(22);
    expect(list.firstRecordIndex.value).toBe(20);
    expect(list.loading.value).toBe(false);
  });

  it("usa o nome de parametro de ordenacao do endpoint", async () => {
    const list = setup({ sortParam: "sortBy" });

    await list.load();

    expect(lastQuery()).toEqual({
      page: "1",
      perPage: "10",
      sortBy: "name",
      orderDir: "asc",
    });
  });

  it("ordena a partir da primeira pagina e volta ao padrao ao remover a ordenacao", async () => {
    const list = setup();
    await list.handlePageChange({ page: 2, rows: 20 });
    expect(lastQuery()).toMatchObject({ page: "3", perPage: "20" });

    await list.handleSort({ sortField: "price", sortOrder: -1 });
    expect(lastQuery()).toMatchObject({
      page: "1",
      orderBy: "price",
      orderDir: "desc",
    });

    await list.handleSort({ sortField: null, sortOrder: null });
    expect(lastQuery()).toMatchObject({ orderBy: "name", orderDir: "asc" });
  });

  it("espera a digitacao parar antes de buscar", async () => {
    const list = setup();

    list.searchQuery.value = "ca";
    await nextTick();
    vi.advanceTimersByTime(399);
    list.searchQuery.value = "cafe";
    await nextTick();
    vi.advanceTimersByTime(399);
    expect(apiService.get).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(apiService.get).toHaveBeenCalledTimes(1);
    expect(lastQuery()).toMatchObject({ search: "cafe", page: "1" });
  });

  it("ignora a resposta antiga que chega por ultimo", async () => {
    const old = deferred();
    const current = deferred();
    apiService.get
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(current.promise);
    const list = setup();

    const first = list.load();
    const second = list.load();
    old.resolve(reply({ message: "erro antigo" }, 500));
    await first;
    expect(list.loading.value).toBe(true);
    expect(list.errorMessages.value).toEqual([]);

    current.resolve(pageOf(["novo"]));
    await second;
    expect(names(list)).toEqual(["novo"]);
    expect(list.loading.value).toBe(false);
  });

  it("mostra a mensagem da API e limpa na proxima carga", async () => {
    const list = setup();
    apiService.get.mockResolvedValueOnce(reply({ message: "Negado" }, 403));
    await list.load();
    expect(list.errorMessages.value).toEqual(["Negado"]);

    apiService.get.mockResolvedValueOnce(reply({}, 500));
    await list.load();
    expect(list.errorMessages.value).toEqual(["Erro 500: Falha ao listar."]);

    await list.load();
    expect(list.errorMessages.value).toEqual([]);
  });

  it("nao mostra a mensagem tecnica quando falta conexao", async () => {
    apiService.get.mockRejectedValue(new TypeError("Failed to fetch"));
    const list = setup();

    await list.load();

    expect(list.errorMessages.value).toEqual(["Falha ao listar."]);
    expect(list.loading.value).toBe(false);
  });

  it.each([
    ["erro da API", () => Promise.resolve(reply({ message: "Negado" }, 403))],
    ["falta de conexao", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("esvazia a lista em caso de %s", async (_, response) => {
    const list = setup();
    await list.load();
    expect(names(list)).toEqual(["a"]);

    apiService.get.mockImplementationOnce(response);
    await list.load();

    expect(names(list)).toEqual([]);
    expect(list.total.value).toBe(0);
  });

  it("volta uma pagina ao remover o unico item dela", async () => {
    apiService.get.mockResolvedValue(pageOf(["a"], { page: 3, total: 21 }));
    const list = setup();
    await list.load();

    await list.reloadAfterRemoval();

    expect(lastQuery().page).toBe("2");
  });

  it("fica na mesma pagina ao remover um entre varios itens", async () => {
    apiService.get.mockResolvedValue(pageOf(["a", "b"], { page: 3 }));
    const list = setup();
    await list.load();

    await list.reloadAfterRemoval();

    expect(lastQuery().page).toBe("3");
  });

  describe("filtros extras", () => {
    const setupFilters = (validateFilters) => {
      const filters = reactive({ clientId: null, startDate: "" });
      const list = setup({ getFilters: () => ({ ...filters }), validateFilters });
      return { filters, list };
    };

    it("envia so os filtros preenchidos e volta para a primeira pagina", async () => {
      const { filters, list } = setupFilters();
      await list.handlePageChange({ page: 2, rows: 10 });
      expect(lastQuery()).not.toHaveProperty("clientId");

      filters.clientId = "c1";
      await nextTick();

      expect(apiService.get).toHaveBeenCalledTimes(2);
      expect(lastQuery()).toMatchObject({ page: "1", clientId: "c1" });
      expect(lastQuery()).not.toHaveProperty("startDate");
    });

    it("com filtro invalido, mostra o erro sem requisitar e ignora a resposta pendente", async () => {
      const pending = deferred();
      apiService.get.mockReturnValueOnce(pending.promise);
      const { filters, list } = setupFilters(() =>
        filters.startDate === "ruim" ? "Periodo invalido." : null
      );
      const first = list.load();

      filters.startDate = "ruim";
      await nextTick();
      pending.resolve(pageOf(["antigo"]));
      await first;

      expect(apiService.get).toHaveBeenCalledTimes(1);
      expect(list.errorMessages.value).toEqual(["Periodo invalido."]);
      expect(names(list)).toEqual([]);
      expect(list.loading.value).toBe(false);

      filters.startDate = "2026-03-05";
      await nextTick();
      expect(apiService.get).toHaveBeenCalledTimes(2);
      expect(list.errorMessages.value).toEqual([]);
    });
  });

  it("cancela a busca pendente ao sair da tela", async () => {
    const list = setup();
    list.searchQuery.value = "cafe";
    await nextTick();

    scope.stop();
    vi.advanceTimersByTime(1000);

    expect(apiService.get).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from "vitest";
import { normalizeMessages } from "../../src/utils/normalizeMessages";

describe("normalizeMessages", () => {
  it.each([
    ["texto", "E-mail ja cadastrado", ["E-mail ja cadastrado"]],
    ["lista", ["a", "b"], ["a", "b"]],
    ["Error", new Error("falhou"), ["falhou"]],
    ["objeto com lista", { message: ["a", "b"] }, ["a", "b"]],
  ])("mantem a mensagem recebida como %s", (_, error, expected) => {
    expect(normalizeMessages(error, "padrao")).toEqual(expected);
  });

  it.each([[undefined], [null], [""], [[]], [{}]])(
    "usa a mensagem padrao para %j",
    (error) => {
      expect(normalizeMessages(error, "padrao")).toEqual(["padrao"]);
    }
  );
});

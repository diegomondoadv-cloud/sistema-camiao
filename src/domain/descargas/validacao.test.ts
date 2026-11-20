import { describe, it, expect } from "vitest";
import { descargaSchema, situacaoDescarga } from "./validacao";

describe("descargaSchema", () => {
  it("aceita uma descarga reembolsável válida", () => {
    const r = descargaSchema.safeParse({
      data: new Date("2026-11-10T12:00:00Z"),
      valor: 150,
      tipo: "reembolsavel",
      cavaloId: "c1",
      viagemId: null,
      observacoes: "chapa no cliente X",
    });
    expect(r.success).toBe(true);
  });

  it("aceita uma descarga custo próprio sem vínculos", () => {
    const r = descargaSchema.safeParse({
      data: new Date("2026-11-10T12:00:00Z"),
      valor: 80,
      tipo: "custo_proprio",
      cavaloId: null,
      viagemId: null,
      observacoes: null,
    });
    expect(r.success).toBe(true);
  });

  it("rejeita valor zero ou negativo", () => {
    for (const v of [0, -10]) {
      const r = descargaSchema.safeParse({
        data: new Date(),
        valor: v,
        tipo: "custo_proprio",
        cavaloId: null,
        viagemId: null,
        observacoes: null,
      });
      expect(r.success).toBe(false);
    }
  });

  it("rejeita tipo inválido", () => {
    const r = descargaSchema.safeParse({
      data: new Date(),
      valor: 100,
      tipo: "qualquer",
      cavaloId: null,
      viagemId: null,
      observacoes: null,
    });
    expect(r.success).toBe(false);
  });
});

describe("situacaoDescarga", () => {
  it("custo_proprio é sempre 'custo'", () => {
    expect(situacaoDescarga("custo_proprio", false)).toBe("custo");
    expect(situacaoDescarga("custo_proprio", true)).toBe("custo");
  });

  it("reembolsável não reembolsado fica 'a_receber'", () => {
    expect(situacaoDescarga("reembolsavel", false)).toBe("a_receber");
  });

  it("reembolsável reembolsado fica 'recebido'", () => {
    expect(situacaoDescarga("reembolsavel", true)).toBe("recebido");
  });
});

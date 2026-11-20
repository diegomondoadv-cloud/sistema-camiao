/**
 * Validação de DESCARGAS (camada de domínio, pura e testável).
 *
 * Descarga = cobrança da descarga/chapa que o transportador paga. Dois tipos:
 *  - "reembolsavel": o cliente devolve o valor → funciona como conta a receber
 *    (controla "reembolsado"); NÃO é custo no resultado.
 *  - "custo_proprio": é custo meu (ex.: descarga já inclusa no frete) → abate do
 *    resultado do mês pela data, igual à manutenção.
 */
import { z } from "zod";
import { paraDecimal, paraData, textoOpcional } from "@/shared/parse";

export const descargaSchema = z.object({
  data: z.date(),
  valor: z.number().positive("Informe o valor da descarga.").max(99_999_999),
  tipo: z.enum(["reembolsavel", "custo_proprio"]),
  cavaloId: z.string().nullable(),
  viagemId: z.string().nullable(),
  observacoes: textoOpcional,
});
export type DescargaInput = z.infer<typeof descargaSchema>;
export type TipoDescarga = DescargaInput["tipo"];

/** Monta a descarga a partir do FormData. Data vazia = hoje; vínculos vazios = null. */
export function lerDescargaDoForm(fd: FormData) {
  const cavaloId = String(fd.get("cavaloId") ?? "").trim();
  const viagemId = String(fd.get("viagemId") ?? "").trim();
  const tipo = String(fd.get("tipo") ?? "").trim();
  return {
    data: paraData(fd.get("data")) ?? new Date(),
    valor: paraDecimal(fd.get("valor")) ?? 0,
    tipo: tipo === "reembolsavel" ? "reembolsavel" : "custo_proprio",
    cavaloId: cavaloId || null,
    viagemId: viagemId || null,
    observacoes: fd.get("observacoes"),
  };
}

export const ROTULO_TIPO_DESCARGA: Record<TipoDescarga, string> = {
  reembolsavel: "Cliente me devolve",
  custo_proprio: "Custo meu",
};

export type SituacaoDescarga = "custo" | "a_receber" | "recebido";

export const ROTULO_SITUACAO_DESCARGA: Record<SituacaoDescarga, string> = {
  custo: "Custo meu",
  a_receber: "A receber do cliente",
  recebido: "Recebido",
};

export const COR_SITUACAO_DESCARGA: Record<SituacaoDescarga, string> = {
  custo: "bg-slate-100 text-slate-600",
  a_receber: "bg-amber-50 text-amber-700",
  recebido: "bg-emerald-50 text-emerald-700",
};

/**
 * Situação para exibição:
 *  - custo_proprio → "custo" (é custo meu);
 *  - reembolsavel + reembolsado → "recebido";
 *  - reembolsavel + não reembolsado → "a_receber".
 */
export function situacaoDescarga(
  tipo: TipoDescarga,
  reembolsado: boolean,
): SituacaoDescarga {
  if (tipo === "custo_proprio") return "custo";
  return reembolsado ? "recebido" : "a_receber";
}

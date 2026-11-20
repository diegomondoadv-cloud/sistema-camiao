import type { Metadata } from "next";
import Link from "next/link";
import { exigirGestor } from "@/infrastructure/auth/sessao";
import { prisma } from "@/infrastructure/prisma";
import { reaisParaCentavos, formatarBRL, type Centavos } from "@/shared/dinheiro";
import { formatarData } from "@/shared/formato";
import { dataParaInput } from "@/shared/parse";
import { Campo, inputClass } from "@/components/campo";
import {
  situacaoDescarga,
  ROTULO_SITUACAO_DESCARGA,
  COR_SITUACAO_DESCARGA,
} from "@/domain/descargas/validacao";
import {
  criarDescarga,
  alternarReembolsado,
  removerDescarga,
} from "./actions";

export const metadata: Metadata = {
  title: "Descargas · Sistema Transportadora",
};

const mensagens: Record<string, { texto: string; tipo: "ok" | "erro" }> = {
  criado: { texto: "Descarga anotada.", tipo: "ok" },
  editado: { texto: "Descarga atualizada.", tipo: "ok" },
  atualizado: { texto: "Descarga atualizada.", tipo: "ok" },
  removido: { texto: "Descarga removida.", tipo: "ok" },
  "dados-invalidos": { texto: "Verifique os dados: valor e tipo são obrigatórios.", tipo: "erro" },
  "nao-encontrado": { texto: "Descarga não encontrada.", tipo: "erro" },
};

function rotaViagem(v: { origem: string | null; destino: string | null }): string {
  return [v.origem, v.destino].filter(Boolean).join(" → ") || "viagem";
}

export default async function DescargasPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; erro?: string; tipo?: string; status?: string }>;
}) {
  await exigirGestor();
  const sp = await searchParams;
  const aviso = mensagens[sp.ok ?? ""] ?? mensagens[sp.erro ?? ""];

  const filtroTipo =
    sp.tipo === "reembolsavel" ? "reembolsavel" : sp.tipo === "custo_proprio" ? "custo_proprio" : "todos";
  const status =
    sp.status === "a_receber" ? "a_receber" : sp.status === "recebidas" ? "recebidas" : "todas";

  const [cavalos, viagens, descargas] = await Promise.all([
    prisma.cavalo.findMany({
      where: { situacao: { not: "vendido" } },
      orderBy: { placa: "asc" },
      select: { id: true, placa: true },
    }),
    prisma.viagem.findMany({
      where: { status: { not: "cancelada" } },
      orderBy: { dataCarregamento: "desc" },
      take: 200,
      select: {
        id: true,
        origem: true,
        destino: true,
        dataCarregamento: true,
        cavalo: { select: { placa: true } },
      },
    }),
    prisma.descarga.findMany({
      orderBy: [{ data: "desc" }],
      include: {
        cavalo: { select: { placa: true } },
        viagem: { select: { origem: true, destino: true } },
      },
    }),
  ]);

  // Totais
  let aReceberC: Centavos = 0; // reembolsável ainda não recebido
  let recebidoC: Centavos = 0; // reembolsável já recebido
  let custoProprioC: Centavos = 0; // custo meu (total)
  for (const d of descargas) {
    const valorC = reaisParaCentavos(Number(d.valor));
    if (d.tipo === "custo_proprio") custoProprioC += valorC;
    else if (d.reembolsado) recebidoC += valorC;
    else aReceberC += valorC;
  }

  // Lista filtrada
  const linhas = descargas
    .filter((d) => (filtroTipo === "todos" ? true : d.tipo === filtroTipo))
    .filter((d) => {
      if (status === "todas") return true;
      if (d.tipo !== "reembolsavel") return false;
      return status === "a_receber" ? !d.reembolsado : d.reembolsado;
    })
    .map((d) => ({ d, situacao: situacaoDescarga(d.tipo, d.reembolsado) }));

  return (
    <main className="mx-auto max-w-5xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Descargas</h1>
        <Link href="/" className="text-sm text-emerald-700 hover:underline">
          ← Voltar ao início
        </Link>
      </div>

      <p className="mb-4 text-sm text-slate-500">
        Cobranças de descarga que você paga. Quando o{" "}
        <strong>cliente te devolve</strong>, vira uma conta a receber (marque
        &ldquo;recebido&rdquo; quando ele pagar). Quando é{" "}
        <strong>custo seu</strong> (ex.: inclusa no frete), abate do resultado do
        mês.
      </p>

      {aviso && (
        <p
          role="alert"
          className={`mb-4 rounded-lg px-3 py-2 text-sm ${
            aviso.tipo === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
          }`}
        >
          {aviso.texto}
        </p>
      )}

      {/* Totais */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <p className="text-xs text-amber-700/70">A receber do cliente</p>
          <p className="text-xl font-bold text-amber-800">{formatarBRL(aReceberC)}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
          <p className="text-xs text-emerald-700/70">Já recebido do cliente</p>
          <p className="text-xl font-bold text-emerald-800">{formatarBRL(recebidoC)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Custo próprio (total)</p>
          <p className="text-xl font-bold text-slate-800">{formatarBRL(custoProprioC)}</p>
        </div>
      </div>

      {/* Filtros */}
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex flex-col">
          <label className="mb-1 text-xs text-slate-500">Tipo</label>
          <select name="tipo" defaultValue={filtroTipo} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">
            <option value="todos">Todos</option>
            <option value="reembolsavel">Cliente me devolve</option>
            <option value="custo_proprio">Custo meu</option>
          </select>
        </div>
        <div className="flex flex-col">
          <label className="mb-1 text-xs text-slate-500">Situação (reembolso)</label>
          <select name="status" defaultValue={status} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">
            <option value="todas">Todas</option>
            <option value="a_receber">Só a receber</option>
            <option value="recebidas">Só recebidas</option>
          </select>
        </div>
        <button type="submit" className="rounded-lg bg-slate-800 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-slate-900">
          Filtrar
        </button>
        {(filtroTipo !== "todos" || status !== "todas") && (
          <Link href="/descargas" className="rounded-lg border border-slate-300 px-4 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50">
            Limpar
          </Link>
        )}
      </form>

      {/* Lista */}
      <div className="mb-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Data</th>
              <th className="px-4 py-3 font-medium">Valor</th>
              <th className="px-4 py-3 font-medium">Situação</th>
              <th className="px-4 py-3 font-medium">Caminhão</th>
              <th className="px-4 py-3 font-medium">Viagem / Observação</th>
              <th className="px-4 py-3 font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {linhas.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  Nenhuma descarga registrada.
                </td>
              </tr>
            )}
            {linhas.map(({ d, situacao }) => (
              <tr key={d.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 text-slate-600">{formatarData(d.data)}</td>
                <td className="px-4 py-3 font-semibold text-slate-800">
                  {formatarBRL(reaisParaCentavos(Number(d.valor)))}
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${COR_SITUACAO_DESCARGA[situacao]}`}>
                    {ROTULO_SITUACAO_DESCARGA[situacao]}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">{d.cavalo?.placa ?? "—"}</td>
                <td className="px-4 py-3 text-slate-600">
                  {d.viagem ? rotaViagem(d.viagem) : "—"}
                  {d.observacoes && (
                    <span className="block text-xs text-slate-400">{d.observacoes}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {d.tipo === "reembolsavel" && (
                      <form action={alternarReembolsado}>
                        <input type="hidden" name="id" value={d.id} />
                        <button
                          type="submit"
                          className={`rounded-lg border px-2 py-1 text-xs font-medium transition ${
                            d.reembolsado
                              ? "border-slate-300 text-slate-600 hover:bg-slate-50"
                              : "border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {d.reembolsado ? "Reabrir" : "Marcar recebido"}
                        </button>
                      </form>
                    )}
                    <Link
                      href={`/descargas/${d.id}/editar`}
                      className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-700 transition hover:bg-slate-50"
                    >
                      Editar
                    </Link>
                    <form action={removerDescarga}>
                      <input type="hidden" name="id" value={d.id} />
                      <button type="submit" className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-red-600 transition hover:bg-red-50">
                        Remover
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Anotar descarga */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-800">Anotar descarga</h2>
        <form action={criarDescarga} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Campo id="data" label="Data">
            <input id="data" name="data" type="date" defaultValue={dataParaInput(new Date())} className={inputClass} />
          </Campo>
          <Campo id="valor" label="Valor (R$) *" dica="Ex.: 150,00">
            <input id="valor" name="valor" inputMode="decimal" required placeholder="0,00" className={inputClass} />
          </Campo>
          <Campo id="tipo" label="Quem arca *">
            <select id="tipo" name="tipo" required defaultValue="custo_proprio" className={inputClass}>
              <option value="custo_proprio">Custo meu (ex.: inclusa no frete)</option>
              <option value="reembolsavel">Cliente me devolve</option>
            </select>
          </Campo>
          <Campo id="cavaloId" label="Caminhão (opcional)">
            <select id="cavaloId" name="cavaloId" defaultValue="" className={inputClass}>
              <option value="">—</option>
              {cavalos.map((c) => (
                <option key={c.id} value={c.id}>{c.placa}</option>
              ))}
            </select>
          </Campo>
          <Campo id="viagemId" label="Viagem (opcional)">
            <select id="viagemId" name="viagemId" defaultValue="" className={inputClass}>
              <option value="">—</option>
              {viagens.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.cavalo.placa} · {rotaViagem(v)}
                  {v.dataCarregamento ? ` · ${formatarData(v.dataCarregamento)}` : ""}
                </option>
              ))}
            </select>
          </Campo>
          <Campo id="observacoes" label="Observação">
            <input id="observacoes" name="observacoes" placeholder="Ex.: chapa no cliente X" className={inputClass} />
          </Campo>
          <div className="sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white transition hover:bg-emerald-700"
            >
              Anotar descarga
            </button>
          </div>
        </form>
        <p className="mt-3 text-xs text-slate-400">
          Se escolher uma viagem e não o caminhão, o sistema usa o caminhão da
          própria viagem. &ldquo;Custo meu&rdquo; abate do resultado do mês;
          &ldquo;cliente me devolve&rdquo; vira conta a receber.
        </p>
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirGestor } from "@/infrastructure/auth/sessao";
import { prisma } from "@/infrastructure/prisma";
import { dataParaInput } from "@/shared/parse";
import { Campo, inputClass } from "@/components/campo";
import { editarDescarga } from "../../actions";

export const metadata: Metadata = {
  title: "Editar descarga · Sistema Transportadora",
};

function numeroInput(n: number): string {
  return String(n).replace(".", ",");
}

function rotaViagem(v: { origem: string | null; destino: string | null }): string {
  return [v.origem, v.destino].filter(Boolean).join(" → ") || "viagem";
}

const mensagens: Record<string, string> = {
  "dados-invalidos": "Verifique os dados: valor e tipo são obrigatórios.",
};

export default async function EditarDescargaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  await exigirGestor();
  const { id } = await params;
  const { erro } = await searchParams;

  const [descarga, cavalos, viagens] = await Promise.all([
    prisma.descarga.findUnique({ where: { id } }),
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
  ]);
  if (!descarga) notFound();

  return (
    <main className="mx-auto max-w-3xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Editar descarga</h1>
        <Link href="/descargas" className="text-sm text-emerald-700 hover:underline">
          ← Voltar às descargas
        </Link>
      </div>

      {erro && mensagens[erro] && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {mensagens[erro]}
        </p>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <form action={editarDescarga} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <input type="hidden" name="id" value={descarga.id} />

          <Campo id="data" label="Data">
            <input id="data" name="data" type="date" defaultValue={dataParaInput(descarga.data)} className={inputClass} />
          </Campo>
          <Campo id="valor" label="Valor (R$) *">
            <input id="valor" name="valor" inputMode="decimal" required defaultValue={numeroInput(Number(descarga.valor))} className={inputClass} />
          </Campo>
          <Campo id="tipo" label="Quem arca *">
            <select id="tipo" name="tipo" required defaultValue={descarga.tipo} className={inputClass}>
              <option value="custo_proprio">Custo meu (ex.: inclusa no frete)</option>
              <option value="reembolsavel">Cliente me devolve</option>
            </select>
          </Campo>
          <Campo id="cavaloId" label="Caminhão (opcional)">
            <select id="cavaloId" name="cavaloId" defaultValue={descarga.cavaloId ?? ""} className={inputClass}>
              <option value="">—</option>
              {cavalos.map((c) => (
                <option key={c.id} value={c.id}>{c.placa}</option>
              ))}
            </select>
          </Campo>
          <Campo id="viagemId" label="Viagem (opcional)">
            <select id="viagemId" name="viagemId" defaultValue={descarga.viagemId ?? ""} className={inputClass}>
              <option value="">—</option>
              {viagens.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.cavalo.placa} · {rotaViagem(v)}
                  {v.dataCarregamento ? ` · ${v.dataCarregamento.toISOString().slice(0, 10)}` : ""}
                </option>
              ))}
            </select>
          </Campo>
          <Campo id="observacoes" label="Observação">
            <input id="observacoes" name="observacoes" defaultValue={descarga.observacoes ?? ""} className={inputClass} />
          </Campo>
          <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white transition hover:bg-emerald-700"
            >
              Salvar alterações
            </button>
            <Link href="/descargas" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50">
              Cancelar
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}

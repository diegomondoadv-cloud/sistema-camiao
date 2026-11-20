"use server";

/**
 * Ações de DESCARGAS. Verificam admin/gestor no servidor.
 *  - reembolsavel: conta a receber do cliente (controla "reembolsado");
 *  - custo_proprio: abate do resultado do mês (ver painel/dashboard).
 */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/infrastructure/prisma";
import { exigirGestor } from "@/infrastructure/auth/sessao";
import { descargaSchema, lerDescargaDoForm } from "@/domain/descargas/validacao";

/**
 * Resolve os vínculos finais: se não veio caminhão mas veio viagem, usa o
 * caminhão da viagem (pra descarga entrar no resultado por caminhão). Também
 * resolve a filial (caminhão → viagem → primeira filial).
 */
async function resolverVinculos(
  cavaloId: string | null,
  viagemId: string | null,
): Promise<{ cavaloId: string | null; filialId: string | null }> {
  let cav = cavaloId;
  let filialId: string | null = null;

  if (!cav && viagemId) {
    const v = await prisma.viagem.findUnique({
      where: { id: viagemId },
      select: { cavaloId: true, filialId: true },
    });
    if (v) {
      cav = v.cavaloId;
      filialId = v.filialId ?? null;
    }
  }

  if (cav) {
    const c = await prisma.cavalo.findUnique({
      where: { id: cav },
      select: { filialId: true },
    });
    if (c?.filialId) filialId = c.filialId;
  }

  if (!filialId) {
    const filial = await prisma.filial.findFirst({ select: { id: true } });
    filialId = filial?.id ?? null;
  }

  return { cavaloId: cav, filialId };
}

export async function criarDescarga(formData: FormData) {
  await exigirGestor();

  const parsed = descargaSchema.safeParse(lerDescargaDoForm(formData));
  if (!parsed.success) redirect("/descargas?erro=dados-invalidos");

  const { cavaloId, filialId } = await resolverVinculos(
    parsed.data.cavaloId,
    parsed.data.viagemId,
  );

  await prisma.descarga.create({
    data: {
      data: parsed.data.data,
      valor: parsed.data.valor,
      tipo: parsed.data.tipo,
      cavaloId,
      viagemId: parsed.data.viagemId,
      observacoes: parsed.data.observacoes,
      filialId,
    },
  });

  revalidatePath("/descargas");
  redirect("/descargas?ok=criado");
}

export async function editarDescarga(formData: FormData) {
  await exigirGestor();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) redirect("/descargas?erro=dados-invalidos");

  const parsed = descargaSchema.safeParse(lerDescargaDoForm(formData));
  if (!parsed.success) redirect(`/descargas/${id}/editar?erro=dados-invalidos`);

  const existente = await prisma.descarga.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existente) redirect("/descargas?erro=nao-encontrado");

  const { cavaloId } = await resolverVinculos(
    parsed.data.cavaloId,
    parsed.data.viagemId,
  );

  await prisma.descarga.update({
    where: { id },
    data: {
      data: parsed.data.data,
      valor: parsed.data.valor,
      tipo: parsed.data.tipo,
      cavaloId,
      viagemId: parsed.data.viagemId,
      observacoes: parsed.data.observacoes,
    },
  });

  revalidatePath("/descargas");
  redirect("/descargas?ok=editado");
}

/** Marca/desmarca o reembolso (só faz sentido para descarga reembolsável). */
export async function alternarReembolsado(formData: FormData) {
  await exigirGestor();
  const id = String(formData.get("id") ?? "");

  const d = await prisma.descarga.findUnique({
    where: { id },
    select: { reembolsado: true },
  });
  if (!d) redirect("/descargas?erro=nao-encontrado");

  const reembolsado = !d.reembolsado;
  await prisma.descarga.update({
    where: { id },
    data: { reembolsado, dataReembolso: reembolsado ? new Date() : null },
  });

  revalidatePath("/descargas");
  redirect("/descargas?ok=atualizado");
}

export async function removerDescarga(formData: FormData) {
  await exigirGestor();
  const id = String(formData.get("id") ?? "");

  await prisma.descarga.deleteMany({ where: { id } });

  revalidatePath("/descargas");
  redirect("/descargas?ok=removido");
}

"use server";

/**
 * Ações de Viagens. Verificam admin/gestor no servidor.
 */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/infrastructure/prisma";
import { exigirGestor } from "@/infrastructure/auth/sessao";
import { viagemSchema, lerViagemDoForm } from "@/domain/viagens/validacao";

export async function criarViagem(formData: FormData) {
  await exigirGestor();

  const parsed = viagemSchema.safeParse(lerViagemDoForm(formData));
  if (!parsed.success) redirect("/viagens?erro=dados-invalidos");

  // A diária é paga pelo cliente e se comporta como o frete: soma no bruto para
  // que imposto, comissão, a receber e resultado já a considerem.
  const dados = {
    ...parsed.data,
    valorBrutoFrete: parsed.data.valorBrutoFrete + parsed.data.diaria,
  };

  const filial = await prisma.filial.findFirst();
  const viagem = await prisma.viagem.create({
    data: { ...dados, filialId: filial?.id ?? null },
  });

  revalidatePath("/viagens");
  redirect(`/viagens/${viagem.id}?ok=criada`);
}

export async function editarViagem(formData: FormData) {
  await exigirGestor();
  const id = String(formData.get("id") ?? "");

  const parsed = viagemSchema.safeParse(lerViagemDoForm(formData));
  if (!parsed.success) redirect(`/viagens/${id}?erro=dados-invalidos`);

  const alvo = await prisma.viagem.findUnique({ where: { id } });
  if (!alvo) redirect("/viagens?erro=nao-encontrada");

  const dados = {
    ...parsed.data,
    valorBrutoFrete: parsed.data.valorBrutoFrete + parsed.data.diaria,
  };

  await prisma.viagem.update({ where: { id }, data: { ...dados } });

  revalidatePath("/viagens");
  revalidatePath(`/viagens/${id}`);
  redirect(`/viagens/${id}?ok=editada`);
}

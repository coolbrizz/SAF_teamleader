"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guards";
import { isChef } from "@/lib/auth";
import { aircraftAccess } from "@/lib/access";
import { ATA_CHAPTERS } from "@/lib/ata";
import { persistPartReceivedQty } from "@/lib/parts";

export async function createInventoryAction(formData: FormData) {
  const session = await requireUser();
  const profile = await prisma.user.findUniqueOrThrow({ where: { id: session.id } });
  const boxNumber =
    String(formData.get("boxNumber") ?? "").trim() || profile.boxNumber?.trim() || "";
  const date = String(formData.get("date") ?? "");
  const observations = String(formData.get("observations") ?? "").trim();
  const aircraftId = String(formData.get("aircraftId") ?? "") || null;
  if (!boxNumber || !date) {
    redirect(aircraftId ? `/aeronefs/${aircraftId}/inventaire?e=1` : "/inventaires?e=1");
  }
  await prisma.inventory.create({
    data: {
      mechanicId: session.id,
      aircraftId,
      boxNumber,
      date: new Date(date),
      observations,
      signature: session.trigramme,
    },
  });
  revalidatePath("/inventaires");
  if (aircraftId) {
    revalidatePath(`/aeronefs/${aircraftId}/inventaire`);
    redirect(`/aeronefs/${aircraftId}/inventaire`);
  }
  redirect("/inventaires");
}

export async function createPartAction(formData: FormData) {
  const user = await requireUser();
  const aircraftId = String(formData.get("aircraftId") ?? "");
  const pn = String(formData.get("pn") ?? "").trim();
  const taskKind = String(formData.get("taskKind") ?? "OE");
  const protocole = taskKind === "PROTOCOLE";
  const taskRef = protocole ? "" : String(formData.get("taskRef") ?? "").trim();
  const designation = String(formData.get("designation") ?? "").trim();
  const quantity = Number(formData.get("quantity") ?? 0);
  if (
    !aircraftId ||
    !pn ||
    !designation ||
    !quantity ||
    !["OE", "CURA", "TS", "PROTOCOLE"].includes(taskKind) ||
    (!protocole && !taskRef)
  ) {
    redirect(`/aeronefs/${aircraftId}/pieces?e=1`);
  }
  await prisma.partRequest.create({
    data: {
      aircraftId,
      createdById: user.id,
      pn,
      taskKind: taskKind as "OE" | "CURA" | "TS" | "PROTOCOLE",
      taskRef,
      designation,
      quantity,
    },
  });
  revalidatePath(`/aeronefs/${aircraftId}/pieces`);
  revalidatePath(`/aeronefs/${aircraftId}`);
  redirect(`/aeronefs/${aircraftId}/pieces`);
}

export async function setDesignationAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const designation = String(formData.get("designation") ?? "").trim();
  if (!id || !designation) return;
  const part = await prisma.partRequest.findUnique({ where: { id } });
  if (!part) return;
  const aircraft = await aircraftAccess(user, part.aircraftId);
  if (!aircraft) return;
  await prisma.partRequest.update({ where: { id }, data: { designation } });
  revalidatePath(`/aeronefs/${part.aircraftId}/pieces`);
}

export async function setDaAction(formData: FormData) {
  const user = await requireUser();
  if (!isChef(user)) return;
  const id = String(formData.get("id") ?? "");
  const daNumber = String(formData.get("daNumber") ?? "").trim();
  const part = await prisma.partRequest.update({
    where: { id },
    data: { daNumber, orderedAt: daNumber ? new Date() : null },
  });
  revalidatePath(`/aeronefs/${part.aircraftId}/pieces`);
}

export async function deletePartAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const part = await prisma.partRequest.findUnique({ where: { id } });
  if (!part) return;
  const aircraft = await aircraftAccess(user, part.aircraftId);
  if (!aircraft) return;
  await prisma.partRequest.delete({ where: { id } });
  revalidatePath(`/aeronefs/${part.aircraftId}/pieces`);
  revalidatePath(`/aeronefs/${part.aircraftId}`);
}

export async function setReceivedAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await persistPartReceivedQty(id, Number(formData.get("receivedQty") ?? 0));
}

export async function createRemarkAction(formData: FormData) {
  const user = await requireUser();
  const aircraftId = String(formData.get("aircraftId") ?? "");
  const kind = String(formData.get("kind") ?? "REMARQUE") as
    | "TACHE"
    | "CURA"
    | "TS"
    | "REMARQUE";
  const reference = String(formData.get("reference") ?? "").trim() || null;
  const body = String(formData.get("body") ?? "").trim();
  if (!aircraftId || !body) return;
  await prisma.remark.create({
    data: { aircraftId, createdById: user.id, kind, reference, body },
  });
  revalidatePath(`/aeronefs/${aircraftId}`);
  revalidatePath(`/aeronefs/${aircraftId}/remarques`);
  revalidatePath("/remarques");
}

export async function completeRemarkAction(formData: FormData) {
  const user = await requireUser();
  if (!isChef(user)) return;
  const id = String(formData.get("id") ?? "");
  const done = String(formData.get("done") ?? "") === "on";
  const remark = await prisma.remark.update({
    where: { id },
    data: done
      ? {
          done: true,
          doneAt: new Date(),
          doneById: user.id,
          doneTrigramme: user.trigramme,
        }
      : { done: false, doneAt: null, doneById: null, doneTrigramme: null },
  });
  revalidatePath(`/aeronefs/${remark.aircraftId}`);
  revalidatePath(`/aeronefs/${remark.aircraftId}/remarques`);
  revalidatePath("/remarques");
}

const ATA_CODES = new Set<string>(ATA_CHAPTERS.map((c) => c.code));

export async function claimAtaAction(formData: FormData) {
  const user = await requireUser();
  const aircraftId = String(formData.get("aircraftId") ?? "");
  const ata = String(formData.get("ata") ?? "");
  const userId = String(formData.get("userId") ?? "") || user.id;
  if (!ATA_CODES.has(ata)) return;
  if (!(await aircraftAccess(user, aircraftId))) return;
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!target) return;
  await prisma.ataAssignment.upsert({
    where: { aircraftId_userId_ata: { aircraftId, userId: target.id, ata } },
    update: {},
    create: { aircraftId, userId: target.id, ata },
  });
  revalidatePath(`/aeronefs/${aircraftId}`);
  revalidatePath(`/aeronefs/${aircraftId}/atas`);
}

export async function releaseAtaAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const aircraftId = String(formData.get("aircraftId") ?? "");
  const ata = String(formData.get("ata") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const row = id
    ? await prisma.ataAssignment.findUnique({ where: { id } })
    : aircraftId && ata && userId
      ? await prisma.ataAssignment.findUnique({
          where: { aircraftId_userId_ata: { aircraftId, userId, ata } },
        })
      : null;
  if (!row) return;
  if (!(await aircraftAccess(user, row.aircraftId))) return;
  await prisma.ataAssignment.delete({ where: { id: row.id } });
  revalidatePath(`/aeronefs/${row.aircraftId}`);
  revalidatePath(`/aeronefs/${row.aircraftId}/atas`);
}

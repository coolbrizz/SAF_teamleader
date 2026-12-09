import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guards";
import { isChef } from "@/lib/auth";
import { aircraftAccess } from "@/lib/access";
import { ReferenceFields } from "@/components/ReferenceFields";
import { createPartAction } from "@/app/actions/ops";
import { PartsLive } from "@/components/PartsLive";
import { Btn, GhostLink, Input, Label } from "@/components/fields";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function PartsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ etat?: string; da?: string; e?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const q = await searchParams;
  const aircraft = await aircraftAccess(user, id);
  if (!aircraft) notFound();
  const chef = isChef(user);
  const etat = q.etat === "commande" || q.etat === "recue" || q.etat === "non" ? q.etat : "";
  const da = (q.da ?? "").trim();

  const [parts, daRows] = await Promise.all([
    prisma.partRequest.findMany({
      where: {
        aircraftId: id,
        ...(da ? { daNumber: da } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: { createdBy: true },
    }),
    prisma.partRequest.findMany({
      where: { aircraftId: id },
      select: { id: true, daNumber: true, receivedQty: true, quantity: true },
    }),
  ]);

  const das = [...new Set(daRows.map((r) => (r.daNumber ?? "").trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "fr", { numeric: true }),
  );

  if (etat) {
    const rank = (p: (typeof parts)[number]) => {
      const ordered = Boolean((p.daNumber ?? "").trim());
      if (etat === "recue") return p.received ? 0 : 1;
      if (etat === "commande") return !p.received && ordered ? 0 : 1;
      return !p.received && !ordered ? 0 : 1;
    };
    parts.sort((a, b) => rank(a) - rank(b));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Pièces · {aircraft.registration}</h1>
          <p className="text-sm text-muted-foreground">
            Jaune = DA validée · Orange = reçu partiel · Vert = tout reçu
          </p>
        </div>
        <GhostLink href={`/aeronefs/${id}`}>Menu machine</GhostLink>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Demander une pièce</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createPartAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="aircraftId" value={id} />
            <div>
              <Label>PN</Label>
              <Input name="pn" required />
            </div>
            <div>
              <Label>Référence</Label>
              <ReferenceFields />
            </div>
            <div>
              <Label>Dénomination</Label>
              <Input name="designation" autoComplete="off" required />
            </div>
            <div>
              <Label>Quantité</Label>
              <Input name="quantity" type="number" min={1} defaultValue={1} required />
            </div>
            {q.e && <p className="text-sm text-red-400 sm:col-span-2">Champs incomplets.</p>}
            <Btn type="submit">Ajouter</Btn>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <PartsLive
            chef={chef}
            stock={daRows.map((p) => ({
              id: p.id,
              receivedQty: p.receivedQty,
              quantity: p.quantity,
            }))}
            parts={parts.map((p) => ({
              id: p.id,
              pn: p.pn,
              taskKind: p.taskKind,
              taskRef: p.taskRef,
              quantity: p.quantity,
              designation: p.designation,
              daNumber: p.daNumber,
              receivedQty: p.receivedQty,
              createdBy: { trigramme: p.createdBy.trigramme },
            }))}
            aircraftId={id}
            etat={etat}
            da={da}
            das={das}
          />
        </CardContent>
      </Card>
    </div>
  );
}

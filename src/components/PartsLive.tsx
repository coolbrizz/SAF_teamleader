"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PartRow } from "@/components/PartRow";
import { StatLine } from "@/components/StatLine";
import { Input, Label, Select } from "@/components/fields";

type Part = {
  id: string;
  pn: string;
  taskKind: string;
  taskRef: string;
  quantity: number;
  designation: string | null;
  daNumber: string | null;
  receivedQty: number;
  createdBy: { trigramme: string };
};

export function PartsLive({
  chef,
  parts,
  stock,
  aircraftId,
  etat,
  da,
  das,
}: {
  chef: boolean;
  parts: Part[];
  stock: { id: string; receivedQty: number; quantity: number }[];
  aircraftId: string;
  etat: "" | "commande" | "recue" | "non";
  da: string;
  das: string[];
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [got, setGot] = useState<Record<string, number>>({});
  const needle = q.trim().toLowerCase();
  const shown = needle ? parts.filter((part) => part.pn.toLowerCase().includes(needle)) : parts;
  const received = stock.filter((part) => {
    const qty = got[part.id] ?? part.receivedQty;
    return part.quantity > 0 && qty >= part.quantity;
  }).length;

  function href(nextEtat: string) {
    const params = new URLSearchParams();
    if (nextEtat) params.set("etat", nextEtat);
    if (da) params.set("da", da);
    const search = params.toString();
    return `/aeronefs/${aircraftId}/pieces${search ? `?${search}` : ""}`;
  }

  function onDa(value: string) {
    const params = new URLSearchParams();
    if (etat) params.set("etat", etat);
    if (value) params.set("da", value);
    const search = params.toString();
    router.push(`/aeronefs/${aircraftId}/pieces${search ? `?${search}` : ""}`);
  }

  const filters = [
    ["recue", "Reçues", "bg-emerald-600 text-white"],
    ["commande", "Pièces non reçues", "bg-[#F5C518] text-[#0B1220]"],
    ["non", "Non commandées", "bg-card text-foreground"],
  ] as const;

  return (
    <>
      <div className="mb-4">
        <StatLine label="Pièces reçues" done={received} total={stock.length} tone="green" />
      </div>
      <div className="mb-4 grid grid-cols-2 items-end gap-2 lg:grid-cols-5">
        {filters.map(([key, label, on]) => (
          <Link
            key={key}
            href={href(etat === key ? "" : key)}
            className={`inline-flex min-h-12 w-full items-center justify-center rounded-lg px-2 text-center text-sm font-semibold ring-1 ring-border ${etat === key ? on : "bg-background text-foreground"}`}
          >
            {label}
          </Link>
        ))}
        <div className="w-full">
          <Label>DA</Label>
          <Select value={da} onChange={(e) => onDa(e.target.value)} aria-label="Filtrer par DA">
            <option value="">Toutes</option>
            {das.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-full">
          <Label>PN</Label>
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher"
            autoComplete="off"
            aria-label="Rechercher un PN"
          />
        </div>
      </div>
      <ul className="space-y-2">
        {shown.map((part) => (
          <PartRow
            key={part.id}
            chef={chef}
            part={part}
            onReceived={(id, qty) => setGot((current) => ({ ...current, [id]: qty }))}
          />
        ))}
        {shown.length === 0 && (
          <li className="text-muted-foreground">{needle ? "Aucun PN." : "Aucune pièce."}</li>
        )}
      </ul>
    </>
  );
}

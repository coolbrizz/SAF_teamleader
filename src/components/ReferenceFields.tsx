"use client";

import { useState } from "react";
import { TASK_KINDS } from "@/lib/ata";
import { Input, Select } from "@/components/fields";

export function ReferenceFields() {
  const [kind, setKind] = useState("OE");
  const protocole = kind === "PROTOCOLE";

  return (
    <div className="flex gap-2">
      <Select
        name="taskKind"
        value={kind}
        onChange={(e) => setKind(e.target.value)}
        className="w-36 shrink-0"
      >
        {TASK_KINDS.map((k) => (
          <option key={k.value} value={k.value}>
            {k.label}
          </option>
        ))}
      </Select>
      {!protocole && <Input name="taskRef" placeholder="N° OE / CURA / TS" required />}
    </div>
  );
}

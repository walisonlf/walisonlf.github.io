import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { reconciliarEstadoComNoticias } from "../radar/lib/store.mjs";

const raiz = fileURLToPath(new URL("..", import.meta.url));

test("releases missing editorial records and leaves existing or external paths alone", async () => {
  const marker = randomUUID();
  const relativeExisting = `src/content/news/.radar-recovery-${marker}.md`;
  const absoluteExisting = join(raiz, relativeExisting);
  await mkdir(join(raiz, "src/content/news"), { recursive: true });
  await writeFile(absoluteExisting, "temporary fixture");
  const estado = {
    itens: {
      existente: { arquivo: relativeExisting },
      ausente: { arquivo: `src/content/news/.radar-recovery-missing-${marker}.md` },
      externo: { arquivo: "package.json" },
    },
  };
  try {
    const removidos = await reconciliarEstadoComNoticias(estado);
    assert.deepEqual(removidos, ["ausente"]);
    assert.deepEqual(Object.keys(estado.itens), ["existente", "externo"]);
  } finally {
    await rm(absoluteExisting, { force: true });
  }
});

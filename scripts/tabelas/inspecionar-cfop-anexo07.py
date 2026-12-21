#!/usr/bin/env python3
"""Inspeciona o Anexo 07 oficial da SEFAZ-PB, atualizado até o Decreto 47.809/2026."""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

URL = "https://www.sefaz.pb.gov.br/attachments/article/1522/ANEXO%20%2007%20-%20C%C3%93D.%20FISCAL%20OPER.%20E%20PRESTA%C3%87%C3%95ES%20NR%20EFEITOS%20A%20PARTIR%20DE%2001.06.2024%20ATUALIZADO%20EM%2030.01.2026.pdf"
OUT = Path("artifacts-cfop-pdf")
PDF = OUT / "Anexo07_CFOP_SEFAZ-PB_atualizado_2026-01-30.pdf"
TXT = OUT / "Anexo07_CFOP_SEFAZ-PB.txt"
META = OUT / "cfop-anexo07-metadata.json"
MAX_BYTES = 20 * 1024 * 1024

def fail(message: str) -> None:
    print("ERRO: " + message, file=sys.stderr)
    raise SystemExit(1)

def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    command = [
        "curl", "--fail", "--location", "--silent", "--show-error",
        "--max-time", "60", "--max-filesize", str(MAX_BYTES),
        "--proto", "=https", "--tlsv1.2",
        "--user-agent", "Mozilla/5.0 (compatible; WLF-CFOP-Official-Baseline/1.0)",
        "--header", "Accept: application/pdf,*/*",
        "--write-out", "%{http_code}\\n%{url_effective}\\n%{content_type}\\n%{size_download}\\n",
        "--output", str(PDF), URL,
    ]
    try:
        proc = subprocess.run(command, capture_output=True, text=True, check=True, timeout=70)
    except subprocess.CalledProcessError as exc:
        fail("Falha no download do PDF oficial, TLS obrigatório: " + (exc.stderr or str(exc))[-1800:])
    except Exception as exc:
        fail("Falha ao executar curl: " + str(exc))

    meta_http = proc.stdout.strip().splitlines()
    if len(meta_http) < 4:
        fail("Metadados HTTP inesperados: " + repr(proc.stdout))
    status, final_url, content_type = int(meta_http[0]), meta_http[1], meta_http[2]
    if status != 200 or not PDF.exists():
        fail("Resposta HTTP/arquivo inválidos: %s" % status)
    data = PDF.read_bytes()
    if len(data) > MAX_BYTES or not data.startswith(b"%PDF-"):
        fail("O endereço não retornou um PDF válido dentro do limite.")

    try:
        subprocess.run(["pdftotext", "-layout", str(PDF), str(TXT)], check=True, timeout=40)
    except Exception as exc:
        fail("Não foi possível extrair o texto do PDF: " + str(exc))
    text = TXT.read_text(encoding="utf-8", errors="replace")
    if "ATUALIZADO EM 30.01.2026" not in text or "DECRETO Nº 47.809" not in text:
        fail("O PDF não contém os marcadores de atualização/Decreto 47.809/2026 esperados.")
    if "Ajuste SINIEF 39/25" not in text and "AJUSTE SINIEF 39/25" not in text:
        fail("O PDF não contém referência ao Ajuste SINIEF 39/25.")

    pattern = re.compile(r"(?m)^\s*([1-7])\s*[.]\s*(\d{3})\s+(.+?)\s*$")
    entries: dict[str, str] = {}
    for match in pattern.finditer(text):
        code = match.group(1) + match.group(2)
        title = re.sub(r"\s+", " ", match.group(3)).strip()
        if code not in entries and title:
            entries[code] = title
    usable = {code: title for code, title in entries.items() if not code.endswith(("00", "50"))}
    if len(usable) < 300:
        fail("Extração de CFOPs parece incompleta: %d códigos candidatos." % len(usable))

    # A versão do PDF atualiza especificamente o código 7667 a partir de 01/02/2026.
    excerpt = []
    for line in text.splitlines():
        if "7.667" in line or "Ajuste SINIEF 39/25" in line or "47.809" in line:
            excerpt.append(re.sub(r"\s+", " ", line).strip())
    metadata = {
        "fonte": URL,
        "url_final": final_url,
        "http_status": status,
        "content_type": content_type,
        "pdf_bytes": len(data),
        "pdf_sha256": hashlib.sha256(data).hexdigest(),
        "pdf_title": PDF.name,
        "atualizado_em": "2026-01-30",
        "ato_base": "Decreto SEFAZ-PB 45.126/2024 (Ajuste SINIEF 03/24)",
        "alteracao_pontual": "Decreto SEFAZ-PB 47.809/2026 (Ajuste SINIEF 39/25), CFOP 7.667, efeitos em 2026-02-01",
        "codigos_unicos_extraidos_incluindo_grupos": len(entries),
        "codigos_nao_agrupadores_candidatos": len(usable),
        "amostra_primeiros_20": dict(list(usable.items())[:20]),
        "amostra_ultimos_20": dict(list(usable.items())[-20:]),
        "trechos_7667_e_atos": excerpt[-20:],
        "observacao": "Snapshot oficial estadual do Anexo 07 atualizado até 30/01/2026; não contém os indicadores do IT 2023.002 v2.10 publicados posteriormente no Portal Nacional da NF-e.",
    }
    META.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("APROVADO: PDF oficial SEFAZ-PB, texto extraído e marcadores de atualização conferidos.")
    print(json.dumps(metadata, ensure_ascii=False, indent=2))
    print("Artefatos: %s, %s, %s" % (PDF, TXT, META))

if __name__ == "__main__":
    main()

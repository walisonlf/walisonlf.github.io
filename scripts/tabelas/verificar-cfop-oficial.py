#!/usr/bin/env python3
"""Verifica, sem alterar dados do repositório, a planilha oficial de CFOP do Portal NF-e."""
from __future__ import annotations

import hashlib
import io
import json
import os
import re
import sys
import urllib.request
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

URL = "https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?conteudo=74KmX8poGpM%3D"
OUT = Path("artifacts-cfop")
XLSX = OUT / "IT_2023_002_v2_10_Tabela_CFOP_Descricao.xlsx"
META = OUT / "cfop-oficial-metadata.json"
MAX_BYTES = 25 * 1024 * 1024

NS_MAIN = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
NS_REL = {"r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
NS_PKG = {"p": "http://schemas.openxmlformats.org/package/2006/relationships"}

def fail(message: str) -> None:
    print("ERRO: " + message, file=sys.stderr)
    raise SystemExit(1)

def cell_value(cell: ET.Element, shared: list[str]) -> str:
    kind = cell.attrib.get("t", "")
    if kind == "inlineStr":
        return "".join(x.text or "" for x in cell.findall(".//m:t", NS_MAIN))
    value = cell.find("m:v", NS_MAIN)
    if value is None or value.text is None:
        return ""
    raw = value.text
    if kind == "s":
        try:
            return shared[int(raw)]
        except (ValueError, IndexError):
            return ""
    return raw

def col_index(cell_ref: str) -> int:
    letters = re.match(r"([A-Z]+)", cell_ref.upper())
    if not letters:
        return 0
    number = 0
    for char in letters.group(1):
        number = number * 26 + ord(char) - 64
    return number - 1

def read_workbook(data: bytes) -> dict:
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        fail("O endpoint não retornou um XLSX/ZIP válido.")
    names = set(archive.namelist())
    if "xl/workbook.xml" not in names:
        fail("Arquivo ZIP sem xl/workbook.xml; não é uma planilha Excel válida.")

    workbook = ET.fromstring(archive.read("xl/workbook.xml"))
    sheets = workbook.findall("m:sheets/m:sheet", NS_MAIN)
    if not sheets:
        fail("A planilha não contém abas.")

    rels = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
    relmap = {
        relation.attrib["Id"]: relation.attrib["Target"]
        for relation in rels.findall("p:Relationship", NS_PKG)
    }
    relation_id = sheets[0].attrib.get("{%s}id" % NS_REL["r"])
    target = relmap.get(relation_id)
    if not target:
        fail("Não foi possível resolver a primeira aba da planilha.")
    sheet_path = target.lstrip("/")
    if not sheet_path.startswith("xl/"):
        sheet_path = "xl/" + sheet_path
    if sheet_path not in names:
        fail("XML da primeira aba não localizado no arquivo.")

    shared: list[str] = []
    if "xl/sharedStrings.xml" in names:
        strings = ET.fromstring(archive.read("xl/sharedStrings.xml"))
        shared = [
            "".join(t.text or "" for t in item.findall(".//m:t", NS_MAIN))
            for item in strings.findall("m:si", NS_MAIN)
        ]

    sheet = ET.fromstring(archive.read(sheet_path))
    rows: list[list[str]] = []
    for row in sheet.findall(".//m:sheetData/m:row", NS_MAIN):
        cells = row.findall("m:c", NS_MAIN)
        if not cells:
            continue
        max_col = max(col_index(cell.attrib.get("r", "")) for cell in cells)
        values = [""] * (max_col + 1)
        for cell in cells:
            index = col_index(cell.attrib.get("r", ""))
            if index >= 0:
                values[index] = cell_value(cell, shared)
        while values and values[-1] == "":
            values.pop()
        rows.append(values)

    if not rows:
        fail("A primeira aba não contém linhas.")
    header = [x.strip() for x in rows[0]]
    normalized = [re.sub(r"\s+", " ", x).casefold() for x in header]
    cfop_index = next((i for i, name in enumerate(normalized) if name == "cfop" or name.startswith("cfop ")), None)
    if cfop_index is None:
        fail("Cabeçalho sem coluna CFOP. Cabeçalho encontrado: " + json.dumps(header, ensure_ascii=False))
    records = [row for row in rows[1:] if any(value.strip() for value in row)]
    if len(records) < 100:
        fail("Quantidade de registros inesperada: %d" % len(records))

    examples = []
    for row in records[:5]:
        examples.append({header[i] if i < len(header) else "coluna_%d" % (i + 1): value for i, value in enumerate(row) if value})
    cfop_examples = []
    for row in records:
        code = row[cfop_index].strip() if cfop_index < len(row) else ""
        if code:
            cfop_examples.append(code)
        if len(cfop_examples) >= 12:
            break

    return {
        "aba": sheets[0].attrib.get("name", ""),
        "total_abas": len(sheets),
        "cabecalho": header,
        "registros_dados": len(records),
        "exemplos_cfop": cfop_examples,
        "amostra_linhas": examples,
    }

def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    request = urllib.request.Request(
        URL,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; WLF-CFOP-Source-Check/1.0)",
            "Accept": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/octet-stream,*/*",
            "Referer": "https://www.nfe.fazenda.gov.br/portal/listaConteudo.aspx?AspxAutoDetectCookieSupport=1&tipoConteudo=%2FNJarYc9nus%3D",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            status = response.status
            final_url = response.geturl()
            content_type = response.headers.get("Content-Type", "")
            data = response.read(MAX_BYTES + 1)
    except Exception as exc:
        fail("Falha no download do endpoint oficial: %s" % exc)

    if status != 200:
        fail("HTTP inesperado: %s" % status)
    if len(data) > MAX_BYTES:
        fail("Arquivo excede o limite de %d bytes." % MAX_BYTES)
    if not data.startswith(b"PK"):
        prefix = data[:300].decode("utf-8", errors="replace")
        fail("Resposta não parece XLSX (Content-Type=%s; prefixo=%r)" % (content_type, prefix))
    if not zipfile.is_zipfile(io.BytesIO(data)):
        fail("Resposta começa com assinatura ZIP, mas não é um XLSX válido.")

    XLSX.write_bytes(data)
    details = read_workbook(data)
    metadata = {
        "fonte": URL,
        "url_final": final_url,
        "http_status": status,
        "content_type": content_type,
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "nome_arquivo": XLSX.name,
        **details,
    }
    META.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("APROVADO: download oficial CFOP v2.10")
    print(json.dumps(metadata, ensure_ascii=False, indent=2))
    print("Planilha salva em %s" % XLSX)
    print("Metadados salvos em %s" % META)

if __name__ == "__main__":
    main()

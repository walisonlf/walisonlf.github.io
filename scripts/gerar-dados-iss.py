#!/usr/bin/env python3
"""Gera a base compacta da Consulta ISS a partir do extrato oficial do Portal da NFS-e.

Fonte: https://www.gov.br/nfse/pt-br/biblioteca/aliquotas
Arquivo: aliquotas-municipios-20260903-extr1.zip (extrato de 03/09/2026)

Uso: python3 scripts/gerar-dados-iss.py /caminho/aliquotas.zip

Saída em public/dados/iss/: indice.json + um JSON por UF, carregado sob
demanda pela página. Cada município guarda uma string com um caractere por
código de serviço (ordem do índice), codificando a alíquota vigente na data
do extrato. Sem registro vigente usa o último símbolo do alfabeto.
"""
import csv
import io
import json
import pathlib
import sys
import zipfile
from collections import defaultdict

EXTRATO = "2026-09-03"
ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef"  # 32 símbolos
RAIZ = pathlib.Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "public" / "dados" / "iss"


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    z = zipfile.ZipFile(sys.argv[1])

    vigentes = {}
    municipios = {}
    servicos = set()
    aliquotas = set()
    for nome in sorted(z.namelist()):
        if not nome.endswith(".csv"):
            continue
        with z.open(nome) as bruto:
            leitor = csv.DictReader(
                io.TextIOWrapper(bruto, encoding="utf-8-sig"), delimiter=";"
            )
            for linha in leitor:
                servicos.add(linha["codigo_servico"])
                aliquotas.add(linha["aliquota"])
                municipios[linha["codigo_ibge"]] = (linha["uf"], linha["nome_municipio"])
                inicio = linha["dt_ini"][:10]
                fim = linha["dt_fim"][:10]
                if inicio <= EXTRATO and (not fim or fim >= EXTRATO):
                    chave = (linha["codigo_ibge"], linha["codigo_servico"])
                    atual = vigentes.get(chave)
                    if atual is None or inicio >= atual[0]:
                        vigentes[chave] = (inicio, linha["aliquota"])

    servicos = sorted(servicos)
    aliquotas = [""] + sorted(
        (a for a in aliquotas if a), key=lambda a: float(a.replace(",", "."))
    )
    assert len(aliquotas) + 1 <= len(ALFABETO), "alfabeto insuficiente"
    simbolo = {a: ALFABETO[i] for i, a in enumerate(aliquotas)}
    ausente = ALFABETO[len(aliquotas)]

    por_uf = defaultdict(list)
    for ibge, (uf, nome) in sorted(municipios.items(), key=lambda item: item[1][1]):
        codigos = "".join(
            simbolo[vigentes[(ibge, servico)][1]]
            if (ibge, servico) in vigentes
            else ausente
            for servico in servicos
        )
        por_uf[uf].append([ibge, nome, codigos])

    SAIDA.mkdir(parents=True, exist_ok=True)
    indice = {
        "fonte": "Portal da NFS-e — Alíquotas de ISSQN",
        "fonteUrl": "https://www.gov.br/nfse/pt-br/biblioteca/aliquotas",
        "extrato": EXTRATO,
        "municipios": len(municipios),
        "servicos": servicos,
        "aliquotas": aliquotas,
        "ausente": ausente,
        "ufs": {uf: len(lista) for uf, lista in sorted(por_uf.items())},
    }
    (SAIDA / "indice.json").write_text(
        json.dumps(indice, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    for uf, lista in sorted(por_uf.items()):
        (SAIDA / f"{uf}.json").write_text(
            json.dumps(
                {"uf": uf, "municipios": lista},
                ensure_ascii=False,
                separators=(",", ":"),
            ),
            encoding="utf-8",
        )
    print(f"{len(municipios)} municípios, {len(servicos)} serviços, {len(por_uf)} UFs")


if __name__ == "__main__":
    main()

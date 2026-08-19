#!/usr/bin/env python3
"""Exporta backend/prisma/dev.db para frontend/src/data/seed.json (dados do APK)."""
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

root = Path(__file__).resolve().parents[1]
db_path = root / "backend" / "prisma" / "dev.db"
out_path = root / "frontend" / "src" / "data" / "seed.json"


def iso(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        ms = float(v)
        if ms < 1e11:
            ms *= 1000
        return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    s = str(v).strip()
    if s.isdigit():
        ms = float(s)
        if ms < 1e11:
            ms *= 1000
        return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    if len(s) >= 10 and s[4] == "-" and s[7] == "-":
        s = s.replace(" ", "T")
        if "Z" not in s and "+" not in s[10:]:
            s = s + ("Z" if "T" in s else "")
        return s
    return s


def main():
    con = sqlite3.connect(db_path)
    con.row_factory = sqlite3.Row
    cur = con.cursor()

    atletas = [
        {
            "id": r["id"],
            "nome": r["nome"],
            "ativo": bool(r["ativo"]),
            "mensalidade": float(r["mensalidade"] or 0),
            "createdAt": iso(r["createdAt"]),
            "updatedAt": iso(r["updatedAt"]),
        }
        for r in cur.execute("SELECT * FROM atletas")
    ]
    pagamentos = [
        {
            "id": r["id"],
            "atletaId": r["atletaId"],
            "tipo": r["tipo"],
            "valor": float(r["valor"] or 0),
            "mesReferencia": r["mesReferencia"],
            "nomePessoa": r["nomePessoa"],
            "observacao": r["observacao"],
            "createdAt": iso(r["createdAt"]),
        }
        for r in cur.execute("SELECT * FROM pagamentos")
    ]
    saidas = [
        {
            "id": r["id"],
            "descricao": r["descricao"],
            "valor": float(r["valor"] or 0),
            "categoria": r["categoria"] or "outros",
            "observacao": r["observacao"],
            "createdAt": iso(r["createdAt"]),
        }
        for r in cur.execute("SELECT * FROM saidas")
    ]
    movimentacoes = []
    for r in cur.execute("SELECT * FROM movimentacoes_caixa"):
        tipo = r["tipo"] if r["tipo"] in ("entrada", "saida") else "entrada"
        movimentacoes.append(
            {
                "id": r["id"],
                "tipo": tipo,
                "valor": float(r["valor"] or 0),
                "categoria": r["categoria"] or "outros",
                "descricao": r["descricao"] or "",
                "data": iso(r["data"]),
                "createdAt": iso(r["createdAt"]),
                "pagamentoId": r["pagamentoId"],
                "saidaId": r["saidaId"],
            }
        )

    def next_seq(rows):
        return max((x["id"] for x in rows), default=0) + 1

    payload = {
        "exportedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "atletas": atletas,
        "pagamentos": pagamentos,
        "saidas": saidas,
        "movimentacoes": movimentacoes,
        "seq": {
            "atleta": next_seq(atletas),
            "pagamento": next_seq(pagamentos),
            "saida": next_seq(saidas),
            "movimentacao": next_seq(movimentacoes),
        },
    }
    out_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    print(
        f"seed gerado: {len(atletas)} atletas, {len(pagamentos)} pagamentos, "
        f"{len(saidas)} saidas, {len(movimentacoes)} movimentacoes"
    )


if __name__ == "__main__":
    main()

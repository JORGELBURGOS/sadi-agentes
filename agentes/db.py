import os
import psycopg


def conectar():
    return psycopg.connect(os.environ["DATABASE_URL"], autocommit=False)


def abrir_corrida(cur, agente):
    cur.execute("insert into corridas(agente) values (%s) returning id", (agente,))
    return cur.fetchone()[0]


def cerrar_corrida(cur, corrida_id, estado, detalle):
    cur.execute(
        "update corridas set fin = now(), estado = %s, detalle = %s::jsonb where id = %s",
        (estado, __import__("json").dumps(detalle), corrida_id),
    )

"""Función Python de Vercel: normalización de una importación (CA-5.2). La lógica está en `_lib/normaliza.py`.

POST JSON {"nombre": "exportacion.csv", "archivo": "<base64>", "mapeo": {...}?}
  - sin mapeo: {"cabeceras": [...], "muestra": [...], "total": n}
  - con mapeo: {"filas": [...]}
No guarda nada ni toca la base de datos; la llama el servidor de Toga, nunca el navegador: exige la cabecera
x-toga-clave = SHA-256 de «normalizar:» + SUPABASE_JWT_SECRET (un secreto que ya tiene el servidor).
"""

import base64
import binascii
import hashlib
import hmac
import json
import os
import sys
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "_lib"))

from normaliza import cabeceras_y_muestra, leer_archivo, procesar  # noqa: E402

MAX_BYTES = 4 * 1024 * 1024


class handler(BaseHTTPRequestHandler):  # noqa: N801 (nombre que exige Vercel)
    def _responder(self, estado: int, cuerpo: dict) -> None:
        datos = json.dumps(cuerpo, ensure_ascii=False, default=str).encode("utf-8")
        self.send_response(estado)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(datos)))
        self.end_headers()
        self.wfile.write(datos)

    def do_POST(self) -> None:  # noqa: N802
        secreto = os.environ.get("SUPABASE_JWT_SECRET")
        clave = hashlib.sha256(f"normalizar:{secreto}".encode()).hexdigest() if secreto else None
        if not clave or not hmac.compare_digest(self.headers.get("x-toga-clave") or "", clave):
            self._responder(401, {"error": "No autorizado"})
            return
        longitud = int(self.headers.get("content-length") or 0)
        if longitud <= 0 or longitud > MAX_BYTES:
            self._responder(413, {"error": "El archivo es demasiado grande (máximo 3 MB)."})
            return
        try:
            peticion = json.loads(self.rfile.read(longitud))
            nombre = str(peticion["nombre"])
            filas = leer_archivo(base64.b64decode(peticion["archivo"], validate=True), nombre)
            mapeo = peticion.get("mapeo")
            self._responder(200, {"filas": procesar(filas, mapeo)} if mapeo else cabeceras_y_muestra(filas))
        except (KeyError, ValueError, binascii.Error, json.JSONDecodeError) as e:
            self._responder(400, {"error": f"No se ha podido leer el archivo: {e}"})
        except Exception:  # noqa: BLE001 (un archivo raro no debe dejar ver detalles internos)
            self._responder(400, {"error": "No se ha podido leer el archivo: ¿es un CSV o un Excel (.xlsx)?"})

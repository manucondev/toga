"""Normalización y validación de una exportación de otro programa (CA-5.2).

Recibe las filas del archivo (CSV o Excel) y el mapeo de columnas que el usuario ha revisado, y devuelve cada fila
con el cliente y el expediente normalizados y sus errores, campo a campo. No toca la base de datos: los
duplicados y las relaciones rotas los detecta SQL (CA-5.3).

Se usa como función de Vercel (`api/normalizar.py`) y como CLI local:
    uv run python api/_lib/normaliza.py exportacion.csv              # cabeceras y muestra
    uv run python api/_lib/normaliza.py exportacion.csv mapeo.json   # filas normalizadas
"""

from __future__ import annotations

import csv
import io
import json
import re
import sys
import unicodedata
from datetime import date, datetime
from typing import Any

MESES = {
    "enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5, "junio": 6, "julio": 7, "agosto": 8,
    "septiembre": 9, "setiembre": 9, "octubre": 10, "noviembre": 11, "diciembre": 12,
}
LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE"
LETRAS_CIF = "JABCDEFGHI"

CAMPOS_CLIENTE = ["codigo", "nombre", "documento", "email", "telefono", "direccion"]
CAMPOS_EXPEDIENTE = ["referencia", "titulo", "materia", "jurisdiccion", "organo", "autos", "estado", "fecha_apertura"]
#: Campos de Toga a los que se puede asignar una columna (el mapeo los usa con prefijo cliente_ / expediente_).
CAMPOS = [f"cliente_{c}" for c in CAMPOS_CLIENTE] + [f"expediente_{c}" for c in CAMPOS_EXPEDIENTE]

MAX_FILAS = 5000


def _sin_tildes(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")


def _texto(valor: Any) -> str:
    if valor is None:
        return ""
    if isinstance(valor, float) and valor.is_integer():
        return str(int(valor))
    return str(valor).strip()


def normalizar_fecha(valor: Any) -> str | None:
    """Fecha ISO (AAAA-MM-DD) desde dd/mm/aaaa, dd-mm-aa, aaaa-mm-dd, dd.mm.aaaa, «3 de marzo de 2025» o Excel."""
    if isinstance(valor, datetime):
        return valor.date().isoformat()
    if isinstance(valor, date):
        return valor.isoformat()
    texto = _sin_tildes(_texto(valor).lower())
    if not texto:
        return None
    try:
        if m := re.fullmatch(r"(\d{4})-(\d{1,2})-(\d{1,2})", texto):
            return date(int(m[1]), int(m[2]), int(m[3])).isoformat()
        if m := re.fullmatch(r"(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})", texto):
            anio = int(m[3]) + (2000 if len(m[3]) == 2 else 0)
            return date(anio, int(m[2]), int(m[1])).isoformat()
        if m := re.fullmatch(r"(\d{1,2})\s+(?:de\s+)?([a-z]+)\s+(?:de\s+)?(\d{4})", texto):
            if m[2] in MESES:
                return date(int(m[3]), MESES[m[2]], int(m[1])).isoformat()
    except ValueError:
        pass
    raise ValueError(f"«{_texto(valor)}» no es una fecha válida")


def normalizar_documento(valor: Any) -> str | None:
    """DNI, NIE o CIF en mayúsculas, sin espacios, puntos ni guiones, con su letra o dígito de control comprobado."""
    v = re.sub(r"[\s.\-]", "", _texto(valor)).upper()
    if not v:
        return None
    if re.fullmatch(r"\d{8}[A-Z]", v):
        if LETRAS_DNI[int(v[:8]) % 23] == v[8]:
            return v
    elif re.fullmatch(r"[XYZ]\d{7}[A-Z]", v):
        if LETRAS_DNI[int(str("XYZ".index(v[0])) + v[1:8]) % 23] == v[8]:
            return v
    elif re.fullmatch(r"[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]", v):
        suma = 0
        for i, c in enumerate(v[1:8]):
            n = int(c)
            if i % 2 == 0:
                doble = n * 2
                suma += doble // 10 + doble % 10
            else:
                suma += n
        digito = (10 - suma % 10) % 10
        validos = {"ABEH": {str(digito)}, "NPQRSW": {LETRAS_CIF[digito]}}
        esperados = next((s for k, s in validos.items() if v[0] in k), {str(digito), LETRAS_CIF[digito]})
        if v[8] in esperados:
            return v
    raise ValueError(f"«{_texto(valor)}» no es un DNI, NIE o CIF válido (revisa la letra)")


def normalizar_telefono(valor: Any) -> str | None:
    """Teléfono español de 9 cifras como «612 345 678» (sin prefijo +34)."""
    digitos = re.sub(r"\D", "", _texto(valor))
    if not digitos:
        return None
    for prefijo in ("0034", "34"):
        if len(digitos) == 9 + len(prefijo) and digitos.startswith(prefijo):
            digitos = digitos[len(prefijo):]
    if not re.fullmatch(r"[6789]\d{8}", digitos):
        raise ValueError(f"«{_texto(valor)}» no es un teléfono español válido")
    return f"{digitos[:3]} {digitos[3:6]} {digitos[6:]}"


PARTICULAS = {"de", "del", "la", "las", "los", "y", "e"}
SIGLAS = {"S.L.", "S.A.", "S.L.U.", "S.A.U.", "S.C.", "C.B.", "S.COOP."}


def normalizar_nombre(valor: Any) -> str | None:
    """Nombres en MAYÚSCULAS o minúsculas a «Nombre Propio»; los que ya vienen bien escritos se respetan."""
    texto = re.sub(r"\s+", " ", _texto(valor))
    if not texto:
        return None
    letras = [c for c in texto if c.isalpha()]
    if letras and not (all(c.isupper() for c in letras) or all(c.islower() for c in letras)):
        return texto
    palabras = []
    for i, p in enumerate(texto.split(" ")):
        sigla = p.upper().rstrip(",")
        if sigla in SIGLAS:
            palabras.append(p.upper())
        elif i > 0 and p.lower() in PARTICULAS:
            palabras.append(p.lower())
        else:
            palabras.append("-".join(t[:1].upper() + t[1:].lower() for t in p.split("-")))
    return " ".join(palabras)


JURISDICCIONES = {
    "civil": "civil", "familia": None, "penal": "penal", "social": "social", "laboral": "social",
    "contencioso": "contencioso", "contencioso administrativo": "contencioso", "contencioso-administrativo": "contencioso",
    "administrativo": "administrativo", "via administrativa": "administrativo",
}


def normalizar_jurisdiccion(valor: Any) -> str | None:
    clave = _sin_tildes(_texto(valor).lower())
    if not clave:
        return None
    if JURISDICCIONES.get(clave):
        return JURISDICCIONES[clave]
    raise ValueError(f"«{_texto(valor)}» no es una jurisdicción de Toga (civil, penal, social, contencioso o administrativo)")


ESTADOS = {
    "abierto": "abierto", "nuevo": "abierto", "en tramite": "en_tramite", "tramitacion": "en_tramite", "en curso": "en_tramite",
    "suspendido": "suspendido", "paralizado": "suspendido", "cerrado": "cerrado", "archivado": "cerrado", "finalizado": "cerrado",
}


def normalizar_estado(valor: Any) -> str | None:
    clave = _sin_tildes(_texto(valor).lower())
    if not clave:
        return None
    if clave in ESTADOS:
        return ESTADOS[clave]
    raise ValueError(f"«{_texto(valor)}» no es un estado conocido (abierto, en trámite, suspendido o cerrado)")


def normalizar_email(valor: Any) -> str | None:
    texto = _texto(valor).lower()
    if not texto:
        return None
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[a-z]{2,}", texto):
        raise ValueError(f"«{_texto(valor)}» no es un correo válido")
    return texto


def _tipo_cliente(nombre: str | None, documento: str | None) -> str:
    if documento and documento[0] in "ABCDEFGHJNPQRSUVW":
        return "juridica"
    if nombre and any(s in nombre.upper() for s in SIGLAS):
        return "juridica"
    return "fisica"


NORMALIZADORES = {
    "cliente_nombre": normalizar_nombre,
    "cliente_documento": normalizar_documento,
    "cliente_email": normalizar_email,
    "cliente_telefono": normalizar_telefono,
    "expediente_jurisdiccion": normalizar_jurisdiccion,
    "expediente_estado": normalizar_estado,
    "expediente_fecha_apertura": normalizar_fecha,
}


class ErrorArchivo(ValueError):
    """Un problema del archivo entero, con un mensaje pensado para el usuario (se le enseña tal cual)."""


def procesar(filas: list[dict[str, Any]], mapeo: dict[str, str]) -> list[dict[str, Any]]:
    """Cada fila con su cliente y su expediente normalizados, y la lista de errores por campo."""
    desconocidos = set(mapeo) - set(CAMPOS)
    if desconocidos:
        raise ErrorArchivo(f"Campos de Toga desconocidos en el mapeo: {', '.join(sorted(desconocidos))}")
    if len(filas) > MAX_FILAS:
        raise ErrorArchivo(f"El archivo tiene más de {MAX_FILAS} filas")
    resultado = []
    for i, original in enumerate(filas):
        valores: dict[str, Any] = {}
        errores = []
        for campo in CAMPOS:
            crudo = original.get(mapeo[campo]) if campo in mapeo else None
            try:
                valores[campo] = NORMALIZADORES[campo](crudo) if campo in NORMALIZADORES else (_texto(crudo) or None)
            except ValueError as e:
                valores[campo] = None
                errores.append({"campo": campo, "mensaje": str(e)})
        cliente = {
            "codigo": valores["cliente_codigo"],
            "nombre": valores["cliente_nombre"],
            "tipo": _tipo_cliente(valores["cliente_nombre"], valores["cliente_documento"]),
            "documento_identidad": valores["cliente_documento"],
            "email": valores["cliente_email"],
            "telefono": valores["cliente_telefono"],
            "direccion": valores["cliente_direccion"],
        }
        expediente = None
        if valores["expediente_titulo"]:
            expediente = {c: valores[f"expediente_{c}"] for c in CAMPOS_EXPEDIENTE}
            if not expediente["materia"]:
                errores.append({"campo": "expediente_materia", "mensaje": "Falta la materia del expediente"})
            if not expediente["jurisdiccion"] and not any(e["campo"] == "expediente_jurisdiccion" for e in errores):
                errores.append({"campo": "expediente_jurisdiccion", "mensaje": "Falta la jurisdicción del expediente"})
        if not cliente["nombre"] and not cliente["codigo"] and not cliente["documento_identidad"]:
            errores.append({"campo": "cliente_nombre", "mensaje": "La fila no identifica a ningún cliente"})
        resultado.append({"fila": original.get(FILA, i + 2), "cliente": cliente, "expediente": expediente, "errores": errores})
    return resultado


# Clave reservada con el número de fila del archivo original (cabecera = 1), para que el informe señale la fila
# correcta aunque haya filas vacías por medio.
FILA = "__fila__"


def leer_archivo(contenido: bytes, nombre: str) -> list[dict[str, Any]]:
    """Filas como diccionarios cabecera → valor. CSV (separador y codificación detectados) o Excel (.xlsx)."""
    if nombre.lower().endswith(".xlsx"):
        from openpyxl import load_workbook

        hoja = load_workbook(io.BytesIO(contenido), read_only=True, data_only=True).worksheets[0]
        filas = list(hoja.iter_rows(values_only=True))
        if not filas:
            return []
        cabeceras = [_texto(c) for c in filas[0]]
        return [{**dict(zip(cabeceras, f)), FILA: n} for n, f in enumerate(filas[1:], start=2) if any(v not in (None, "") for v in f)]
    for codificacion in ("utf-8-sig", "cp1252"):
        try:
            texto = contenido.decode(codificacion)
            break
        except UnicodeDecodeError:
            continue
    primera = texto.splitlines()[0] if texto else ""
    separador = max([";", ",", "\t"], key=primera.count)
    lector = csv.DictReader(io.StringIO(texto), delimiter=separador)
    return [
        {**{k.strip(): v for k, v in f.items() if k is not None}, FILA: n}
        for n, f in enumerate(lector, start=2)
        if any((v or "").strip() for v in f.values() if isinstance(v, str))
    ]


def cabeceras_y_muestra(filas: list[dict[str, Any]], n: int = 5) -> dict[str, Any]:
    cabeceras = [k for k in filas[0] if k != FILA] if filas else []
    return {"cabeceras": cabeceras, "muestra": [{k: _texto(f.get(k)) for k in cabeceras} for f in filas[:n]], "total": len(filas)}


def principal(argv: list[str]) -> int:
    if len(argv) < 2:
        print(__doc__)
        return 2
    with open(argv[1], "rb") as f:
        filas = leer_archivo(f.read(), argv[1])
    if len(argv) == 2:
        salida = cabeceras_y_muestra(filas)
    else:
        with open(argv[2], encoding="utf-8") as f:
            salida = {"filas": procesar(filas, json.load(f))}
    json.dump(salida, sys.stdout, ensure_ascii=False, indent=2, default=str)
    return 0


if __name__ == "__main__":
    sys.exit(principal(sys.argv))

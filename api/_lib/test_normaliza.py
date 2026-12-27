"""Tests de la normalización de la importación (CA-5.2, CA-5.6). Datos ficticios.

`uv run pytest api/_lib`
"""

import io
from datetime import date, datetime

import pytest
from openpyxl import Workbook

from normaliza import (
    FILA,
    ErrorArchivo,
    cabeceras_y_muestra,
    leer_archivo,
    normalizar_documento,
    normalizar_fecha,
    normalizar_jurisdiccion,
    normalizar_nombre,
    normalizar_telefono,
    procesar,
)


@pytest.mark.parametrize(
    "entrada, esperada",
    [
        ("14/03/2025", "2025-03-14"),
        ("14-03-25", "2025-03-14"),
        ("2025-03-14", "2025-03-14"),
        ("14.3.2025", "2025-03-14"),
        ("3 de marzo de 2025", "2025-03-03"),
        ("3 marzo 2025", "2025-03-03"),
        (datetime(2025, 3, 14, 0, 0), "2025-03-14"),
        (date(2025, 3, 14), "2025-03-14"),
    ],
)
def test_fechas_en_varios_formatos(entrada, esperada):
    assert normalizar_fecha(entrada) == esperada


@pytest.mark.parametrize("entrada", ["31/02/2025", "mañana", "2025-13-01"])
def test_fecha_invalida_es_error(entrada):
    with pytest.raises(ValueError):
        normalizar_fecha(entrada)


def test_fecha_vacia_es_none():
    assert normalizar_fecha("  ") is None


@pytest.mark.parametrize(
    "entrada, esperada",
    [
        ("12345678-z", "12345678Z"),
        (" x-1234567-l ", "X1234567L"),
        ("B.99001018", "B99001018"),
    ],
)
def test_documento_se_normaliza(entrada, esperada):
    assert normalizar_documento(entrada) == esperada


@pytest.mark.parametrize("entrada", ["12345678A", "X1234567A", "B99001019", "1234"])
def test_documento_con_letra_incorrecta_es_error(entrada):
    with pytest.raises(ValueError):
        normalizar_documento(entrada)


@pytest.mark.parametrize(
    "entrada, esperada",
    [
        ("+34 612.345.678", "612 345 678"),
        ("0034612345678", "612 345 678"),
        ("954-123-456", "954 123 456"),
    ],
)
def test_telefonos(entrada, esperada):
    assert normalizar_telefono(entrada) == esperada


def test_telefono_invalido_es_error():
    with pytest.raises(ValueError):
        normalizar_telefono("12345")


@pytest.mark.parametrize(
    "entrada, esperada",
    [
        ("JOSÉ ANTONIO GONZÁLEZ PÉREZ", "José Antonio González Pérez"),
        ("maría del carmen garcía lópez", "María del Carmen García López"),
        ("CONSTRUCCIONES GUADALQUIVIR, S.L.", "Construcciones Guadalquivir, S.L."),
        ("Talleres Hermanos Ortiz, S.L.", "Talleres Hermanos Ortiz, S.L."),
    ],
)
def test_mayusculas_de_nombres(entrada, esperada):
    assert normalizar_nombre(entrada) == esperada


@pytest.mark.parametrize(
    "entrada, esperada",
    [("Laboral", "social"), ("CIVIL", "civil"), ("Contencioso-Administrativo", "contencioso"), ("Vía administrativa", "administrativo")],
)
def test_jurisdiccion(entrada, esperada):
    assert normalizar_jurisdiccion(entrada) == esperada


MAPEO = {
    "cliente_codigo": "Cód",
    "cliente_nombre": "Cliente",
    "cliente_documento": "NIF",
    "cliente_telefono": "Tfno",
    "expediente_titulo": "Asunto",
    "expediente_materia": "Materia",
    "expediente_jurisdiccion": "Jurisdicción",
    "expediente_fecha_apertura": "Alta",
}


def fila(**k):
    base = {"Cód": "", "Cliente": "", "NIF": "", "Tfno": "", "Asunto": "", "Materia": "", "Jurisdicción": "", "Alta": ""}
    base.update(k)
    return base


def test_procesar_normaliza_y_valida_cada_fila():
    filas = [
        fila(Cód="C1", Cliente="ROCÍO MARÍN SOTO", NIF="12345678-z", Tfno="+34 612345678", Asunto="Despido", Materia="Despido", Jurisdicción="Laboral", Alta="14/03/2025"),
        fila(Cód="C1", Asunto="Reclamación de cantidad", Materia="Salarios", Jurisdicción="social"),
        fila(Cód="C2", Cliente="Pedro Ruiz", NIF="12345678A", Asunto="Divorcio", Materia="Familia", Jurisdicción="Familia"),
    ]
    r = procesar(filas, MAPEO)

    assert r[0]["errores"] == []
    assert r[0]["cliente"] == {
        "codigo": "C1", "nombre": "Rocío Marín Soto", "tipo": "fisica", "documento_identidad": "12345678Z",
        "email": None, "telefono": "612 345 678", "direccion": None,
    }
    assert r[0]["expediente"]["jurisdiccion"] == "social"
    assert r[0]["expediente"]["fecha_apertura"] == "2025-03-14"
    # La segunda fila solo trae el código del cliente: se resuelve en el informe (SQL).
    assert r[1]["errores"] == [] and r[1]["cliente"]["codigo"] == "C1" and r[1]["cliente"]["nombre"] is None
    # La tercera tiene la letra del DNI mal y una jurisdicción que no existe: errores legibles, por campo.
    assert {e["campo"] for e in r[2]["errores"]} == {"cliente_documento", "expediente_jurisdiccion"}
    assert r[2]["fila"] == 4  # número de línea en el archivo (la 1 es la cabecera)


def test_tipo_de_cliente_por_documento_o_nombre():
    r = procesar([fila(Cód="E1", Cliente="ACEITUNAS DEL ALJARAFE, S.A.", NIF="A99002024", Asunto="x", Materia="x", Jurisdicción="civil")], MAPEO)
    assert r[0]["cliente"]["tipo"] == "juridica"
    assert r[0]["cliente"]["nombre"] == "Aceitunas del Aljarafe, S.A."


def test_leer_csv_con_punto_y_coma_y_latin1():
    contenido = "Cód;Cliente\nC1;José Núñez\n".encode("cp1252")
    assert leer_archivo(contenido, "export.csv") == [{"Cód": "C1", "Cliente": "José Núñez", FILA: 2}]


def test_leer_excel():
    libro = Workbook()
    hoja = libro.active
    hoja.append(["Cód", "Alta"])
    hoja.append(["C1", datetime(2025, 3, 14)])
    datos = io.BytesIO()
    libro.save(datos)
    assert leer_archivo(datos.getvalue(), "export.xlsx") == [{"Cód": "C1", "Alta": datetime(2025, 3, 14), FILA: 2}]


def test_numero_de_fila_original_aunque_haya_filas_vacias():
    csv_ = "Cliente;NIF\nRocío Marín;12345678Z\n;\nRafael Jiménez;x\n".encode()
    filas = leer_archivo(csv_, "a.csv")
    assert [f["fila"] for f in procesar(filas, {"cliente_nombre": "Cliente", "cliente_documento": "NIF"})] == [2, 4]
    assert cabeceras_y_muestra(filas)["cabeceras"] == ["Cliente", "NIF"]


def test_los_errores_del_archivo_son_mensajes_propios_para_el_usuario():
    with pytest.raises(ErrorArchivo, match="Campos de Toga desconocidos"):
        procesar([{"A": "1"}], {"inventado": "A"})

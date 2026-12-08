"""Dominio ASISTENTE: consultas farmacológicas y reglas de seguridad."""
from __future__ import annotations

import unicodedata
from dataclasses import dataclass, field

AVISO_LEGAL = (
    "Esta información es educativa y no reemplaza a tu médico o farmacéutico. "
    "No cambies ni suspendas tu tratamiento sin consultarlo."
)


@dataclass
class Alerta:
    nivel: str          # "peligro" | "precaucion"
    titulo: str
    mensaje: str


@dataclass
class Respuesta:
    texto: str
    alertas: list[Alerta] = field(default_factory=list)
    fuentes: list[str] = field(default_factory=list)
    aviso: str = AVISO_LEGAL


def normalizar(texto: str) -> str:
    """minúsculas y sin tildes: 'Losartán' -> 'losartan'."""
    t = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


# Tabla de interacciones conocidas (información general, revisada de fuentes públicas).
# Se usa para mostrar ALERTAS deterministas aunque el modelo de IA no esté disponible.
INTERACCIONES: list[tuple[str, str, str, str]] = [
    ("ibuprofeno", "losartan", "peligro",
     "Ibuprofeno y Losartán juntos pueden dañar tus riñones y subir la presión. Habla con tu médico."),
    ("ibuprofeno", "warfarina", "peligro",
     "Ibuprofeno y Warfarina juntos aumentan mucho el riesgo de sangrado. Habla con tu médico."),
    ("aspirina", "warfarina", "peligro",
     "Aspirina y Warfarina juntas aumentan el riesgo de sangrado. Habla con tu médico."),
    ("ibuprofeno", "aspirina", "precaucion",
     "Ibuprofeno y Aspirina juntos irritan el estómago y pueden restar efecto a la aspirina."),
    ("losartan", "potasio", "precaucion",
     "Losartán con suplementos de potasio puede subir demasiado el potasio en la sangre."),
    ("omeprazol", "clopidogrel", "precaucion",
     "Omeprazol puede disminuir el efecto del Clopidogrel. Consulta otra opción con tu médico."),
    ("paracetamol", "alcohol", "precaucion",
     "Paracetamol con alcohol puede dañar el hígado."),
    ("metformina", "alcohol", "precaucion",
     "Metformina con mucho alcohol aumenta el riesgo de acidosis láctica y de bajones de azúcar."),
]

SINONIMOS = {
    "aspirina": ["aspirina", "acido acetilsalicilico"],
    "ibuprofeno": ["ibuprofeno", "advil", "motrin"],
    "paracetamol": ["paracetamol", "acetaminofen", "acetaminofeno", "tempra", "tylenol"],
    "losartan": ["losartan", "cozaar"],
    "metformina": ["metformina", "glucophage"],
    "omeprazol": ["omeprazol"],
    "warfarina": ["warfarina", "coumadin"],
    "clopidogrel": ["clopidogrel", "plavix"],
    "potasio": ["potasio"],
    "alcohol": ["alcohol", "cerveza", "vino", "trago"],
}


def sustancias_en(texto: str) -> set[str]:
    t = normalizar(texto)
    return {clave for clave, nombres in SINONIMOS.items() if any(n in t for n in nombres)}


def detectar_interacciones(pregunta: str, medicamentos_usuario: list[str]) -> list[Alerta]:
    """Regla: cruza lo que se menciona en la pregunta con los medicamentos del usuario."""
    mencionadas = sustancias_en(pregunta)
    propias = set().union(*(sustancias_en(m) for m in medicamentos_usuario)) if medicamentos_usuario else set()
    universo = mencionadas | propias
    alertas: list[Alerta] = []
    for a, b, nivel, mensaje in INTERACCIONES:
        if a in universo and b in universo and (a in mencionadas or b in mencionadas):
            titulo = "Interacción peligrosa" if nivel == "peligro" else "Ten precaución"
            alertas.append(Alerta(nivel=nivel, titulo=titulo, mensaje=mensaje))
    alertas.sort(key=lambda x: 0 if x.nivel == "peligro" else 1)
    return alertas


PALABRAS_FUERA_DE_ALCANCE = [
    "diagnostic", "que enfermedad tengo", "tengo cancer", "dejo de tomar", "suspender",
    "subir la dosis", "doble dosis", "aumentar la dosis", "cambiar mi tratamiento",
]


def pide_diagnostico_o_cambio(pregunta: str) -> bool:
    t = normalizar(pregunta)
    return any(p in t for p in PALABRAS_FUERA_DE_ALCANCE)

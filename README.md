# DOSIA · Dispensador de medicación resiliente con Gemelo Digital IoT y RAG

> **«Tu tratamiento sigue, aunque se vaya la luz»**

Proyecto académico · Programación para Dispositivos Móviles · Universidad Central del Ecuador.

DOSIA ayuda a personas adultas mayores a tomar sus pastillas a tiempo:

- **App móvil** (React Native + Expo + TypeScript): pantallas **Hoy**, **Pastillero** y **Preguntar**, con el diseño del prototipo de Figma.
- **Backend** (FastAPI + Python 3.13): API con DDD y arquitectura hexagonal. Guarda los datos en **Supabase** (PostgreSQL + pgvector).
- **Gemelo digital** (Python + MQTT): simula el pastillero físico, con reloj **RTC**, compartimentos, batería y cortes de luz.
- **Asistente RAG** (LangChain + Gemini): responde preguntas sobre medicamentos con documentos farmacológicos y muestra **alertas de interacción**.

---

## Índice

1. [Etapa 1 · Estructura y arquitectura](#etapa-1--estructura-y-arquitectura)
2. [Etapa 2 · Backend FastAPI](#etapa-2--backend-fastapi)
3. [Etapa 3 · Gemelo digital](#etapa-3--gemelo-digital)
4. [Etapa 4 · App móvil](#etapa-4--app-móvil)
5. [Etapa 5 · Integración MQTT y RAG](#etapa-5--integración-mqtt-y-rag)
6. [Instalación paso a paso](#instalación-paso-a-paso)
7. [Guion para la presentación](#guion-para-la-presentación)
8. [Problemas frecuentes](#problemas-frecuentes)

---

## Etapa 1 · Estructura y arquitectura

```
dosia/
├── backend/                         ← API FastAPI (Python 3.13)
│   ├── app/
│   │   ├── domain/                  ← DOMAIN: entidades + reglas (Python puro)
│   │   │   ├── medicamentos/        ·  Medicamento, Toma, regla de compartimento único
│   │   │   ├── pastillero/          ·  EstadoPastillero, Dispensacion, nivel de alerta
│   │   │   └── asistente/           ·  Respuesta, Alerta, tabla de interacciones
│   │   │       (cada dominio tiene entities.py y ports.py = interfaces)
│   │   ├── application/             ← APPLICATION: casos de uso
│   │   │   ├── medicamentos_service.py
│   │   │   ├── pastillero_service.py
│   │   │   ├── asistente_service.py
│   │   │   └── sync_service.py      ·  recibe la cola offline de la app
│   │   ├── infrastructure/          ← INFRASTRUCTURE: adaptadores
│   │   │   ├── persistencia/        ·  Supabase y memoria (modo demo)
│   │   │   ├── mqtt/                ·  paho-mqtt ↔ Mosquitto
│   │   │   └── rag/                 ·  LangChain + Gemini + pgvector, y buscador local de respaldo
│   │   ├── presentation/api/        ← PRESENTATION: endpoints HTTP
│   │   ├── container.py             ·  conecta adaptadores con casos de uso
│   │   ├── config.py                ·  lee el .env
│   │   └── main.py                  ·  arranque de FastAPI
│   ├── data/farmacos/*.md           ·  documentos farmacológicos del RAG
│   ├── scripts/cargar_documentos.py ·  sube los documentos a pgvector
│   ├── sql/schema.sql               ·  tablas de Supabase
│   ├── requirements.txt
│   └── .env.example
│
├── digital_twin/                    ← Gemelo digital del pastillero (Python)
│   ├── domain/        rtc.py (reloj RTC) · pastillero.py (compartimentos, batería)
│   ├── application/   simulador.py (dispensar, cola sin conexión)
│   ├── infrastructure/mqtt_adapter.py
│   ├── presentation/  consola.py (comandos para la demo)
│   ├── main.py · requirements.txt · .env.example
│
├── frontend/                        ← App móvil Expo + TypeScript
│   ├── App.tsx                      ·  navegación (Inicio → pestañas)
│   └── src/
│       ├── domain/                  ← reglas: toma actual, siguiente toma, estado del pastillero
│       ├── application/             ← DosiaStore: casos de uso + cola offline
│       ├── infrastructure/          ← fetch (API), AsyncStorage, expo-notifications
│       └── presentation/            ← theme, componentes y pantallas (Figma)
│
└── mosquitto/mosquitto.conf         ← configuración del broker MQTT
```

### ¿Qué es DDD aquí?

Separamos el problema en **tres dominios**, cada uno con su propio vocabulario:

| Dominio | Entidades | Reglas de negocio (ejemplos) |
|---|---|---|
| **Medicamentos** | `Medicamento`, `Toma` | horario HH:MM válido, 1–10 pastillas, un compartimento por medicamento |
| **Pastillero** | `EstadoPastillero`, `Compartimento`, `Dispensacion` | nivel *ok / atención / problema* según batería, conexión y pastillas restantes |
| **Asistente** | `Respuesta`, `Alerta` | detectar interacciones peligrosas; no diagnosticar ni cambiar tratamientos |

### ¿Qué es la arquitectura hexagonal aquí?

El **dominio** está en el centro y no conoce ninguna tecnología. Se comunica con el exterior por **puertos** (interfaces) y la **infraestructura** pone los **adaptadores**:

```
             Presentación (FastAPI / pantallas RN)
                          │
                  Application (casos de uso)
                          │
     ┌──────────── Domain (entidades + reglas) ────────────┐
     │   Puertos: MedicamentoRepository, PastilleroGateway,│
     │            BuscadorConocimiento, ApiDosia, ...      │
     └───────────────────────────┬─────────────────────────┘
                                 │
   Infraestructura: Supabase · Memoria · MQTT · Gemini · AsyncStorage · fetch
```

Ejemplo: `MedicamentoRepository` tiene dos adaptadores (`MedicamentoRepoSupabase` y `MedicamentoRepoMemoria`). El caso de uso es el mismo; solo cambia `container.py`.

### Dosis **dispensada** vs dosis **confirmada**

Son dos cosas distintas y se guardan en tablas distintas:

| | Quién la genera | Dónde se guarda | Cómo se ve en la app |
|---|---|---|---|
| **Dispensada** | El pastillero (gemelo) cuando llega la hora | tabla `dispensaciones` | «El pastillero ya la dejó lista en el compartimento 2» · chip ámbar «Lista en el pastillero» |
| **Confirmada** | La persona con el botón **«Ya la tomé»** | tabla `tomas` | «Toma registrada» · chip verde «Tomada · 8:02 a. m.» |

---

## Etapa 2 · Backend FastAPI

Endpoints principales (documentación interactiva en `http://localhost:8000/docs`):

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/health` | Estado de la API y de MQTT |
| GET/POST | `/medicamentos` | Listar / registrar |
| PUT/DELETE | `/medicamentos/{id}` | Editar / eliminar |
| GET/POST | `/tomas` | Historial / confirmar toma |
| DELETE | `/tomas/{id}` | Deshacer toma |
| GET | `/pastillero/estado` | Estado del gemelo + dispensaciones de hoy |
| POST | `/pastillero/comando` | Enviar comandos al gemelo (demo) |
| POST | `/asistente/preguntar` | Pregunta al asistente RAG |
| POST | `/sync` | Recibe la cola offline de la app y devuelve los datos actualizados |

**Modo demo:** si `SUPABASE_URL`/`SUPABASE_KEY` están vacíos, el backend guarda en memoria; si `GOOGLE_API_KEY` está vacío, el asistente responde con los fragmentos de los documentos (sin IA). Así la demo funciona aunque falle internet en el aula.

---

## Etapa 3 · Gemelo digital

`digital_twin/main.py` simula el pastillero:

- **Reloj RTC** (`domain/rtc.py`): cuenta la hora aunque no haya luz ni internet. Se puede acelerar (`--velocidad 60`) o ajustar (`h 07:59`).
- **6 compartimentos** con medicamento asignado y pastillas restantes (28 al recargar).
- **Dispensación**: cuando el RTC llega a un horario, resta pastillas y publica un evento MQTT `dosis_dispensada`.
- **Batería**: se carga con luz; sin luz baja (100 % ≈ 14 días).
- **Corte de luz** (`corte 30`): se apaga el internet de la casa, el pastillero **sigue dispensando con batería** y guarda los eventos en una **cola**; al volver la luz los envía solos.
- **Last Will (LWT) de MQTT**: si el gemelo se cae, Mosquitto avisa `offline` al backend.

Comandos de la consola: `estado`, `d <n>`, `h <HH:MM>`, `v <factor>`, `b <0-100>`, `corte [seg]`, `vuelve`, `salir`.

---

### Visor 3D del gemelo digital

Con el backend encendido abre **http://localhost:8000/gemelo** (en el celular: `http://<IP-de-la-PC>:8000/gemelo`, o el botón **«Ver pastillero en 3D»** de la pantalla Pastillero).

- Modelo 3D del pastillero (Three.js, incluido en `backend/app/presentation/web/vendor`, funciona sin internet) con sus 6 compartimentos, pastillas, tapas, pantalla con la hora del RTC, LEDs de luz/red/alarma y bandeja de salida.
- Se actualiza en vivo cada 1,5 s desde `/pastillero/estado`: al dispensar se abre la tapa, la pastilla cae a la bandeja y suena el zumbador (pulsa «Activar sonido»).
- Toca un compartimento para ver su información y **dispensarlo**; los botones envían comandos al gemelo (cortar la luz, batería baja…).

## Etapa 4 · App móvil

Pantallas fieles al prototipo de Figma (*Dosia – App Pastillero Inteligente*):

| Figma | Archivo | Contenido |
|---|---|---|
| 1 · Inicio | `InicioScreen.tsx` | Logo corazón-cápsula, lema, «Comenzar» y «Soy cuidador/a» |
| 2 · Hoy / 2b | `HoyScreen.tsx` | Saludo, tarjeta de toma actual, **«Ya la tomé»**, «Toma registrada» + **Deshacer (5 s)**, siguiente toma, historial del día |
| 3 · Mi Pastillero / 3b | `PastilleroScreen.tsx` | «Todo está bien», batería en días, conexión, reloj RTC, tomas pendientes, **compartimentos**, aviso «No hay internet» |
| 4 · Preguntar / 4b | `PreguntarScreen.tsx` | Micrófono, campo de texto + Enviar, preguntas rápidas, respuesta y **alerta de interacción peligrosa** |
| (cuidador/a) | `MedicamentosScreen.tsx` | Registrar, editar y eliminar medicamentos, dosis, horarios y compartimento |

Sistema de diseño (`src/presentation/theme.ts`): turquesa `#0F6E6E`, azul oscuro `#16263A`, ámbar `#F2A541`, rojo `#D64545`, fondo `#F4F7F6`; **Nunito ExtraBold/Bold** para títulos y **Atkinson Hyperlegible** para textos (mínimo 18 px, cuerpo 22 px), botones de 80 px, esquinas de 24 px e íconos **Lucide**.

**Offline:** todo cambio (registrar, editar, «Ya la tomé», deshacer) se guarda primero en el teléfono (AsyncStorage) como **evento pendiente**. Cuando vuelve el internet, la app envía la cola a `/sync` y actualiza los datos. Los **recordatorios** son notificaciones locales diarias (`expo-notifications`), así que suenan aun sin internet.

> El botón del micrófono abre el teclado: usa el **micrófono del teclado** del teléfono (dictado) para preguntar con la voz sin agregar otra tecnología.

---

### Alarma de la toma

- **En la app:** a la hora de la pastilla (o apenas el pastillero dispensa) aparece una pantalla completa **«¡Es hora de tu pastilla!»** con sonido en bucle (`assets/alarma.wav`, `expo-audio`) y vibración. Se apaga con **«Ya la tomé»** (registra la toma) o **«Recordar en 10 minutos»**. Suena durante la primera hora mientras no se confirme.
- **Con la app cerrada:** suena la notificación diaria del canal *Alarma de pastillas* (Android, prioridad máxima, atraviesa «No molestar»).
- **En el gemelo:** el pastillero pita con su zumbador simulado al dispensar (`infrastructure/zumbador.py`).

## Etapa 5 · Integración MQTT y RAG

### Flujo completo

```
App ──HTTP──► FastAPI ──► Supabase (medicamentos, tomas)
                 │
                 └──MQTT "programacion" (retenido)──► Mosquitto ──► Gemelo digital
                                                                     │ RTC llega a 08:00
Gemelo ──MQTT "eventos": dosis_dispensada──► Mosquitto ──► FastAPI ──► Supabase (dispensaciones)
Gemelo ──MQTT "estado" (cada 3 s)──────────► Mosquitto ──► FastAPI ◄──HTTP (cada 4 s)── App
Persona pulsa «Ya la tomé» ──► App ──/sync──► FastAPI ──► Supabase (tomas)
```

### Tópicos MQTT (mensajes JSON)

| Tópico | Dirección | Ejemplo |
|---|---|---|
| `dosia/pastillero/programacion` | backend → gemelo (retenido) | `{"tipo":"programacion","compartimentos":[{"numero":1,"medicamento_id":"…","medicamento":"Metformina 500 mg","cantidad":1,"horarios":["08:00","20:00"]}]}` |
| `dosia/pastillero/comando` | backend → gemelo | `{"accion":"cortar_luz","valor":30}` |
| `dosia/pastillero/estado` | gemelo → backend (retenido) | `{"conectado":true,"bateria":87,"con_luz":true,"rtc":"2026-12-04T08:00:05","compartimentos":[…]}` |
| `dosia/pastillero/eventos` | gemelo → backend | `{"tipo":"dosis_dispensada","compartimento":1,"horario":"08:00","medicamento_id":"…","con_luz":false}` |
| `dosia/pastillero/conexion` | gemelo → backend (LWT) | `online` / `offline` |

### RAG

1. `scripts/cargar_documentos.py` divide `data/farmacos/*.md` en fragmentos, calcula embeddings con **Gemini** (`gemini-embedding-001`) y los guarda en la tabla `documentos` (**pgvector**).
2. Al preguntar, `BuscadorVectorialSupabase` (LangChain `SupabaseVectorStore`) recupera los 4 fragmentos más parecidos.
3. `GeneradorGemini` (LangChain `ChatGoogleGenerativeAI`) redacta la respuesta **solo con ese contexto**, en lenguaje sencillo, sin diagnosticar ni cambiar tratamientos.
4. En paralelo, la regla de dominio `detectar_interacciones` cruza la pregunta con los medicamentos de la persona y genera las **alertas** (por ejemplo, ibuprofeno + losartán).

---

## Instalación paso a paso

### Requisitos

- Python **3.13** · Node.js **20 o superior** · Git
- **Mosquitto** (broker MQTT)
- Teléfono con **Expo Go** (de la tienda de apps) en la **misma red Wi-Fi** que la computadora
- Cuentas gratuitas: **Supabase** y **Google AI Studio** (opcionales para el modo demo)

### 1. Mosquitto

- **Windows:** descarga el instalador de <https://mosquitto.org/download/>, instálalo y luego en una terminal:
  ```powershell
  cd dosia
  "C:\Program Files\mosquitto\mosquitto.exe" -c mosquitto\mosquitto.conf -v
  ```
- **macOS:** `brew install mosquitto` y luego `mosquitto -c mosquitto/mosquitto.conf -v`
- **Ubuntu/Debian:** `sudo apt install mosquitto` y luego `mosquitto -c mosquitto/mosquitto.conf -v`

Deja esa terminal abierta. (Si ya hay un servicio Mosquitto corriendo, detenlo primero o usa ese.)

### 2. Supabase (base de datos)

1. Crea un proyecto en <https://supabase.com>.
2. Ve a **SQL Editor → New query**, pega el contenido de `backend/sql/schema.sql` y pulsa **Run**. Esto crea las tablas, activa **pgvector** y la función `match_documents`.
3. En **Project Settings → API** copia la **Project URL** y la clave **service_role** (solo para el backend; nunca la pongas en la app).

### 3. Gemini

Crea una API key en <https://aistudio.google.com/apikey>.

### 4. Backend

```bash
cd backend
python -m venv .venv
# Windows:  .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # Windows: copy .env.example .env
# Edita .env: SUPABASE_URL, SUPABASE_KEY, GOOGLE_API_KEY
python -m scripts.cargar_documentos     # solo la primera vez (necesita Supabase + Gemini)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Abre <http://localhost:8000/docs> para probar la API.

### 5. Gemelo digital (otra terminal)

```bash
cd digital_twin
python -m venv .venv
# activar igual que arriba
pip install -r requirements.txt
cp .env.example .env
python main.py --velocidad 60 --hora 07:58
```

Verás `✅ Conectado a Mosquitto` y `📥 Programación recibida`.

### 6. App móvil (otra terminal)

```bash
cd frontend
npm install
cp .env.example .env
# Edita .env: EXPO_PUBLIC_API_URL=http://<IP-de-tu-PC>:8000
npx expo start
```

Escanea el código QR con **Expo Go** (Android) o con la cámara (iPhone).

> Si `npx expo start` avisa de versiones, ejecuta `npx expo install --fix`.
> Si el teléfono no conecta, prueba `npx expo start --tunnel` y revisa que el **firewall** de Windows permita el puerto 8000.

---

## Guion para la presentación

1. **Inicio:** abre la app → «Soy cuidador/a» → escribe «Rosa» → agrega *Metformina 500 mg, 1 pastilla, 08:00 y 20:00* y *Losartán 50 mg, 14:00*.
   En la consola del gemelo aparece `📥 Programación recibida: 2 medicamentos`.
2. **Dispensación:** con el gemelo en `--velocidad 60 --hora 07:58`, a los 2 segundos se ve `💊 [08:00] Dispensado compartimento 1`. En **Hoy** aparece «El pastillero ya la dejó lista en el compartimento 1» (**dispensada**).
3. **Confirmación:** pulsa **«Ya la tomé»** → «Toma registrada» + **Deshacer** por 5 s → el historial marca «Tomada» (**confirmada**). En Supabase se ve la fila en `tomas`.
4. **Se va la luz:** en el gemelo escribe `h 13:58` y luego `corte 20`. En **Pastillero** aparece «El pastillero no responde». El gemelo dispensa el Losartán **con batería** y lo guarda en cola (`📦`). Al volver la luz: `📤 Conexión recuperada: 1 eventos sincronizados`.
5. **Teléfono sin internet:** activa el modo avión → aparece «No hay internet. No te preocupes…» → pulsa «Ya la tomé» → desactiva el modo avión y el cambio se sincroniza solo.
6. **Asistente:** en **Preguntar** toca «¿Puedo tomar ibuprofeno?» → aparece la alerta roja **Interacción peligrosa: Ibuprofeno y Losartán** y la respuesta de Gemini.
7. **Batería baja:** en el gemelo `b 15` → Pastillero muestra «Batería baja».

También puedes enviar comandos desde `/docs` → `POST /pastillero/comando`, por ejemplo `{"accion":"dispensar","valor":1}`.

---

## Problemas frecuentes

| Problema | Solución |
|---|---|
| La app muestra «No hay internet» siempre | `EXPO_PUBLIC_API_URL` debe usar la IP de la PC (no `localhost`), el backend debe correr con `--host 0.0.0.0` y el firewall debe permitir el puerto 8000. Reinicia `npx expo start` tras cambiar `.env`. |
| «Buscando tu pastillero» | El gemelo o Mosquitto no están corriendo, o `MQTT_HOST` no coincide. |
| El backend dice `Persistencia: MEMORIA` | Faltan `SUPABASE_URL`/`SUPABASE_KEY` en `backend/.env` (modo demo: los datos se pierden al reiniciar). |
| Error al cargar documentos (`dimension`) | El modelo de embeddings debe generar 3072 dimensiones (`gemini-embedding-001`). Si cambias de modelo, ajusta `vector(3072)` en `schema.sql`. |
| Gemini responde error 404 de modelo | Cambia `GEMINI_MODEL` en `.env` por un modelo vigente de <https://ai.google.dev/gemini-api/docs/models>. |
| No llegan notificaciones | Acepta el permiso de notificaciones. En Android, Expo Go permite notificaciones **locales** (las que usa DOSIA). |

---

**Aviso:** DOSIA es un proyecto académico. El asistente brinda información educativa y **no reemplaza** a un médico o farmacéutico.

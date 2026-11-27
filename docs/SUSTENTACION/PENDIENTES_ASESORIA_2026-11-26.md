# Pendientes tras la asesoría del 26 de noviembre de 2026

**Resultado:** el asesor no aceptó la monografía en su estado actual. Pide rehacer los capítulos III y IV, corregir el formato de las tablas y presentar una aplicación funcionando con un caso real.

**Sustentación:** lunes 30 de noviembre de 2026 (quedan 4 días).
**Próxima revisión:** el asesor pidió que lo citen cuando la monografía y la aplicación estén completas. Mencionó "mañana temprano" sin confirmarlo. **Confirmar fecha y hora con él.**
**Condición para esa reunión:** llegar con la aplicación lista y el PDF actualizado y subido al Drive. No quiere usar la reunión para levantar la aplicación ni para corregir en vivo.

**Referencias que hay que seguir:** la tesis de HistoriAR (formato y estructura que dio el asesor) y las normas APA (pendiente de adjuntar).

---

## 1. Observaciones del asesor

| # | Lo que dijo | Qué significa |
|---|---|---|
| 1 | "No veo nada actualizado, súbanlo en PDF" | En el Drive solo había archivos del 1 y 2 de noviembre. Subir siempre la última versión en PDF |
| 2 | "Esa tabla está mal… es formato de las tablas" | Las tablas no siguen APA |
| 3 | "Viñetas en el informe" | Exceso de listas con viñetas; quiere texto en prosa |
| 4 | "Me explica cómo es esta arquitectura… no se entiende nada… hagan un buen diagrama" | El diagrama de arquitectura está sobrecargado |
| 5 | "En el capítulo 3 están hablando como si fueran fundamentos teóricos" | El capítulo III debe hablar del proyecto aplicado, no de qué es cada tecnología |
| 6 | "Diagrama de componentes: ¿qué significa seguridad, comercial, operativo, Prisma?" | Los nombres de las cajas no se entienden y hay elementos innecesarios |
| 7 | "Parece muy mecanizado… generado con la IA y lo han copiado" | El texto suena automático y verboso. Hay que reescribirlo con palabras propias, más breve y personalizado |
| 8 | "Yo les he dado una tesis… no la han revisado" | No se siguió el formato de HistoriAR |
| 9 | "Un diagrama simple; el de ustedes está sobrecargado" | Imitar la sencillez de los diagramas de HistoriAR |
| 10 | "Diagrama de procesos con Bizagi" | Faltan diagramas de procesos (BPMN) hechos en Bizagi |
| 11 | "Hay que rehacer el capítulo tres y cuatro" | Reescritura completa de III y IV |
| 12 | "Habla de la solución, de la funcionalidad como tal; no quiero tanta función" | Menos lista de funciones y más explicación de cómo funciona la solución |
| 13 | "Quiero saber qué cosa está funcionando, no lo que podría tener" | En la demo, mostrar solo lo que funciona |
| 14 | "No me queda claro el flujo… necesito un caso real" | Preparar un caso de punta a punta con datos reales |
| 15 | "¿Tienen algún correo donde la empresa haya validado la solución, con fechas y feedback?" | Falta evidencia de validación de la empresa |

---

## 2. Formato general (todo el documento)

- [ ] **Tablas en formato APA**, como HistoriAR:
  - Número en negrita ("Tabla 1") y título en cursiva debajo.
  - Solo tres líneas horizontales: arriba, debajo del encabezado y al final. Sin líneas verticales.
  - Mismo tipo de letra que el texto.
  - "Fuente: Propia" en cursiva, alineado a la derecha.
  - Tablas reales de Word, no imágenes.
- [ ] **Figuras en formato APA:** "Figura N" en negrita, título en cursiva y debajo una *Nota.* que explique la figura en dos o tres líneas.
- [ ] **Cambiar viñetas por prosa** en todo el documento; dejar listas solo donde sean indispensables.
- [ ] **Reescribir con palabras propias:** frases más cortas, menos adjetivos, sin repeticiones. Cada uno debe poder explicar cada párrafo.
- [ ] **Simplificar el lenguaje técnico** (ya se hizo una primera pasada; revisar que se lea natural).
- [ ] **Citas y referencias APA** dentro del texto (Autor, año), como HistoriAR.
- [ ] **Agregar al final "Referencias" y "Anexos"**, como el índice de HistoriAR.
- [ ] **Actualizar el índice general, el índice de tablas y el índice de figuras** al terminar.
- [ ] **Subir el PDF final al Drive** del grupo (carpeta MONOGRAFIA).

---

## 3. Capítulo por capítulo

### Capítulo I — Diagnóstico
- [ ] Pasar viñetas a prosa en el planteamiento del problema.
- [ ] Apoyar el problema con datos o citas, como hace HistoriAR (cifras de la empresa: cotizaciones por año, tiempos de respuesta, etc.).
- [ ] Revisar el alcance: que describa lo que funciona, no una lista larga de funciones.

### Capítulo II — Marco contextual
- [ ] **Tabla 1 (datos de la empresa):** pasarla a formato APA. Revisar el rubro (hoy dice "instalación de sistemas hidráulicos y equipos industriales"; la empresa se enfoca en hidráulica, fabricación de equipos de taller y calibración de torquímetros).
- [ ] Aquí sí van los fundamentos teóricos (qué es cada tecnología). Mover a este capítulo cualquier explicación teórica que hoy esté en el III.
- [ ] Revisar que las tablas comparativas de herramientas sigan el formato APA.

### Capítulo III — Propuesta de la solución (rehacer)
Seguir la estructura de HistoriAR:

- [ ] **3.1 Descripción de la solución:** en prosa, cómo funciona el sistema para Hidrofluid y el flujo principal de uso. Sin definiciones de tecnologías.
- [ ] **3.1.1 Diagrama de arquitectura:** nuevo, simple, con los logos de las tecnologías (Next.js, NestJS, PostgreSQL, Meta, WhatsApp, Claude, Brevo, OpenStreetMap). Pocos bloques: cliente → servidor → base de datos → servicios externos. Párrafo antes y *Nota.* después.
  - El diagrama actual (Figura 1) además está **desactualizado**: marca como "planificado" lo que ya funciona (agentes, Meta, WhatsApp, Claude).
- [ ] **3.1.2 Diagrama de despliegue:** dónde corre cada pieza (Neon, Render, la web, la landing), simple y con logos.
- [ ] **Diagrama de componentes:** rehacerlo con nombres claros. Quitar las agrupaciones "Seguridad / Comercial / Operativo" y los detalles internos (Prisma, caché, etc.).
- [ ] **3.1.3 Diagrama de procesos en Bizagi:** proceso de negocio actual y propuesto (captar → cotizar → orden de trabajo).
- [ ] **3.2 Metodología:** aplicada al proyecto (cómo se usó Scrum aquí), sin teoría.
- [ ] **3.3 Gantt:** dividido por fases, como HistoriAR (diseño, desarrollo, verificación, despliegue y entrega).

### Capítulo IV — Desarrollo del proyecto (rehacer)
Seguir la estructura de HistoriAR:

- [ ] **4.1 Requerimientos:** estrategia de recopilación con evidencia (fotos o capturas de las reuniones con la empresa) y tablas APA de requerimientos funcionales (código, requerimiento, justificación).
- [ ] **4.2 Análisis:**
  - [ ] Viabilidad técnica.
  - [ ] Modelado del negocio: actores, trabajadores y **casos de uso del negocio (CUN)** con diagrama.
  - [ ] Modelado del sistema: actores y **casos de uso del sistema (CUS)** por módulo, con su tabla de especificación.
  - [ ] **Diagramas de actividades** con carriles (estilo Bizagi) de los flujos principales: cotización y orden de trabajo.
- [ ] **4.3 Diseño:**
  - [ ] Diagrama de clases.
  - [ ] Diagrama de componentes.
  - [ ] Diagramas de secuencia (uno o dos flujos clave).
  - [ ] Prototipos de las pantallas.
  - [ ] Procesos en BPMN.
  - [ ] Modelo de datos (diagrama ER) y diccionario de datos.
  - [ ] Arquitectura de despliegue.
- [ ] **4.4 Desarrollo:** qué se construyó en cada parte (backend, web), con capturas reales de las pantallas.
- [ ] **4.5 Verificación:** pruebas funcionales (RF), no funcionales (RNF), de aceptación con la empresa (UAT) y cierre.
- [ ] **4.6 Despliegue y entrega:** infraestructura, seguridad, manuales, acta de conformidad y propuesta de evolución.

### Capítulo V — Producto final
- [ ] Definir si se mantiene o pasa a **Anexos**. HistoriAR no tiene capítulo V: termina en el 4.6, Referencias y Anexos. Los manuales podrían ir como anexo.

---

## 4. Aplicación y demo

- [ ] **Mostrar solo lo que funciona.** No presentar funciones a medias ni "lo que podría tener".
- [ ] **Preparar un caso real de punta a punta,** por ejemplo:
  1. Llega una consulta (por WhatsApp o el formulario web).
  2. Se registra el cliente.
  3. Se crea la cotización y se genera el PDF.
  4. Se envía y se aprueba.
  5. Se crea la orden de trabajo y se asigna al técnico.
  6. El técnico la completa.
  7. Se ve el resultado en el dashboard y el calendario.
- [ ] **Tener la aplicación levantada antes de la reunión** (la API tarda alrededor de un minuto en despertar).
- [ ] **Datos de demo coherentes:** cliente empresa con rubro claro y RUC válido.

---

## 5. Validación de la empresa (lo consiguen ustedes)

- [ ] Pedir a Hidrofluid un **correo o documento** donde conste que vieron el sistema, con **fecha** y su **opinión**.
- [ ] Registrar las **fechas de las reuniones** presenciales con la empresa (Av. Colectora, Santa Anita).
- [ ] Idealmente, fotos o capturas de las reuniones para el 4.1 (como las fotos de campo de HistoriAR).
- [ ] Si se puede, la **conformidad o el acta**, aunque sea preliminar.

---

## 6. Lo que falta recibir para empezar

- [ ] Normas APA que usa el asesor.
- [ ] Confirmar la fecha y hora de la próxima revisión.
- [ ] Decidir quién hace qué entre los dos (capítulos y diagramas).

---

## 7. Orden sugerido (4 días)

| Día | Trabajo |
|---|---|
| Jue 26 | Formato APA de todas las tablas y figuras · pedir la validación a la empresa · instalar Bizagi |
| Vie 27 | Rehacer capítulo III: descripción, arquitectura con logos, despliegue, componentes, proceso en Bizagi, Gantt |
| Sáb 28 | Rehacer capítulo IV: CUN, CUS, actividades, clases, secuencia, ER, capturas, pruebas |
| Dom 29 | Prosa y viñetas en I y II · Referencias y Anexos · índices · PDF al Drive · ensayar la demo con el caso real |
| Lun 30 | Sustentación |

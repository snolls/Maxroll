## 🛡️ Novedades de Sanctuary Codex v1.0.36

### ⚔️ Comparador Equipado vs Bolsa más transparente y fiable
- **Protección frente a errores de lectura de Poder de Objeto (`IP`)**: si ambos objetos comparten los mismos rangos `[min - max]` o la misma armadura/DPS base, se verifica automáticamente que pertenecen al mismo nivel de `IP` para que un error puntual del OCR nunca incline la comparación.
- **Motivo siempre explícito y datos completos en ambas tarjetas**: ahora las tarjetas de **Equipado** y **Bolsa** muestran su **`IP`**, su avance de reencantamiento (`3/4 → 4/4 clave`) y explican explícitamente cuando el ganador decide por **Poder de Objeto (`850 IP vs 750 IP`)**.
- **Mejor lectura de rangos partidos en 2 líneas**: recuperada la barra de `%` en afijos donde el guion o el cierre del rango se parten entre dos líneas con comparativa en verde/rojo (por ejemplo `[1.221 1.526]` o `[11,0 -` + `15,0]% (-2,3%)`).

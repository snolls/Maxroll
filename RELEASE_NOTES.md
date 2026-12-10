## 💎 Novedades de Sanctuary Codex v1.0.30

### 🛠️ Corrección en la detección de engarces y gemas/runas (Joyero)
- **Sin falsos positivos en Joyero**: el analizador ya no marca **Joyero — Gemas / Runas** como **`LISTO`** cuando el objeto no tiene engarces todavía; ahora distingue correctamente entre:
  - **Sin engarces**: indica **`HACER · Joyero — Añadir engarces y colocar Gemas / Runas`**.
  - **Huecos vacíos (`Hueco vacío`)**: indica **`HACER · Joyero — Engarzar`**.
  - **Gemas o Runas distintas**: indica **`HACER · Joyero — Cambiar Gemas / Runas`**.
  - **Gemas / Palabra Rúnica recomendada equipada**: marca **`LISTO · Joyero — Gemas / Runas correctas equipadas`**.
  - **Tooltip con scroll en Diablo IV**: muestra **`REVISAR · Joyero — Comprobar engarces`** si la parte inferior quedó oculta por el juego.

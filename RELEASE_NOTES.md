## 🧩 Novedades de Sanctuary Codex v1.0.39

### 📸 Lectura precisa de afijos en 2 líneas y gemas engarzadas
- **Unión completa de afijos divididos en 2 líneas**: estadísticas largas cuyo valor cae en la segunda línea (como *`Multiplicador de daño de golpe`* + *`crítico x17% [13 - 25]%`*) ahora se unen siempre en un único afijo válido en lugar de marcarse como dos líneas `NO SIRVE`.
- **Limpieza de viñetas OCR y rangos dañados**: filtrados caracteres sueltos leídos desde el icono del rombo delante de palabras (`o Multiplicador...`) y recuperada la barra de `%` cuando el OCR omite tanto el guion como el cierre `]` (por ejemplo `[6 101%`).
- **Detección de gemas ya engarzadas**: si un objeto lleva una gema engarzada debajo del Aspecto (por ejemplo un *Cráneo real* otorgando *`Multiplicador de daño de Físico x22%`*), el plan del Joyero ahora indica **`Engarce ocupado`** en lugar de pedir añadir engarces.

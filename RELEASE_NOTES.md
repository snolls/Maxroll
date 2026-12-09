## 🌐 Novedades de Sanctuary Codex v1.0.3

### ✨ Traducción neuronal automática en 3 niveles (sin cortes por 429)
- **Nuevo motor primario: Microsoft Bing Neural Translator (`ttranslatev3`)**: alta cuota gratuita, sesión cacheada de 1 hora y paralelismo por bloques, eliminando los cortes cuando Google devuelve `HTTP 429` o MyMemory agota su cuota diaria de 5.000 caracteres.
- **Failover automático completo**: **Bing Neural → Google Translate → MyMemory**, 100% automático para cualquier guía, nota, FAQ o noticia nueva de Maxroll.
- **Protección intacta de nombres reales de Diablo IV**: objetos únicos/míticos, aspectos, habilidades, glifos y conjuntos conservan sus nombres oficiales en español de Blizzard (`Manto de los grises`, `Voluntad de Tibault`, `Carga con escudo`, `Cubo Horádrico`, etc.).
- **Renovación automática de caché (`v6`/`v3`)**: al actualizar a `v1.0.3`, las guías que hubieran quedado parcialmente en inglés en `v1.0.2` se vuelven a traducir limpiamente y nunca se guarda en caché una traducción fallida.
- **Auto-actualizador actualizado** al repositorio oficial `snolls/Sanctuary-Codex`.

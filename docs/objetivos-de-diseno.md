# Objetivos de diseño

Lo que buscamos en el juego. [English version](design-goals.md).

**Lo único fijo:** la mitad de una carta cubre la mitad de otra. Todo lo demás puede cambiar.

## La experiencia

- **Interacción real.** Nada de jugar cada uno por su lado: mi jugada cambia lo que tú quieres hacer.
- **Planear te hace sentir listo.** Ves venir algo y encuentras la respuesta, como en Slay the Spire. De ahí sale la idea de mostrar la próxima carta.
- **Final emocionante.** Sin contar puntos al final, que resulta aburrido (como en Tacta).

## Que sea justo

- **Suerte controlable.** Puede sorprender y provocar reacciones, pero nadie debe perder porque "nunca me salió la carta".
- **Siempre se puede remontar.** Una ventaja temprana no decide la partida. Queremos algo más ingenioso que los objetivos ocultos.
- **Ir ganando vale algo.** Quien va por delante puede proteger o aprovechar su ventaja. Si la pierde, es por las jugadas, no por la suerte.

Los dos últimos chocan entre sí. Buscamos que la ventaja haga **más probable ganar, pero nunca seguro**.

## El formato

- **Reglas simples, estrategia profunda**, como Carcassonne.
- **Se entiende desde fuera.** Pocos símbolos y poca abstracción, para que quien pase se interese.
- **Corto:** de 20 a 30 minutos, o menos.
- **Rejugable,** por la profundidad entre jugadores (ajedrez, Carcassonne) o por tener varias formas de jugar (Santorini).

## Qué aprendimos de Protonnect

- Nada en la mesa era de nadie, así que los dos querían el mismo sitio.
- Cada carta volvía a puntuar todo su grupo, así que casi siempre convenía ampliar el más grande. Por eso se formaban zonas por color.
- Los puntos ganados no se podían perder: no había nada que defender ni atacar.

## Nueva propuesta: Cover Up

[Probar el juego](https://33fred33.github.io/BoardGameSpawner/games/coverup/index.html) (la página está en inglés; se puede jugar contra el bot).

Un jugador es naranja y el otro azul. **Gana quien tenga cuatro de su color en fila al empezar su turno**, así que el rival siempre tiene una jugada para romperla.

1. Cada carta tiene una mitad naranja y una azul, cada una con piedra, papel o tijera. Siempre colocas también algo para tu rival.
2. Coloca la carta que mostraste: una mitad cubre un símbolo al que le gana, de cualquier color, y la otra va en un espacio vacío.
3. Roba una carta y muestra la que jugarás en tu próximo turno.

La clave: como ves la próxima carta del rival, puedes buscar una fila que **esa carta no pueda romper**.

## Para hablar después de probarlo

- ¿Cambiaste de plan por culpa del otro?
- ¿Perdiste por las cartas o por una decisión?
- ¿Cuándo dejaste de creer que podías ganar?
- ¿Quieres jugar otra?

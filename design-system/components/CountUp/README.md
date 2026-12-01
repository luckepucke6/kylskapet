# CountUp

Stora siffror (antal varor på platskorten, antal på inköpslistan) räknar upp eller ner när de ändras.

- 600 ms, mjuk inbromsning. Bara när värdet ändras eller när sidan visas första gången – inte vid varje omrendering.
- Med `prefers-reduced-motion`: byt direkt.
- I React: motion `animate(from, to, { onUpdate })` eller en liten hook.

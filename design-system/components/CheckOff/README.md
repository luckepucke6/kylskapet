# CheckOff

Avbockning i inköpslistan: cirkeln fylls, bocken ritas, namnet stryks över och raden glider ner till de avbockade.

- Cirkel fylls 150 ms med ett litet studs (`ease-spring`), bocken ritas (`stroke-dashoffset`) 250 ms, överstrykningen dras från vänster 250 ms.
- Efter ~300 ms flyttas raden till slutet av listan med FLIP (`ease-in-out`, 250 ms) – ingen rad hoppar.
- Ångra (tryck igen) gör allt baklänges.
- I React: motion `layout` på raderna gör flytten automatiskt.

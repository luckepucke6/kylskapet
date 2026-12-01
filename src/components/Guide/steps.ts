import type { GuideStep } from './Guide';

export const guideSteps: GuideStep[] = [
  {
    illustration: 'guide',
    background: 'place-custom-1-soft',
    title: 'Välkommen till Skafferiappen',
    text: 'Vi visar runt på en halv minut. Du kan hoppa över när du vill.',
  },
  {
    target: '[data-tour=soon]',
    icon: 'clock',
    color: 'place-fruit-soft',
    title: 'Ät snart',
    text: 'Här hamnar det som går ut inom tre dagar, så att mindre mat slängs.',
  },
  {
    target: '[data-tour=places]',
    icon: 'fridge',
    color: 'place-fridge-soft',
    title: 'Dina platser',
    text: 'Tryck på en plats för att se allt som finns i kylen, frysen, skafferiet och de andra.',
    radius: 36,
  },
  {
    target: '[data-tour=recipe]',
    icon: 'pot',
    color: 'place-pantry-soft',
    title: 'Vad kan jag laga?',
    text: 'Få receptförslag på det du redan har hemma – varor som snart går ut kommer först.',
  },
  {
    target: '[data-tour=plus]',
    icon: 'plus',
    color: 'place-pantry-soft',
    title: 'Plusknappen',
    text: 'Härifrån lägger du till en vara med alla detaljer, var du än är i appen.',
    radius: 40,
    pad: 4,
  },
  {
    target: '[data-tour=list]',
    icon: 'cart',
    color: 'place-fridge-soft',
    title: 'Inköpslistan',
    text: 'I butiken ser du vad du redan har hemma. Bockar du av en vara läggs den in i lagret.',
    radius: 20,
    pad: 6,
  },
  {
    illustration: 'success',
    background: 'place-fridge-soft',
    title: 'Klart!',
    text: 'Du hittar guiden igen under frågetecknet eller i Inställningar.',
  },
];

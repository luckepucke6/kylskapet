import { useState } from 'react';
import { Barcode, Check, Plus, ShoppingCart } from '@phosphor-icons/react';
import { BottomNav, type BottomNavTab } from '../components/BottomNav';
import { Button } from '../components/Button';
import { CategoryIcon } from '../components/CategoryIcon';
import { EatSoonCard } from '../components/EatSoonCard';
import { ItemCard } from '../components/ItemCard';
import { LevelIndicator } from '../components/LevelIndicator';
import { PlaceCard } from '../components/PlaceCard';
import { QuickAdd } from '../components/QuickAdd';
import { ShoppingListRow } from '../components/ShoppingListRow';
import type { Level } from '../lib/levels';

const soonItems = [
  { namn: 'Laxfilé', kategori: 'Kött & fisk', utgångsdatum: daysFromNow(1) },
  { namn: 'Crème fraiche', kategori: 'Mejeri', utgångsdatum: daysFromNow(2) },
  { namn: 'Spenat', kategori: 'Frukt & grönt', utgångsdatum: daysFromNow(3) },
];

function daysFromNow(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function Gallery() {
  const [level, setLevel] = useState<Level>(3);
  const [checked, setChecked] = useState(false);
  const [storeChecked, setStoreChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<BottomNavTab>('home');
  const [message, setMessage] = useState('');

  return (
    <main className="sk-gallery">
      <header>
        <p className="sk-caption">Skafferiappen · designsystem</p>
        <h1 className="sk-title-1">Komponentgalleri</h1>
      </header>

      <section className="sk-gallery__section" aria-labelledby="gallery-buttons">
        <h2 className="sk-caption" id="gallery-buttons">Knappar</h2>
        <div className="sk-gallery__row">
          <Button><Plus weight="bold" aria-hidden="true" />Lägg till</Button>
          <Button variant="secondary">Avbryt</Button>
          <Button variant="soft"><ShoppingCart weight="bold" aria-hidden="true" />Till listan</Button>
          <Button variant="icon" aria-label="Scanna"><Barcode weight="bold" aria-hidden="true" /></Button>
          <Button variant="large"><Check weight="bold" aria-hidden="true" />Klar med handlingen</Button>
        </div>
      </section>

      <section className="sk-gallery__section" aria-labelledby="gallery-levels">
        <h2 className="sk-caption" id="gallery-levels">Nivå · variant B</h2>
        <div className="sk-gallery__row">
          <LevelIndicator level={level} onLevelChange={setLevel} />
          <LevelIndicator level={level} onLevelChange={setLevel} large />
          <CategoryIcon category="Mejeri" level={level} />
        </div>
      </section>

      <section className="sk-gallery__section" aria-labelledby="gallery-items">
        <h2 className="sk-caption" id="gallery-items">Varor</h2>
        <ItemCard
          namn="Mjölk 3%"
          kategori="Mejeri"
          plats="Kyl"
          nivå={level}
          utgångsdatum={daysFromNow(2)}
          onLevelChange={setLevel}
          onAddToList={() => setMessage('Mjölk tillagd på inköpslistan')}
        />
        <ItemCard
          namn="Ägg"
          kategori="Mejeri"
          plats="Kyl"
          nivå={0}
          onLevelChange={setLevel}
          onAddToList={() => setMessage('Ägg tillagda på inköpslistan')}
        />
        {message && <p className="sk-small" role="status">{message}</p>}
      </section>

      <section className="sk-gallery__section" aria-labelledby="gallery-places">
        <h2 className="sk-caption" id="gallery-places">Platser</h2>
        <div className="sk-gallery__grid">
          <PlaceCard plats="Kyl" antalVaror={18} antalSnart={3} onClick={() => setMessage('Kyl vald')} />
          <PlaceCard plats="Frys" antalVaror={9} onClick={() => setMessage('Frys vald')} />
          <PlaceCard plats="Skafferi" antalVaror={24} antalSnart={2} onClick={() => setMessage('Skafferi valt')} />
          <PlaceCard plats="Kryddhylla" antalVaror={31} onClick={() => setMessage('Kryddhylla vald')} />
        </div>
      </section>

      <section className="sk-gallery__section" aria-labelledby="gallery-eat-soon">
        <h2 className="sk-caption" id="gallery-eat-soon">Ät snart</h2>
        <EatSoonCard items={soonItems} onShowAll={() => setMessage('Visar alla varor')} />
      </section>

      <section className="sk-gallery__section" aria-labelledby="gallery-quick-add">
        <h2 className="sk-caption" id="gallery-quick-add">Snabbtillägg</h2>
        <QuickAdd
          onAdd={(value) => setMessage(`Tillagt: ${value}`)}
          onScan={() => setMessage('Streckkodsläsaren öppnas')}
          frequentItems={['Mjölk', 'Ägg', 'Bröd', 'Bananer']}
        />
      </section>

      <section className="sk-gallery__section" aria-labelledby="gallery-shopping-list">
        <h2 className="sk-caption" id="gallery-shopping-list">Inköpslista</h2>
        <ShoppingListRow
          namn="Mjölk 3%"
          kategori="Mejeri"
          hemmaNivå={1}
          onToggle={() => setChecked((value) => !value)}
          checked={checked}
        />
        <ShoppingListRow
          namn="Kokosmjölk"
          hemmaText="1 st i Skafferi"
          storeMode
          checked={storeChecked}
          onToggle={() => setStoreChecked((value) => !value)}
        />
      </section>

      <BottomNav active={activeTab} onAdd={() => setMessage('Snabbtillägg öppnat')} />
      <div className="sk-gallery__row" aria-label="Välj aktiv menyflik">
        {(['home', 'pantry', 'list', 'store'] as const).map((tab, index) => (
          <button className="sk-quick-chip" type="button" key={tab} onClick={() => setActiveTab(tab)}>
            {['Hem', 'Lager', 'Lista', 'Butik'][index]}
          </button>
        ))}
      </div>
    </main>
  );
}

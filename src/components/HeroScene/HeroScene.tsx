import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../icons';
import { hero, heroInfo, type HeroInfo } from '../../illustrations/hero';

interface HeroSceneProps {
  dateLabel: string;
  title: string;
  onHelp?: () => void;
}

type HeroSceneData = HeroInfo & { svg: string };

function createScene(date: Date): HeroSceneData {
  const info = heroInfo(date);
  return { ...info, svg: hero({ time: info.time, season: info.season }) };
}

export function HeroScene({ dateLabel, title, onHelp }: HeroSceneProps) {
  const [scene, setScene] = useState(() => createScene(new Date()));
  const sceneRef = useRef(scene);

  useEffect(() => {
    const updateScene = () => {
      const next = createScene(new Date());
      const previous = sceneRef.current;
      if (next.time === previous.time && next.season === previous.season) return;

      sceneRef.current = next;
      setScene(next);
    };

    updateScene();
    // Läget ändras efter mount och kontrolleras sedan var 15:e minut.
    const interval = window.setInterval(updateScene, 15 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div className={`sk-hero${scene.dark ? ' sk-hero--dark' : ''}`}>
      <span className="sk-hero__art" aria-hidden="true">
        <span
          // Ny nod låter CSS tona in SVG:n när tid eller årstid ändras.
          key={`${scene.time}-${scene.season}`}
          className="sk-hero__illustration"
          dangerouslySetInnerHTML={{ __html: scene.svg }}
        />
      </span>
      <div className="sk-hero__text">
        <p className="sk-small">
          <span>{scene.greeting}</span>
          <span aria-hidden="true"> · </span>
          <span>{dateLabel}</span>
        </p>
        <h1 className="sk-title-1">{title}</h1>
      </div>
      {onHelp && (
        <button type="button" className="sk-hero__help" aria-label="Hjälp" onClick={onHelp}>
          <Icon name="help" size={22} />
        </button>
      )}
    </div>
  );
}

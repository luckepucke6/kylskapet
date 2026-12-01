import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '../../icons';
import { Illustration, type IllustrationName } from '../../illustrations';

export interface GuideStep {
  target?: string;
  title: string;
  text: string;
  icon?: IconName;
  illustration?: IllustrationName;
  background?: string;
  color?: string;
  pad?: number;
  radius?: number;
}

export interface GuideProps {
  steps: GuideStep[];
  onEnd: () => void;
}

interface SpotlightPosition {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
  visible: boolean;
}

const initialSpotlight: SpotlightPosition = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  radius: 0,
  visible: false,
};

// Hittar målelementet; ogiltig selector eller saknat element ger null.
function findTarget(selector?: string): HTMLElement | null {
  if (!selector) return null;
  try {
    return document.querySelector<HTMLElement>(selector);
  } catch {
    return null;
  }
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function scrollParent(element: HTMLElement): HTMLElement | null {
  let parent = element.parentElement;
  while (parent && parent !== document.body) {
    const overflowY = window.getComputedStyle(parent).overflowY;
    if (/(auto|scroll|overlay)/u.test(overflowY) && parent.scrollHeight > parent.clientHeight) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

function bringIntoView(element: HTMLElement, parent: HTMLElement | null): boolean {
  const bounds = element.getBoundingClientRect();
  const viewportTop = parent ? parent.getBoundingClientRect().top : 0;
  const viewportBottom = parent ? parent.getBoundingClientRect().bottom : window.innerHeight;
  const margin = 16;
  let delta = 0;

  if (bounds.top < viewportTop + margin) delta = bounds.top - viewportTop - margin;
  else if (bounds.bottom > viewportBottom - margin) delta = bounds.bottom - viewportBottom + margin;
  if (!delta) return false;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (parent) parent.scrollTo({ top: parent.scrollTop + delta, behavior: reducedMotion ? 'auto' : 'smooth' });
  else window.scrollTo({ top: window.scrollY + delta, behavior: reducedMotion ? 'auto' : 'smooth' });
  return !reducedMotion;
}

export function Guide({ steps: allSteps, onEnd }: GuideProps) {
  // Hoppa över steg vars DOM-mål saknas (bestäms när guiden öppnas).
  const [steps] = useState(() => allSteps.filter((item) => !item.target || findTarget(item.target)));
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlight, setSpotlight] = useState(initialSpotlight);
  const [cardPosition, setCardPosition] = useState<{ top: number; centered: boolean }>({ top: 0, centered: true });
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const endedRef = useRef(false);
  const focusNextRef = useRef(true);
  const handlerRef = useRef<(event: KeyboardEvent) => void>(() => {});
  const step = steps[stepIndex];

  useEffect(() => {
    if (!step) return;
    let active = true;
    let timer = 0;
    const element = findTarget(step.target);
    const parent = element ? scrollParent(element) : null;
    const wait = element ? bringIntoView(element, parent) : false;

    const updatePosition = () => {
      if (!active) return;
      const bounds = element?.getBoundingClientRect();
      if (!bounds) {
        setSpotlight({ ...initialSpotlight, visible: true });
        setCardPosition({ top: 0, centered: true });
        return;
      }

      const pad = step.pad ?? 8;
      setSpotlight({
        left: bounds.left - pad,
        top: bounds.top - pad,
        width: bounds.width + pad * 2,
        height: bounds.height + pad * 2,
        radius: step.radius ?? 24,
        visible: true,
      });

      const cardHeight = cardRef.current?.getBoundingClientRect().height ?? 0;
      const below = bounds.top + bounds.height / 2 < window.innerHeight / 2;
      const wanted = below ? bounds.bottom + pad + 16 : bounds.top - pad - 16 - cardHeight;
      // Klampa mot vyporten i båda riktningarna så knapparna alltid syns.
      const top = Math.max(16, Math.min(wanted, window.innerHeight - cardHeight - 16));
      setCardPosition({ top, centered: false });
    };

    timer = window.setTimeout(updatePosition, wait ? 400 : 0);
    window.addEventListener('resize', updatePosition);
    // Capture-lyssnaren fångar även scroll i föräldracontainrar.
    // Under scroll stängs spotlightens glidning av så den följer med direkt;
    // en sista uppdatering efter scroll-slut rättar ev. kvarvarande avvikelse.
    let settle = 0;
    const onScroll = () => {
      rootRef.current?.classList.add('is-scrolling');
      updatePosition();
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        updatePosition();
        rootRef.current?.classList.remove('is-scrolling');
      }, 120);
    };
    window.addEventListener('scroll', onScroll, true);

    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', onScroll, true);
      window.clearTimeout(settle);
    };
  }, [step, stepIndex]);

  // Fokusera "Nästa" vid öppning och framåt, inte vid Tillbaka.
  useEffect(() => {
    if (focusNextRef.current) nextRef.current?.focus({ preventScroll: true });
  }, [stepIndex]);

  // Kom ihåg fokus före guiden och återställ det vid stängning.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => previous?.focus({ preventScroll: true });
  }, []);

  // Gör bakgrunden inert och dold för skärmläsare medan guiden är öppen.
  useEffect(() => {
    const root = rootRef.current;
    const changed: { element: HTMLElement; inert: boolean; hidden: string | null }[] = [];
    Array.from(document.body.children).forEach((child) => {
      if (!(child instanceof HTMLElement) || child === root || child.tagName === 'SCRIPT') return;
      changed.push({ element: child, inert: child.inert, hidden: child.getAttribute('aria-hidden') });
      child.inert = true;
      child.setAttribute('aria-hidden', 'true');
    });
    return () => changed.forEach(({ element, inert, hidden }) => {
      element.inert = inert;
      if (hidden === null) element.removeAttribute('aria-hidden');
      else element.setAttribute('aria-hidden', hidden);
    });
  }, []);

  // Tom lista (eller inga träffar) avslutar direkt.
  useEffect(() => {
    if (!steps.length) finish();
  });

  // Senaste tangenthanterare; lyssnaren registreras bara en gång.
  handlerRef.current = (event) => {
    if (event.key === 'Tab') {
      // Focus trap: cykla inom kortet.
      const items = Array.from(cardRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (!items.length) return;
      const first = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (!cardRef.current?.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? lastItem : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      finish();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      // Sista steget stängs bara via "Klar".
      if (stepIndex < steps.length - 1) advance(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      advance(-1);
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => handlerRef.current(event);
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  function finish() {
    if (endedRef.current) return;
    endedRef.current = true;
    onEnd();
  }

  function advance(direction: number) {
    const next = stepIndex + direction;
    if (next < 0) return;
    if (next >= steps.length) {
      finish();
      return;
    }
    focusNextRef.current = direction > 0;
    setStepIndex(next);
  }

  if (!step) return null;

  const targetCount = steps.filter((item) => item.target).length;
  const targetNumber = steps.slice(0, stepIndex + 1).filter((item) => item.target).length;
  const stepLabel = step.target
    ? `Steg ${targetNumber} av ${targetCount}`
    : stepIndex === 0 ? 'Guide' : 'Klart';
  const last = stepIndex === steps.length - 1;

  return createPortal(
    <div className="sk-tour" ref={rootRef}>
      <div
        className={`sk-tour__spot${step.target && spotlight.visible ? ' pulse' : ' center'}`}
        aria-hidden="true"
        style={{
          left: spotlight.left,
          top: spotlight.top,
          width: spotlight.width,
          height: spotlight.height,
          borderRadius: spotlight.radius,
          visibility: spotlight.visible ? 'visible' : 'hidden',
        }}
      />
      <div
        ref={cardRef}
        className={`sk-tour__card${cardPosition.centered ? ' center' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sk-tour-title"
        aria-describedby="sk-tour-text"
        style={cardPosition.centered ? undefined : { top: cardPosition.top }}
      >
        {step.illustration && (
          <div
            className="sk-tour__ill"
            aria-hidden="true"
            style={{ backgroundColor: `var(--color-${step.background ?? 'place-pantry-soft'})` }}
          >
            <Illustration name={step.illustration} />
          </div>
        )}
        <div className="sk-tour__head">
          {step.icon && (
            <span className="sk-tour__icon" aria-hidden="true" style={{ backgroundColor: `var(--color-${step.color ?? 'place-pantry-soft'})` }}>
              <Icon name={step.icon} size={20} />
            </span>
          )}
          <span className="sk-tour__step">{stepLabel}</span>
          <div className="sk-tour__dots" aria-hidden="true">
            {/* Prickar bara för numrerade steg, så de stämmer med "Steg N av M". */}
            {steps.map((item, index) => item.target && <span className={index === stepIndex ? 'on' : ''} key={`${item.title}-${index}`} />)}
          </div>
        </div>
        <h2 id="sk-tour-title">{step.title}</h2>
        <p id="sk-tour-text">{step.text}</p>
        <div className="sk-tour__foot">
          {last ? <span /> : <button type="button" className="sk-tour__skip" onClick={finish}>Hoppa över</button>}
          <div className="sk-tour__actions">
            {stepIndex > 0 && !last && (
              <button type="button" className="sk-btn sk-btn--soft sk-btn--sm" onClick={() => advance(-1)}>Tillbaka</button>
            )}
            <button
              ref={nextRef}
              type="button"
              className="sk-btn sk-btn--primary sk-btn--sm"
              onClick={() => advance(1)}
            >
              {last ? 'Klar' : 'Nästa'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

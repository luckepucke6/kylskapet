import { useNavigate } from 'react-router-dom';
import { Icon } from '../../icons';
import './BackButton.css';

export function BackHeader({ title }: { title: string }) {
  return (
    <header className="sk-form-head sk-item-head sk-page-head">
      <BackButton className="sk-back-button--inline" />
      <h1>{title}</h1>
    </header>
  );
}

export function BackButton({ className = '', onBack }: { className?: string; onBack?: () => void }) {
  const navigate = useNavigate();

  function goBack() {
    if (onBack) {
      onBack();
      return;
    }
    const historyIndex = window.history.state?.idx;
    // React Router saknar en föregående app-sida när historikindexet är noll eller saknas.
    if (typeof historyIndex === 'number' && historyIndex > 0) navigate(-1);
    else navigate('/', { replace: true });
  }

  return (
    <button type="button" className={`sk-round sk-back-button ${className}`.trim()} aria-label="Tillbaka" onClick={goBack}>
      <Icon name="chevron-right" style={{ transform: 'rotate(180deg)' }} />
    </button>
  );
}

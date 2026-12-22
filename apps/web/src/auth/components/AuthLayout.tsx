import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import { Brand } from '@web/common/ui/Brand.tsx';
import { Button } from '@web/common/ui/Button.tsx';
import '@web/auth/auth.css';

const locations = [
  { image: '/art/citadel.webp', name: 'Янтарная цитадель' },
  { image: '/art/grove.webp', name: 'Изумрудные врата' },
  { image: '/art/beacon.webp', name: 'Маяк на краю мира' },
];

function Atlas() {
  const [index, setIndex] = useState(0);
  const location = locations[index];
  const move = (offset: number) => setIndex((current) => (current + locations.length + offset) % locations.length);
  return (
    <aside className="atlas" aria-label="Атлас миров">
      <img className="landscape" key={location.image} src={location.image} alt="" fetchPriority="high" />
      <Brand />
      <div className="atlas-caption">
        <div>
          <div className="eyebrow">
            <MapPin size={15} /> Атлас миров
          </div>
          <p aria-live="polite">{location.name}</p>
          <div className="markers" aria-hidden>
            {locations.map((item, i) => (
              <span key={item.image} className={index === i ? 'current' : ''} />
            ))}
          </div>
        </div>
        <div className="actions">
          <Button variant="round" aria-label="Предыдущая иллюстрация" onClick={() => move(-1)}>
            <ArrowLeft size={20} />
          </Button>
          <Button variant="round" aria-label="Следующая иллюстрация" onClick={() => move(1)}>
            <ArrowRight size={20} />
          </Button>
        </div>
      </div>
    </aside>
  );
}

type AuthLayoutProps = { title: string; subtitle?: string; children?: ReactNode };

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <main className="entry">
      <Atlas />
      <section className="entry-panel">
        <div className="entry-content">
          <div className="ornament" aria-hidden>
            <svg width="66" height="60" viewBox="0 0 66 60" fill="none" stroke="currentColor">
              <circle cx="33" cy="30" r="19" />
              <path d="M33 5 58 30 33 55 8 30z" opacity=".65" />
              <path d="M33 0 37 26 65 30 37 34 33 60 29 34 1 30 29 26Z" fill="currentColor" stroke="none" />
              <path d="M16 13 33 24 50 13 39 30 50 47 33 36 16 47 27 30z" fill="currentColor" stroke="none" />
              <path d="M33 22 39 30 33 38 27 30Z" fill="#171724" />
            </svg>
          </div>
          <h1>{title}</h1>
          {subtitle && <p className="subtitle">{subtitle}</p>}
          {children}
        </div>
      </section>
    </main>
  );
}

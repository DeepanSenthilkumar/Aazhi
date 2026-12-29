import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCategories } from '../../lib/api';
import SectionHeading from '../ui/SectionHeading';
import Reveal from '../ui/Reveal';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import DataError from '../ui/DataError';

/** Home category showcase — live DB categories with real product counts. */
export default function CategoryShowcase() {
  const [cats, setCats] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    setError('');
    getCategories()
      .then((rows) => { if (alive) setCats(rows); })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [reloadKey]);

  const core = (cats ?? []).filter((c) => c.slug !== 'granite-tiles');
  const granite = (cats ?? []).find((c) => c.slug === 'granite-tiles');
  return (
    <section className="section" id="categories">
      <div className="container">
        <SectionHeading
          center
          eyebrow="What We Trade"
          title="Our Core Trade Categories"
          subtitle="Explore our premium selection of agricultural and industrial products, sourced from the best farms and facilities."
        />
        {error && <DataError message={error} onRetry={() => setReloadKey((k) => k + 1)} />}
        {!error && !cats && (
          <p style={{ textAlign: 'center', color: 'var(--muted)' }}>Loading categories…</p>
        )}
        <div className="cat-grid">
          {core.map((c, i) => (
            <Reveal key={c.slug} delay={i * 90}>
              <Link to={`/products/${c.slug}`} className="cat-card">
                <div className="cat-card-media">
                  <img src={c.image} alt={c.name} loading="lazy" />
                  <span className="cat-count">{c.productCount} products</span>
                </div>
                <div className="cat-card-body">
                  <h3>{c.name}</h3>
                  <p>{c.tagline}</p>
                  <span className="cat-link">
                    View Products <Icon name="ArrowRight" size={17} />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
          {granite && (
            <Reveal delay={core.length * 90}>
              <Link to="/products/granite-tiles" className="cat-card">
                <div className="cat-card-media">
                  <img src={granite.image} alt={granite.name} loading="lazy" />
                  <span className="cat-count">{granite.productCount} products</span>
                </div>
                <div className="cat-card-body">
                  <h3>{granite.name}</h3>
                  <p>{granite.tagline}</p>
                  <span className="cat-link">
                    View Products <Icon name="ArrowRight" size={17} />
                  </span>
                </div>
              </Link>
            </Reveal>
          )}
        </div>
        <div className="cat-showcase-foot">
          <Button to="/products" variant="outline" size="lg" iconRight={<Icon name="ArrowRight" size={18} />}>
            View All Products
          </Button>
        </div>
      </div>
    </section>
  );
}
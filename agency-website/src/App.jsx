import {
  AGENCY_METRICS,
  BOOKING_URL,
  CASE_STUDIES,
  FAQS,
  PILLARS,
  SERVICES,
  bookingHref,
} from './data/content.js';
import { ArrowUpRight, BrandMark, CheckTick } from './components/Icons.jsx';
import { Reveal } from './components/Reveal.jsx';
import { ArchitectureBlueprint } from './components/ArchitectureDiagrams.jsx';
import { FaqAccordion } from './components/FaqAccordion.jsx';

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function App() {
  return (
    <div className="page-shell">
      <div className="ambient-layer" aria-hidden="true" />

      <header className="site-header">
        <div className="container header-inner">
          <a href="#top" className="brand">
            <BrandMark size={18} />
            <span>Kaveri Foundry</span>
          </a>

          <nav className="nav-links" aria-label="Primary navigation">
            <a href="#approach">Who we are</a>
            <a href="#architecture">Architecture</a>
            <a href="#services">Services &amp; Pricing</a>
            <a href="#work">Selected Work</a>
            <a href="#contact">Contact</a>
          </nav>

          <a href={bookingHref()} className="btn-primary btn-sm">
            <span>Book Now</span>
            <ArrowUpRight size={14} />
          </a>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="container">
            <Reveal>
              <div className="hero-eyebrow">
                <span className="pill pill--green">Static Edge Tier</span>
                <span className="mono">S3 + CloudFront + Route 53</span>
              </div>
              <h1 className="hero-title">
                Cloud infrastructure built to <em>isolate failures</em> and pass production audits.
              </h1>
              <p className="hero-lead">
                Kaveri Foundry designs Multi-AZ AWS networks, hardened container deployments,
                keyless CI/CD pipelines, and modular Terraform foundations for engineering teams
                operating in India and globally.
              </p>
              <div className="hero-actions">
                <a href={bookingHref()} className="btn-primary">
                  <span>Open booking engine</span>
                  <ArrowUpRight size={15} />
                </a>
                <a href="#architecture" className="btn-secondary">
                  Inspect AWS topology
                </a>
              </div>
            </Reveal>

            <Reveal delay={80}>
              <div className="metrics-strip">
                {AGENCY_METRICS.map((item) => (
                  <div className="metric-cell" key={item.label}>
                    <div className="metric-label">{item.label}</div>
                    <div className="metric-value">{item.value}</div>
                    <div className="metric-note">{item.note}</div>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal delay={140}>
              <figure className="hero-plate">
                <img
                  src="/media/studio-architecture.jpg"
                  alt="Minimalist concrete and glass engineering studio interior in natural morning light"
                />
                <figcaption>
                  <span>Static media served directly from private S3 via CloudFront OAC.</span>
                  <span className="mono">Bengaluru / Noida — UTC+05:30</span>
                </figcaption>
              </figure>
            </Reveal>
          </div>
        </section>

        <section id="approach" className="section">
          <div className="container">
            <Reveal>
              <div className="section-header">
                <div>
                  <div className="section-kicker">Who we are</div>
                  <h2 className="section-title">
                    An infrastructure-first practice trading hype for measurable reliability.
                  </h2>
                </div>
                <p className="section-intro">
                  Every engagement is scoped against three engineering constraints: availability,
                  durability, and least-privilege security.
                </p>
              </div>
            </Reveal>

            <div className="bento-grid">
              {PILLARS.map((pillar, idx) => (
                <Reveal key={pillar.index} delay={idx * 70} className="pillar-card">
                  <div className="pillar-top">
                    <span className={`pill pill--${pillar.tagTone}`}>{pillar.tag}</span>
                    <span className="pillar-index">{pillar.index}</span>
                  </div>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.body}</p>
                  <div className="pillar-spec mono">{pillar.spec}</div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="architecture" className="section section--subtle">
          <div className="container">
            <Reveal>
              <div className="section-header">
                <div>
                  <div className="section-kicker">Reference blueprint</div>
                  <h2 className="section-title">
                    Two independent applications, one disciplined network boundary.
                  </h2>
                </div>
                <p className="section-intro">
                  This site runs on Part 1 (static). Clicking Book Now hands off to Part 2 running
                  behind an Application Load Balancer inside a private VPC.
                </p>
              </div>
            </Reveal>

            <Reveal delay={80}>
              <ArchitectureBlueprint />
            </Reveal>
          </div>
        </section>

        <section id="services" className="section">
          <div className="container">
            <Reveal>
              <div className="section-header">
                <div>
                  <div className="section-kicker">Services &amp; pricing</div>
                  <h2 className="section-title">
                    Fixed-scope engagements with transparent INR pricing.
                  </h2>
                </div>
                <p className="section-intro">
                  Select a package to pre-fill the booking engine. Final amounts are verified
                  server-side from PostgreSQL before checkout.
                </p>
              </div>
            </Reveal>

            <div className="services-list">
              {SERVICES.map((service, idx) => (
                <Reveal key={service.slug} delay={idx * 60}>
                  <article className="service-row">
                    <div>
                      <div className="service-meta">
                        <span className="service-code">{service.code}</span>
                        <span className={`pill pill--${service.tone}`}>{service.tierLabel}</span>
                      </div>
                      <h3>{service.name}</h3>
                      <p className="service-summary">{service.summary}</p>
                      <ul className="deliverables">
                        {service.deliverables.map((item) => (
                          <li key={item}>
                            <span className="deliverable-tick">
                              <CheckTick />
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="service-aside">
                      <div>
                        <div className="price-label">Fixed engagement fee</div>
                        <div className="price-figure">{formatInr(service.priceInr)}</div>
                        <div className="price-duration">Delivery window: {service.durationLabel}</div>
                      </div>

                      <div className="aside-footer">
                        <a href={bookingHref(service.slug)} className="btn-primary">
                          <span>Book {service.code}</span>
                          <ArrowUpRight size={14} />
                        </a>
                        <span className="aside-hint">Redirects to booking engine</span>
                      </div>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="work" className="section section--subtle">
          <div className="container">
            <Reveal>
              <div className="section-header">
                <div>
                  <div className="section-kicker">Selected work</div>
                  <h2 className="section-title">
                    Production systems rebuilt without downtime or guesswork.
                  </h2>
                </div>
                <p className="section-intro">
                  Representative infrastructure outcomes delivered across logistics, B2B payments,
                  and healthcare diagnostics teams.
                </p>
              </div>
            </Reveal>

            <div className="cases-grid">
              {CASE_STUDIES.map((cs, idx) => (
                <Reveal key={cs.id} delay={idx * 70}>
                  <article className="case-card">
                    <div>
                      <div className="case-top mono">
                        <span>
                          {cs.id} / {cs.sector}
                        </span>
                        <span>{cs.region}</span>
                      </div>
                      <div className="case-client">{cs.client}</div>
                      <h3>{cs.headline}</h3>
                      <p>{cs.summary}</p>
                    </div>

                    <div className="case-metrics">
                      {cs.metrics.map((metric) => (
                        <div className="case-metric-row" key={metric.label}>
                          <span>{metric.label}</span>
                          <span>{metric.value}</span>
                        </div>
                      ))}
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="faq-layout">
              <Reveal>
                <div className="section-kicker">Technical FAQ</div>
                <h2 className="section-title">
                  Architecture trade-offs answered directly.
                </h2>
                <p className="section-intro" style={{ marginTop: '14px' }}>
                  Common questions engineers and reviewers ask about our AWS topology, cost model,
                  and payment verification path.
                </p>
              </Reveal>

              <Reveal delay={80}>
                <FaqAccordion items={FAQS} />
              </Reveal>
            </div>
          </div>
        </section>

        <section id="contact" className="section section--subtle">
          <div className="container">
            <Reveal>
              <div className="cta-card">
                <div>
                  <div className="section-kicker">Start an engagement</div>
                  <h2>Submit requirements and confirm your slot online.</h2>
                  <p>
                    Booking records start in PENDING state until payment confirmation passes HMAC
                    signature verification. For custom multi-account scopes, write to{' '}
                    <a href="mailto:hello@kaverifoundry.in" className="mono" style={{ color: '#181817' }}>
                      hello@kaverifoundry.in
                    </a>
                    .
                  </p>
                </div>
                <div className="cta-actions">
                  <a href={bookingHref()} className="btn-primary">
                    <span>Book Now</span>
                    <ArrowUpRight size={15} />
                  </a>
                  <a href="mailto:hello@kaverifoundry.in" className="btn-secondary">
                    Email engineering desk
                  </a>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="brand">
                <BrandMark size={17} />
                <span>Kaveri Foundry</span>
              </div>
              <p className="footer-note">
                Cloud infrastructure, network isolation, Terraform automation, and incident
                readiness engineering.
              </p>
            </div>

            <div className="footer-cols">
              <div className="footer-col">
                <h4>Sections</h4>
                <ul>
                  <li><a href="#approach">Who we are</a></li>
                  <li><a href="#architecture">Architecture</a></li>
                  <li><a href="#services">Services &amp; Pricing</a></li>
                  <li><a href="#work">Selected Work</a></li>
                </ul>
              </div>
              <div className="footer-col">
                <h4>Platform</h4>
                <ul>
                  <li><a href={BOOKING_URL}>Booking Engine</a></li>
                  <li><a href={`${BOOKING_URL}/admin`}>Admin Console</a></li>
                  <li><a href="mailto:hello@kaverifoundry.in">hello@kaverifoundry.in</a></li>
                </ul>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <span>Kaveri Foundry · Static tier (S3 + CloudFront ready)</span>
            <span>Bengaluru / Noida · Primary region ap-south-1</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

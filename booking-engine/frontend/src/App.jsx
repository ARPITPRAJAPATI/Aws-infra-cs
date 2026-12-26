import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { api } from './api.js';
import { BrandMark } from './components/Icons.jsx';
import BookingFlow from './pages/BookingFlow.jsx';
import BookingStatus from './pages/BookingStatus.jsx';
import AdminPanel from './pages/AdminPanel.jsx';

function Shell() {
  const location = useLocation();
  const [appConfig, setAppConfig] = useState(null);

  useEffect(() => {
    api
      .getConfig()
      .then(setAppConfig)
      .catch(() => {});
  }, []);

  const agencyUrl = appConfig?.agencySiteUrl || 'http://localhost:5173';

  return (
    <div className="shell">
      <header className="site-header no-print">
        <div className="container header-inner">
          <Link to="/" className="brand">
            <BrandMark />
            <span>Kaveri Foundry</span>
            <span className="brand-sep">/</span>
            <span className="brand-sub mono">booking</span>
          </Link>

          <nav className="nav-links" aria-label="Booking navigation">
            <Link to="/" className={location.pathname === '/' ? 'is-active' : ''}>
              New booking
            </Link>
            <Link to="/admin" className={location.pathname === '/admin' ? 'is-active' : ''}>
              Admin
            </Link>
            <a href={agencyUrl}>Agency site</a>
          </nav>
        </div>
      </header>

      <main className="container main-content">
        <Routes>
          <Route path="/" element={<BookingFlow appConfig={appConfig} />} />
          <Route path="/bookings/:id" element={<BookingStatus />} />
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="*" element={<BookingFlow appConfig={appConfig} />} />
        </Routes>
      </main>

      <footer className="site-footer no-print">
        <div className="container footer-inner mono">
          <span>Dynamic tier · Express + PostgreSQL + Docker</span>
          <span>
            Payment mode: {appConfig?.paymentMode || 'loading'} · Probes: /health, /health/db
          </span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}

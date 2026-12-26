import { useState } from 'react';
import { PlusMinusIcon } from './Icons.jsx';

export function FaqAccordion({ items }) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <div className="faq-list" role="region" aria-label="Frequently asked questions">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div className="faq-item" key={item.q}>
            <button
              type="button"
              className="faq-trigger"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? -1 : idx)}
            >
              <span>{item.q}</span>
              <span className="faq-icon">
                <PlusMinusIcon open={isOpen} />
              </span>
            </button>
            {isOpen && (
              <div className="faq-answer">
                <p>{item.a}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

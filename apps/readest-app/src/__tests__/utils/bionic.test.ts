import { describe, it, expect } from 'vitest';
import { applyBionicReadingToDocument, removeBionicReadingFromDocument } from '@/utils/bionic';

describe('bionic utils', () => {
  it('applies bionic markup to regular body text', () => {
    document.body.innerHTML = '<p id="t">Reading focus helps attention.</p>';

    applyBionicReadingToDocument(document, 0.5);

    const p = document.getElementById('t');
    expect(p?.querySelectorAll('.readest-bionic-head').length).toBeGreaterThan(0);
    expect(p?.textContent).toBe('Reading focus helps attention.');
  });

  it('reverts transformed nodes back to original text', () => {
    document.body.innerHTML = '<p id="t">Bionic reading test</p>';

    applyBionicReadingToDocument(document, 0.5);
    removeBionicReadingFromDocument(document);

    const p = document.getElementById('t');
    expect(p?.textContent).toBe('Bionic reading test');
    expect(p?.querySelector('.readest-bionic-head')).toBeNull();
  });

  it('applies to PDF text layer spans', () => {
    document.body.innerHTML = `
      <div id="canvas"></div>
      <div class="textLayer"><span id="s">Portable document format</span></div>
    `;

    const cleanup = applyBionicReadingToDocument(document, 0.6);

    const span = document.getElementById('s');
    expect(span?.querySelector('.readest-bionic-head')).not.toBeNull();
    expect(span?.textContent).toBe('Portable document format');

    cleanup?.();
  });
});

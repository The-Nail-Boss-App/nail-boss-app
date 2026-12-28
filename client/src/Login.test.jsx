import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import Login from './Login';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('AnitaSet membership preview', () => {
  let root, page, onLogin;
  const click = text => act(() => Array.from(page.querySelectorAll('button')).find(b => b.textContent.includes(text)).click());
  beforeEach(() => {
    page = document.createElement('div');
    document.body.appendChild(page);
    onLogin = jest.fn();
    root = createRoot(page);
    act(() => root.render(<Login onLogin={onLogin} />));
  });
  afterEach(() => {
    act(() => root.unmount());
    page.remove();
  });

  it('uses the light slogan on dark screens and the dark slogan on pink', () => {
    const mark = () => page.querySelector('.join-logo img').getAttribute('src');
    const onDark = '/anitaset-logo-secondary.png';
    expect(mark()).toBe(onDark);
    click('View memberships');
    expect(mark()).toBe('/anitaset-logo-main.png');
    click('Choose Growth');
    expect(mark()).toBe(onDark);
    click('Educator');
    click('Review membership');
    expect(mark()).toBe(onDark);
    click('Back to Studio entry');
    expect(mark()).toBe(onDark);
  });

  it('keeps Studio entry separate and rejects blank names', () => {
    click('Enter AnitaSet');
    expect(page.querySelector('[role="alert"]').textContent).toContain('enter your name');
    expect(onLogin).not.toHaveBeenCalled();
  });

  it('shows the approved rates, preserves the selected experiences and never starts checkout', () => {
    click('View memberships');
    expect(page.querySelectorAll('img[alt="AnitaSet"]')).toHaveLength(1);
    expect(page.querySelector('h1').textContent.trim()).toBe('Join');
    expect(page.querySelector('h1 img').alt).toBe('AnitaSet');
    const rates = () => [...page.querySelectorAll('.join-rate strong')].map(el => el.textContent);
    expect(rates()).toEqual(['$0', '$59', '$129', '$349']);
    click('Annual');
    expect(rates()).toEqual(['$0', '$590', '$1,290', '$3,490']);
    click('Choose Growth');
    expect(page.querySelectorAll('.join-roles button')).toHaveLength(8);
    click('Review membership');
    expect(page.querySelector('.join-review')).toBeNull();
    click('Press-On Artist');
    click('Educator');
    click('Review membership');
    expect(rates()).toEqual(['$1,290']);
    expect(page.textContent).toContain('Seven days free, then billed annually.');
    expect(page.textContent).toContain('Press-On Artist / Business · Educator / Academy');
    click('Change plan');
    click('Monthly');
    click('Choose Enterprise');
    click('Review membership');
    expect(rates()).toEqual(['$349']);
    expect(page.textContent).toContain('billed monthly');
    expect(page.querySelector('input')).toBeNull();
    expect(onLogin).not.toHaveBeenCalled();
  });

  it('preselects the free client path without a trial or card', () => {
    click('Preview the free client');
    click('Review membership');
    expect(page.textContent).toContain('Free Explorer');
    expect(page.textContent).toContain('Client / Nail Lover');
    expect(page.textContent).toContain('No card required');
    expect(onLogin).not.toHaveBeenCalled();
  });
});

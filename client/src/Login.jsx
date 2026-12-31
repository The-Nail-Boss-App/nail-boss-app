import React, { useEffect, useRef, useState } from 'react';
import { LogoMark } from './styles';
import { memberships, experiences, price } from './memberships';
import './Login.css';

function Rate({ plan, annual }) {
  return (
    <div className="join-rate">
      <strong>${price(plan, annual).toLocaleString('en-US')}</strong>
      {plan.monthly ? (annual ? ' / year' : ' / month') : ' free'}
    </div>
  );
}

export default function Login({ onLogin }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [step, setStep] = useState('entry');
  const [annual, setAnnual] = useState(false);
  const [plan, setPlan] = useState(null);
  const [roles, setRoles] = useState([]);
  const heading = useRef(null);
  const first = step === 'entry';

  useEffect(() => {
    if (step !== 'entry') heading.current?.focus();
  }, [step]);

  function enter(event) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Please enter your name to continue.');
      return;
    }
    onLogin(name.trim());
  }

  function choose(item) {
    setPlan(item);
    setStep('roles');
  }

  function toggle(role) {
    setRoles(current => current.includes(role) ? current.filter(r => r !== role) : [...current, role]);
  }

  return (
    <main className={step === 'plans' ? 'join join-plans' : 'join'} style={{ '--district-art': "url(/assets/anitaset/artist-district/hero/artist-district-hero.png)" }}>
      <div className={first ? "join-wrap join-welcome" : "join-wrap"}>
        <header>
          {step !== 'plans' && <div className="join-logo"><LogoMark variant="wordmark" onDark /></div>}
          {!first && <button type="button" onClick={() => setStep('entry')}>Back to Studio entry</button>}
        </header>
        {first ? (
          <section className="join-entry">
            <div className="join-art">
              <small>THE HEADQUARTERS OF THE NAIL INDUSTRY</small>
              <h1>Welcome to <em>AnitaSet</em></h1>
            </div>
            <form onSubmit={enter}>
              <small>STUDIO PREVIEW</small>
              <h2>Welcome back</h2>
              <p>Enter a display name to try the Design Studio. This preview doesn’t create an account.</p>
              <label htmlFor="tech-name">Your name</label>
              <input id="tech-name" value={name} placeholder="e.g. Mia Johnson" autoComplete="name" data-testid="input-tech-name"
                aria-invalid={!!error} aria-describedby={error ? 'name-error' : undefined}
                onChange={e => { setName(e.target.value); setError(''); }} />
              {error && <p id="name-error" role="alert">{error}</p>}
              <button type="submit" className="join-main" data-testid="button-login">Enter AnitaSet →</button>
              <button type="button" onClick={() => setStep('plans')}>View memberships →</button>
              <button type="button" onClick={() => { setRoles(['Client / Nail Lover']); choose(memberships[0]); }}>Preview the free client experience</button>
            </form>
          </section>
        ) : (
          <section className="join-flow">
            <small>MEMBERSHIP PREVIEW · {step === 'plans' ? '1' : step === 'roles' ? '2' : '3'} OF 3</small>
            <h1 ref={heading} tabIndex={-1}>
              {step === 'plans' ? <>
                Join
                <span className="join-logo"><LogoMark variant="wordmark" style={{ width: '100%' }} /></span>
              </> : step === 'roles' ? 'Customize your experience' : 'Review your membership'}
            </h1>
            {step === 'plans' && <>
              <p>Preview the plans. Paid memberships include a seven-day free trial. Enrollment is not open yet.</p>
              <div className="join-switch" role="group" aria-label="Billing frequency">
                <button aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
                <button aria-pressed={annual} onClick={() => setAnnual(true)}>Annual · Save 2 months</button>
              </div>
              <div className="join-cards">
                {memberships.map(item => (
                  <article key={item.name} className={item.name === 'Pro' ? 'join-pro' : ''}>
                    <h2>{item.name}</h2><p>{item.audience}</p>
                    <Rate plan={item} annual={annual} />
                    <p>{item.monthly ? (annual ? 'Billed annually after trial' : 'Billed monthly after trial') : 'No card required'}</p>
                    <ul>{item.benefits.map(text => <li key={text}>{text}</li>)}</ul>
                    <button className="join-main" onClick={() => choose(item)}>Choose {item.name}</button>
                  </article>
                ))}
              </div>
              <p>Growth and Enterprise offer optional extra users at $15 each per month. Enterprise offers additional locations at $79 each per month.</p>
            </>}
            {step === 'roles' && <>
              <p>{plan.name} · Select all that fit. Your choices personalize one Headquarters. Your plan determines access.</p>
              <div className="join-roles">{experiences.map(role => (
                <button key={role} aria-pressed={roles.includes(role)} onClick={() => toggle(role)}>{roles.includes(role) && '✓ '}{role}</button>
              ))}</div>
              <p aria-live="polite">{roles.length} selected</p>
              <button className="join-main" disabled={!roles.length} onClick={() => setStep('review')}>Review membership</button>
              <button onClick={() => setStep('plans')}>Change plan</button>
            </>}
            {step === 'review' && <article className="join-review">
              <h2>{plan.name}</h2><Rate plan={plan} annual={annual} />
              <p>{plan.monthly ? 'Seven days free, then billed ' + (annual ? 'annually.' : 'monthly.') : 'No card required.'}</p>
              <h3>Your experiences</h3><p>{roles.join(' · ')}</p>
              <p>Preview only. No account, trial or charge has started.</p>
              <button className="join-main" onClick={() => setStep('roles')}>Edit experiences</button>
              <button onClick={() => setStep('plans')}>Change plan</button>
            </article>}
          </section>
        )}
        <footer><strong>Anita™ — Your Virtual Business Assistant</strong>
          <p>From your first design to your next business milestone, Anita is always within reach.</p>
        </footer>
      </div>
    </main>
  );
}

import React from 'react';

const guides = [
  {
    label: 'Design a set',
    tip: 'Open Design Studio, choose a nail shape and length, then apply your polish. Save your set before starting a new one.',
    action: 'Open Design Studio',
    destination: 'studio',
  },
  {
    label: 'Choose an export',
    tip: 'In Design Studio, open the Export Center. Choose a Client Card to show a client the look or a Nail Blueprint to share steps with another artist. For artwork without a background, choose PNG and keep Original + Transparent.',
    action: 'Go to Design Studio',
    destination: 'studio',
  },
  {
    label: 'Price my work',
    tip: 'Start with materials and your time. Two hours at $35 plus $18.50 in materials comes to $88.50. Add overhead, fees and your desired profit before you quote the client.',
    action: 'Open Proposals',
    destination: 'proposals',
  },
  {
    label: 'Prepare a client message',
    tip: 'Try this template with your Client Card. “Hi [name]! I put together [design] for you. The set is [price]. Would you like to book it or change anything first?”',
  },
];

export default function HeadquartersAssistant({ assistantRef, onNavigate }) {
  return (
    <section className="hq-assistant" aria-labelledby="anita-title">
      <h2 id="anita-title">Anita™ — Your Virtual Business Assistant</h2>
      <p>From your first design to your next business milestone, Anita is always within reach.</p>
      <details ref={assistantRef} id="anita-guide">
        <summary>Ask Anita</summary>
        <div className="hq-guide-topics">
          {guides.map(({ label, tip, action, destination }) => (
            <details key={label}>
              <summary>{label}</summary>
              <p>{tip}</p>
              {destination && <button type="button" onClick={() => onNavigate(destination)}>{action}</button>}
            </details>
          ))}
        </div>
      </details>
    </section>
  );
}

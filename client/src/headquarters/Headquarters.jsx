import React from 'react';
import HeadquartersHero from './HeadquartersHero';
import HeadquartersMetrics from './HeadquartersMetrics';
import HeadquartersDoors from './HeadquartersDoors';
import HeadquartersDirectory from './HeadquartersDirectory';
import HeadquartersPriorities from './HeadquartersPriorities';
import HeadquartersLive from './HeadquartersLive';
import HeadquartersAssistant from './HeadquartersAssistant';
import HeadquartersWorkingPreview from './HeadquartersWorkingPreview';
import './headquartersStyles.css';

export default function Headquarters({ techName, onNavigate }) {
  const assistantRef = React.useRef(null);
  const [workingPreview, setWorkingPreview] = React.useState(false);
  function openAssistant() {
    const guide = assistantRef.current;
    guide.open = true;
    guide.querySelector('summary').focus();
  }

  if (workingPreview) return <HeadquartersWorkingPreview onClose={() => setWorkingPreview(false)} />;

  return (
    <main className="hq-room" aria-labelledby="headquarters-title">
      <div className="hqp-entry"><button type="button" onClick={() => setWorkingPreview(true)}>Open Headquarters working preview</button><span>Fictional records only</span></div>
      <HeadquartersHero techName={techName} onNavigate={onNavigate} />
      <HeadquartersMetrics />
      <div className="hq-lower-grid">
        <div>
          <HeadquartersDoors onNavigate={onNavigate} />
          <HeadquartersDirectory onNavigate={onNavigate} />
        </div>
        <HeadquartersLive />
      </div>
      <HeadquartersPriorities onAskAnita={openAssistant} onNavigate={onNavigate} />
      <HeadquartersAssistant assistantRef={assistantRef} onNavigate={onNavigate} />
    </main>
  );
}

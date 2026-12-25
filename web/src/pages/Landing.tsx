import { useState } from 'react';
import { Link } from 'react-router';
import { Segmented } from '../parts/Segmented.tsx';
import { Track } from '../parts/Track.tsx';

/** Four Thursdays of the same session, for a visitor to compare. */
const SAMPLE = [
  { day: '3 Dec', laps: [312, 308, 306, 304, 300] },
  { day: '10 Dec', laps: [308, 306, 303, 301, 297] },
  { day: '17 Dec', laps: [304, 302, 300, 298, 294] },
  { day: '24 Dec', laps: [301, 299, 297, 295, 291] },
];
const SLOWEST = Math.max(...SAMPLE.map(({ laps }) => laps.reduce((a, b) => a + b)));

export function Landing() {
  const [day, setDay] = useState('24 Dec');
  const session = SAMPLE.find((one) => one.day === day)!;
  return (
    <div className="site">
      <title>Running Log: keep every run and every lap</title>
      <header className="site-head">
        <div className="site-head-in">
          <Link className="brand" to="/">Running Log</Link>
          <Link className="ui-button" to="/login">Sign in</Link>
          <Link className="ui-button head-action" data-variant="primary" to="/register">Create account</Link>
        </div>
      </header>
      <main>
        <section className="sec hero" data-layout="register">
          <div className="wrap">
            <div className="hero-copy">
              <h1>{'Log every run.\nSplit every lap.'}</h1>
              <p className="lead">
                Running Log keeps the distance, time and laps of every session, so you can watch your pace improve.
              </p>
              <div className="actions">
                <Link className="ui-button" data-variant="primary" data-size="lg" to="/register">Create free account</Link>
                <Link className="ui-button" data-size="lg" to="/login">Sign in</Link>
              </div>
            </div>
            <div className="bend">
              <Track day={session.day} laps={session.laps} slowest={SLOWEST} />
              <div className="pick">
                <p>Pick a Thursday 5 km</p>
                <Segmented
                  label="Pick a Thursday 5 km"
                  value={day}
                  onChange={setDay}
                  options={SAMPLE.map((one) => ({ value: one.day, label: one.day }))}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="sec" data-layout="index">
          <div className="wrap">
            <h2>What it shows you</h2>
            <ul className="index">
              <li><h3>Your month</h3><p>Every run stands on the day you ran it, with total distance, time and average pace.</p></li>
              <li><h3>Your laps</h3><p>Laps line up by position, so you see where in a session you got faster than last time.</p></li>
              <li><h3>Your strategies</h3><p>Group runs under a training plan, such as Half marathon, and look at one or all of them.</p></li>
              <li><h3>Your data</h3><p>Take all your runs with you as a CSV file at any time.</p></li>
            </ul>
          </div>
        </section>

        <section className="sec" data-layout="index">
          <div className="wrap">
            <h2>How you start</h2>
            <ol className="index">
              <li><h3>Name a strategy</h3><p>Any name works, with spaces too.</p></li>
              <li><h3>Add a run</h3><p>Type the distance, and the time as 25:30. Laps go in the same form.</p></li>
              <li><h3>Look at your progress</h3><p>The calendar and the charts fill in by themselves.</p></li>
            </ol>
          </div>
        </section>

        <section className="sec contact" data-tone="soft" data-layout="index">
          <div className="wrap">
            <div className="contact-copy"><h2>Start with today’s run</h2></div>
            <div className="actions">
              <Link className="ui-button" data-variant="primary" data-size="lg" to="/register">Create free account</Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="site-foot"><div className="wrap"><p>Running Log. Built with Django and React.</p></div></footer>
    </div>
  );
}

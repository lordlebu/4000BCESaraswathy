import { createRoot } from 'react-dom/client';
import { NotebookMark } from './NotebookMark';
import { Ornament, ornaments } from './Ornament';
import './styles.css';
import './notebook.css';
import './ornaments.css';
import './ornamentProofs.css';

const stones = ['sandstone', 'soapstone', 'steatite', 'slate', 'basalt', 'carnelian', 'lapis'];
const states = ['normal', 'hover', 'focus', 'pressed', 'disabled'];

function Compositions() {
  return (
    <div className="proof-grid">
      <article className="folio folio-bound">
        <div className="proof-spine"><Ornament kind="etched" /><Ornament kind="etched" /></div>
        <NotebookMark /><h2>Journey</h2>
        <Ornament kind="double" />
        <p>Road notes</p>
      </article>
      <article className="folio folio-framed">
        <div className="proof-corners">{[0, 1, 2, 3].map(i => <Ornament key={i} kind="steps" />)}</div>
        <Ornament kind="bull" /><h2>Conversation</h2>
        <Ornament kind="diamond" />
      </article>
      <article className="folio folio-ledger">
        <NotebookMark kind="people" /><h2>Party orders</h2>
        <Ornament kind="studded" />
        <button type="button" className="folio-stone" data-stone="slate">Records</button>
      </article>
      <article className="folio folio-compact">
        <div className="proof-row">
          <NotebookMark kind="lens" />
          <button type="button" className="folio-stone">Look closer</button>
        </div>
      </article>
    </div>
  );
}

export function Proofs() {
  return (
    <>
      <header>
        <p>FIELD NOTEBOOK · V1</p>
        <h1>Ornament proofs</h1>
        <p>For selection only. Compare the manuscript, narrative frame, ledger and compact controls.</p>
        <a href="./docs/ui-visual-refinement-plan.md">Selection checklist</a>
      </header>
      <Compositions />
      <h2>Ink and bronze</h2>
      <p>Actual size and twice size. Compare with the existing notebook marks.</p>
      <div className="proof-row"><NotebookMark /><NotebookMark kind="leaf" /><NotebookMark kind="people" /></div>
      <div className="proof-grid">
        {Object.values(ornaments).flat().map(kind => (
          <figure className="folio" key={kind}>
            <Ornament kind={kind} />
            <div className="proof-detail"><Ornament kind={kind} /></div>
            <figcaption>{kind}</figcaption>
          </figure>
        ))}
      </div>
      <h2>Stone controls</h2>
      <p>Compare each finish across five states. Tab through the buttons to check focus.</p>
      {stones.map(stone => (
        <section key={stone} className="folio">
          <h2>{stone}</h2>
          <div className="proof-row">
            {states.map(state => (
              <button key={state} className="folio-stone" type="button" data-stone={stone}
                data-state={state} disabled={state === 'disabled'}>{state}</button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

const host = document.getElementById('proofs');
if (host) createRoot(host).render(<Proofs />);

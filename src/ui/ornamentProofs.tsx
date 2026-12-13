import { useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { NotebookMark } from './NotebookMark';
import { Ornament, ornaments } from './Ornament';
import './styles.css';
import './notebook.css';
import './ornaments.css';
import './ornamentProofs.css';

const stones = ['sandstone', 'soapstone', 'steatite', 'slate', 'basalt', 'carnelian', 'lapis'];
const states = ['normal', 'hover', 'focus', 'pressed', 'disabled'];

const papers = {
  diary: 'Current diary', fibre: 'Fine-fibre parchment',
  layered: 'Layered manuscript', ruled: 'Lightly ruled ledger',
};
type Paper = keyof typeof papers;
const controls = [
  ['page-count', 'Page count', 1, 5, 1, ''],
  ['page-depth', 'Layer depth', 2, 5, 1, 'px'],
  ['paper-border', 'Border thickness', 1, 3, .5, 'px'],
  ['binding-size', 'Binding size', 24, 44, 2, 'px'],
  ['folio-scale', 'Ornament scale', .75, 1.25, .05, '×'],
  ['folio-stroke', 'Ink stroke', .8, 2, .1, 'px'],
  ['texture', 'Texture intensity', 0, 1, .05, ''],
] as const;
const defaults = { 'page-count': 4, 'page-depth': 3, 'paper-border': 1, 'binding-size': 32,
  'folio-scale': 1, 'folio-stroke': 1.4, texture: .5 };

function Workshop() {
  const [paper, select] = useState<Paper>();
  const [values, adjust] = useState(defaults);
  const [corner, setCorner] = useState<typeof ornaments.corner[number]>('engraved');
  const [ring, setRing] = useState<typeof ornaments.binding[number]>('etched');
  const style = Object.fromEntries(controls.map(([key, , , , , unit]) =>
    [`--${key}`, values[key] + (unit === 'px' ? unit : '')])) as CSSProperties;
  return (
    <div style={style}>
      <h2>Paper samples</h2>
      <p>Choose a sheet to try it across all four compositions. Page count and depth affect the layered sheet only.</p>
      <div className="proof-papers">
        {(Object.keys(papers) as Paper[]).map(key => (
          <button key={key} type="button" aria-pressed={paper === key} onClick={() => select(key)}>
            <span className="folio" data-paper={key} aria-hidden="true">
              <NotebookMark kind="leaf" /> Road notes
            </span>
            {papers[key]}
          </button>
        ))}
      </div>
      <div className="proof-workbench">
        <aside aria-label="Paper and ornament settings">
          <h2>Adjustments</h2>
          {controls.map(([key, label, min, max, step, unit]) => (
            <label key={key}>{label} <span>{values[key]}{unit}</span>
              <input type="range" min={min} max={max} step={step} value={values[key]} aria-label={label}
                onChange={event => adjust({ ...values, [key]: event.target.valueAsNumber })} />
            </label>
          ))}
          <label>Corner
            <select value={corner} onChange={e => setCorner(e.target.value as typeof corner)}>
              {ornaments.corner.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label>Binding
            <select value={ring} onChange={e => setRing(e.target.value as typeof ring)}>
              {ornaments.binding.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          <div className="proof-row">
            <button type="button" onClick={() => select(undefined)}>Reset papers</button>
            <button type="button" onClick={() => {
              adjust(defaults); select(undefined); setCorner('engraved'); setRing('etched');
            }}>Reset all</button>
          </div>
        </aside>
        <div className="proof-scenes">
          <article className="folio folio-bound" data-paper={paper ?? 'layered'}>
            <div className="proof-spine">{[1, 2, 3].map(i => <Ornament key={i} kind={ring} />)}</div>
            <div className="proof-row"><NotebookMark /><h2>Journey</h2></div>
            <Ornament kind="double" />
            <h3>Road notes</h3>
            <p>Start at Base Camp. The west shelf lies open to the wind. The eastern path keeps its shade. Take a separate page for each.</p>
            <div className="proof-row"><NotebookMark kind="leaf" />Soma fieldwork</div>
          </article>
          <article className="folio folio-framed" data-paper={paper ?? 'fibre'}>
            <div className="proof-corners">{[0, 1, 2, 3].map(i => <Ornament key={i} kind={corner} />)}</div>
            <Ornament kind="bull" /><h2>Conversation</h2>
            <p>“Put by food for everyone and bring a water skin. A reed mat can come along if you have one.”</p>
            <Ornament kind="diamond" />
            <button type="button" className="folio-stone" data-stone="lapis">Ask about Mount Meru</button>
          </article>
          <article className="folio folio-ledger" data-paper={paper ?? 'ruled'}>
            <div className="proof-row"><NotebookMark kind="people" /><h2>Party orders</h2></div>
            <Ornament kind="studded" />
            <p>Party together</p>
            <p>Order recipient · All companions</p>
            <div className="proof-row">
              <button type="button" className="folio-stone" data-stone="slate">Control Mithra</button>
              <button type="button" className="folio-stone">Regroup all</button>
            </div>
          </article>
          <article className="folio folio-compact" data-paper={paper ?? 'diary'}>
            <div className="proof-row">
              <NotebookMark kind="lens" />
              <button type="button" className="folio-stone">Look closer</button>
              <button type="button" className="folio-stone" data-stone="steatite">Records</button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}

export function Proofs() {
  return (
    <>
      <header>
        <p>FIELD NOTEBOOK · V1</p>
        <h1>Paper and ornament workshop</h1>
        <p>Review only. The game buttons below demonstrate finishes.</p>
        <a href="./docs/ui-visual-refinement-plan.md">Selection checklist</a>
      </header>
      <Workshop />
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

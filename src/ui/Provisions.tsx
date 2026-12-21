import { available, category, ingredient, FOOD, tasks, type Task } from '../content/provisions';
import { count, type Satchel } from '../content/satchel';
import { nameOf } from '../content/making';

export function Provisions({ stock, act, flags }: {flags?:readonly string[]; stock: Satchel; act: (task:Task)=>void}) {
  const totals = {Food:0, Medicine:0, Materials:0, Arrows:0, Relics:0};
  for (const [id,n] of Object.entries(stock)) totals[category(id)] += n;
  return <section className="diary-section" aria-label="Provisions">
    <p>{Object.entries(totals).map(([k,n]) => k+' '+n).join(' · ')} · Ready meals {available(stock,FOOD)}</p>
    <div className="provision-actions">{(Object.keys(tasks) as Task[]).map(task => {
      const { inputs, yield: amount } = tasks[task];
      const input = ingredient(stock,task,flags);
      const reserved = !input && inputs.some(id => count(stock,id));
      return <button type="button" className="folio-stone" key={task} disabled={!input}
        onClick={() => act(task)}>{task} (+{amount}) · {input ? nameOf(input)+' '+count(stock,input)+'/1' : reserved ? 'Kept for delivery · gather more' : 'Gather '+inputs.slice(0,3).map(nameOf).join(' or ')+' 0/1'}</button>;
    })}</div>
  </section>;
}

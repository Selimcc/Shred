// Choisir sa portion : une mesure (un oignon, une tranche, une cuillère à soupe, un mug) et combien, d'un geste
// (¼, ½, ¾, 1, 2, 3) ou au clavier (« 1/2 » se lit ½), ou des grammes (des ml pour une boisson) pour ce qui se pèse.
// Le total s'affiche à côté, dans la bonne unité.
import { useEffect, useRef, useState } from 'react';
import { amountOf, fmtAmount, fmtQty, measuresOf, measureText, parseQty, type Portion, type Portionable, QUICK_QTY, stepQty, unitOf } from '../lib/portions';
import { tr } from '../../shared/i18n';

export function PortionPicker({ food, value, onChange }: { food: Portionable; value: Portion; onChange: (p: Portion) => void }) {
  const unit = unitOf(food);
  const measures = measuresOf(food);
  const base = value.measure < 0 || !measures[value.measure];
  const shown = (p: Portion) => (base ? String(Math.round(p.qty * 100) / 100).replace('.', ',') : fmtQty(p.qty));
  const [text, setText] = useState(shown(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(shown(value));
  }, [value.qty, value.measure]);

  const set = (qty: number) => onChange({ ...value, qty: Math.max(0, Math.round(qty * 100) / 100) });
  // En grammes : de 10 en 10, en ml de 25 en 25. À la mesure : par quarts sous 1, puis une à une.
  const bump = (dir: 1 | -1) => (base ? set(value.qty + dir * (unit === 'ml' ? 25 : 10)) : set(stepQty(value.qty, dir)));
  const m = base ? undefined : measures[value.measure];
  const what = m ? measureText(m, value.qty) : unit;
  const total = amountOf(food, value);

  return (
    <div className="portion">
      <div className="portion-row">
        <div className="stepper">
          <button type="button" onClick={() => bump(-1)} aria-label={tr('Moins')}>
            −
          </button>
          <label>
            <span className="visually-hidden">{base ? tr('Quantité en {unit}', { unit }) : tr('Nombre : {what}', { what })}</span>
            <input
              className="num"
              inputMode={base ? 'decimal' : 'text'}
              value={text}
              onFocus={() => (focused.current = true)}
              onChange={(e) => {
                setText(e.target.value);
                const n = parseQty(e.target.value);
                if (n !== undefined) onChange({ ...value, qty: n });
              }}
              onBlur={() => {
                focused.current = false;
                setText(shown(value));
              }}
            />
          </label>
          <button type="button" onClick={() => bump(1)} aria-label={tr('Plus')}>
            +
          </button>
        </div>
        <span className="portion-what">
          {what}
          {m && <span className="small faint num"> {tr('= {total}', { total: fmtAmount(total, unit) })}</span>}
        </span>
      </div>
      {m && (
        <div className="qty-row" role="group" aria-label={tr('Combien')}>
          {QUICK_QTY.map((q) => (
            <button
              key={q}
              type="button"
              className={`chip small num ${Math.abs(value.qty - q) < 0.001 ? 'on' : ''}`}
              aria-pressed={Math.abs(value.qty - q) < 0.001}
              onClick={() => set(q)}
            >
              {fmtQty(q)}
            </button>
          ))}
        </div>
      )}
      <div className="chips" style={{ gap: 6 }} role="group" aria-label={tr('Mesure')}>
        {measures.map((x, i) => (
          <button
            key={`${x.name}-${x.amount}`}
            type="button"
            className={`chip small ${!base && value.measure === i ? 'on' : ''}`}
            onClick={() => onChange({ measure: i, qty: !base && value.measure === i ? value.qty : 1 })}
          >
            {x.name}
            <span className="chip-sub num">{fmtAmount(x.amount, unit)}</span>
          </button>
        ))}
        <button type="button" className={`chip small ${base ? 'on' : ''}`} onClick={() => onChange({ measure: -1, qty: Math.round(total) || 100 })}>
          {unit === 'ml' ? tr('En ml') : tr('En grammes')}
        </button>
      </div>
    </div>
  );
}

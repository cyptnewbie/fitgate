// FitGate screening agent — pure logic, no I/O. Hard flags beat radar score.
// The agent's job: spend try-on credits only where a purchase is plausible.
export const CATALOG = [
  { id:'linen-blazer', name:'Linen Blazer', category:'jacket', price:89, occasion:['work','event'], fitRisk:0.25, returnRisk:0.2, color:'#c9b48a', sizes:['S','M','L','XL'] },
  { id:'slim-jeans', name:'Slim Stretch Jeans', category:'pants', price:59, occasion:['casual','work'], fitRisk:0.55, returnRisk:0.45, color:'#3b5bdb', sizes:['30','32','34','36'] },
  { id:'satin-dress', name:'Red Satin Dress', category:'dress', price:119, occasion:['event'], fitRisk:0.7, returnRisk:0.6, color:'#c92a2a', sizes:['XS','S','M'] },
  { id:'oxford-shirt', name:'Oxford Shirt', category:'shirt', price:49, occasion:['work','casual'], fitRisk:0.2, returnRisk:0.15, color:'#a5d8ff', sizes:['S','M','L','XL','XXL'] },
  { id:'cargo-pants', name:'Cargo Pants', category:'pants', price:69, occasion:['casual'], fitRisk:0.35, returnRisk:0.3, color:'#5c6b4c', sizes:['S','M','L'] },
  { id:'wool-coat', name:'Wool Overcoat', category:'jacket', price:189, occasion:['work','event'], fitRisk:0.4, returnRisk:0.35, color:'#343a40', sizes:['M','L','XL'] },
  { id:'knit-sweater', name:'Pink Knit Sweater', category:'shirt', price:79, occasion:['casual','work'], fitRisk:0.3, returnRisk:0.25, color:'#e599f7', sizes:['S','M','L','XL'] },
  { id:'pleated-skirt', name:'Gold Sequin Skirt', category:'skirt', price:65, occasion:['event','casual'], fitRisk:0.45, returnRisk:0.4, color:'#e6b800', sizes:['XS','S','M','L'] },
  { id:'denim-jacket', name:'Denim Jacket', category:'jacket', price:99, occasion:['casual'], fitRisk:0.3, returnRisk:0.2, color:'#1971c2', sizes:['S','M','L','XL'] },
  { id:'tailored-trousers', name:'Tailored Trousers', category:'pants', price:75, occasion:['work','event'], fitRisk:0.5, returnRisk:0.42, color:'#212529', sizes:['30','32','34'] },
  { id:'graphic-tee', name:'Black Tee', category:'shirt', price:29, occasion:['casual'], fitRisk:0.15, returnRisk:0.1, color:'#212529', sizes:['S','M','L','XL'] },
  { id:'evening-gown', name:'White Evening Gown', category:'dress', price:249, occasion:['event'], fitRisk:0.8, returnRisk:0.7, color:'#e9ecef', sizes:['XS','S'] },
];

const pct = x => Math.round(x * 100);

export function screenItem(item, { occasion, budget }) {
  const flags = [];
  if (item.price > budget) flags.push(`over budget ($${item.price} > $${budget})`);
  if (!item.occasion.includes(occasion)) flags.push(`wrong occasion for ${occasion}`);
  if (item.fitRisk >= 0.65) flags.push(`high fit-risk (${pct(item.fitRisk)}%): sizing likely to miss`);
  if (item.returnRisk >= 0.55) flags.push(`high return-risk (${pct(item.returnRisk)}%): costly to send back`);
  // Radar score 0-100: value + fit safety + return safety. Never beats a flag.
  const value = Math.max(0, 1 - item.price / Math.max(budget, 1));
  const score = Math.round(100 * (0.4 * value + 0.35 * (1 - item.fitRisk) + 0.25 * (1 - item.returnRisk)));
  const verdict = flags.length ? 'NO-GO' : 'GO';
  const reasons = verdict === 'GO' ? [
    `$${budget - item.price} under budget`,
    `fit-risk ${pct(item.fitRisk)}% · return-risk ${pct(item.returnRisk)}%`,
    `made for ${occasion}`,
  ] : flags;
  // Expected return shipping avoided by not buying a likely return (~$12/label).
  // Only count items the shopper plausibly wanted (right occasion) but the
  // gate stopped — wrong-occasion items were never going to be bought.
  const returnCostAvoided = verdict === 'NO-GO' && item.occasion.includes(occasion)
    ? Math.round(item.returnRisk * 12 * 100) / 100 : 0;
  const sizeAdvice = item.fitRisk >= 0.5
    ? 'between sizes? size up — this cut runs unforgiving'
    : item.fitRisk >= 0.35 ? 'true to size for most bodies' : 'forgiving fit, your usual size';
  return { ...item, score, flags, reasons, verdict, returnCostAvoided, sizeAdvice,
    budgetLeft: budget - item.price };
}

export function screenCatalog({ occasion = 'casual', budget = 100 } = {}) {
  const occ = ['casual', 'work', 'event'].includes(occasion) ? occasion : 'casual';
  const bud = Math.min(1000, Math.max(10, Number(budget) || 100));
  const results = CATALOG.map(i => screenItem(i, { occasion: occ, budget: bud }))
    .sort((a, b) => (a.verdict === b.verdict ? b.score - a.score : a.verdict === 'GO' ? -1 : 1));
  const go = results.filter(i => i.verdict === 'GO');
  const tryOnTop3 = go.slice(0, 3);
  return {
    occasion: occ, budget: bud, results, tryOnTop3,
    summary: {
      screened: results.length,
      go: go.length,
      noGo: results.length - go.length,
      // Credits the agent refused to burn on items that fail screening.
      creditsSaved: results.length - tryOnTop3.length,
      returnCostAvoided: Math.round(results.reduce((s, i) => s + i.returnCostAvoided, 0) * 100) / 100,
    },
  };
}

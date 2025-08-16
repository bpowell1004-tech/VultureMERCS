// Estimator and UI helpers (locked to your rules)
const BASES = {
  "Convoy Escort": 500,
  "Recon & Surveillance": 700,
  "Raid & Sabotage": 1200,
  "Extraction & Rescue": 1500,
  "Bounty Hunting": 1000,
  "Settlement Defense": 1000,
  "Training & Tactical Support": 600,
  "Custom Operations": 1000
};
const RISK = { low:1.00, medium:1.25, high:1.50, ultra:2.00 };
function clamp(n,min,max){ return Math.max(min, Math.min(max, n)); }
function setText(id,val){ const el=document.getElementById(id); if(el) el.textContent=String(val); }
function calc(){
  const f=document.getElementById('contract-form');
  if(!f) return;
  const base = BASES[f.mission.value]||0;
  const risk = RISK[f.risk.value]||1;
  const ops = clamp(parseInt(f.operators.value||'1',10),1,4);
  const days = clamp(parseInt(f.days.value||'1',10),1,3);
  const hasSales = (f.has_sales_rep?.value||'no')==='yes';
  const salesPSN = (document.getElementById('sales_psn')?.value||'').trim();
  const opFactor = 1 + 0.10*(ops-1);
  const dayFactor = 1 + 0.25*(days-1);
  const total = Math.round(base * risk * opFactor * dayFactor);
  const deposit = Math.round(total * 0.5);
  const patriarch = Math.round(total * 0.20);
  const overseer  = Math.round(total * 0.05);
  const company   = Math.round(total * 0.05);
  const sales     = (hasSales && salesPSN) ? Math.round(total * 0.10) : 0;
  const opPool    = total - (patriarch+overseer+company+sales);
  const perOp     = ops ? Math.round(opPool/ops) : 0;
  setText('est-total', total);
  setText('est-deposit', deposit);
  setText('est-patriarch', patriarch);
  setText('est-overseer', overseer);
  setText('est-company', company);
  setText('est-sales', sales);
  setText('est-op-pool', opPool);
  setText('est-per-op', perOp);
}
document.addEventListener('DOMContentLoaded', ()=>{
  const hasSales=document.getElementById('has_sales_rep');
  const wrap=document.getElementById('sales_psn_wrap');
  const inp=document.getElementById('sales_psn');
  if(hasSales && wrap && inp){
    const sync=()=>{ const on=hasSales.value==='yes'; wrap.style.display=on?'block':'none'; inp.required=on; calc(); };
    hasSales.addEventListener('change',sync); sync();
  }
  const f=document.getElementById('contract-form');
  if(f){ ['change','keyup'].forEach(ev=>f.addEventListener(ev, calc)); calc(); }
});

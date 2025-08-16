// Serverless submission handler with 4 webhooks + fallback + optional pings
const RISK = { low:1.00, medium:1.25, high:1.50, ultra:2.00 };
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

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") { res.status(405).json({error:"Method not allowed"}); return; }
    const body = await parseFormData(req);
    const formName = String(body.form || "Submission").trim();

    const hooks = {
      contracts: process.env.DISCORD_WEBHOOK_CONTRACTS,
      operators: process.env.DISCORD_WEBHOOK_OPERATORS,
      sales:     process.env.DISCORD_WEBHOOK_SALES,
      contact:   process.env.DISCORD_WEBHOOK_CONTACT,
      any:       process.env.DISCORD_WEBHOOK_URL,
    };
    const pings = {
      contracts: process.env.DISCORD_PING_CONTRACTS || "",
      operators: process.env.DISCORD_PING_OPERATORS || "",
      sales:     process.env.DISCORD_PING_SALES || "",
      contact:   process.env.DISCORD_PING_CONTACT || "",
    };

    let channel = "any";
    if (formName === "Contract Submission") channel = "contracts";
    else if (formName === "Operator Recruitment") channel = "operators";
    else if (formName === "Sales Division Recruitment") channel = "sales";
    else if (formName === "Contact Message") channel = "contact";

    const webhook = hooks[channel] || hooks.any;
    const prefixPing = pings[channel] ? (pings[channel] + "\n") : "";
    let content = prefixPing + `**${formName}**\n`;

    if (formName === "Contract Submission") {
      const mission = body.mission;
      const riskKey = body.risk;
      const ops = clamp(parseInt(body.operators,10),1,4);
      const days = clamp(parseInt(body.days,10),1,3);
      const psn = body.client_psn;
      const discord = body.discord;
      const hasSales = (body.has_sales_rep||"no")==="yes";
      const salesPSN = (body.sales_psn||"").trim();
      const notes = body.notes;

      const base = BASES[mission]||0;
      const risk = RISK[riskKey]||1;
      const opFactor = 1 + 0.10*(ops-1);
      const dayFactor = 1 + 0.25*(days-1);
      const total = Math.round(base * risk * opFactor * dayFactor);
      const deposit = Math.round(total*0.5);

      const patriarch = Math.round(total*0.20);
      const overseer  = Math.round(total*0.05);
      const company   = Math.round(total*0.05);
      const sales     = (hasSales && salesPSN) ? Math.round(total*0.10) : 0;
      const opPool    = total - (patriarch + overseer + company + sales);
      const perOp     = ops ? Math.round(opPool/ops) : 0;

      content += [
        `**Mission:** ${mission}`,
        `**Risk:** ${riskKey}`,
        `**Operators:** ${ops}`,
        `**Days:** ${days}`,
        `**Client PSN:** ${psn}`,
        `**Discord:** ${discord}`,
        hasSales ? `**Sales Rep PSN:** ${salesPSN}` : `**Sales Rep:** None`,
        notes ? `**Notes:** ${notes}` : null,
        `—`,
        `**Total (caps):** ${total}`,
        `**Deposit (50%):** ${deposit}`,
        `**Split (caps):**`,
        `• Patriarch (20%): ${patriarch}`,
        `• Overseer (5%): ${overseer}`,
        `• Company (5%): ${company}`,
        `• Sales Rep (10%${hasSales?"":" if provided"}): ${sales}`,
        `• Operators pool: ${opPool}`,
        `• Per‑Operator: ${perOp}`,
        `✅ Terms agreed`
      ].filter(Boolean).join("\n");
    }
    else if (formName === "Operator Recruitment" || formName === "Sales Division Recruitment") {
      const fields = [
        `**PSN:** ${body.psn}`,
        `**Discord:** ${body.discord}`,
        `**18+:** ${body.is_18}`,
        `**Mic:** ${body.has_mic}`,
        body.why ? `**Why:** ${body.why}` : null
      ].filter(Boolean).join("\n");
      const agreements = Object.entries(body)
        .filter(([k,v]) => k.startsWith("agree_"))
        .map(([k,v]) => `• ${k.replace("agree_","").replace(/_/g," ")}: ${v==="yes"?"Yes":"No"}`)
        .join("\n");
      content += fields + (agreements?`\n**Agreements:**\n${agreements}`:"");
    }
    else if (formName === "Contact Message") {
      content += [
        `**PSN:** ${body.psn}`,
        `**Discord:** ${body.discord}`,
        `**Subject:** ${body.subject}`,
        `**Message:** ${body.message}`
      ].join("\n");
    } else {
      for (const [k,v] of Object.entries(body)) if (k!=="form") content += `**${k}:** ${v}\n`;
    }

    if (webhook) {
      await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content })
      });
    }
    if (formName === "Operator Recruitment") res.status(303).setHeader("Location","/submitted-operator.html").end();
    else if (formName === "Sales Division Recruitment") res.status(303).setHeader("Location","/submitted-sales.html").end();
    else if (formName === "Contact Message") res.status(303).setHeader("Location","/submitted-contact.html").end();
    else res.status(303).setHeader("Location","/submitted-contract.html").end();
  } catch (e) {
    console.error(e);
    res.status(303).setHeader("Location","/submitted-contract.html").end();
  }
}

function clamp(n,min,max){ return Math.max(min, Math.min(max, n)); }

async function parseFormData(req){
  return new Promise((resolve,reject)=>{
    let data=""; req.on("data",c=>data+=c);
    req.on("end",()=>{try{
      const params=new URLSearchParams(data); const obj={};
      for(const [k,v] of params.entries()) obj[k]=v;
      resolve(obj);
    }catch(e){reject(e);}});
    req.on("error",reject);
  });
}

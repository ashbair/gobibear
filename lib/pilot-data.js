import {records} from './demo.js';
export const sourceTemplates=[
 {source_key:'sample_sales',name:'Sample sales',status:'fictional',description:'Fictional category revenue. Revenue means the sum of the supplied sample sales amounts in USD; no costs, margin, targets or quantities are provided.',reporting_period:'September–October 2026',refreshed_at:'2026-12-02T00:00:00Z'},
 {source_key:'sample_products',name:'Sample product catalog',status:'fictional',description:'Fictional buzzer and fan records. Not Same Sky products.',reporting_period:null,refreshed_at:'2026-12-02T00:00:00Z'},
 {source_key:'tableau',name:'Tableau analytics',status:'not_connected',description:'Awaiting approved read-only access and metric definitions.',reporting_period:null,refreshed_at:null},
 {source_key:'pimberly',name:'Pimberly products',status:'not_connected',description:'Awaiting an approved read-only Channel API connection.',reporting_period:null,refreshed_at:null}
];
export class UnconnectedProvider {
 constructor(name){this.name=name;this.readOnly=true;}
 async read(){throw Object.assign(new Error(`${this.name} is not connected. Approved access is required.`),{status:409});}
}
export const providers={tableau:new UnconnectedProvider('Tableau'),pimberly:new UnconnectedProvider('Pimberly'),sample:{readOnly:true,async read(){return structuredClone(records);}}};
const dollars=cents=>cents/100;
export function buildBriefing(data=records){
 const s=data.sales;
 const categories=s.categories.map(c=>{
  const before=Math.round(c.revenue[0]*100),after=Math.round(c.revenue[1]*100);
  return {name:c.name,before:dollars(before),after:dollars(after),change:dollars(after-before),growthPct:before===0?null:Math.round((after-before)/before*10000)/100};
 });
 const before=categories.reduce((sum,c)=>sum+Math.round(c.before*100),0),after=categories.reduce((sum,c)=>sum+Math.round(c.after*100),0);
 if(before!==Math.round(s.revenue[0]*100)||after!==Math.round(s.revenue[1]*100))throw Error('Sample totals do not reconcile.');
 return {title:'Sample executive briefing',fictional:true,sourceKeys:['sample_sales'],currency:s.currency,periods:s.periods,
  totals:{before:dollars(before),after:dollars(after),change:dollars(after-before),growthPct:before===0?null:Math.round((after-before)/before*10000)/100},categories,
  definition:'Revenue is the sum of the fictional category sales amounts. Growth = (current − previous) ÷ previous × 100. Calculated in integer cents.',
  observations:['Buzzers added $12,000; Connectors added $2,000; Fans declined $2,000.','The net change is $12,000. These are contributions, not explanations of cause.'],
  missing:['Costs and margins','Targets','Units and prices','Customer or regional detail','A longer historical series'],
  questions:['Did volume, price, or customer mix change?','Is the fan decline concentrated in particular products or customers?','Does the category shift improve or reduce margin?']};
}

// Captures the v1.0 calculator's output for the reference cases in docs/REFERENCE-CASES.md.
// Cloud/CI only (needs Node + Playwright): node tools/capture-reference-cases.cjs "<abs path to tapering.html>"
// jsPDF (cdnjs) is blocked; the schedule is read from generateSchedule(), not the PDF. Start date 4 Jan 2027.
const { chromium } = require('playwright');
const page_url = 'file://' + process.argv[2];
const cases = [
 {id:'A', title:'Standard: prednisone 5 mg tablets, 40 mg reducing by 10 mg every 5 days', mode:'standard', strength:5,
  steps:[[40,1,5],[30,1,5],[20,1,5],[10,1,5],[5,1,5]]},
 {id:'B', title:'Time-dose pairs: 5 mg tablets, morning and night doses', mode:'timeDosePairs', strength:5,
  steps:[{d:7,p:[[10,'morning'],[5,'night']]},{d:7,p:[[5,'morning'],[2.5,'night']]},{d:7,p:[[2.5,'morning']]}]},
 {id:'C', title:'Variable strength: 20 mg, then 10 mg, then 5 mg, then 1 mg tablets', mode:'variableStrength',
  steps:[[20,20,1,14],[10,10,1,14],[5,5,1,14],[1,2,1,14]]},
 {id:'D', title:'Bug: dose that cannot be given (3.4 mg from 10 mg tablets)', mode:'standard', strength:10, steps:[[3.4,1,14]]},
 {id:'E', title:'Bug: raw fraction in variable-strength sig (5 mg from 15 mg tablets)', mode:'variableStrength', steps:[[15,5,1,7]]},
 {id:'F', title:'Deleted middle step (standard, 5 mg tablets: 10, [removed 7.5], 5 mg twice a day)', mode:'standard', strength:5,
  steps:[[10,2,7],[7.5,2,7],[5,2,7]], remove:2},
];
(async()=>{
 const b=await chromium.launch(); const out=[];
 for(const c of cases){
  const p=await b.newPage(); await p.route(/cdnjs/, r=>r.abort());
  await p.goto(page_url); await p.selectOption('#calculatorType', c.mode);
  const res = await p.evaluate((c)=>{
   const alerts=[]; window.alert=m=>alerts.push(m);
   if(c.strength) document.getElementById('tabletStrength').value=c.strength;
   c.steps.forEach((s,i)=>{ addTaperStep(); const n=taperStepCount;
     if(c.mode==='standard'){ document.getElementById('dose'+n).value=s[0]; document.getElementById('frequency'+n).value=s[1]; document.getElementById('duration'+n).value=s[2]; }
     else if(c.mode==='variableStrength'){ document.getElementById('stepStrength'+n).value=s[0]; document.getElementById('dose'+n).value=s[1]; document.getElementById('frequency'+n).value=s[2]; document.getElementById('duration'+n).value=s[3]; }
     else { document.getElementById('duration'+n).value=s.d; s.p.forEach(([dz,t])=>{ addDoseTimePair(n); const pairs=document.querySelectorAll('#doseTimePairs'+n+' .doseTimePair'); const pr=pairs[pairs.length-1]; pr.querySelector('.doseInput').value=dz; pr.querySelector('select').value=t; }); }
   });
   if(c.remove) removeTaperStep(c.remove);
   calculate();
   const sched=generateSchedule(gatherTaperingData(), new Date(2027,0,4));
   return {alerts, total:document.getElementById('totalTablets').innerText, duration:document.getElementById('totalDuration').innerText,
     sig:document.getElementById('sigResult').innerText, rows:sched.length, first:sched[0], last:sched[sched.length-1]};
  }, c);
  out.push({...c, res}); await p.close();
 }
 await b.close(); console.log(JSON.stringify(out,null,1));
})();

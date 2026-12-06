const fs=require('fs');const dir=require('path').join(__dirname,'..','src')+'/';
const files=['engine1','engine2','engine3','engine4','engine5','engine6','engine7','xerfields','engine8','engine9','engine10','engine11','engine12','engine13','engine14','engine15','engine16','engine18','engine19'];
const code=files.map(f=>fs.readFileSync(dir+f+'.js','utf8')).join('\n')+'\nreturn E;';
const E=new Function('window','document','localStorage',code)({},{},{});
// day numbers: 2026-01-05 is Monday. day = epoch days
const D=s=>Math.round(Date.parse(s+'T00:00:00Z')/86400000);
const cal={ex:new Map(),dow:{1:false,2:true,3:true,4:true,5:true,6:true,7:false},dayHr:8,wdw:5};
const mk=(id,o)=>Object.assign({id,code:id,clndr:'c',status:'TK_NotStart',es:null,ef:null,pre:[],succ:[],isMile:false,isFinMile:false,type:'TT_Task',durWd:5},o);
const link=(a,b,type,lag)=>{const l={from:a,to:b,type:type||'FS',lagWd:lag||0};b.pre.push(l);a.succ.push(l);return l};
const run=(tasks,so)=>E.recalc({dataDate:D('2026-01-05'),cal:{c:cal},tasks,so:so||{}},{});
const fmt=d=>new Date(d*86400000).toISOString().slice(0,10);
const assert=require('assert');let n=0;const eq=(name,got,want)=>{assert.strictEqual(got,want,name);n++;};
{const a=mk('M0',{isMile:true,type:'TT_Mile',durWd:0}),t=mk('A',{durWd:20}),m=mk('M1',{isMile:true,isFinMile:true,type:'TT_FinMile',durWd:0}),b=mk('B',{durWd:5});
 link(a,t);link(t,m);link(m,b);const r=run([a,t,m,b]);eq('start milestone: successor same day',fmt(r.es.get('A')),'2026-01-05');eq('finish milestone takes predecessor finish day',fmt(r.ef.get('M1')),'2026-01-30');eq('successor of finish milestone starts next working day',fmt(r.es.get('B')),'2026-02-02');}
{const p=mk('P',{durWd:20}),a=mk('A',{status:'TK_Active',es:D('2026-01-01'),durWd:5});link(p,a,'FF',0);eq('in progress FF: retained logic',fmt(run([p,a]).ef.get('A')),'2026-01-30');/* v9.10: checked against a real P6 file scheduled with progress override: the finish of in-progress work is still held by FF links */eq('in progress FF: progress override still holds the finish',fmt(run([p,a],{sched_retained_logic:'N'}).ef.get('A')),'2026-01-30');{const q=mk('Q',{durWd:20}),b2=mk('B2',{status:'TK_Active',es:D('2026-01-01'),durWd:5});link(q,b2,'FS',0);eq('in progress FS: progress override ignores it',fmt(run([q,b2],{sched_retained_logic:'N'}).ef.get('B2')),'2026-01-09');}}
{const p=mk('P',{durWd:10}),a=mk('A',{status:'TK_Active',es:D('2026-01-01'),durWd:5});link(p,a,'FS',0);eq('in progress FS: retained logic',fmt(run([p,a]).ef.get('A')),'2026-01-23');}
{const a=mk('A',{durWd:10}),b=mk('B',{durWd:10}),l=mk('L',{type:'TT_LOE',durWd:200});link(a,b);eq('level of effort does not hold the finish',fmt(run([a,b,l]).finish),'2026-01-30');}
{const a=mk('A',{durWd:5,cstrType:'CS_MSOB',cstrDate:D('2026-02-10')});eq('start on or before is not a floor',fmt(run([a]).es.get('A')),'2026-01-05');
 const b=mk('B',{durWd:5,cstrType:'CS_MSOA',cstrDate:D('2026-02-10')});eq('start on or after is a floor',fmt(run([b]).es.get('B')),'2026-02-10');}
{const a=mk('A',{es:D('2026-01-05'),ef:D('2026-01-09')}),b=mk('B',{es:D('2026-01-14'),ef:D('2026-01-16')});link(a,b,'FS',2);
 const M={cal:{c:cal},tasks:[a,b]};eq('relationship gap: lag counted in working days',E.dlDrivers(M,b)[0].gap,0);b.es=D('2026-01-16');eq('relationship gap: two days late',E.dlDrivers(M,b)[0].gap,2);}
{ // update checks
 const DD=D('2026-01-12'),mkB=(id,o)=>mk(id,Object.assign({type:'TT_Task'},o));
 const a1=mkB('X',{ef:D('2026-01-09'),te:D('2026-01-09')}),a2=mkB('Y',{ef:D('2026-01-12'),te:D('2026-01-12')}),a3=mkB('Z',{ef:D('2026-02-20'),te:D('2026-02-20')});
 const b1=mkB('X',{status:'TK_Complete',ef:D('2026-01-09')}),b2=mkB('Y',{status:'TK_NotStart',ef:D('2026-01-16')}),b3=mkB('Z',{status:'TK_Active',es:D('2026-01-05'),ef:D('2026-02-27'),tfCal:-7}),p=mkB('P',{status:'TK_NotStart',ef:D('2026-01-30')}),w=mkB('W',{status:'TK_Active',ef:D('2026-01-30')}),v=mkB('V',{status:'TK_Complete',as:DD+3,ef:DD+4});
 link(p,b3);
 const A={tasks:[a1,a2,a3],dataDate:D('2026-01-05'),cal:{c:cal}},B={tasks:[b1,b2,b3,p,w,v],dataDate:DD,cal:{c:cal}};
 const raw=new Map([['W',{complete_pct_type:'CP_Phys',phys_complete_pct:'50',target_drtn_hr_cnt:'80',remain_drtn_hr_cnt:'70'}]]);
 const R={sections:[]},sec=(k,t,d)=>{const x={key:k,facts:[],blocks:[],count:0};R.sections.push(x);return x},blk=(s,t,c,r)=>{s.blocks.push({rows:r})};
 E.updateChecks(R,{A,B,sec,blk,T:(v,t)=>({v,t}),num:(x)=>String(x),r1:x=>Math.round(x*10)/10,dd:x=>String(x),isCrit:()=>false,both:[[a1,b1],[a2,b2],[a3,b3]],rawB:raw,opt:{cfg:{}}});
 eq('BEI: one of two planned activities complete',R.upd.bei,0.5);eq('missed activities',R.upd.missed,1);eq('out-of-sequence: started before predecessor finished',R.upd.oos,1);eq('physical percent vs remaining',R.upd.pct,1);eq('actual after the data date',R.upd.fut,1);
 eq('CPLI below 1 when float is negative',R.upd.cpli<1,true);}

{ // v7.9 expected finish
 const mkE=()=>mk('E',{durWd:20,ee:D('2026-01-12')});
 eq('expected finish: option on shortens finish',fmt(run([mkE()],{sched_use_expect_end_flag:'Y'}).ef.get('E')),'2026-01-12');
 eq('expected finish: option off uses remaining duration',fmt(run([mkE()],{sched_use_expect_end_flag:'N'}).ef.get('E')),'2026-01-30');
 eq('expected finish: setting forced on',fmt(E.recalc({dataDate:D('2026-01-05'),cal:{c:cal},tasks:[mkE()],so:{}},{expectFinish:'on'}).ef.get('E')),'2026-01-12');
}

{ // v8.0 delay train: origin = first activity that added the delay, traced through completed work
 const mkM=(sl)=>{const a=mk('A',{status:'TK_Complete',es:D('2026-01-05'),ef:D('2026-01-09'),as:D('2026-01-05'),durWd:5}),b=mk('B',{status:sl?'TK_Complete':'TK_Complete',es:D('2026-01-12'),ef:D(sl?'2026-01-30':'2026-01-16'),as:D('2026-01-12'),durWd:5}),
  c=mk('C',{es:D(sl?'2026-02-02':'2026-01-19'),ef:D(sl?'2026-02-06':'2026-01-23'),durWd:5,remWd:5}),f=mk('F',{isMile:true,isFinMile:true,type:'TT_FinMile',es:D(sl?'2026-02-06':'2026-01-23'),ef:D(sl?'2026-02-06':'2026-01-23'),durWd:0});
  link(a,b);link(b,c);link(c,f);return {tasks:[a,b,c,f],cal:{c:cal},wbs:{},dataDate:D('2026-02-02')};};
 const Tr=E.delayTrain(mkM(false),mkM(true),{targetCode:'F'});
 eq('train: origin is the activity that overran',Tr.origin.code,'B');eq('train: delay it added (calendar days)',Tr.origin.own,14);eq('train: finish slip',Tr.target.slip,14);
 const t=mk('R',{durWd:20,remWd:5});eq('recalc uses stored remaining duration without the raw rows',fmt(E.recalc({dataDate:D('2026-01-05'),cal:{c:cal},tasks:[t],so:{}},{}).ef.get('R')),'2026-01-09');
}

{ // v8.2 physical constraints are never overlapped
 const hit=(a,b)=>E.TRAIN_HARD.some(([p,s])=>new RegExp(p,'i').test(a)&&new RegExp(s,'i').test(b));
 eq('rebar -> pour is a physical constraint',hit('REBARING FOR THIRD FLOOR SLAB ZONE B','POURING FOR THIRD FLOOR SLAB ZONE B'),true);
 eq('waterproofing -> porcelain is a physical constraint',hit('5 Floor/ Zone B / WATERPROOFING - WET Area','5 Floor/ Zone B / FLOOR FINISHES - PORCELAIN'),true);
 eq('masonry -> conduits is not',hit('MASONRY WORKS Internal','CONDUITS LIGHTING'),false);
 eq('names compared without floor and zone',E.trainNorm('5 Floor/ Zone B / PLASTER WORKS - WET Area'),E.trainNorm('3 Floor/ Zone A / PLASTER WORKS - WET Area'));
}
{ // v9.37 same project?
 const w=(id,short,name,parent)=>({id,short,name,parent});
 const mkM=(wbs,tasks)=>({wbs:Object.fromEntries(wbs.map(x=>[x.id,x])),tasks:tasks.map(([code,wb])=>({code,wbs:wb,type:'TT_Task'})),proj:{proj_short_name:'P'}});
 const A=mkM([w('r','P','Proj 15 Oct',null),w('1','L1','Level 1','r'),w('2','L2','Level 2','r')],[['A1','1'],['A2','1'],['A3','2']]);
 const B=mkM([w('r','P','Proj 19 Nov',null),w('1','L1','Level 1','r'),w('2','L2','Level 2','r')],[['A1','1'],['A2','1'],['A3','2']]);
 eq('same project: verdict ok (top node name differs)',E.fileMatch(A,B).verdict,'ok');
 const C=mkM([w('r','X','Other',null),w('9','Z9','Villas','r')],[['B1','9'],['B2','9']]);
 eq('different project: no IDs in common',E.fileMatch(A,C).verdict,'diff');
 const D=mkM([w('r','X','Other',null),w('9','Z9','Villas','r')],Array.from({length:30},(_,i)=>['A'+(i+1),'9']));
 const A30=mkM([w('r','P','P',null),w('1','L1','Level 1','r')],Array.from({length:30},(_,i)=>['A'+(i+1),'1']));
 eq('different project: same IDs, different WBS',E.fileMatch(A30,D).verdict,'diff');
}
{ // v9.38 slip passed along an SS link is the START slip
 const mkT=(code,o)=>Object.assign({id:code,code,name:code,wbs:'w',clndr:'c',type:'TT_Task',status:'TK_Complete',pre:[],succ:[],tfWd:0},o);
 const ln=(a,b,type)=>{const l={from:a,to:b,type,lagWd:0,lagCal:0};b.pre.push(l);a.succ.push(l);};
 const A={tasks:[mkT('P',{es:D('2026-01-05'),ef:D('2026-01-09')}),mkT('X',{es:D('2026-01-12'),ef:D('2026-01-23')}),mkT('Y',{es:D('2026-01-14'),ef:D('2026-01-20')}),mkT('Z',{es:D('2026-01-21'),ef:D('2026-01-30')})],wbs:{w:{id:'w',name:'W',parent:null}}};
 const P=mkT('P',{as:D('2026-01-05'),es:D('2026-01-05'),ef:D('2026-01-09')}),X=mkT('X',{status:'TK_Active',as:D('2026-01-12'),es:D('2026-01-12'),ef:D('2026-02-27')}),Y=mkT('Y',{as:D('2026-01-14'),es:D('2026-01-14'),ef:D('2026-01-20')}),Z=mkT('Z',{as:D('2026-01-21'),es:D('2026-01-21'),ef:D('2026-02-04')});
 ln(P,X,'FS');ln(X,Y,'SS');ln(Y,Z,'FS');
 const B={tasks:[P,X,Y,Z],wbs:{w:{id:'w',name:'W',parent:null}},cal:{c:cal},dataDate:D('2026-02-02')};
 const T=E.delayTrain(A,B,{targetCode:'Z',chain:[P,X,Y,Z]}),rows=T.cars.flatMap(c=>c.rows),r=c=>rows.find(x=>x.code===c)||{own:0};
 eq('SS: activity started on time passes 0 d although its finish is late',r('X').own,0);
 eq('SS: no fake recovery on the successor',r('Y').own,0);
 eq('the real delay stays where it entered',r('Z').own,5);
}

{ // v9.63 MEP fix steps: first fix = risers, pipes, laterals, conduits, trays; second fix = valves, pipe insulation, wire pulling; final fix = sprinkler heads, devices, panels
 const st=E.seqSteps({}),stp=n=>{for(const [k,,rx] of st) if(rx.test(n)) return k;return null};
 const T=[['Fire fighting risers installation','secondfix'],['FF pipes installation Floor 3','secondfix'],['Laterals installation Level 2','secondfix'],['Conduits installation','firstfix'],['Cable trays installation','secondfix'],
  ['Valves installation chilled water','secondfix'],['Chilled water pipes insulation','secondfix'],['Wire pulling Level 2','secwire'],
  ['Sprinkler heads installation','finalfix'],['Sprinkler pipes installation','secondfix'],['Devices installation','finalfix'],['Distribution panel installation','secboard'],
  ['Roof insulation','roofin'],['Ceiling panels installation','ceil'],['Install Pipes for IRR-L1 HDPE','null'],['Storm water pipes laying','null']];
 T.forEach(([n,w])=>eq('v9.63 step: '+n,String(stp(n)),w));
 eq('v9.63 trade: chilled water pipe insulation is HVAC',(E.STRUCT_TRADES.find(r=>new RegExp(r[1],'i').test('Chilled water pipes insulation'))||[])[0],'HVAC');
 eq('v9.63 a saved older step list takes the new first fix',E.seqStepList({structure:{seq:{steps:E.SEQ_STEPS.map(x=>x.slice(0,3))}}}).find(x=>x[0]==='secondfix')[2].includes('laterals'),true);
}

{ // v9.64 MEP first fix by place (walls / ceiling / floor), panels second fix, lift and ceiling-rose errors
 const st=E.seqSteps({}),stp=n=>{for(const [k,,rx] of st) if(rx.test(n)) return k;return null};
 [['Concealed conduits in block walls','ffwall'],['Cutting & chasing in block walls','ffwall'],['Install PVC Conduit in Wall (G.F)','ffwall'],['High level cable trays','secondfix'],['Fire fighting pipes above ceiling','secondfix'],
  ['Installation of Conduits&Boxes in Slab','fffloor'],['Under floor conduits','fffloor'],['Cable trays installation','secondfix'],['Wet A. Screed under Floor Ceramic Tiles','screed'],['Install False Ceiling 1st stage (Grid Installation)','ceil'],
  ['MDB installation','secboard'],['ATS Panel Installation','secboard'],['Installation of Distribution Boards','secboard'],['Devices installation','finalfix'],['Ceiling Rose & Flexible Drops','secwire'],['Sewage Lift Pump Installation & Piping','secondfix'],['Lift installation','liftinst']]
  .forEach(([n,w])=>eq('v9.64 step: '+n,String(stp(n)),w));
 const R=new Map(E.SEQ_RULES.map(r=>[r.id,r]));
 eq('v9.64 C2 checks in-wall first fix before plaster',R.get('C2').pred.join(),'firstfix,ffwall');
 eq('v9.65 C6 checks services above the ceiling before the ceiling',R.get('C6').pred.join(),'ffsupp,secondfix,secwire');
 eq('v9.64 C29 floor first fix before screed',R.get('C29').succ.join(),'screed');
 eq('v9.64 saved step list gets the new places',E.seqStepList({structure:{seq:{steps:E.SEQ_STEPS.filter(x=>!/^ff/.test(x[0])).map(x=>x.slice(0,3))}}}).findIndex(x=>x[0]==='ffwall')<E.seqStepList({structure:{seq:{steps:E.SEQ_STEPS.filter(x=>!/^ff/.test(x[0])).map(x=>x.slice(0,3))}}}).findIndex(x=>x[0]==='firstfix'),true);
}

{ // v9.65 fix stages follow the Al Habtoor manual
 const st=E.seqSteps({}),stp=n=>{for(const [k,,rx] of st) if(rx.test(n)) return k;return null};
 [['Duct hangers & supports','ffsupp'],['Fire fighting supports & hangers for pipes','ffsupp'],['Ceiling hangers and grid','ceil'],['Marking on block work for concealed conduits','ffwall'],['Concealed water & drainage piping in walls','ffwall'],
  ['Conduits installation','firstfix'],['Surface conduits','secondfix'],['Wiring for lighting & power','secwire'],['Chilled water piping','secondfix'],['Duct insulation','secondfix'],['Fan coil unit installation','secondfix'],['Water heater installation','secondfix'],
  ['Install isolator & terminate cables','secboard'],['Thermostat fixing','finalfix'],['Fire hose reel fixing','finalfix'],['Light fixtures fixing','finalfix'],['Embedded conduits in slab','fffloor'],['Sleeves for pipes','fffloor']]
  .forEach(([n,w])=>eq('v9.65 step: '+n,String(stp(n)),w));
 const R=new Map(E.SEQ_RULES.map(r=>[r.id,r]));
 eq('v9.65 C9 plaster → wiring and cabling',R.get('C9').succ.join(),'secwire');
 eq('v9.65 C30 paint first coat → boards',R.get('C30').succ.join(),'secboard');
 eq('v9.65 C28 off',R.get('C28').on,false);
 eq('v9.65 C2 standard is FF +5 (book)',JSON.stringify(E.seqStd(R.get('C2'))),JSON.stringify({rel:'FF',lag:5,ff:null}));
}

{ // v9.68 productivity check against the bank
 const PB=new Function(fs.readFileSync(dir+'app44.js','utf8')+'\nreturn PB;')();
 eq('v9.68 unit m² → m2',E.pbUnit('M²'),'m2');eq('v9.68 unit T(Fe) → t',E.pbUnit('T(Fe)'),'t');eq('v9.68 unit Nr → no',E.pbUnit('Nr'),'no');eq('v9.68 unit LM → m',E.pbUnit('LM'),'m');
 eq('v9.68 block work 200 mm',E.pbMatch('Block work 200mm - Level 3')[0],'MS03');eq('v9.68 column formwork',E.pbMatch('Column Formwork L2')[0],'CW03');
 eq('v9.68 pour slab',E.pbMatch('Concrete Casting - Slab Section 01')[0],'CW13');eq('v9.68 CHW insulation',E.pbMatch('Chilled water pipe insulation')[0],'HV05');
 eq('v9.68 pipes with insulation are pipes',E.pbMatch('Installation of Chilled Water Pipes with Insulation')[0],'FF01');
 const c5={ex:new Map(),dow:{1:true,2:true,3:true,4:true,5:true,6:true,7:false},dayHr:8,wdw:6};
 const rs={1:{name:'Block',type:'RT_Mat'},2:{name:'Plaster qty',type:'RT_Mat'},3:{name:'Labour',type:'RT_Labor'},4:{name:'Formwork area',type:'RT_Mat'},5:{name:'Rebar',type:'RT_Mat'},6:{name:'Paint',type:'RT_Mat'}};
 const T={UMEASURE:{r:[{unit_id:'a',unit_abbrev:'M2'},{unit_id:'b',unit_abbrev:'ton'}]},RSRC:{r:[{rsrc_id:'1',unit_id:'a'},{rsrc_id:'2',unit_id:'a'},{rsrc_id:'3'},{rsrc_id:'4',unit_id:'a'},{rsrc_id:'5',unit_id:'b'},{rsrc_id:'6'}]}};
 const tk=(id,name,dur,asg)=>({id,code:id,name,clndr:'c',type:'TT_Task',isMile:false,durWd:dur,ts:D('2026-01-05'),te:D('2026-01-05')+dur,asg:asg.map(([r,q])=>({rsrc:String(r),qty:q}))});
 const M={T,cal:{c:c5},rsrc:Object.fromEntries(Object.entries(rs).map(([k,v])=>[k,Object.assign({id:k},v)])),tasks:[
  tk('A','Block work 200 mm L1',10,[[1,1000],[3,2752]]),          // 1000 m2 × 2.752 = 2752 MH = loaded → in range
  tk('B','Internal plaster L1',10,[[2,1000],[3,300]]),             // 1200 MH vs 300 loaded → 4× too fast
  tk('C','Wall formwork & steel reinforcement',10,[[4,100],[5,2],[3,20]]), // two parts: m2 + t
  tk('D','Painting walls L1',5,[[6,500]]),                          // no unit → guessed m2, no labour → duration based
  tk('E','Submittal of block work',5,[[1,50]])]};                   // not a construction activity
 let R=E.prodCheck(M,{},PB,{});const g=id=>R.rows.find(r=>r.code===id);
 eq('v9.68 block in range',g('A').st,'ok');eq('v9.68 plaster too fast (High rate)',g('B').st,'fast');eq('v9.68 ratio',g('B').ratio.toFixed(1),'4.0');
 eq('v9.68 formwork + rebar = two parts',g('C').parts.map(p=>p.key).join(),'CW04,CW08');
 eq('v9.68 missing unit guessed',g('D').guessed&&g('D').unit,'m2');eq('v9.68 no labour → duration basis',g('D').basis,'duration');
 eq('v9.68 submittals left out',g('E'),undefined);eq('v9.68 units to confirm',R.kpi.unitsToConfirm,1);
 eq('v9.68 histogram has months',R.months.length>0&&R.pkgs.includes('Finishing'),true);
 R=E.prodCheck(M,{},PB,{keyOv:{A:'none'},units:{Paint:'skip'},ov:{PL01:{mh:0.3}}});
 eq('v9.68 your choice: not a bank activity',R.rows.find(r=>r.code==='A').st,'nomatch');eq('v9.68 not a quantity',R.rows.some(r=>r.code==='D'),false);
 eq('v9.68 company rate used',R.rows.find(r=>r.code==='B').st,'ok');
 R=E.prodCheck(M,{},PB,{outlier:3});eq('v9.68 beyond the check limit → to check',R.rows.find(r=>r.code==='B').st,'check');
}
{ // v9.69
 const PB=new Function(fs.readFileSync(dir+'app44.js','utf8')+'\nreturn PB;')();
 eq('v9.69 bank data v3 or later',PB.v>=3,true);eq('v9.69 88 key activities',PB.keys.length,88);
 eq('v9.69 water heaters',E.pbMatch('Install Electrical Water Heaters(5th.F)')[0],'PB05');eq('v9.69 split units',E.pbMatch('Install A/C Split units(5th.F)')[0],'HV08');
 eq('v9.69 fire dampers',E.pbMatch("PT-17 ; 1st Fix, Inst of VCD's/FD's")[0],'HV07');eq('v9.69 extinguishers',E.pbMatch('Installation of Fire Extinguishers')[0],'FF04');
 eq('v9.69 skirting before marble',E.pbMatch('Skirting For Marble')[0],'FL06');eq('v9.69 masonary typo',E.pbMatch('Masonary Works')[0],'MS04');
 eq('v9.69 vertical elements shutter',E.pbMatch('Verticals Shutter')[0],'CW04');eq('v9.69 corewall concrete = placing',E.pbMatch('Corewall concrete')[0],'CW12');
 eq('v9.69 CCTV wiring is cabling',E.pbMatch('Wiring for CCTV System')[0],'EL12');eq('v9.69 fire alarm devices',E.pbMatch('Installation of Fire Alarm devices')[0],'EL13');
 eq('v9.69 C9 plaster → wiring is FS',JSON.stringify(E.seqStd(E.SEQ_RULES.find(r=>r.id==='C9'))),JSON.stringify({rel:'FS',lag:0,ff:null}));
}
{ // v9.70 Baseline builder uses the productivity bank
 E.PB_DATA=new Function(fs.readFileSync(dir+'app44.js','utf8')+'\nreturn PB;')();
 const set={name:'T',wbsMode:'phase',prefix:'PRJ',start:'2026-11-01',currency:'SAR',price:1,days:[7,1,2,3,4,5],hrs:8,holText:'',agg:0,crews:1,prodCase:'typical',clim:0.9,outdoor:['Earthworks'],dur:{E:20,S:14,P:60,C:30,T:10,H:5}};
 const it=(n,desc,unit,qty)=>({n,item:String(n+1),desc,unit,qty,rate:10,amount:qty*10,bill:'BOQ',disc:'Architectural & finishes',sect:'',area:''});
 const B={set,items:[it(0,'Blockwork 200mm thick internal walls','m2',1000),it(1,'Internal plaster to walls','m2',2000),it(2,'Supply of loose furniture','no',10)],bills:{BOQ:{preset:'struct'}},over:{},def:{E:5,P:30,C:55,T:10},lk:{edit:{},removed:[],manual:[]},prod:[],durOv:{},crewOv:{},ai:{res:{}}};
 const d=E.bbDuration(B,B.items[0],'C');eq('v9.70 builder: bank rate when no library',d.src,'bank');eq('v9.70 builder: block 200 mm key',d.bank.key,'MS03');
 eq('v9.70 builder: duration = qty × MH ÷ (crew × 8 h)',d.d,Math.ceil(1000*d.bank.mhu/(d.bank.crew*8)-1e-9));
 B.prod=[{key:'blockwork',unit:'m2',rate:20,crews:0,maxCrews:0,lo:0,hi:0,note:'',source:'mine',cond:'',conf:''}];eq('v9.70 builder: your library comes first',E.bbDuration(B,B.items[0],'C').src,'productivity');B.prod=[];
 let R=E.bbBuild(B);eq('v9.70 builder: labour from the bank',Math.round(R.totLab),Math.round(1000*E.PB_DATA.keys.find(k=>k[0]==='MS03')[5]+2000*E.PB_DATA.keys.find(k=>k[0]==='PL01')[5]));
 const X=E.bbXER(B,R);eq('v9.70 builder: XER has a labour resource',/LAB-BANK\t[^\n]*RT_Labor|RT_Labor/.test(X),true);
 B.bankOv={MS03:{mh:1}};eq('v9.70 builder: your company rate',E.bbDuration(B,B.items[0],'C').bank.mhu,1);B.bankOv={};
 set.useBank=false;eq('v9.70 builder: bank can be switched off',E.bbDuration(B,B.items[0],'C').src,'placeholder');set.useBank=true;
 set.bankLab=false;eq('v9.70 builder: labour loading can be switched off',E.bbBuild(B).totLab,0);
 E.PB_DATA=null;
}
{ // v9.75 out-of-sequence check
 const t=(id,name,status,o)=>Object.assign({id,code:id,name,status,type:'TT_Task',pre:[],succ:[],wbs:'W1',wbsPath:'P / L1 / Rooms',tfWd:5,es:null,ef:null,ts:null,te:null,as:null,af:null},o||{});
 const dd=D('2026-06-01');
 const A=t('A','Blockwork L1','TK_Active',{as:dd-20,es:dd-20,ef:dd+10}), B=t('B','Plaster L1','TK_Active',{as:dd-5,ef:dd+15,tfWd:0}),
   C=t('C','Sprinkler pipes L1','TK_NotStart',{ts:dd-120,es:dd+3,ef:dd+8}), Dd=t('D','FHC installation L1','TK_Complete',{as:dd-60,af:dd-40}),
   Ap=t('AP','Approval of tiles','TK_NotStart',{ts:dd-10,es:dd+1,ef:dd+2}), Ti=t('TI','Floor tiling L1','TK_Active',{as:dd-3,ef:dd+20,wbsPath:'P / L2 / Rooms',wbs:'W2'}),
   Z1=t('Z1','Ceiling boards zone A','TK_NotStart',{ts:dd+5,es:dd+5,ef:dd+9,wbsPath:'P / Zone A',wbs:'ZA'}), Z2=t('Z2','Ceiling boards zone B','TK_Active',{as:dd-2,ef:dd+6,wbsPath:'P / Zone B',wbs:'ZB'});
 const ln=(p,s,type)=>{s.pre.push({from:p,type,lagWd:0});p.succ.push({to:s,type});};
 ln(A,B,'FS');ln(C,Dd,'FS');ln(Ap,Ti,'FS');ln(Z1,Z2,'FS');
 const M={tasks:[A,B,C,Dd,Ap,Ti,Z1,Z2],dataDate:dd,so:{sched_retained_logic:'Y'}};
 const R=E.oosCheck(M);const pat=c=>R.links.find(x=>x.t.code===c).pat;
 eq('v9.75 oos: 4 links out of sequence',R.links.length,4);eq('v9.75 oos: 4 activities',R.acts,4);
 eq('v9.75 oos: FS both running = logic stricter than the work',pat('B'),'strict');eq('v9.75 oos: successor finished, predecessor planned 4 months ago = never updated',pat('D'),'stale');
 eq('v9.75 oos: approval predecessor',pat('TI'),'approval');eq('v9.75 oos: other zone started first = reversed order',pat('Z2'),'reversed');
 eq('v9.75 oos: open on the critical path (retained logic)',R.holdingCrit,1);eq('v9.75 oos: retained logic holds the remaining work',R.links.find(x=>x.t.code==='B').hold>0,true);
 eq('v9.75 oos: P6 setting read',R.setting,'Retained logic');
 const R2=E.oosCheck(Object.assign({},M,{so:{sched_retained_logic:'N',sched_progress_override:'Y'}}));eq('v9.75 oos: progress override ignores the hold',R2.setting==='Progress override'&&R2.links.every(x=>x.hold===0),true);
 const T=E.oosTrend(R,{links:R.links.slice(1),acts:3});eq('v9.75 oos: trend new / still',T.newN+'/'+T.still,'1/3');
 eq('v9.75 oos: pair name drops the location',E.oosPairName('GF Floor/ Zone B / PLASTER PREPARATION - WET Area'),'PLASTER PREPARATION');
}
console.log(n+' checks passed');

const C = require('../public/js/calc.js');
const close=(a,b,tol=0.01)=>Math.abs(a-b)<=tol?'OK':`FAIL ${a} vs ${b}`;
// 10000 at 5% monthly 10y
let r=C.compound({initial:10000,rate:5,years:10,months:0,compoundFreq:'monthly'});
console.log('FV lump', r.futureValue.toFixed(2), close(r.futureValue, 10000*Math.pow(1+0.05/12,120)));
// annuity 100/mo end, monthly comp
r=C.compound({initial:0,rate:6,years:5,compoundFreq:'monthly',contribution:100,contribFreq:'monthly'});
let fv=100*((Math.pow(1.005,60)-1)/0.005);
console.log('annuity end', r.futureValue.toFixed(2), close(r.futureValue,fv), r.contributionCount, r.totalDeposits);
r=C.compound({initial:0,rate:6,years:5,compoundFreq:'monthly',contribution:100,contribFreq:'monthly',contribTiming:'start'});
console.log('annuity due', r.futureValue.toFixed(2), close(r.futureValue,fv*1.005));
// continuous
r=C.compound({initial:1000,rate:10,years:3,compoundFreq:'continuous'});
console.log('cont', close(r.futureValue,1000*Math.exp(0.3)), r.effectiveAnnualRate);
// simple mode
r=C.compound({initial:1000,rate:10,years:3,mode:'simple',compoundFreq:'yearly'});
console.log('simple', close(r.futureValue,1300));
// negative rate
r=C.compound({initial:1000,rate:-2,years:2,compoundFreq:'yearly'});
console.log('neg', close(r.futureValue,1000*0.98*0.98));
// yearly comp, monthly deposits (interest accrues simple within year)
r=C.compound({initial:0,rate:12,years:1,compoundFreq:'yearly',contribution:100,contribFreq:'monthly'});
console.log('yearly comp monthly dep', r.futureValue.toFixed(2), 'expected', (1200+100*0.12*(11+10+9+8+7+6+5+4+3+2+1+0)/12).toFixed(2));
// growth % & window & lumps
r=C.compound({initial:0,rate:0,years:3,contribution:100,contribFreq:'yearly',contribChangeType:'percent',contribChangeValue:10});
console.log('growth', close(r.futureValue,100+110+121));
r=C.compound({initial:0,rate:0,years:10,contribution:100,contribFreq:'yearly',contribStart:2,contribEnd:5});
console.log('window', r.futureValue, r.contributionCount);
r=C.compound({initial:1000,rate:0,years:2,lumps:[{year:1,amount:-300},{year:1.5,amount:500}]});
console.log('lumps', r.futureValue, r.totalWithdrawals, r.years.length, r.months.length);
console.log('check identity', (()=>{const x=C.compound({initial:5000,rate:7,years:7,months:5,compoundFreq:'daily',contribution:-20,contribFreq:'weekly'});return close(x.futureValue, x.initial+x.totalDeposits-Math.max(x.initial,0)-x.totalWithdrawals+x.totalInterest)})());
// Loan
let s=C.solveLoan({solveFor:'repayment',amount:300000,rate:6,years:30,months:0,freq:'monthly'});
console.log('repay', s.repayment, close(s.repayment,1798.65));
let sc=C.loanSchedule(s);
console.log('sched', sc.periods, sc.totalInterest.toFixed(2), sc.rows.at(-1).balance);
let sx=C.loanSchedule({...s,extra:200}); console.log('extra', sx.periods, (sc.totalInterest-sx.totalInterest).toFixed(0));
let so=C.loanSchedule({...s,offset:50000}); console.log('offset', so.periods);
let a=C.solveLoan({solveFor:'amount',repayment:1798.65,rate:6,years:30,freq:'monthly'}); console.log('amount', a.amount);
let rt=C.solveLoan({solveFor:'rate',amount:300000,repayment:1798.65,years:30,freq:'monthly'}); console.log('rate', rt.rate);
let tm=C.solveLoan({solveFor:'term',amount:300000,repayment:1798.65,rate:6,freq:'monthly'}); console.log('term', tm.years, tm.months, C.loanSchedule(tm).periods);
let io=C.loanSchedule(C.solveLoan({amount:300000,rate:6,years:30,ioYears:5,freq:'monthly'})); console.log('io', io.ioPayment, io.repayment.toFixed(2), io.periods);
let rc=C.loanSchedule({...s,rateChanges:[{year:5,rate:8}]}); console.log('ratechange keepTerm', rc.periods, rc.rows[60].payment.toFixed(2));
let rc2=C.loanSchedule({...s,rateChanges:[{year:5,rate:8}],rateChangeMode:'keepPayment'}); console.log('keepPayment', rc2.periods, rc2.warning);
let wk=C.loanSchedule(C.solveLoan({amount:300000,rate:6,years:30,freq:'fortnightly'})); console.log('fortnightly', wk.repayment.toFixed(2), wk.periods);
console.log('simple', C.simple({principal:1000,rate:5,years:2,months:6}).interest);
console.time('daily100'); C.compound({initial:1,rate:5,years:100,compoundFreq:'daily',contribution:1,contribFreq:'daily'}); console.timeEnd('daily100');

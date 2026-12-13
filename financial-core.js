/* Unified Financial Core v1 — browser-safe, dependency-free ledger primitives.
 * This module is deliberately not wired to legacy UI until migration reconciliation passes.
 */
(function(root){
  'use strict';
  const VERSION=1;
  const SIDES=['debit','credit'];
  const TYPES=['asset','liability','equity','income','expense','clearing'];
  const clone=x=>JSON.parse(JSON.stringify(x));
  const assert=(ok,msg)=>{if(!ok)throw new Error(msg)};
  const num=x=>Number.isFinite(Number(x))?Number(x):0;
  const round=(n)=>Math.round((n+Number.EPSILON)*100)/100;
  function createState(){return {version:VERSION,accounts:[],transactions:[],migration:{status:'not_started',sources:[],lastPreviewAt:null}}}
  function validateAccount(a){
    assert(a&&typeof a.id==='string'&&a.id,'Account id is required');
    assert(TYPES.includes(a.type),'Unsupported account type: '+a.type);
    assert(['AED','BDT'].includes(a.currency),'Unsupported currency: '+a.currency);
    assert(['debit','credit'].includes(a.normalSide),'normalSide must be debit or credit');
    assert(a.kind!=='held'||a.type==='asset','Held funds must be asset accounts');
    assert(Number.isFinite(Number(a.openingBalance||0)),'Invalid opening balance');
  }
  function addAccount(state,a){
    validateAccount(a);
    assert(!state.accounts.some(x=>x.id===a.id),'Duplicate account id: '+a.id);
    state.accounts.push({...a,openingBalance:round(num(a.openingBalance))});
    return a.id;
  }
  function validateTransaction(state,tx){
    assert(tx&&typeof tx.id==='string'&&tx.id,'Transaction id is required');
    assert(!state.transactions.some(x=>x.id===tx.id),'Duplicate transaction id: '+tx.id);
    assert(/^\d{4}-\d{2}-\d{2}$/.test(tx.date||''),'Transaction date must be YYYY-MM-DD');
    assert(Array.isArray(tx.postings)&&tx.postings.length>=2,'At least two postings are required');
    const totals={};
    tx.postings.forEach(p=>{
      assert(SIDES.includes(p.side),'Posting side must be debit or credit');
      const a=state.accounts.find(x=>x.id===p.accountId);
      assert(a,'Unknown account: '+p.accountId);
      const amount=round(num(p.amount));
      assert(amount>0,'Posting amount must be positive');
      assert(!p.currency||p.currency===a.currency,'Posting currency must match account currency');
      totals[a.currency]=totals[a.currency]||{debit:0,credit:0};
      totals[a.currency][p.side]=round(totals[a.currency][p.side]+amount);
    });
    Object.keys(totals).forEach(c=>{
      assert(Math.abs(totals[c].debit-totals[c].credit)<0.005,'Unbalanced '+c+' journal: debit '+totals[c].debit+' / credit '+totals[c].credit);
    });
  }
  function post(state,tx){
    validateTransaction(state,tx);
    const saved={...clone(tx),postings:tx.postings.map(p=>({...p,amount:round(num(p.amount))}))};
    state.transactions.push(saved);
    return saved.id;
  }
  function balance(state,accountId,asOf){
    const a=state.accounts.find(x=>x.id===accountId);assert(a,'Unknown account: '+accountId);
    let v=num(a.openingBalance);
    state.transactions.filter(t=>!t.voided&&(!asOf||t.date<=asOf)).forEach(t=>t.postings.forEach(p=>{
      if(p.accountId!==accountId)return;
      const signed=p.side===a.normalSide?num(p.amount):-num(p.amount);
      v+=signed;
    }));
    return round(v);
  }
  function voidTransaction(state,id,reason){
    const tx=state.transactions.find(x=>x.id===id);assert(tx,'Transaction not found: '+id);
    assert(!tx.voided,'Transaction already voided');
    tx.voided=true;tx.voidReason=String(reason||'Voided');tx.voidedAt=new Date().toISOString();
  }
  function unvoidTransaction(state,id){
    const tx=state.transactions.find(x=>x.id===id);assert(tx,'Transaction not found: '+id);
    assert(!!tx.voided,'Transaction is not voided');
    tx.voided=false;
  }
  function postMappedLegacy(state,spec){
    assert(spec&&typeof spec.externalId==='string'&&spec.externalId,'Legacy externalId is required');
    const prior=state.transactions.find(t=>t.externalId===spec.externalId);
    if(prior)return {id:prior.id,duplicate:true};
    const debit=state.accounts.find(a=>a.id===spec.debitAccountId);
    const credit=state.accounts.find(a=>a.id===spec.creditAccountId);
    assert(debit&&credit,'Legacy account mapping is incomplete');
    assert(debit.id!==credit.id,'Legacy debit and credit accounts must differ');
    assert(debit.currency===credit.currency,'Legacy entry must be same-currency; use FX clearing for cross-currency transfers');
    const amount=round(num(spec.amount));
    assert(amount>0,'Legacy amount must be positive');
    const tx={id:String(spec.id||('legacy_'+fingerprint(spec.externalId))),externalId:spec.externalId,date:spec.date,kind:'legacy_mapped',module:String(spec.module||'Legacy Entry'),description:String(spec.description||''),amount,currency:debit.currency,source:'legacy-ui',postings:[{accountId:debit.id,side:'debit',amount},{accountId:credit.id,side:'credit',amount}]};
    post(state,tx);
    return {id:tx.id,duplicate:false};
  }
  function stableStringify(v){
    if(v===null||typeof v!=='object')return JSON.stringify(v);
    if(Array.isArray(v))return '['+v.map(stableStringify).join(',')+']';
    return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stableStringify(v[k])).join(',')+'}';
  }
  function fingerprint(v){
    const s=stableStringify(v);let h1=0x811c9dc5;
    for(let i=0;i<s.length;i++){h1^=s.charCodeAt(i);h1=Math.imul(h1,0x01000193)}
    return ('00000000'+(h1>>>0).toString(16)).slice(-8);
  }
  function legacyPreview(legacy,bankLedger){
    const old=legacy||{},bank=bankLedger||{};
    const categories=['uae','bd','income','daily','family','mosque','cc','split','inv','cfa','loanGiven','loanTaken','transfer','cash','gold'];
    const counts={};categories.forEach(k=>counts[k]=Array.isArray(old[k])?old[k].length:0);
    const accounts={
      legacy_uae:{id:'legacy_uae',name:'Legacy UAE aggregate (mapping required)',currency:'AED',kind:'usable',openingBalance:(old.uae||[]).reduce((s,x)=>s+num(x.amt),0)},
      legacy_bd_usable:{id:'legacy_bd_usable',name:'Legacy BD usable aggregate (mapping required)',currency:'BDT',kind:'usable',openingBalance:(old.bd||[]).filter(x=>x.kind!=='হোল্ডকৃত'&&x.kind!=='held'&&x.kind!=='হোল্ড').reduce((s,x)=>s+num(x.amt),0)},
      legacy_bd_held:{id:'legacy_bd_held',name:'Legacy BD held aggregate (mapping required)',currency:'BDT',kind:'held',openingBalance:(old.bd||[]).filter(x=>x.kind==='হোল্ডকৃত'||x.kind==='held'||x.kind==='হোল্ড').reduce((s,x)=>s+num(x.amt),0)}
    };
    return {version:VERSION,createdAt:new Date().toISOString(),legacyFingerprint:fingerprint(old),bankLedgerFingerprint:fingerprint(bank),legacyCounts:counts,bankLedgerAccountCount:Array.isArray(bank.accounts)?bank.accounts.length:0,bankLedgerTransactionCount:Array.isArray(bank.transactions)?bank.transactions.length:0,openingAccounts:accounts,automaticTransactionImport:false,duplicateProtection:'No history is imported automatically. Account-level source mapping and reconciliation are required.',warnings:[
      'Legacy Finance Manager stores aggregate UAE/BD account selectors, not the selected named bank account.',
      'The separate Bank Ledger uses its own storage key and must not be blindly merged.',
      'Opening balances and historic flows must be reconciled before activation.',
      'Held Bangladesh balances remain a separate account class and cannot be used by usable-fund transfers without an explicit reclassification.'
    ]};
  }
  function verifySnapshot(snapshot,expectedFingerprint){
    return !!snapshot&&fingerprint(snapshot)===expectedFingerprint;
  }
  const api={VERSION,createState,addAccount,post,postMappedLegacy,balance,voidTransaction,unvoidTransaction,validateTransaction,legacyPreview,fingerprint,verifySnapshot,stableStringify,round};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.CFAFinancialCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);

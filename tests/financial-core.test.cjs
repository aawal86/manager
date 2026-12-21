const assert=require('node:assert/strict');
const F=require('../financial-core.js');
const s=F.createState();
F.addAccount(s,{id:'bank-aed',name:'Test UAE Bank',type:'asset',normalSide:'debit',currency:'AED',kind:'usable',openingBalance:2500});
F.addAccount(s,{id:'card-aed',name:'Test Credit Card',type:'liability',normalSide:'credit',currency:'AED',openingBalance:1200});
F.addAccount(s,{id:'bank-bdt',name:'Test BD Usable',type:'asset',normalSide:'debit',currency:'BDT',kind:'usable',openingBalance:5000});
F.addAccount(s,{id:'bank-bdt-held',name:'Test BD Held',type:'asset',normalSide:'debit',currency:'BDT',kind:'held',openingBalance:9000});
F.post(s,{id:'cc-payment-1',date:'2026-12-13',type:'credit_card_payment',description:'Test card payment',postings:[
 {accountId:'card-aed',side:'debit',amount:300},
 {accountId:'bank-aed',side:'credit',amount:300}
]});
assert.equal(F.balance(s,'bank-aed'),2200);
assert.equal(F.balance(s,'card-aed'),900);
F.post(s,{id:'bd-transfer-1',date:'2026-12-13',type:'transfer',postings:[
 {accountId:'bank-bdt',side:'credit',amount:500},
 {accountId:'bank-bdt-held',side:'debit',amount:500}
]});
assert.equal(F.balance(s,'bank-bdt'),4500);
assert.equal(F.balance(s,'bank-bdt-held'),9500);
assert.throws(()=>F.post(s,{id:'bad',date:'2026-12-13',postings:[
 {accountId:'bank-aed',side:'credit',amount:10},
 {accountId:'card-aed',side:'debit',amount:9}
]}),/Unbalanced/);
assert.throws(()=>F.post(s,{id:'bad-date',date:'13-12-2026',postings:[
 {accountId:'bank-aed',side:'debit',amount:1},{accountId:'card-aed',side:'credit',amount:1}
]}),/YYYY-MM-DD/);
F.voidTransaction(s,'cc-payment-1','test reversal');
assert.equal(F.balance(s,'bank-aed'),2500);
assert.equal(F.balance(s,'card-aed'),1200);

// Withdrawal reduces only the selected asset account; the balancing account is
// a hidden system equity account, not an expense or cash/wallet transfer.
F.addAccount(s,{id:'owner-withdrawals-aed',name:'Owner Withdrawals · AED',type:'equity',normalSide:'credit',currency:'AED',openingBalance:0});
F.post(s,{id:'withdrawal-1',date:'2026-12-14',type:'withdrawal',kind:'withdrawal',module:'Withdrawal',amount:125,currency:'AED',postings:[
 {accountId:'owner-withdrawals-aed',side:'debit',amount:125},
 {accountId:'bank-aed',side:'credit',amount:125}
]});
assert.equal(F.balance(s,'bank-aed'),2375);
assert.equal(F.balance(s,'owner-withdrawals-aed'),-125);
assert.equal(s.transactions.at(-1).module,'Withdrawal');
const preview=F.legacyPreview({uae:[{amt:400}],bd:[{amt:100,kind:'ব্যবহারযোগ্য'},{amt:50,kind:'হোল্ডকৃত'}],daily:[{amt:1}]},{accounts:[{}],transactions:[{}]});
assert.equal(preview.openingAccounts.legacy_uae.openingBalance,400);
assert.equal(preview.openingAccounts.legacy_bd_usable.openingBalance,100);
assert.equal(preview.openingAccounts.legacy_bd_held.openingBalance,50);
assert.equal(preview.automaticTransactionImport,false);
assert.equal(F.verifySnapshot({a:1},F.fingerprint({a:1})),true);
assert.equal(F.verifySnapshot({a:2},F.fingerprint({a:1})),false);
const mapped=F.createState();
F.addAccount(mapped,{id:'mapped-expense',name:'Expense',type:'expense',normalSide:'debit',currency:'AED',openingBalance:0});
F.addAccount(mapped,{id:'mapped-bank',name:'Bank',type:'asset',normalSide:'debit',currency:'AED',kind:'usable',openingBalance:100});
const mappedSpec={externalId:'legacy:daily:row-1',date:'2026-12-13',module:'Daily Expense',description:'Mapped legacy expense',amount:25,debitAccountId:'mapped-expense',creditAccountId:'mapped-bank'};
const firstMapped=F.postMappedLegacy(mapped,mappedSpec);
assert.equal(firstMapped.duplicate,false);
const secondMapped=F.postMappedLegacy(mapped,mappedSpec);
assert.deepEqual(secondMapped,{id:firstMapped.id,duplicate:true});
assert.equal(mapped.transactions.length,1);
assert.equal(F.balance(mapped,'mapped-bank'),75);
assert.equal(F.balance(mapped,'mapped-expense'),25);
assert.throws(()=>F.postMappedLegacy(mapped,{...mappedSpec,externalId:'legacy:bad',creditAccountId:'missing'}),/mapping is incomplete/);


// Transaction type accounting regression checks: plus/minus must hit the selected accounts.
const txState=F.createState();
F.addAccount(txState,{id:'tx-bank',name:'Test Bank',type:'asset',normalSide:'debit',currency:'AED',kind:'usable',openingBalance:0});
F.addAccount(txState,{id:'tx-cash',name:'Test Cash',type:'asset',normalSide:'debit',currency:'AED',kind:'usable',openingBalance:500});
F.addAccount(txState,{id:'tx-salary-income',name:'Salary Income',type:'income',normalSide:'credit',currency:'AED',openingBalance:0});
F.addAccount(txState,{id:'tx-other-income',name:'Other Income',type:'income',normalSide:'credit',currency:'AED',openingBalance:0});
F.addAccount(txState,{id:'tx-expense',name:'Expense',type:'expense',normalSide:'debit',currency:'AED',openingBalance:0});
F.addAccount(txState,{id:'tx-payment',name:'Payment',type:'expense',normalSide:'debit',currency:'AED',openingBalance:0});
F.addAccount(txState,{id:'tx-family-food',name:'Family Expenses · Food Management',type:'expense',normalSide:'debit',currency:'AED',openingBalance:0});
F.post(txState,{id:'tx-salary',date:'2026-12-21',kind:'salary',module:'Salary',amount:1000,currency:'AED',postings:[
 {accountId:'tx-bank',side:'debit',amount:1000},{accountId:'tx-salary-income',side:'credit',amount:1000}
]});
F.post(txState,{id:'tx-income',date:'2026-12-21',kind:'income',module:'Income · Other',amount:300,currency:'AED',postings:[
 {accountId:'tx-bank',side:'debit',amount:300},{accountId:'tx-other-income',side:'credit',amount:300}
]});
F.post(txState,{id:'tx-deposit',date:'2026-12-21',kind:'deposit',module:'Deposit',amount:200,currency:'AED',postings:[
 {accountId:'tx-bank',side:'debit',amount:200},{accountId:'tx-cash',side:'credit',amount:200}
]});
F.post(txState,{id:'tx-expense',date:'2026-12-21',kind:'expense',module:'Expense · General',amount:50,currency:'AED',postings:[
 {accountId:'tx-expense',side:'debit',amount:50},{accountId:'tx-bank',side:'credit',amount:50}
]});
F.post(txState,{id:'tx-payment',date:'2026-12-21',kind:'payment',module:'Payment · Bill',amount:25,currency:'AED',postings:[
 {accountId:'tx-payment',side:'debit',amount:25},{accountId:'tx-bank',side:'credit',amount:25}
]});
F.post(txState,{id:'tx-family',date:'2026-12-21',kind:'familyexpense',module:'Family Expenses · Food Management',amount:40,currency:'AED',postings:[
 {accountId:'tx-family-food',side:'debit',amount:40},{accountId:'tx-bank',side:'credit',amount:40}
]});
assert.equal(F.balance(txState,'tx-bank'),1385);
assert.equal(F.balance(txState,'tx-cash'),300);
assert.equal(F.balance(txState,'tx-salary-income'),1000);
assert.equal(F.balance(txState,'tx-other-income'),300);
assert.equal(F.balance(txState,'tx-expense'),50);
assert.equal(F.balance(txState,'tx-payment'),25);
assert.equal(F.balance(txState,'tx-family-food'),40);

// The form exposes the requested distinct types and nests all family subcategories.
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
['salary','income','deposit','expense','payment','familyexpense'].forEach(k=>assert.match(html,new RegExp('value="'+k+'"')));
['Food Management','Money for Mother','Donation for Mosque','Tuition Fee','Educational Fee','Madrasa Fee','Electric Bill','Gas Bill','Transport','Medical/Treatment','Clothes','Party','Outings Expenses','Other Utility Bill'].forEach(label=>assert.ok(html.includes("'"+label+"'"),'Missing family subcategory: '+label));
assert.match(html,/k==='expense'\|\|k==='payment'\|\|k==='familyexpense'/);
assert.match(html,/module='Family Expenses · '\+familyCategory/);
assert.match(html,/currency:\(k==='transfer'\|\|k==='deposit'\)&&from\?from\.currency:c/);

console.log('PASS: double-entry balance, account-level balances, held/usable separation, duplicate-safe IDs, mapped legacy idempotency, voiding, migration preview, snapshot fingerprint.');

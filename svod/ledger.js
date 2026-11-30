"use strict";
globalThis.SvodLedger = (() => {
  const cash = {id:"cash", name:"Наличные", kind:"cash", openingCents:0};
  const kinds = {cash:"Наличные", card:"Банк", crypto:"Криптокошелёк", savings:"Накопления"};
  function wallets(state) {
    const saved = state.wallets || [];
    return saved.some(w=>w.id===cash.id) ? saved : [{...cash}, ...saved];
  }
  function defaultId(state) {
    const choice = state.preferences?.find(p=>p.id==="default")?.walletId;
    return wallets(state).some(w=>w.id===choice) ? choice : cash.id;
  }
  function balances(state, today) {
    const spent = new Map();
    for (const expense of state.expenses) {
      if (expense.walletId && expense.date<=today) spent.set(expense.walletId,(spent.get(expense.walletId)||0)+expense.cents);
    }
    return wallets(state).map(w=>({...w, spent:spent.get(w.id)||0, balance:w.openingCents-(spent.get(w.id)||0)}));
  }
  function nextTask(tasks) {
    return tasks.filter(t=>!t.done).sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||0)-(b.createdAt||0))[0];
  }
  return {kinds, wallets, defaultId, balances, nextTask};
})();

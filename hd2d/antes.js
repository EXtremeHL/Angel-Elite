// Versão de teste: grava à parte, para nunca tocar nos personagens do jogo a sério.
(() => {
  const P = 'hd2d.', S = Storage.prototype, { getItem, setItem, removeItem } = S, abre = indexedDB && indexedDB.open;
  S.getItem = function (k) { return getItem.call(this, P + k); }; S.setItem = function (k, v) { return setItem.call(this, P + k, v); }; S.removeItem = function (k) { return removeItem.call(this, P + k); };
  if (abre) IDBFactory.prototype.open = function (n, v) { return abre.call(this, P + n, v); };
})();

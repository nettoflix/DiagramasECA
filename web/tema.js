// Tema e menus comuns das quatro páginas. Carregado no <head>, antes do CSS
// da página, para o tema certo aparecer já no primeiro desenho.
//
// Tema: 'claro', 'escuro', 'papel' ou 'auto' (segue o sistema, entre claro
// e escuro). Sem nada salvo, o padrão é 'papel'. Fica em <html data-tema="...">.
//
// Menus: um botão com data-menu="<id>" abre e fecha o elemento <id>.
// Fecha ao clicar fora, com Esc ou ao escolher um item.
// Itens com data-tema-valor="auto|claro|escuro|papel" trocam o tema.
(function () {
  const CHAVE = 'fluxograma-eca:tema:v1';
  const raiz = document.documentElement;
  const sistemaEscuro = matchMedia('(prefers-color-scheme: dark)');
  let escolha = null;
  try { escolha = localStorage.getItem(CHAVE); } catch (e) {}
  const PADRAO = 'papel';
  if (!['auto', 'claro', 'escuro', 'papel'].includes(escolha)) escolha = PADRAO;

  function aplicar() {
    raiz.dataset.tema = escolha === 'auto' ? (sistemaEscuro.matches ? 'escuro' : 'claro') : escolha;
    document.querySelectorAll('[data-tema-valor]').forEach(b =>
      b.setAttribute('aria-checked', b.dataset.temaValor === escolha));
    document.dispatchEvent(new CustomEvent('tema'));
  }
  aplicar();
  sistemaEscuro.addEventListener('change', () => { if (escolha === 'auto') aplicar(); });

  window.Tema = {
    get escolha() { return escolha; },
    get atual() { return raiz.dataset.tema; },
    trocar(valor) {
      escolha = ['auto', 'claro', 'escuro', 'papel'].includes(valor) ? valor : PADRAO;
      try { localStorage.setItem(CHAVE, escolha); } catch (e) {}
      aplicar();
    },
  };

  function fecharMenus(exceto) {
    document.querySelectorAll('[data-menu][aria-expanded="true"]').forEach(b => {
      if (b === exceto) return;
      b.setAttribute('aria-expanded', 'false');
      const m = document.getElementById(b.dataset.menu);
      if (m) m.hidden = true;
    });
  }
  window.Tema.fecharMenus = fecharMenus;

  document.addEventListener('click', ev => {
    const bt = ev.target.closest('[data-menu]');
    if (bt) {
      const m = document.getElementById(bt.dataset.menu);
      const abrir = m.hidden;
      fecharMenus(bt);
      m.hidden = !abrir;
      bt.setAttribute('aria-expanded', abrir);
      if (abrir) { const p = m.querySelector('.menu-item'); if (p) p.focus(); }
      return;
    }
    const t = ev.target.closest('[data-tema-valor]');
    if (t) window.Tema.trocar(t.dataset.temaValor);
    if (ev.target.closest('.menu-item:not([data-manter])') || !ev.target.closest('.menu')) fecharMenus();
  });
  document.addEventListener('keydown', ev => {
    const aberto = document.querySelector('[data-menu][aria-expanded="true"]');
    if (!aberto) return;
    const m = document.getElementById(aberto.dataset.menu);
    if (ev.key === 'Escape') { fecharMenus(); aberto.focus(); return; }
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      const itens = [...m.querySelectorAll('.menu-item:not([hidden])')];
      const i = itens.indexOf(document.activeElement);
      const n = ev.key === 'ArrowDown' ? i + 1 : i - 1;
      ev.preventDefault();
      itens[(n + itens.length) % itens.length].focus();
    }
  });
  document.addEventListener('DOMContentLoaded', aplicar);
})();

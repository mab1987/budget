/* Notificação criada pelo próprio aparelho, sem servidor de envio. */
(function () {
  'use strict';
  const A = {}, URL_AG = 'agenda.json'; let on = false, reg = null, ultima = '';
  const temSync = () => !!reg && 'periodicSync' in reg;
  const instalado = () => matchMedia('(display-mode: standalone)').matches;
  A.ligado = () => on;
  A.situacao = () => on ? 'Ligada. Avisa mesmo com o aplicativo fechado' : !('Notification' in window) || (reg && !temSync()) ? 'Este navegador não permite. Use o Chrome no Android' : Notification.permission === 'denied' ? 'Bloqueada nas configurações do Chrome para este site' : !instalado() ? 'Abra pelo aplicativo instalado no celular para ligar' : 'Avisa mesmo com o aplicativo fechado';
  A.pronto = (async () => {
    if (!('serviceWorker' in navigator)) return;
    reg = await Promise.race([navigator.serviceWorker.ready, new Promise(ok => setTimeout(ok, 6000))]) || null;
    if (temSync() && Notification.permission === 'granted') on = (await reg.periodicSync.getTags()).includes('lembretes');
  })().catch(() => {});
  A.guardar = async lista => {
    if (!on || !window.caches) return; const t = JSON.stringify(lista); if (t === ultima) return; ultima = t;
    try { (await caches.open('agenda')).put(URL_AG, new Response(t)); } catch (e) { ultima = ''; }
  };
  A.mudar = async quer => {
    try {
      if (!quer) { on = false; ultima = ''; if (temSync()) await reg.periodicSync.unregister('lembretes'); await caches.delete('agenda'); UI.toast('Notificação desligada'); return App.render(); }
      if (!temSync() || !instalado()) throw new Error(A.situacao() + '.');
      if (await Notification.requestPermission() !== 'granted') throw new Error('Sem a permissão do celular, o aviso fica só no sino.');
      const p = await navigator.permissions.query({ name: 'periodic-background-sync' });
      if (p.state !== 'granted') throw new Error('O Chrome ainda não liberou avisos em segundo plano. Use o aplicativo por alguns dias e tente de novo.');
      await reg.periodicSync.register('lembretes', { minInterval: 12 * 3600 * 1000 });
      on = true; App.render(); UI.toast('Notificação ligada');
    } catch (e) { App.render(); UI.toast(e.message, 'Entendi', () => {}); }
  };
  A.testar = () => reg.showNotification('Finanças', { body: 'Os avisos aparecem assim, sem mostrar valores.', icon: 'icone-192.png', tag: 'teste' }).catch(() => UI.toast('O celular não permitiu mostrar a notificação.'));
  window.Avisar = A;
})();

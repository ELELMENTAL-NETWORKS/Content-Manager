window.cmSplash = Promise.resolve();
addEventListener('message', function (event) {
  if (event.source !== parent || event.origin !== location.origin || event.data?.type !== 'cm-motion') return;
  document.documentElement.dataset.motion = event.data.off ? 'off' : 'on';
  document.dispatchEvent(new Event('cm:motion'));
});

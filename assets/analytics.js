(() => {
  const { hostname, origin, pathname } = window.location;
  // The portal lived under /lottery/ on a shared host before it had its own domain.
  const formerAddress = ['pages.euiyun.com', 'geniuskey.github.io'].includes(hostname) &&
    (pathname === '/lottery' || pathname.startsWith('/lottery/'));
  if (hostname !== 'playpick.euiyun.com' && !formerAddress) return;

  const measurementId = 'G-GFTNV73W8L';
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, { page_location: origin + pathname });

  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(tag);
})();

const app = require('../Backend/App');

function normalizeApiPath(requestUrl) {
  const url = new URL(requestUrl, 'http://vercel.local');
  const routePath = url.searchParams.get('__vercel_path');

  if (routePath === null) return requestUrl;

  url.searchParams.delete('__vercel_path');
  const decodedRoute = decodeURIComponent(routePath).replace(/^\/+/, '');
  const pathname = decodedRoute === 'health' ? '/api/health' : `/${decodedRoute}`;
  const query = url.searchParams.toString();

  return query ? `${pathname}?${query}` : pathname;
}

module.exports = (req, res) => {
  req.url = normalizeApiPath(req.url || '/');
  return app(req, res);
};

module.exports.normalizeApiPath = normalizeApiPath;

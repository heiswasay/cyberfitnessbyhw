// Returns the visitor's country code from Vercel's edge geolocation header.
module.exports = (req, res) => {
  const country = req.headers['x-vercel-ip-country'] || '';
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ country }));
};

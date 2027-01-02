// Allowlist-based admin gate: ADMIN_EMAILS is a comma-separated list of emails.
const getAdminEmails = () => String(process.env.ADMIN_EMAILS || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const requireAdmin = (req, res, next) => {
  const allowed = getAdminEmails();
  const email = String(req.user?.email || '').trim().toLowerCase();
  if (allowed.length === 0 || !allowed.includes(email)) {
    return res.status(403).json({ message: 'Admin access required' });
  }
  return next();
};

module.exports = { requireAdmin, getAdminEmails };

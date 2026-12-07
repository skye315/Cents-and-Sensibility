export function requireAuth(req, res, next) {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    next();
}

export function requireRole(role) {
    return (req, res, next) => {
        if (!req.session || !req.session.userId) {
            return res.session.status(401).json({ error: 'Authentication required' });
        }
        if (req.session.role !== role) {
            return res.status(403).json({ error: 'Requires ${role} role' });
        }
        next();
        };
    }
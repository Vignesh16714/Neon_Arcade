// Vector math utilities - inline functions for performance
const Vec = {
    dist(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    },

    distSq(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return dx * dx + dy * dy;
    },

    normalize(x, y) {
        const len = Math.sqrt(x * x + y * y);
        if (len < 0.0001) return { x: 0, y: 0 };
        return { x: x / len, y: y / len };
    },

    normalizeTo(x, y, targetLen) {
        const len = Math.sqrt(x * x + y * y);
        if (len < 0.0001) return { x: 0, y: 0 };
        const scale = targetLen / len;
        return { x: x * scale, y: y * scale };
    },

    angle(x, y) {
        return Math.atan2(y, x);
    },

    fromAngle(angle, length = 1) {
        return { x: Math.cos(angle) * length, y: Math.sin(angle) * length };
    },

    dot(ax, ay, bx, by) {
        return ax * bx + ay * by;
    }
};
